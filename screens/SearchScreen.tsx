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
import { filterJobs, plural } from '../utils/jobs';

const LEVELS: ExperienceLevel[] = ['Entry', 'Mid', 'Senior', 'Lead', 'Executive'];
const LOCATIONS = ['', 'Cape Town', 'Johannesburg', 'Durban', 'Pretoria', 'Remote'];
const CHIP_HIT = { top: 6, bottom: 6, left: 2, right: 2 };

export default function SearchScreen() {
  const { jobs, loading, error, reload } = useJobs();
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<ExperienceLevel | null>(null);
  const [location, setLocation] = useState('');

  const results = useMemo(
    () => filterJobs(jobs, { query, level, location, searchDescription: true }),
    [jobs, query, level, location],
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.heading} accessibilityRole="header">Search</Text>

      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={18} color="#666" style={{ marginRight: 8 }} />
        <TextInput
          style={styles.input}
          placeholder="Search jobs, skills, companies..."
          placeholderTextColor="#777"
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          accessibilityLabel="Search jobs"
          autoCorrect={false}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color="#888" />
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

      {!loading && !error && <Text style={styles.resultCount}>{plural(results.length, 'result')}</Text>}

      <FlatList
        data={loading || error ? [] : results}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <JobCard job={item} />}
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
  container: { flex: 1, backgroundColor: '#F4F6F8' },
  heading: {
    fontSize: 26,
    fontWeight: '800',
    color: '#101828',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  input: { flex: 1, fontSize: 14, color: '#222' },
  section: { paddingHorizontal: 20, marginBottom: 12 },
  filterLabel: { fontSize: 12, fontWeight: '700', color: '#555', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    borderWidth: 1.5,
    borderColor: '#E4E7EC',
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 36,
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  chipActive: { backgroundColor: '#0B6B57', borderColor: '#0B6B57' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#475467' },
  chipTextActive: { color: '#fff' },
  resultCount: { fontSize: 12, color: '#555', paddingHorizontal: 20, marginBottom: 4 },
  list: { padding: 20, paddingTop: 8, paddingBottom: 40 },
});
