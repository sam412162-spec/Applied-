import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useJobs } from '../context/JobsContext';
import { useSaved } from '../context/SavedContext';
import { clearCv, CvMeta, getCvMeta, setCv } from '../lib/cvStore';
import { guestFetchProfile, guestUpdateProfile } from '../lib/guestStore';
import { fetchProfile, Profile, updateProfile } from '../lib/profile';
import { extractSkillsFromText } from '../utils/cvMatch';
import { confirmAction, showMessage } from '../utils/dialog';
import { initialOf } from '../utils/jobs';
import { extractPdfText } from '../utils/pdfText';

import { colors, font } from '../theme';

const MAX_FIELD = 80;
const MAX_SKILL = 40;
const MAX_SKILLS = 30;

// No source is connected yet. Do not show "Connected" until an integration exists.
const SOURCES = [
  { name: 'Indeed', icon: 'briefcase', color: '#2164f3', connected: false },
  { name: 'LinkedIn', icon: 'logo-linkedin', color: '#0077b5', connected: false },
  { name: 'Google Jobs', icon: 'search', color: '#4285f4', connected: false },
  { name: 'Glassdoor', icon: 'star', color: '#0caa41', connected: false },
  { name: 'Twitter/X', icon: 'logo-twitter', color: '#000', connected: false },
  { name: 'Reddit', icon: 'logo-reddit', color: '#ff4500', connected: false },
];

type FieldKey = 'full_name' | 'tagline' | 'location' | 'preferred_salary' | 'job_type_pref';

function defaultProfile(userId: string, fallbackName?: string): Profile {
  return {
    id: userId,
    full_name: fallbackName || 'Job Seeker',
    tagline: 'Open to new opportunities',
    skills: [],
    open_to_work: true,
  };
}

