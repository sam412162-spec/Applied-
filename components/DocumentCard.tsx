import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useCv } from '../context/CvContext';
import { pickAndReadCv } from '../lib/cvFile';
import { CvPhotoError, pickAndReadCvPhoto, takeAndReadCvPhoto } from '../lib/cvPhoto';
import { CvReadError } from '../utils/cvText';
import { copyOrShare, saveAsWord } from '../lib/exportFile';
import { editedCv, editedLetter, personFromCv } from '../utils/tailor';
import { askFirst, confirmAction, showMessage } from '../utils/dialog';
import { looksLikeJobAd } from '../utils/jobText';
import { colors, font, radius } from '../theme';

const MAX_PASTE = 30000;

export type DocKind = 'cv' | 'letter';
type Source = 'file' | 'photo' | 'camera';

const WORDS: Record<DocKind, { label: 'CV' | 'cover letter'; title: string; empty: string; icon: keyof typeof Ionicons.glyphMap }> = {
  cv: { label: 'CV', title: 'Your CV', empty: 'Add it to match jobs and tailor each application', icon: 'document-text-outline' },
  letter: { label: 'cover letter', title: 'Your cover letter', empty: 'Optional. Applied adapts it for each job', icon: 'mail-open-outline' },
};

const SOURCES: { key: Source; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'file', label: 'Upload file', icon: 'cloud-upload-outline' },
  { key: 'photo', label: 'Upload photo', icon: 'images-outline' },
  { key: 'camera', label: 'Take a picture', icon: 'camera-outline' },
];

function cvFoundNote(count: number): string {
  return count > 0
    ? `We found ${count} skill${count === 1 ? '' : 's'} and put them on top. Tap any job and Applied tailors this CV for that ad.`
    : "We couldn't spot skills we know in it, so try adding a skills section. Tap any job and Applied tailors this CV for that ad.";
}

interface EditedDoc { title: string; note: string; text: string; fileName: string }

/**
 * One document (CV or cover letter) with three ways in: a file, a photo from
 * the library, or a picture taken with the camera. `compact` hides the skills
 * and the privacy note, for the Home screen.
 */
