import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StyleSheet,
} from 'react-native';
import { useLeads } from '../context/LeadsContext';
import { fetchLinkPreview, guessSource } from '../utils/linkPreview';
import { pickAndReadCv } from '../lib/cvFile';
import { CvPhotoError, pickAndReadCvPhoto, takeAndReadCvPhoto } from '../lib/cvPhoto';
import { CvReadError } from '../utils/cvText';
import { cleanAdText, orderAdParts, parseJobAd } from '../utils/jobText';
import { showMessage } from '../utils/dialog';
import { colors, font, radius } from '../theme';

type Step = 'url' | 'details';
type Source = 'file' | 'photo' | 'camera';

const SOURCES: { key: Source; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'file', label: 'Upload file', icon: 'cloud-upload-outline' },
  { key: 'photo', label: 'Upload photo', icon: 'images-outline' },
  { key: 'camera', label: 'Take a picture', icon: 'camera-outline' },
];

export default function AddLeadModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { addLead } = useLeads();
  const [step, setStep] = useState<Step>('url');
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [image, setImage] = useState<string | undefined>();
  const [checking, setChecking] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);
  const [saving, setSaving] = useState(false);
  // True when the ad's own text was read from a file or picture, or is being pasted.
  const [fromAd, setFromAd] = useState(false);
  const [reading, setReading] = useState<Source | null>(null);
  const [readOnPhone, setReadOnPhone] = useState(false);

  const reset = () => {
    setStep('url'); setUrl(''); setTitle(''); setNote(''); setImage(undefined);
    setChecking(false); setAutoFilled(false); setSaving(false); setFromAd(false); setReading(null); setReadOnPhone(false);
  };

  const close = () => { reset(); onClose(); };

  const checkLink = async () => {
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      showMessage('That’s not a link', 'Paste the full web address of the post, starting with https://');
      return;
    }
    setChecking(true);
    const preview = await fetchLinkPreview(trimmed);
    setChecking(false);
    if (preview?.title) {
      setTitle(preview.title);
      setImage(preview.image);
      setAutoFilled(true);
    } else {
      setAutoFilled(false);
    }
    setStep('details');
  };

  const readAd = async (source: Source) => {
    if (reading) return;
    setReading(source);
    try {
      const picked = source === 'file'
        ? await pickAndReadCv('job ad')
        : source === 'camera' ? await takeAndReadCvPhoto('job ad') : await pickAndReadCvPhoto('job ad');
      if (!picked) return;
      const pieces = step === 'details' && fromAd ? [note.trim(), picked.text.trim()] : [picked.text.trim()];
      const combined = cleanAdText(orderAdParts(pieces.filter(Boolean)).join('\n\n'));
      const bits = parseJobAd(combined);
      if (!(step === 'details' && title.trim())) setTitle(bits.title);
      setNote(combined);
      setReadOnPhone(r => r || ('onDevice' in picked && !!picked.onDevice));
      setFromAd(true);
      setAutoFilled(!!bits.title);
      setStep('details');
    } catch (e) {
      const known = e instanceof CvReadError || e instanceof CvPhotoError;
      showMessage("Couldn't read that job ad", known ? (e as Error).message : 'Something went wrong. Try again, or paste the ad\'s text instead.');
    } finally {
      setReading(null);
    }
  };

  const pasteAd = () => {
    setFromAd(true);
    setAutoFilled(false);
    setStep('details');
  };

  const save = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      showMessage('Add a title', 'Give this listing a short title, e.g. the role and company.');
      return;
    }
    if (fromAd && note.trim().length < 40) {
      showMessage('Add the ad\'s text', 'Paste or check the job ad\'s text, so Applied can tailor your CV and cover letter to it.');
      return;
    }
    setSaving(true);
    await addLead({ url: url.trim(), source: guessSource(url.trim()), title: trimmedTitle, note: note.trim() || undefined, image });
    setSaving(false);
    close();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Add a job</Text>
            <TouchableOpacity onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={colors.muted} />
            </TouchableOpacity>
          </View>

          {step === 'url' ? (
            <>
              <Text style={styles.help}>
                Paste the link to a job post — a Facebook or Instagram post, a LinkedIn post, or anywhere else.
                We can’t search those platforms, but we can save the link and (where the site allows it) pull in its title.
              </Text>
              <TextInput
                style={styles.input}
                placeholder="https://..."
                placeholderTextColor={colors.placeholder}
                value={url}
                onChangeText={setUrl}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                accessibilityLabel="Job post link"
                autoFocus
              />
              <TouchableOpacity style={styles.primaryBtn} onPress={checkLink} disabled={checking} accessibilityRole="button">
                {checking ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Continue</Text>}
              </TouchableOpacity>

              <Text style={[styles.label, { marginTop: 12 }]}>Or add the ad itself</Text>
              <Text style={styles.help}>A PDF or Word file of the ad, or one or more screenshots in order. Long ad? Pick all the screenshots at once.</Text>
              <View style={styles.sources}>
                {SOURCES.map(src => (
                  <TouchableOpacity
                    key={src.key}
                    style={[styles.sourceBtn, reading && reading !== src.key && { opacity: 0.5 }]}
                    onPress={() => readAd(src.key)}
                    disabled={!!reading}
                    accessibilityRole="button"
                    accessibilityLabel={`${src.label} of the job ad`}
                  >
                    {reading === src.key
                      ? <ActivityIndicator color={colors.primary} />
                      : <Ionicons name={src.icon} size={20} color={colors.primary} />}
                    <Text style={styles.sourceText} numberOfLines={1}>{reading === src.key ? 'Reading…' : src.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity onPress={pasteAd} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center', marginTop: 4 }}>
                <Text style={styles.pasteLink}>Or paste the ad's text</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              {fromAd ? (
                <Text style={styles.help}>
                  {!note
                    ? 'Add the job title and paste the ad below.'
                    : readOnPhone
                      ? 'Read on this phone. Check the job title and every line of the ad, and fix or delete anything that looks wrong. Handwriting does not read well here.'
                      : 'Check the job title and the ad text we read. Fix anything that came out wrong.'}
                </Text>
              ) : !autoFilled && (
                <Text style={styles.help}>
                  We couldn’t read that page automatically (common for Instagram and Facebook). Add a title yourself.
                </Text>
              )}
              <Text style={styles.label}>Title</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Sales Rep at Acme — Cape Town"
                placeholderTextColor={colors.placeholder}
                value={title}
                onChangeText={setTitle}
                accessibilityLabel="Listing title"
                autoFocus={!autoFilled}
              />
              <Text style={styles.label}>{fromAd ? 'The ad' : 'Note (optional)'}</Text>
              <TextInput
                style={[styles.input, styles.noteInput, fromAd && styles.adInput]}
                placeholder={fromAd ? 'Paste the job ad here' : 'Anything worth remembering about this one'}
                placeholderTextColor={colors.placeholder}
                value={note}
                onChangeText={setNote}
                multiline
                textAlignVertical="top"
                accessibilityLabel="Note"
              />
              {fromAd && (
                <View style={styles.actions}>
                  <TouchableOpacity style={[styles.secondaryBtn, { flex: 1 }]} onPress={() => readAd('photo')} disabled={!!reading} accessibilityRole="button">
                    {reading ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.secondaryText}>Add another picture</Text>}
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.secondaryBtn} onPress={() => readAd('camera')} disabled={!!reading} accessibilityRole="button" accessibilityLabel="Take another picture">
                    <Ionicons name="camera-outline" size={18} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              )}
              <View style={styles.actions}>
                <TouchableOpacity style={styles.secondaryBtn} onPress={() => setStep('url')} accessibilityRole="button">
                  <Text style={styles.secondaryText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.primaryBtn, { flex: 1 }]} onPress={save} disabled={saving} accessibilityRole="button">
                  {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Save</Text>}
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(16,24,40,0.5)', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: colors.surface, borderRadius: radius.hero, padding: 20, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  title: { fontSize: 16, fontFamily: font.w800, color: colors.text },
  help: { fontSize: 13, fontFamily: font.w400, color: colors.muted, lineHeight: 19, marginBottom: 6 },
  label: { fontSize: 12, fontFamily: font.w700, color: colors.muted, marginTop: 4 },
  input: {
    borderWidth: 1.5, borderColor: colors.border, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontFamily: font.w400, color: colors.text,
  },
  noteInput: { minHeight: 80 },
  adInput: { minHeight: 180, maxHeight: 300 },
  sources: { flexDirection: 'row', gap: 8 },
  sourceBtn: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 64,
    borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: 4,
  },
  sourceText: { fontSize: 12, fontFamily: font.w700, color: colors.primary },
  pasteLink: { fontSize: 13, fontFamily: font.w600, color: colors.primary, textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  primaryBtn: {
    backgroundColor: colors.primary, borderRadius: 14, minHeight: 48,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  primaryText: { color: '#fff', fontSize: 14, fontFamily: font.w700 },
  secondaryBtn: {
    alignItems: 'center', justifyContent: 'center', borderRadius: 14, minHeight: 48,
    paddingHorizontal: 16, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface,
  },
  secondaryText: { color: colors.primary, fontSize: 14, fontFamily: font.w700 },
});
