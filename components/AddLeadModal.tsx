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
import { showMessage } from '../utils/dialog';
import { colors, font, radius } from '../theme';

type Step = 'url' | 'details';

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

  const reset = () => {
    setStep('url'); setUrl(''); setTitle(''); setNote(''); setImage(undefined);
    setChecking(false); setAutoFilled(false); setSaving(false);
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

  const save = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      showMessage('Add a title', 'Give this listing a short title, e.g. the role and company.');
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
            <Text style={styles.title}>Add a job from a link</Text>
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
            </>
          ) : (
            <>
              {!autoFilled && (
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
              <Text style={styles.label}>Note (optional)</Text>
              <TextInput
                style={[styles.input, styles.noteInput]}
                placeholder="Anything worth remembering about this one"
                placeholderTextColor={colors.placeholder}
                value={note}
                onChangeText={setNote}
                multiline
                textAlignVertical="top"
                accessibilityLabel="Note"
              />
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
