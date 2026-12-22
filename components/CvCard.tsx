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
import { CvPhotoError, pickAndReadCvPhoto } from '../lib/cvPhoto';
import { CvReadError } from '../utils/cvText';
import { confirmAction, showMessage } from '../utils/dialog';
import { colors, font, radius } from '../theme';

const MAX_PASTE = 30000;

function foundMessage(count: number): [string, string] {
  return count > 0
    ? ['CV added', `We found ${count} skill${count === 1 ? '' : 's'}. Tap any job to tailor your CV and cover letter for it.`]
    : ['CV added, no skills found', "We couldn't spot skills we know in it. Try pasting the skills section instead."];
}

export default function CvCard() {
  const { cv, saveFromText, removeSkill, clear } = useCv();
  const [busy, setBusy] = useState(false);
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState('');
  const [fromPhoto, setFromPhoto] = useState(false);

  const upload = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const picked = await pickAndReadCv();
      if (!picked) return;
      const count = await saveFromText(picked.fileName, picked.text);
      showMessage(...foundMessage(count));
    } catch (e) {
      showMessage(
        "Couldn't read that CV",
        e instanceof CvReadError ? e.message : 'Something went wrong opening the file. Try again, or paste your CV text instead.',
      );
    } finally {
      setBusy(false);
    }
  };

  const uploadPhoto = async () => {
    if (readingPhoto) return;
    setReadingPhoto(true);
    try {
      const picked = await pickAndReadCvPhoto();
      if (!picked) return;
      // OCR is never perfect, so hand it to the paste box for a quick check
      // instead of saving it straight away.
      setPasted(picked.text);
      setFromPhoto(true);
      setPasting(true);
    } catch (e) {
      showMessage(
        "Couldn't read that photo",
        e instanceof CvPhotoError ? e.message : 'Something went wrong reading that photo. Try again, or paste your CV text instead.',
      );
    } finally {
      setReadingPhoto(false);
    }
  };

  const savePasted = async () => {
    const text = pasted.trim();
    if (text.length < 20) {
      showMessage('Too short', 'Paste a few lines of your CV, such as your skills and experience.');
      return;
    }
    setPasting(false);
    setPasted('');
    const count = await saveFromText(fromPhoto ? 'Photo' : 'Pasted text', text);
    setFromPhoto(false);
    showMessage(...foundMessage(count));
  };

  const remove = () =>
    confirmAction('Remove CV', 'Remove your CV and its skills from this device?', 'Remove', () => { clear(); });

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <Ionicons name="document-text-outline" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Your CV</Text>
          <Text style={styles.sub} numberOfLines={1}>
            {cv ? cv.fileName : 'Upload a PDF or Word file to match jobs'}
          </Text>
        </View>
        {cv && (
          <TouchableOpacity onPress={remove} hitSlop={12} accessibilityRole="button" accessibilityLabel="Remove CV">
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </TouchableOpacity>
        )}
      </View>

      {cv && (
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

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.primaryBtn, busy && { opacity: 0.7 }]}
          onPress={upload}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={cv ? 'Replace CV' : 'Upload CV'}
        >
          {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="cloud-upload-outline" size={18} color="#fff" />}
          <Text style={styles.primaryText}>{busy ? 'Reading…' : cv ? 'Replace CV' : 'Upload CV'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => setPasting(true)} accessibilityRole="button">
          <Text style={styles.secondaryText}>Paste text</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity
        style={[styles.photoBtn, readingPhoto && { opacity: 0.7 }]}
        onPress={uploadPhoto}
        disabled={readingPhoto}
        accessibilityRole="button"
        accessibilityLabel="Read CV from a photo"
      >
        {readingPhoto ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="camera-outline" size={18} color={colors.primary} />}
        <Text style={styles.photoText}>{readingPhoto ? 'Reading the photo…' : 'Or read it from a photo or screenshot'}</Text>
      </TouchableOpacity>
      <Text style={styles.privacy}>
        Your CV text and skills stay on this phone. A photo you upload is the one exception: it's sent once to be read, then discarded — never stored, never kept.
      </Text>

      <Modal visible={pasting} transparent animationType="fade" onRequestClose={() => setPasting(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.title}>{fromPhoto ? 'Check what we read from your photo' : 'Paste your CV'}</Text>
            {fromPhoto && (
              <Text style={styles.label}>
                It can still misread a word here and there — fix anything that's wrong before saving.
              </Text>
            )}
            <TextInput
              style={styles.pasteInput}
              multiline
              value={pasted}
              onChangeText={setPasted}
              maxLength={MAX_PASTE}
              placeholder="Paste your skills and experience here"
              placeholderTextColor={colors.placeholder}
              textAlignVertical="top"
              accessibilityLabel="CV text"
              autoFocus={!fromPhoto}
            />
            <View style={styles.actions}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => { setPasting(false); setPasted(''); setFromPhoto(false); }} accessibilityRole="button">
                <Text style={styles.secondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.primaryBtn} onPress={savePasted} accessibilityRole="button">
                <Text style={styles.primaryText}>{fromPhoto ? 'Looks good, save' : 'Find skills'}</Text>
              </TouchableOpacity>
            </View>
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  icon: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primaryTint,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 16, fontFamily: font.w700, color: colors.text },
  sub: { fontSize: 13, fontFamily: font.w400, color: colors.muted, marginTop: 2 },
  label: { fontSize: 12, fontFamily: font.w600, color: colors.muted, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  chip: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryTint,
    borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6,
  },
  chipText: { fontSize: 12, fontFamily: font.w600, color: colors.primary },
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
  photoBtn: {
    flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
    borderRadius: 14, minHeight: 44, marginTop: 10, borderWidth: 1, borderColor: colors.border,
  },
  photoText: { color: colors.primary, fontSize: 13, fontFamily: font.w700 },
  privacy: { fontSize: 12, fontFamily: font.w400, color: colors.muted, marginTop: 10 },
  backdrop: { flex: 1, backgroundColor: 'rgba(16,24,40,0.5)', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: colors.surface, borderRadius: 20, padding: 20, gap: 12 },
  pasteInput: {
    minHeight: 200, maxHeight: 360, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 14,
    padding: 12, fontSize: 14, fontFamily: font.w400, color: colors.text,
  },
});
