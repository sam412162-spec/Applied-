import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import JobCard from '../components/JobCard';
import ListState from '../components/ListState';
import { useAuth } from '../context/AuthContext';
import { useJobs } from '../context/JobsContext';
import { ALL_JOB_TYPES, ALL_PLATFORMS, JobType, Platform, PLATFORM_COLORS } from '../data/jobs';
import { filterJobs, greetingFor, initialOf, plural } from '../utils/jobs';

const PILL_HIT = { top: 8, bottom: 8, left: 2, right: 2 };

export default function HomeScreen() {
  const { user } = useAuth();
  const { jobs, loading, error, reload } = useJobs();
  const [search, setSearch] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | null>(null);
  const [selectedType, setSelectedType] = useState<JobType | null>(null);
  const [remoteOnly, setRemoteOnly] = useState(false);

  const filtered = useMemo(
    () => filterJobs(jobs, { query: search, platform: selectedPlatform, jobType: selectedType, remoteOnly }),
    [jobs, search, selectedPlatform, selectedType, remoteOnly],
  );

  const hasFilters = !!(search || selectedPlatform || selectedType || remoteOnly);
  const clearFilters = () => {
    setSearch('');
    setSelectedPlatform(null);
    setSelectedType(null);
    setRemoteOnly(false);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{greetingFor(new Date().getHours())} 👋</Text>
          <Text style={styles.title} accessibilityRole="header">Find your next role</Text>
        </View>
        <View style={styles.avatar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={styles.avatarText}>{initialOf(user?.user_metadata?.full_name ?? user?.email)}</Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={18} color="#666" style={{ marginRight: 8 }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Job title, company, skill..."
          placeholderTextColor="#777"
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          accessibilityLabel="Search jobs"
          autoCorrect={false}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color="#888" />
          </TouchableOpacity>
        )}
      </View>

      {/* Remote toggle */}
      <View style={styles.remoteRow}>
        <TouchableOpacity
          style={[styles.remoteToggle, remoteOnly && styles.remoteToggleOn]}
          onPress={() => setRemoteOnly(v => !v)}
          hitSlop={PILL_HIT}
          accessibilityRole="switch"
          accessibilityState={{ checked: remoteOnly }}
          accessibilityLabel="Remote only"
        >
          <Ionicons name="wifi-outline" size={14} color={remoteOnly ? '#fff' : '#15803d'} />
          <Text style={[styles.remoteToggleText, remoteOnly && { color: '#fff' }]}>Remote only</Text>
        </TouchableOpacity>
        {!loading && !error && <Text style={styles.resultsCount}>{plural(filtered.length, 'job')}</Text>}
      </View>

      {/* Platform filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.pillRow}
        contentContainerStyle={styles.pillContent}
      >
        <TouchableOpacity
          style={[styles.pill, !selectedPlatform && styles.pillActive]}
          onPress={() => setSelectedPlatform(null)}
          hitSlop={PILL_HIT}
          accessibilityRole="button"
          accessibilityState={{ selected: !selectedPlatform }}
        >
          <Text style={[styles.pillText, !selectedPlatform && styles.pillTextActive]}>All Platforms</Text>
        </TouchableOpacity>
        {ALL_PLATFORMS.map(p => {
          const active = selectedPlatform === p;
          const c = PLATFORM_COLORS[p];
          return (
            <TouchableOpacity
              key={p}
              style={[styles.pill, active && { backgroundColor: c, borderColor: c }]}
              onPress={() => setSelectedPlatform(active ? null : p)}
              hitSlop={PILL_HIT}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>{p}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Job type filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.pillRow, styles.pillRowSecond]}
        contentContainerStyle={styles.pillContent}
      >
        <TouchableOpacity
          style={[styles.pill, !selectedType && styles.pillActive]}
          onPress={() => setSelectedType(null)}
          hitSlop={PILL_HIT}
          accessibilityRole="button"
          accessibilityState={{ selected: !selectedType }}
        >
          <Text style={[styles.pillText, !selectedType && styles.pillTextActive]}>All Types</Text>
        </TouchableOpacity>
        {ALL_JOB_TYPES.map(t => {
          const active = selectedType === t;
          return (
            <TouchableOpacity
              key={t}
              style={[styles.pill, active && styles.pillActive]}
              onPress={() => setSelectedType(active ? null : t)}
              hitSlop={PILL_HIT}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>{t}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Job list */}
      <FlatList
        data={loading || error ? [] : filtered}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <JobCard job={item} />}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshing={false}
        onRefresh={reload}
        ListHeaderComponent={
          jobs.length > 0 ? (
            <Text style={styles.sampleNote}>Test build: these are sample listings, not live jobs.</Text>
          ) : undefined
        }
        ListEmptyComponent={
          <View>
            <ListState
              loading={loading}
              error={error}
              onRetry={reload}
              emptyIcon="🔍"
              emptyTitle={jobs.length === 0 ? 'No jobs yet' : 'No jobs found'}
              emptySubtitle={jobs.length === 0 ? 'Pull down to refresh.' : 'Try adjusting your filters.'}
            />
            {hasFilters && jobs.length > 0 && !loading && !error && (
              <TouchableOpacity style={styles.clearBtn} onPress={clearFilters} accessibilityRole="button">
                <Text style={styles.clearText}>Clear filters</Text>
              </TouchableOpacity>
            )}
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F6F8',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  greeting: {
    fontSize: 13,
    color: '#475467',
    marginBottom: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#101828',
    letterSpacing: -0.5,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0B6B57',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginVertical: 12,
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
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#222',
  },
  remoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  remoteToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderColor: '#15803d',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    backgroundColor: '#fff',
  },
  remoteToggleOn: {
    backgroundColor: '#15803d',
    borderColor: '#15803d',
  },
  remoteToggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#15803d',
  },
  resultsCount: {
    fontSize: 12,
    color: '#555',
  },
  pillRow: {
    height: 44,
    flexGrow: 0,
    flexShrink: 0,
  },
  pillRowSecond: {
    marginTop: 10,
  },
  pillContent: {
    paddingHorizontal: 20,
    gap: 8,
    alignItems: 'center',
    minHeight: 44,
  },
  pill: {
    borderWidth: 1.5,
    borderColor: '#E4E7EC',
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 36,
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  pillActive: {
    backgroundColor: '#0B6B57',
    borderColor: '#0B6B57',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475467',
  },
  pillTextActive: {
    color: '#fff',
  },
  list: {
    padding: 20,
    paddingTop: 12,
    paddingBottom: 40,
  },
  sampleNote: {
    fontSize: 12,
    color: '#92400e',
    backgroundColor: '#fef3c7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  clearBtn: {
    alignSelf: 'center',
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#0B6B57',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearText: { fontWeight: '700', color: '#0B6B57' },
});