export default function ProfileScreen() {
  const { user, isGuest, signOut } = useAuth();
  const { savedIds, appliedIds } = useSaved();
  const { jobs } = useJobs();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editField, setEditField] = useState<{ key: FieldKey; label: string } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [addingSkill, setAddingSkill] = useState(false);
  const [newSkill, setNewSkill] = useState('');
  const [cvMeta, setCvMeta] = useState<CvMeta | null>(null);
  const [uploadingCv, setUploadingCv] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      setLoading(false);
      return;
    }
    const load = isGuest ? guestFetchProfile(user.id) : fetchProfile(user.id);
    load
      .then(p => { if (!cancelled) setProfile(p ?? defaultProfile(user.id, user.user_metadata?.full_name)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    getCvMeta(user.id).then(m => { if (!cancelled) setCvMeta(m); });
    return () => { cancelled = true; };
  }, [user?.id, isGuest]);

  const persist = async (updates: Partial<Profile>) => {
    if (!user || !profile) return;
    const previous = profile;
    setProfile({ ...profile, ...updates });
    try {
      await (isGuest ? guestUpdateProfile(user.id, updates) : updateProfile(user.id, updates));
    } catch {
      setProfile(previous);
      showMessage('Update failed', 'Could not save your changes. Please try again.');
    }
  };

  const openFieldEditor = (key: FieldKey, label: string) => {
    setEditValue((profile?.[key] as string) ?? '');
    setEditField({ key, label });
  };

  const saveField = () => {
    if (!editField) return;
    const value = editValue.trim();
    if (value !== ((profile?.[editField.key] as string) ?? '')) {
      persist({ [editField.key]: value });
    }
    setEditField(null);
  };

  const addSkill = () => {
    const skill = newSkill.trim();
    setNewSkill('');
    setAddingSkill(false);
    if (!skill || !profile) return;
    if (profile.skills.some(s => s.toLowerCase() === skill.toLowerCase())) return;
    if (profile.skills.length >= MAX_SKILLS) {
      showMessage('Skill limit reached', `You can list up to ${MAX_SKILLS} skills.`);
      return;
    }
    persist({ skills: [...profile.skills, skill] });
  };

  const removeSkill = (skill: string) => {
    if (!profile) return;
    persist({ skills: profile.skills.filter(s => s !== skill) });
  };

  const toggleOpenToWork = () => {
    if (!profile) return;
    persist({ open_to_work: !profile.open_to_work });
  };

  const connectSource = (name: string) => {
    showMessage(`Connect ${name}`, "This integration isn't available yet. We'll let you know when it's ready.");
  };

  const uploadCv = async () => {
    if (!user || !profile || uploadingCv) return;
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'text/plain'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    const file = picked.assets[0];
    setUploadingCv(true);
    try {
      const isPdf = /\.pdf$/i.test(file.name ?? '') || file.mimeType === 'application/pdf';
      let text: string;
      if (isPdf) {
        const res = await fetch(file.uri);
        const buf = await res.arrayBuffer();
        text = extractPdfText(new Uint8Array(buf));
      } else {
        const res = await fetch(file.uri);
        text = await res.text();
      }
      if (text.trim().length < 20) {
        showMessage(
          'Could not read that file',
          "We couldn't find readable text in that CV. Try a different PDF export, or upload a .txt file instead.",
        );
        return;
      }
      const found = extractSkillsFromText(text);
      const merged = [...profile.skills];
      for (const s of found) {
        if (merged.length >= MAX_SKILLS) break;
        if (!merged.some(m => m.toLowerCase() === s.toLowerCase())) merged.push(s);
      }
      if (merged.length !== profile.skills.length) await persist({ skills: merged });
      await setCv(user.id, text, {
        fileName: file.name ?? 'CV',
        uploadedAt: new Date().toISOString(),
        skillsFound: found.length,
      });
      setCvMeta({ fileName: file.name ?? 'CV', uploadedAt: new Date().toISOString(), skillsFound: found.length });
      showMessage(
        'CV uploaded',
        found.length > 0
          ? `Found ${found.length} skill${found.length === 1 ? '' : 's'} in your CV. Job cards will now show how well each one matches.`
          : "We read your CV, but didn't recognise any skills from our job list. You can still add skills manually above.",
      );
    } catch {
      showMessage('Upload failed', "Something went wrong reading that file. PDF and plain text (.txt) are supported.");
    } finally {
      setUploadingCv(false);
    }
  };

  const removeCv = () => {
    if (!user) return;
    confirmAction('Remove CV', 'This removes the stored CV text from this device. Your skills list stays as-is.', 'Remove', () => {
      clearCv(user.id);
      setCvMeta(null);
    });
  };

  const confirmSignOut = () => {
    confirmAction('Sign out', 'Are you sure you want to sign out?', 'Sign out', () => { signOut(); });
  };

  if (loading || !profile) {
    return (
      <View style={[styles.container, styles.centered]} accessibilityLabel="Loading profile">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={styles.avatarText}>{initialOf(profile.full_name, 'J')}</Text>
        </View>
        <TouchableOpacity onPress={() => openFieldEditor('full_name', 'Name')} accessibilityRole="button" accessibilityHint="Edit your name">
          <Text style={styles.name}>{profile.full_name || 'Job Seeker'}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => openFieldEditor('tagline', 'Tagline')} accessibilityRole="button" accessibilityHint="Edit your tagline">
          <Text style={styles.tagline}>{profile.tagline || 'Open to new opportunities'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.openBadge}
          onPress={toggleOpenToWork}
          accessibilityRole="switch"
          accessibilityState={{ checked: profile.open_to_work }}
          accessibilityLabel="Open to work"
        >
          <View style={[styles.greenDot, !profile.open_to_work && styles.greyDot]} />
          <Text style={[styles.openText, !profile.open_to_work && styles.greyText]}>
            {profile.open_to_work ? 'Open to work' : 'Not looking'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNum}>{jobs.length}</Text>
          <Text style={styles.statLabel}>Jobs listed</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNum}>{savedIds.size}</Text>
          <Text style={styles.statLabel}>Saved</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statNum, { color: colors.successText }]}>{appliedIds.size}</Text>
          <Text style={styles.statLabel}>Applied</Text>
        </View>
      </View>

      {/* Skills */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your Skills</Text>
        <View style={styles.skillsRow}>
          {profile.skills.map(skill => (
            <TouchableOpacity
              key={skill}
              style={styles.skillChip}
              onPress={() => removeSkill(skill)}
              hitSlop={{ top: 8, bottom: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`Remove skill ${skill}`}
            >
              <Text style={styles.skillText}>{skill}</Text>
              <Ionicons name="close" size={12} color={colors.primary} style={{ marginLeft: 4 }} />
            </TouchableOpacity>
          ))}
          {addingSkill ? (
            <View style={styles.addSkillRow}>
              <TextInput
                style={styles.addSkillInput}
                placeholder="New skill"
                placeholderTextColor={colors.placeholder}
                value={newSkill}
                onChangeText={setNewSkill}
                maxLength={MAX_SKILL}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={addSkill}
                accessibilityLabel="New skill"
              />
              <TouchableOpacity onPress={addSkill} hitSlop={12} accessibilityRole="button" accessibilityLabel="Add skill">
                <Ionicons name="checkmark" size={22} color={colors.successText} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setAddingSkill(false); setNewSkill(''); }} hitSlop={12} accessibilityRole="button" accessibilityLabel="Cancel adding skill">
                <Ionicons name="close" size={22} color={colors.placeholder} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.addChip} onPress={() => setAddingSkill(true)} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="button">
              <Ionicons name="add" size={14} color={colors.primary} />
              <Text style={styles.addText}>Add skill</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Resume / CV */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Resume</Text>
        <Text style={styles.sectionSub}>
          Upload a CV (PDF or .txt) and job cards will show how well each one matches your skills.
        </Text>
        {cvMeta && (
          <View style={styles.cvRow}>
            <Ionicons name="document-text-outline" size={18} color={colors.primary} style={{ marginRight: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.prefLabel} numberOfLines={1}>{cvMeta.fileName}</Text>
              <Text style={styles.cvSub}>{cvMeta.skillsFound} skill{cvMeta.skillsFound === 1 ? '' : 's'} found</Text>
            </View>
            <TouchableOpacity onPress={removeCv} hitSlop={12} accessibilityRole="button" accessibilityLabel="Remove CV">
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </TouchableOpacity>
          </View>
        )}
        <TouchableOpacity
          style={styles.uploadBtn}
          onPress={uploadCv}
          disabled={uploadingCv}
          accessibilityRole="button"
          accessibilityLabel={cvMeta ? 'Replace CV' : 'Upload CV'}
        >
          {uploadingCv ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <>
              <Ionicons name="cloud-upload-outline" size={18} color={colors.primary} style={{ marginRight: 8 }} />
              <Text style={styles.uploadBtnText}>{cvMeta ? 'Replace CV' : 'Upload CV'}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Job sources */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Job Sources</Text>
        <Text style={styles.sectionSub}>Coming soon: connect platforms to see their listings</Text>
        {SOURCES.map(src => (
          <View key={src.name} style={styles.sourceRow}>
            <View style={[styles.sourceIcon, { backgroundColor: src.color + '18' }]}>
              <Ionicons name={src.icon as any} size={18} color={src.color} />
            </View>
            <Text style={styles.sourceName}>{src.name}</Text>
            <TouchableOpacity
              style={styles.connectBtn}
              onPress={() => connectSource(src.name)}
              hitSlop={{ top: 8, bottom: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`Connect ${src.name}, not available yet`}
            >
              <Text style={styles.connectText}>Soon</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      {/* Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Preferences</Text>
        <TouchableOpacity style={styles.prefRow} onPress={() => openFieldEditor('preferred_salary', 'Preferred salary')} accessibilityRole="button">
          <Ionicons name="cash-outline" size={18} color={colors.primary} style={{ marginRight: 12 }} />
          <Text style={styles.prefLabel}>Preferred salary</Text>
          <Text style={styles.prefValue}>{profile.preferred_salary || 'Not set'}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.placeholder} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.prefRow} onPress={() => openFieldEditor('job_type_pref', 'Job type')} accessibilityRole="button">
          <Ionicons name="briefcase-outline" size={18} color={colors.primary} style={{ marginRight: 12 }} />
          <Text style={styles.prefLabel}>Job type</Text>
          <Text style={styles.prefValue}>{profile.job_type_pref || 'Not set'}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.placeholder} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.prefRow} onPress={() => openFieldEditor('location', 'Location')} accessibilityRole="button">
          <Ionicons name="location-outline" size={18} color={colors.primary} style={{ marginRight: 12 }} />
          <Text style={styles.prefLabel}>Location</Text>
          <Text style={styles.prefValue}>{profile.location || 'Not set'}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.placeholder} />
        </TouchableOpacity>
      </View>

      {/* Account */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>
        <TouchableOpacity style={styles.signOutRow} onPress={confirmSignOut} accessibilityRole="button">
          <Ionicons name="log-out-outline" size={18} color={colors.danger} style={{ marginRight: 12 }} />
          <Text style={styles.signOutText}>Sign out</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={!!editField} transparent animationType="fade" onRequestClose={() => setEditField(null)}>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle} accessibilityRole="header">Edit {editField?.label}</Text>
            <TextInput
              style={styles.modalInput}
              value={editValue}
              onChangeText={setEditValue}
              maxLength={MAX_FIELD}
              autoFocus
              placeholder={editField?.label}
              placeholderTextColor={colors.placeholder}
              returnKeyType="done"
              onSubmitEditing={saveField}
              accessibilityLabel={editField?.label}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setEditField(null)} accessibilityRole="button">
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSaveBtn} onPress={saveField} accessibilityRole="button">
                <Text style={styles.modalSaveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  centered: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingBottom: 50 },
  avatarSection: { alignItems: 'center', paddingTop: 30, paddingBottom: 20 },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: { fontSize: 32, fontFamily: font.w700, color: '#fff' },
  name: { fontSize: 22, fontFamily: font.w800, color: colors.text, marginBottom: 4 },
  tagline: { fontSize: 14, fontFamily: font.w400, color: colors.placeholder, marginBottom: 10 },
  openBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.successBg, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
  greenDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.successText },
  greyDot: { backgroundColor: colors.placeholder },
  openText: { fontSize: 12, fontFamily: font.w600, color: colors.successText },
  greyText: { color: colors.muted },
  statsRow: { flexDirection: 'row', marginHorizontal: 20, gap: 10, marginBottom: 20 },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statNum: { fontSize: 24, fontFamily: font.w800, color: colors.text, marginBottom: 2 },
  statLabel: { fontSize: 11, color: colors.muted, fontFamily: font.w600 },
  section: { marginHorizontal: 20, marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontFamily: font.w800, color: colors.text, marginBottom: 4 },
  sectionSub: { fontSize: 12, fontFamily: font.w400, color: colors.muted, marginBottom: 12 },
  skillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'center' },
  skillChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryTint, borderRadius: 20, paddingHorizontal: 13, paddingVertical: 6 },
  skillText: { fontSize: 13, fontFamily: font.w600, color: colors.primary },
  addChip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1.5, borderColor: colors.primaryTint, borderRadius: 20, paddingHorizontal: 13, paddingVertical: 6, borderStyle: 'dashed' },
  addText: { fontSize: 13, fontFamily: font.w600, color: colors.primary },
  addSkillRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 20, paddingHorizontal: 13, paddingVertical: 4, borderWidth: 1.5, borderColor: colors.primaryTint },
  addSkillInput: { fontSize: 13, fontFamily: font.w400, color: colors.text, minWidth: 90, paddingVertical: 4 },
  cvRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  cvSub: { fontSize: 12, fontFamily: font.w400, color: colors.muted, marginTop: 2 },
  uploadBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.primary, borderRadius: 12, paddingVertical: 13, minHeight: 44,
  },
  uploadBtnText: { fontSize: 14, fontFamily: font.w700, color: colors.primary },
  sourceRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, padding: 12, marginBottom: 8 },
  sourceIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  sourceName: { flex: 1, fontSize: 14, fontFamily: font.w600, color: colors.text },
  connectBtn: { borderWidth: 1.5, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
  connectText: { fontSize: 12, fontFamily: font.w600, color: colors.muted },
  prefRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, padding: 14, marginBottom: 8 },
  prefLabel: { flex: 1, fontSize: 14, fontFamily: font.w600, color: colors.text },
  prefValue: { fontSize: 13, fontFamily: font.w400, color: colors.muted, marginRight: 6 },
  signOutRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, padding: 14 },
  signOutText: { fontSize: 14, fontFamily: font.w600, color: colors.danger },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', padding: 30 },
  modalCard: { backgroundColor: colors.surface, borderRadius: 16, padding: 20, width: '100%' },
  modalTitle: { fontSize: 16, fontFamily: font.w800, color: colors.text, marginBottom: 14 },
  modalInput: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14, fontFamily: font.w400,
    color: colors.text,
    marginBottom: 16,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalCancelBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  modalCancelText: { fontSize: 14, fontFamily: font.w600, color: colors.muted },
  modalSaveBtn: { backgroundColor: colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  modalSaveText: { fontSize: 14, fontFamily: font.w700, color: '#fff' },
});
