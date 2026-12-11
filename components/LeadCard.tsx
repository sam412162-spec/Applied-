import { Ionicons } from '@expo/vector-icons';
import { Image, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { Lead } from '../context/LeadsContext';
import { confirmAction, showMessage } from '../utils/dialog';
import { colors, font, radius } from '../theme';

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
  const color = SOURCE_COLOR[lead.source];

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
          <Ionicons name={SOURCE_ICON[lead.source] as any} size={13} color={color} />
          <Text style={[styles.badgeText, { color }]}>{lead.source}</Text>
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
            <Ionicons name={SOURCE_ICON[lead.source] as any} size={20} color={color} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={2}>{lead.title}</Text>
          {!!lead.note && <Text style={styles.note} numberOfLines={2}>{lead.note}</Text>}
        </View>
      </View>
      <TouchableOpacity style={styles.openBtn} onPress={open} accessibilityRole="link" accessibilityLabel={`Open original listing for ${lead.title}`}>
        <Ionicons name="open-outline" size={15} color="#fff" />
        <Text style={styles.openText}>Open original listing</Text>
      </TouchableOpacity>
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
});
