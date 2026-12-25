import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Job } from '../data/jobs';
import { useAuth } from '../context/AuthContext';
import { useCv } from '../context/CvContext';
import { useSaved } from '../context/SavedContext';
import { fetchProfile, type Profile } from '../lib/profile';
import { guestFetchProfile } from '../lib/guestStore';
import { copyOrShare, saveAsWord } from '../lib/exportFile';
import { AiWriterOff, writeLetterWithAi } from '../lib/aiLetter';
import { mailtoHref, whatsAppHref } from '../utils/contact';
import { coverLetter, jobKeywords, LETTER_STYLES, ownLetter, personFromCv, tailoredCv, usableKeywords, whatsAppMessage, type LetterStyle, type Person } from '../utils/tailor';
import CvCard from './CvCard';
import { colors, font } from '../theme';

type Tab = 'letter' | 'cv';

/** Loads the signed-in person's profile (name, location) for the letter header. */
function useProfile(): Profile | null {
  const { user, isGuest } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!user) return;
    (isGuest ? guestFetchProfile(user.id) : fetchProfile(user.id))
      .then(p => { if (!cancelled) setProfile(p); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user?.id, isGuest]);
  return profile;
}

export default function ApplyKit({ job, visible, onClose }: { job: Job; visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { cv, letter: ownLetterDoc } = useCv();
  const { applyToJob } = useSaved();
  const profile = useProfile();
  const cvText = cv?.text ?? '';

  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<Tab>('letter');
  const [letterStyle, setLetterStyle] = useState<LetterStyle>(ownLetterDoc ? 'own' : 'direct');
  const [ai, setAi] = useState<{ status: 'idle' | 'loading' | 'done' | 'off'; text: string }>({ status: 'idle', text: '' });
  const styleChoices = LETTER_STYLES.filter(s => (s.key !== 'own' || ownLetterDoc) && (s.key !== 'ai' || ai.status === 'done'));
  // Use their own letter when they add one, and fall back if they remove it.
  useEffect(() => {
    setLetterStyle(prev => (ownLetterDoc ? (prev === 'direct' ? 'own' : prev) : prev === 'own' ? 'direct' : prev));
  }, [!!ownLetterDoc]);
  const [letter, setLetter] = useState('');
  const [cvOut, setCvOut] = useState('');
  const [edited, setEdited] = useState<Record<Tab, boolean>>({ letter: false, cv: false });
  const [status, setStatus] = useState<string | null>(null);

  const adText = useMemo(
    () => [job.title, job.employer ?? job.company, job.location, job.fullText || job.description, ...(job.requirements ?? []),
      job.contact?.person && `Contact: ${job.contact.person}${job.contact.role ? ` (${job.contact.role})` : ''}`,
      job.contact?.email, job.contact?.phone, job.contact?.howToApply].filter(Boolean).join('\n'),
    [job],
  );
  const keywords = useMemo(() => (cvText ? jobKeywords(job, cvText) : []), [job, cvText]);
  const using = useMemo(() => usableKeywords(keywords, confirmed), [keywords, confirmed]);

  const person: Person = useMemo(() => {
    const fromCv = personFromCv(cvText);
    const profileName = profile?.full_name && profile.full_name !== 'Job Seeker' ? profile.full_name : '';
    // Never use the ad's own contact details as the applicant's.
    const inAd = (v?: string) => !!v && (adText.includes(v) || v === job.contact?.email || v === job.contact?.phone);
    return {
      name: profileName || fromCv.name || user?.user_metadata?.full_name || '[Your name]',
      email: profile?.email || (inAd(fromCv.email) ? undefined : fromCv.email) || user?.email || '[Your email]',
      phone: profile?.phone || (inAd(fromCv.phone) ? undefined : fromCv.phone) || '[Your phone]',
      location: profile?.location,
    };
  }, [cvText, profile, user, adText, job.contact]);

  // Ask the AI writer for a letter once the kit opens with a CV.
  useEffect(() => {
    if (!visible || !cvText || ai.status !== 'idle' || adText.length < 40) return;
    const ctrl = new AbortController();
    setAi({ status: 'loading', text: '' });
    const today = new Date().toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' });
    writeLetterWithAi(cvText, adText, today, ctrl.signal)
      .then(text => {
        setAi({ status: 'done', text });
        setLetterStyle(prev => (prev === 'own' ? prev : 'ai'));
      })
      .catch(e => {
        if (ctrl.signal.aborted) { setAi({ status: 'idle', text: '' }); return; }
        setAi({ status: 'off', text: '' });
        if (!(e instanceof AiWriterOff)) console.warn('AI writer failed', e);
      });
    return () => ctrl.abort();
  }, [visible, cvText, adText]);

  // Rebuild the drafts when the inputs change, unless the person has edited them.
  useEffect(() => {
    if (!cvText) return;
    if (!edited.letter) {
      setLetter(letterStyle === 'ai' && ai.text
        ? ai.text
        : letterStyle === 'own' && ownLetterDoc
          ? ownLetter(job, person, ownLetterDoc.text)
          : coverLetter(job, person, using, new Date(), letterStyle === 'own' || letterStyle === 'ai' ? 'direct' : letterStyle));
    }
    if (!edited.cv) setCvOut(tailoredCv(job, person, cvText, using));
  }, [job, person, using, cvText, edited.letter, edited.cv, letterStyle, ownLetterDoc, ai.text]);

  const toggle = (term: string) =>
    setConfirmed(prev => {
      const next = new Set(prev);
      if (next.has(term)) next.delete(term); else next.add(term);
      return next;
    });

  const rebuild = () => setEdited({ letter: false, cv: false });

  const subject = `Application: ${job.title}${job.ref ? ` (ref ${job.ref})` : ''}`;
  const email = job.contact?.email;
  const wa = job.contact?.phone ? whatsAppHref(job.contact.phone, whatsAppMessage(job, person, using)) : null;
  const current = tab === 'letter' ? letter : cvOut;
  const docName = tab === 'letter' ? `Cover letter - ${job.title} - ${person.name}` : `CV - ${person.name} - ${job.title}`;

  const save = async () => {
    const r = await saveAsWord(docName, current, { title: tab === 'cv' });
    setStatus(
      r === 'downloaded' ? 'Word file downloading. If nothing appears, use Copy instead.'
        : r === 'shared' ? 'Word file ready. Save it or send it from the share sheet.'
          : 'Could not save the file here. Use Copy instead.',
    );
  };

  const copy = async () => {
    const r = await copyOrShare(current);
    setStatus(r === 'copied' ? 'Copied. Paste it into your email or message.' : r === 'shared' ? null : 'Could not copy here. Select the text and copy it.');
  };

  const sendEmail = () => {
    if (!email) return;
    const body = `${letter}\n\n(My CV is attached.)`;
    applyToJob(job.id, `${mailtoHref(email, subject)}&body=${encodeURIComponent(body)}`);
    setStatus('Your email app opens with the cover letter. Attach the CV you saved, then send.');
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? 8 : insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={26} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Tailor your application</Text>
          <View style={{ width: 26 }} />
        </View>

        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          <Text style={styles.jobTitle}>{job.title}</Text>
          <Text style={styles.jobMeta}>{[job.company, job.location].filter(Boolean).join(' · ')}</Text>
          {!!job.url && (
          <TouchableOpacity style={styles.linkBtn} onPress={() => applyToJob(job.id, job.url)} accessibilityRole="link">
            <Ionicons name="open-outline" size={15} color={colors.primary} />
            <Text style={styles.linkText}>Read the full ad on {job.platform}</Text>
          </TouchableOpacity>
          )}

          {!cvText ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{cv ? 'Add your CV again' : 'Add your CV first'}</Text>
              <Text style={styles.cardSub}>
                {cv
                  ? 'Your CV was added before tailoring existed, so only its skills were kept. Add it again and Applied can rewrite it for this job.'
                  : 'Applied reads your CV on this phone, matches it to this ad, and writes your tailored CV and cover letter. Nothing is uploaded.'}
              </Text>
              <CvCard />
            </View>
          ) : (
            <>
              {/* Keyword check */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Keywords from the ad</Text>
                <Text style={styles.cardSub}>
                  Recruiters and screening software look for the ad's own words. Green ones are already in your CV and go
                  to the top. Tap a grey one only if it is true for you.
                </Text>
                <View style={styles.chips}>
                  {keywords.map(k => {
                    const on = k.inCv || confirmed.has(k.term);
                    return (
                      <TouchableOpacity
                        key={k.term}
                        disabled={k.inCv}
                        onPress={() => toggle(k.term)}
                        style={[styles.chip, k.inCv ? styles.chipHave : on ? styles.chipAdded : styles.chipMissing]}
                        accessibilityRole={k.inCv ? 'text' : 'checkbox'}
                        accessibilityState={k.inCv ? undefined : { checked: on }}
                        accessibilityLabel={k.inCv ? `${k.term}, in your CV` : `${k.term}, ${on ? 'added' : 'not in your CV. Tap if you have it'}`}
                      >
                        <Ionicons name={k.inCv ? 'checkmark-circle' : on ? 'add-circle' : 'add-circle-outline'} size={14} color={k.inCv ? colors.successText : on ? colors.primary : colors.placeholder} />
                        <Text style={[styles.chipText, k.inCv ? { color: colors.successText } : on ? { color: colors.primary } : null]}>{k.term}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={styles.score}>
                  {using.length} of {keywords.length} keywords in your application
                </Text>
              </View>

              {/* Drafts */}
              <View style={styles.tabs}>
                {(['letter', 'cv'] as Tab[]).map(t => (
                  <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabOn]} onPress={() => { setTab(t); setStatus(null); }} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}>
                    <Text style={[styles.tabText, tab === t && styles.tabTextOn]}>{t === 'letter' ? 'Cover letter' : 'Tailored CV'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {tab === 'letter' && (
                <View style={styles.versionRow}>
                  <Text style={styles.versionLabel}>Version:</Text>
                  {styleChoices.map(s => (
                    <TouchableOpacity
                      key={s.key}
                      style={[styles.versionChip, letterStyle === s.key && styles.versionChipOn]}
                      onPress={() => { setLetterStyle(s.key); setEdited(e => ({ ...e, letter: false })); }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: letterStyle === s.key }}
                    >
                      <Text style={[styles.versionChipText, letterStyle === s.key && styles.versionChipTextOn]}>{s.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {tab === 'letter' && ai.status === 'loading' && (
                <Text style={styles.hint}>Applied's AI writer is writing a letter from your CV and this ad…</Text>
              )}
              {tab === 'letter' && ai.status === 'done' && letterStyle === 'ai' && (
                <Text style={styles.hint}>Written by Applied's AI writer from your CV and this ad. Check names, dates and facts before you send.</Text>
              )}
              {tab === 'letter' && ai.status === 'off' && letterStyle !== 'own' && (
                <Text style={[styles.hint, { color: colors.danger }]}>
                  The AI writer is offline right now, so this is a basic letter from a template. Check every line and fill in anything in [square brackets] before you send.
                </Text>
              )}
              {tab === 'letter' && !ownLetterDoc && (
                <Text style={styles.hint}>Have your own cover letter? Add it under Your documents on Home and it shows up here as "My letter".</Text>
              )}
              <Text style={styles.hint}>Read it through and change anything that isn't right. You can type in the box.</Text>
              <TextInput
                style={styles.editor}
                multiline
                value={current}
                onChangeText={v => {
                  setEdited(e => ({ ...e, [tab]: true }));
                  if (tab === 'letter') setLetter(v); else setCvOut(v);
                }}
                textAlignVertical="top"
                accessibilityLabel={tab === 'letter' ? 'Cover letter' : 'Tailored CV'}
              />
              {(edited.letter || edited.cv) && (
                <TouchableOpacity onPress={rebuild} style={styles.rebuild} accessibilityRole="button">
                  <Ionicons name="refresh" size={14} color={colors.muted} />
                  <Text style={styles.rebuildText}>Undo my edits and rebuild</Text>
                </TouchableOpacity>
              )}

              {/* Send */}
              <View style={styles.actions}>
                {email && (
                  <TouchableOpacity style={styles.primary} onPress={sendEmail} accessibilityRole="button">
                    <Ionicons name="mail" size={17} color="#fff" />
                    <Text style={styles.primaryText}>Email {email}</Text>
                  </TouchableOpacity>
                )}
                {wa && (
                  <TouchableOpacity style={[styles.primary, styles.wa]} onPress={() => applyToJob(job.id, wa)} accessibilityRole="button">
                    <Ionicons name="logo-whatsapp" size={17} color="#fff" />
                    <Text style={styles.primaryText}>WhatsApp {job.contact?.phone}</Text>
                  </TouchableOpacity>
                )}
                <View style={styles.row}>
                  <TouchableOpacity style={styles.secondary} onPress={save} accessibilityRole="button">
                    <Ionicons name="document-text-outline" size={16} color={colors.primary} />
                    <Text style={styles.secondaryText}>Save {tab === 'letter' ? 'letter' : 'CV'} as Word</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.secondary} onPress={copy} accessibilityRole="button">
                    <Ionicons name={Platform.OS === 'web' ? 'copy-outline' : 'share-outline'} size={16} color={colors.primary} />
                    <Text style={styles.secondaryText}>{Platform.OS === 'web' ? 'Copy' : 'Share'}</Text>
                  </TouchableOpacity>
                </View>
                {!email && !wa && (
                  <Text style={styles.howTo}>{job.contact?.howToApply ?? 'Apply through the ad.'} Save your CV and letter first, then open the ad.</Text>
                )}
                {!!status && <Text style={styles.status} accessibilityLiveRegion="polite">{status}</Text>}
              </View>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface,
  },
  headerTitle: { fontSize: 16, fontFamily: font.w800, color: colors.text },
  body: { padding: 18, gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center' },
  jobTitle: { fontSize: 22, fontFamily: font.w800, color: colors.text },
  jobMeta: { fontSize: 14, fontFamily: font.w400, color: colors.muted, marginTop: -8 },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 32 },
  linkText: { fontSize: 14, fontFamily: font.w700, color: colors.primary },
  card: { backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 8 },
  cardTitle: { fontSize: 16, fontFamily: font.w800, color: colors.text },
  cardSub: { fontSize: 13, fontFamily: font.w400, color: colors.muted, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingHorizontal: 11, minHeight: 34, borderWidth: 1 },
  chipHave: { backgroundColor: colors.successBg, borderColor: colors.successBg },
  chipAdded: { backgroundColor: colors.primaryTint, borderColor: colors.primary },
  chipMissing: { backgroundColor: colors.surface, borderColor: colors.borderStrong, borderStyle: 'dashed' },
  chipText: { fontSize: 13, fontFamily: font.w600, color: colors.muted },
  score: { fontSize: 12, fontFamily: font.w700, color: colors.text, marginTop: 4 },
  tabs: { flexDirection: 'row', backgroundColor: colors.border, borderRadius: 14, padding: 4 },
  tab: { flex: 1, minHeight: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: colors.surface },
  tabText: { fontSize: 14, fontFamily: font.w600, color: colors.muted },
  tabTextOn: { color: colors.text, fontFamily: font.w800 },
  hint: { fontSize: 12, fontFamily: font.w400, color: colors.muted, marginTop: -4 },
  versionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  versionLabel: { fontSize: 12, fontFamily: font.w600, color: colors.muted },
  versionChip: { borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  versionChipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  versionChipText: { fontSize: 12, fontFamily: font.w600, color: colors.muted },
  versionChipTextOn: { color: '#fff' },
  editor: {
    backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong,
    padding: 14, minHeight: 360, fontSize: 14, lineHeight: 21, fontFamily: font.w400, color: colors.text,
  },
  rebuild: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-end', minHeight: 32 },
  rebuildText: { fontSize: 12, fontFamily: font.w600, color: colors.muted },
  actions: { gap: 10 },
  primary: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: colors.primary, borderRadius: 16, minHeight: 52, paddingHorizontal: 14,
  },
  wa: { backgroundColor: '#1F9D55' },
  primaryText: { fontSize: 15, fontFamily: font.w700, color: '#fff', flexShrink: 1 },
  row: { flexDirection: 'row', gap: 10 },
  secondary: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1.5, borderColor: colors.primary, borderRadius: 14, minHeight: 48, paddingHorizontal: 8,
  },
  secondaryText: { fontSize: 13, fontFamily: font.w700, color: colors.primary },
  howTo: { fontSize: 13, fontFamily: font.w400, color: colors.muted, lineHeight: 19 },
  status: { fontSize: 13, fontFamily: font.w600, color: colors.successText, backgroundColor: colors.successBg, borderRadius: 10, padding: 10 },
});
