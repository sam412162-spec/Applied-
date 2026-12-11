import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import JobCard from '../components/JobCard';
import ListState from '../components/ListState';
import { useJobs } from '../context/JobsContext';
import { ExperienceLevel } from '../data/jobs';
import { jobMatchScore } from '../utils/cvMatch';
import { filterJobs, plural } from '../utils/jobs';
import { useUserSkills } from '../utils/useUserSkills';
import { colors, font } from '../theme';

const LEVELS: ExperienceLevel[] = ['Entry', 'Mid', 'Senior', 'Lead', 'Executive'];
const LOCATIONS = ['', 'Cape Town', 'Johannesburg', 'Durban', 'Pretoria', 'Remote'];
const CHIP_HIT = { top: 6, bottom: 6, left: 2, right: 2 };

export default function SearchScreen() {
  const { jobs, loading, error, reload } = useJobs();
  const skills = useUserSkills();
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<ExperienceLevel | null>(null);
  const [location, setLocation] = useState('');
  const [sortByMatch, setSortByMatch] = useState(false);

  const results = useMemo(() => {
    const filtered = filterJobs(jobs, { query, level, location, searchDescription: true });
    if (!sortByMatch || skills.length === 0) return filtered;
    return [...filtered].sort(
      (a, b) => jobMatchScore([...b.tags, ...b.requirements], skills) - jobMatchScore([...a.tags, ...a.requirements], skills),
    );
  }, [jobs, query, level, location, sortByMatch, skills]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.heading} accessibilityRole="header">Search</Text>

      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={18} color={colors.placeholder} style={{ marginRight: 8 }} />
        <TextInput
          style={styles.input}
          placeholder="Search jobs, skills, companies..."
          placeholderTextColor={colors.placeholder}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          accessibilityLabel="Search jobs"
          autoCorrect={false}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={colors.placeholder} />
          </TouchableOpacity>
        )}
      </View>

      {/* Experience level filter */}
      <View style={styles.section}>
        <Text style={styles.filterLabel}>Experience Level</Text>
        <View style={styles.chipRow}>
          {LEVELS.map(l => (
            <TouchableOpacity
              key={l}
              style={[styles.chip, level === l && styles.chipActive]}
              onPress={() => setLevel(level === l ? null : l)}
              hitSlop={CHIP_HIT}
              accessibilityRole="button"
              accessibilityState={{ selected: level === l }}
            >
              <Text style={[styles.chipText, level === l && styles.chipTextActive]}>{l}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Location filter */}
      <View style={styles.section}>
        <Text style={styles.filterLabel}>Location</Text>
        <View style={styles.chipRow}>
          {LOCATIONS.map(loc => (
            <TouchableOpacity
              key={loc || 'anywhere'}
              style={[styles.chip, location === loc && styles.chipActive]}
              onPress={() => setLocation(loc)}
              hitSlop={CHIP_HIT}
              accessibilityRole="button"
              accessibilityState={{ selected: location === loc }}
            >
              <Text style={[styles.chipText, location === loc && styles.chipTextActive]}>
                {loc || 'Anywhere'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {!loading && !error && (
        <View style={styles.resultRow}>
          <Text style={styles.resultCount}>{plural(results.length, 'result')}</Text>
          {skills.length > 0 && (
            <TouchableOpacity
              style={[styles.matchToggle, sortByMatch && styles.chipActive]}
              onPress={() => setSortByMatch(v => !v)}
              hitSlop={CHIP_HIT}
              accessibilityRole="button"
              accessibilityState={{ selected: sortByMatch }}
            >
              <Ionicons name="sparkles-outline" size={12} color={sortByMatch ? '#fff' : colors.muted} />
              <Text style={[styles.chipText, sortByMatch && styles.chipTextActive]}>Best match</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <FlatList
        data={loading || error ? [] : results}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <JobCard job={item} matchScore={skills.length > 0 ? jobMatchScore([...item.tags, ...item.requirements], skills) : undefined} />
        )}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          <ListState
            loading={loading}
            error={error}
            onRetry={reload}
            emptyIcon="🧐"
            emptyTitle="No results"
            emptySubtitle="Try different keywords or filters."
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  heading: {
    fontSize: 30,
    fontFamily: font.w800,
    color: colors.text,
    letterSpacing: -0.6,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  input: { flex: 1, fontSize: 14, fontFamily: font.w400, color: colors.text },
  section: { paddingHorizontal: 20, marginBottom: 12 },
  filterLabel: { fontSize: 12, fontFamily: font.w700, color: colors.muted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontFamily: font.w600, color: colors.muted },
  chipTextActive: { color: '#fff' },
  resultRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 4 },
  resultCount: { fontSize: 12, fontFamily: font.w400, color: colors.muted },
  matchToggle: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 4, backgroundColor: colors.surface,
  },
  list: { padding: 20, paddingTop: 8, paddingBottom: 40 },
});
