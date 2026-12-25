import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import ApplyKit from './ApplyKit';
import { cleanAdText, parseJobAd } from '../utils/jobText';
import type { Lead } from '../context/LeadsContext';
import type { Job, Platform } from '../data/jobs';
import { confirmAction, showMessage } from '../utils/dialog';
import { colors, font, radius } from '../theme';

/** A lead isn't a structured ad, so this fills in the gaps with honest placeholders
 *  rather than invented facts, just enough for the tailoring tools to run on it. */
function leadToJob(lead: Lead): Job {
  const platform: Platform = lead.source === 'Other' ? 'Website' : lead.source;
  // A job added from its ad's own text: pick up who to contact, so Email and WhatsApp work.
  const bits = lead.note ? parseJobAd(lead.note) : null;
  const contact = bits && (bits.email || bits.phone || bits.person)
    ? { person: bits.person, role: bits.personRole, email: bits.email, phone: bits.phone }
    : undefined;
  return {
    id: `lead-${lead.id}`,
    platform,
    title: lead.title,
    company: bits?.company ?? 'the employer',
    employer: bits?.company,
    location: '',
    remote: false,
    jobType: 'Not stated',
    experienceLevel: 'Entry',
    description: lead.note ? cleanAdText(lead.note) : '',
    requirements: [],
    tags: [],
    url: lead.url,
    postedAt: '',
    logo: '🔗',
    contact,
  };
}

const SOURCE_COLOR: Record<Lead['source'], string> = {
  Facebook: '#1877F2',
  Instagram: '#C13584',
  LinkedIn: '#0A66C2',
  Other: colors.muted,
};
const SOURCE_ICON: Record<Lead['source'], string> = {
  Facebook: 'logo-facebook',
  Instagram: 'logo-instagram',
  LinkedIn: 'logo-linkedin',
  Other: 'link-outline',
};

export default function LeadCard({ lead, onRemove }: { lead: Lead; onRemove: (id: string) => void }) {
  const fromAd = !lead.url;
  const color = fromAd ? colors.primary : SOURCE_COLOR[lead.source];
  const badge = fromAd ? 'Job ad' : lead.source === 'Other' ? 'Link' : lead.source;
  const icon = fromAd ? 'document-text-outline' : SOURCE_ICON[lead.source];
  const [kitOpen, setKitOpen] = useState(false);

  const open = async () => {
    try {
      await Linking.openURL(lead.url);
    } catch {
      showMessage('Could not open link', 'This link could not be opened.');
    }
  };

  const remove = () => {
    confirmAction('Remove this lead', 'This only removes it from your list here.', 'Remove', () => onRemove(lead.id));
  };

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: color + '18' }]}>
          <Ionicons name={icon as any} size={13} color={color} />
          <Text style={[styles.badgeText, { color }]}>{badge}</Text>
        </View>
        <TouchableOpacity onPress={remove} hitSlop={12} accessibilityRole="button" accessibilityLabel="Remove this lead">
          <Ionicons name="trash-outline" size={18} color={colors.danger} />
        </TouchableOpacity>
      </View>
      <View style={styles.body}>
        {lead.image ? (
          <Image source={{ uri: lead.image }} style={styles.image} />
        ) : (
          <View style={[styles.image, styles.imageFallback]}>
            <Ionicons name={icon as any} size={20} color={color} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={2}>{lead.title}</Text>
          {!!lead.note && <Text style={styles.note} numberOfLines={2}>{lead.note}</Text>}
        </View>
      </View>
      <TouchableOpacity style={styles.tailorBtn} onPress={() => setKitOpen(true)} accessibilityRole="button" accessibilityLabel={`Tailor your CV and cover letter for ${lead.title}`}>
        <Ionicons name="sparkles-outline" size={15} color={colors.primary} />
        <Text style={styles.tailorText}>Tailor my CV & cover letter</Text>
      </TouchableOpacity>
{!!lead.url && (
      <TouchableOpacity style={styles.openBtn} onPress={open} accessibilityRole="link" accessibilityLabel={`Open original listing for ${lead.title}`}>
        <Ionicons name="open-outline" size={15} color="#fff" />
        <Text style={styles.openText}>Open original listing</Text>
      </TouchableOpacity>
      )}
      {kitOpen && <ApplyKit job={leadToJob(lead)} visible={kitOpen} onClose={() => setKitOpen(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border,
    padding: 14, marginBottom: 12,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 12, fontFamily: font.w600 },
  body: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  image: { width: 46, height: 46, borderRadius: 12 },
  imageFallback: { backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 14, fontFamily: font.w700, color: colors.text, marginBottom: 2 },
  note: { fontSize: 12, fontFamily: font.w400, color: colors.muted },
  openBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 10, minHeight: 40,
  },
  openText: { fontSize: 13, fontFamily: font.w700, color: '#fff' },
  tailorBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1.5, borderColor: colors.primary, borderRadius: 12, paddingVertical: 9, minHeight: 40, marginBottom: 8,
  },
  tailorText: { fontSize: 13, fontFamily: font.w700, color: colors.primary },
});