export default function DocumentCard({ kind, compact = false }: { kind: DocKind; compact?: boolean }) {
  const { cv, saveFromText, removeSkill, clear, letter, saveLetter, clearLetter } = useCv();
  const words = WORDS[kind];
  const doc = kind === 'cv' ? cv : letter;
  const [busy, setBusy] = useState<Source | null>(null);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState('');
  const [fromPhoto, setFromPhoto] = useState(false);
  const [readOnPhone, setReadOnPhone] = useState(false);
  const [adding, setAdding] = useState(false);
  const [edited, setEdited] = useState<EditedDoc | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  /** Saves the document, then shows the edited version straight away, ready to copy or download. */
  const save = async (fileName: string, text: string) => {
    // People often add the job ad here, hoping for a cover letter. Point them to the right place.
    if (looksLikeJobAd(text)) {
      const anyway = await askFirst(
        'This looks like a job ad',
        `Your documents are for your own ${words.label}. To get a cover letter for this job, go to Saved, tap Add a job and add the ad there. Save it as your ${words.label} anyway?`,
        'Save anyway',
      );
      if (!anyway) return;
    }
    const found = personFromCv(kind === 'cv' ? text : cv?.text || text);
    const person = { name: found.name || '[Your name]', email: found.email || '[Your email]', phone: found.phone || '[Your phone]' };
    setExportStatus(null);
    if (kind === 'cv') {
      const count = await saveFromText(fileName, text);
      setEdited({ title: 'Your edited CV', note: cvFoundNote(count), text: editedCv(person, text), fileName: `${person.name} CV` });
    } else {
      await saveLetter(fileName, text);
      setEdited({
        title: 'Your edited cover letter',
        note: "We tidied the layout and spacing and added today's date. Your words are the same. Tap any job and Applied addresses it to that ad.",
        text: editedLetter(person, text),
        fileName: `${person.name} cover letter`,
      });
    }
  };

  const copyEdited = async () => {
    if (!edited) return;
    const r = await copyOrShare(edited.text);
    setExportStatus(r === 'copied' ? 'Copied. Paste it into your email or message.' : r === 'shared' ? null : 'Could not copy here. Select the text and copy it.');
  };

  const downloadEdited = async () => {
    if (!edited) return;
    const r = await saveAsWord(edited.fileName, edited.text, { title: kind === 'cv' });
    setExportStatus(
      r === 'downloaded' ? 'Word file downloading. If nothing appears, use Copy instead.'
        : r === 'shared' ? 'Word file ready. Save it or send it from the share sheet.'
          : 'Could not make the Word file here. Use Copy instead.',
    );
  };

  const start = async (source: Source) => {
    if (busy) return;
    setBusy(source);
    try {
      if (source === 'file') {
        const picked = await pickAndReadCv(words.label);
        if (!picked) return;
        if (!picked.fromPicture) {
          await save(picked.fileName, picked.text);
          return;
        }
        // A photo or a scan was read, which is never perfect, so check it first.
        setPasted(picked.text);
        setFromPhoto(true);
        setReadOnPhone(!!picked.onDevice);
        setPasting(true);
        return;
      }
      const picked = source === 'camera' ? await takeAndReadCvPhoto(words.label) : await pickAndReadCvPhoto(words.label);
      if (!picked) return;
      // Reading a picture is never perfect, so show it for a quick check first.
      setPasted(picked.text);
      setFromPhoto(true);
      setReadOnPhone(!!picked.onDevice);
      setPasting(true);
    } catch (e) {
      const known = e instanceof CvReadError || e instanceof CvPhotoError;
      showMessage(
        source === 'file' ? `Couldn't read that ${words.label}` : "Couldn't read that picture",
        known ? (e as Error).message : 'Something went wrong. Try again, or paste the text instead.',
      );
    } finally {
      setBusy(null);
    }
  };

  /** Reads more pictures (the next pages) and adds their text after what's there. */
  const addMore = async (source: 'photo' | 'camera') => {
    if (adding) return;
    setAdding(true);
    try {
      const picked = source === 'camera' ? await takeAndReadCvPhoto(words.label) : await pickAndReadCvPhoto(words.label);
      if (!picked) return;
      setPasted(prev => [prev.trim(), picked.text.trim()].filter(Boolean).join('\n\n'));
      setReadOnPhone(r => r || !!picked.onDevice);
    } catch (e) {
      showMessage("Couldn't read that picture", e instanceof CvPhotoError ? e.message : 'Something went wrong. Try again, or paste the text instead.');
    } finally {
      setAdding(false);
    }
  };

  const savePasted = async () => {
    const text = pasted.trim();
    if (text.length < 20) {
      showMessage('Too short', kind === 'cv'
        ? 'Paste a few lines of your CV, such as your skills and experience.'
        : 'Paste the whole letter, from "Dear" to your name.');
      return;
    }
    const name = fromPhoto ? (kind === 'cv' ? 'Picture of CV' : 'Picture of cover letter') : 'Pasted text';
    setPasting(false);
    setPasted('');
    setFromPhoto(false);
    await save(name, text);
  };

  const remove = () =>
    confirmAction(`Remove ${words.label}`, `Remove your ${words.label} from this device?`, 'Remove', () => {
      if (kind === 'cv') clear(); else clearLetter();
    });

  const preview = kind === 'letter' && letter && !compact
    ? letter.text.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 3).join(' ')
    : '';

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.header}>
        <View style={[styles.icon, doc && styles.iconDone]}>
          <Ionicons name={doc ? 'checkmark' : words.icon} size={20} color={doc ? '#fff' : colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{words.title}</Text>
          <Text style={styles.sub} numberOfLines={1}>{doc ? doc.fileName : words.empty}</Text>
        </View>
        {doc && (
          <TouchableOpacity onPress={remove} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Remove ${words.label}`}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </TouchableOpacity>
        )}
      </View>

      {kind === 'cv' && cv && !compact && (
        <>
          <Text style={styles.label}>
            {cv.skills.length ? `Skills found (${cv.skills.length}). Tap one to remove it.` : 'No skills found yet.'}
          </Text>
          <View style={styles.chips}>
            {cv.skills.map(s => (
              <TouchableOpacity
                key={s}
                style={styles.chip}
                onPress={() => removeSkill(s)}
                hitSlop={{ top: 6, bottom: 6 }}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${s} from CV skills`}
              >
                <Text style={styles.chipText}>{s}</Text>
                <Ionicons name="close" size={12} color={colors.primary} style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      {!!preview && <Text style={styles.preview} numberOfLines={3}>{preview}</Text>}

      {doc && <Text style={styles.label}>Replace it with</Text>}
      <View style={styles.sources}>
        {SOURCES.map(s => {
          const loading = busy === s.key;
          return (
            <TouchableOpacity
              key={s.key}
              style={[styles.sourceBtn, !doc && s.key === 'file' && styles.sourceBtnMain, busy && !loading && { opacity: 0.5 }]}
              onPress={() => start(s.key)}
              disabled={!!busy}
              accessibilityRole="button"
              accessibilityLabel={`${s.label} of your ${words.label}`}
            >
              {loading
                ? <ActivityIndicator color={!doc && s.key === 'file' ? '#fff' : colors.primary} />
                : <Ionicons name={s.icon} size={20} color={!doc && s.key === 'file' ? '#fff' : colors.primary} />}
              <Text style={[styles.sourceText, !doc && s.key === 'file' && { color: '#fff' }]} numberOfLines={1}>
                {loading ? 'Reading…' : s.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <TouchableOpacity onPress={() => setPasting(true)} accessibilityRole="button" hitSlop={8} style={styles.pasteLink}>
        <Text style={styles.pasteLinkText}>Or paste the text</Text>
      </TouchableOpacity>
      {!compact && (
        <Text style={styles.privacy}>
          Your {words.label} stays on this phone. A picture is the one exception: it's sent once to be read, then discarded. It is never stored.
        </Text>
      )}

      <Modal visible={pasting} transparent animationType="fade" onRequestClose={() => setPasting(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.title}>
              {fromPhoto ? 'Check what we read from your picture' : kind === 'cv' ? 'Paste your CV' : 'Paste your cover letter'}
            </Text>
            {fromPhoto && (
              <Text style={styles.label}>
                {readOnPhone
                  ? 'Read on this phone. Typed text reads well, handwriting does not, so check every line and fix or delete anything that looks wrong.'
                  : "It can still misread a word here and there. Fix anything that's wrong before saving."}
              </Text>
            )}
            <TextInput
              style={styles.pasteInput}
              multiline
              value={pasted}
              onChangeText={setPasted}
              maxLength={MAX_PASTE}
              placeholder={kind === 'cv' ? 'Paste your skills and experience here' : 'Paste your cover letter here'}
              placeholderTextColor={colors.placeholder}
              textAlignVertical="top"
              accessibilityLabel={kind === 'cv' ? 'CV text' : 'Cover letter text'}
              autoFocus={!fromPhoto}
            />
            {fromPhoto && (
              <View style={styles.actions}>
                <TouchableOpacity style={[styles.secondaryBtn, { flex: 1 }]} onPress={() => addMore('photo')} disabled={adding} accessibilityRole="button">
                  {adding ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.secondaryText}>Add another picture</Text>}
                </TouchableOpacity>
                <TouchableOpacity style={styles.secondaryBtn} onPress={() => addMore('camera')} disabled={adding} accessibilityRole="button" accessibilityLabel="Take another picture">
                  <Ionicons name="camera-outline" size={18} color={colors.primary} />
                </TouchableOpacity>
              </View>
            )}
            <View style={styles.actions}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => { setPasting(false); setPasted(''); setFromPhoto(false); setReadOnPhone(false); }} accessibilityRole="button">
                <Text style={styles.secondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.primaryBtn} onPress={savePasted} accessibilityRole="button">
                <Text style={styles.primaryText}>{fromPhoto ? 'Looks good, save' : kind === 'cv' ? 'Find skills' : 'Save letter'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={!!edited} transparent animationType="fade" onRequestClose={() => setEdited(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.title}>{edited?.title}</Text>
            <Text style={styles.label}>{edited?.note}</Text>
            <TextInput
              style={styles.pasteInput}
              multiline
              value={edited?.text ?? ''}
              onChangeText={t => setEdited(d => (d ? { ...d, text: t } : d))}
              maxLength={MAX_PASTE}
              textAlignVertical="top"
              accessibilityLabel={edited?.title}
            />
            {!!exportStatus && <Text style={styles.label}>{exportStatus}</Text>}
            <View style={styles.actions}>
              <TouchableOpacity style={[styles.secondaryBtn, { flex: 1 }]} onPress={copyEdited} accessibilityRole="button">
                <Text style={styles.secondaryText}>Copy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.secondaryBtn, { flex: 1 }]} onPress={downloadEdited} accessibilityRole="button">
                <Text style={styles.secondaryText}>Save as Word</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => setEdited(null)} accessibilityRole="button">
              <Text style={styles.primaryText}>Done</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 20,
  },
  cardCompact: { marginBottom: 10, padding: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  icon: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primaryTint,
    alignItems: 'center', justifyContent: 'center',
  },
  iconDone: { backgroundColor: colors.primary },
  title: { fontSize: 16, fontFamily: font.w700, color: colors.text },
  sub: { fontSize: 13, fontFamily: font.w400, color: colors.muted, marginTop: 2 },
  label: { fontSize: 12, fontFamily: font.w600, color: colors.muted, marginBottom: 8 },
  preview: { fontSize: 13, fontFamily: font.w400, color: colors.muted, marginBottom: 12, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  chip: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryTint,
    borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6,
  },
  chipText: { fontSize: 12, fontFamily: font.w600, color: colors.primary },
  sources: { flexDirection: 'row', gap: 8 },
  sourceBtn: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 68,
    borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: 4,
  },
  sourceBtnMain: { backgroundColor: colors.primary, borderColor: colors.primary },
  sourceText: { fontSize: 12, fontFamily: font.w700, color: colors.primary },
  pasteLink: { alignSelf: 'center', marginTop: 10 },
  pasteLinkText: { fontSize: 13, fontFamily: font.w600, color: colors.primary, textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.primary, borderRadius: 14, minHeight: 48, paddingHorizontal: 16,
  },
  primaryText: { color: '#fff', fontSize: 14, fontFamily: font.w700 },
  secondaryBtn: {
    alignItems: 'center', justifyContent: 'center', borderRadius: 14, minHeight: 48,
    paddingHorizontal: 16, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface,
  },
  secondaryText: { color: colors.primary, fontSize: 14, fontFamily: font.w700 },
  privacy: { fontSize: 12, fontFamily: font.w400, color: colors.muted, marginTop: 10 },
  backdrop: { flex: 1, backgroundColor: 'rgba(16,24,40,0.5)', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: colors.surface, borderRadius: 20, padding: 20, gap: 12 },
  pasteInput: {
    minHeight: 200, maxHeight: 360, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 14,
    padding: 12, fontSize: 14, fontFamily: font.w400, color: colors.text,
  },
});
