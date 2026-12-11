import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { EXTERNAL_SITES, ExternalFilter, FILTER_LABELS } from '../utils/externalSearch';
import { showMessage } from '../utils/dialog';
import { colors, font, radius } from '../theme';

const ALL_FILTERS = Object.keys(FILTER_LABELS) as ExternalFilter[];

export default function ExternalSearchPanel({ query, location }: { query: string; location: string }) {
  const [filters, setFilters] = useState<ExternalFilter[]>([]);

  const toggleFilter = (f: ExternalFilter) =>
    setFilters(prev => (prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f]));

  const input = useMemo(() => ({ query, location, filters }), [query, location, filters]);

  const openSite = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      showMessage('Could not open link', 'Try again, or open the site directly.');
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Search elsewhere</Text>
      <Text style={styles.sub}>
        Any career, anywhere in South Africa. These open each site's own results — we can't pull listings
        from LinkedIn, Indeed, or Google into the app (none offer a free public search API).
      </Text>

      <View style={styles.chipRow}>
        {ALL_FILTERS.map(f => {
          const active = filters.includes(f);
          return (
            <TouchableOpacity
              key={f}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => toggleFilter(f)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{FILTER_LABELS[f]}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.siteRow}>
        {EXTERNAL_SITES.map(site => (
          <TouchableOpacity
            key={site.key}
            style={styles.siteBtn}
            onPress={() => openSite(site.buildUrl(input))}
            accessibilityRole="link"
            accessibilityLabel={`Search on ${site.name}`}
          >
            <Ionicons name={site.icon as any} size={16} color={colors.primary} />
            <Text style={styles.siteText}>{site.name}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border,
    padding: 16, marginBottom: 16,
  },
  title: { fontSize: 15, fontFamily: font.w800, color: colors.text, marginBottom: 4 },
  sub: { fontSize: 12, fontFamily: font.w400, color: colors.muted, lineHeight: 17, marginBottom: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 14 },
  chip: {
    borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 999,
    paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontFamily: font.w600, color: colors.muted },
  chipTextActive: { color: '#fff' },
  siteRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  siteBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 9, backgroundColor: colors.bg,
  },
  siteText: { fontSize: 12, fontFamily: font.w700, color: colors.text },
});
