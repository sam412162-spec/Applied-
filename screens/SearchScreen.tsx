import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ExternalSearchPanel from '../components/ExternalSearchPanel';
import JobCard from '../components/JobCard';
import ListState from '../components/ListState';
import { useCv } from '../context/CvContext';
import { useJobs } from '../context/JobsContext';
import { ExperienceLevel, Job } from '../data/jobs';
import { JobicyError, searchJobicy } from '../lib/jobicy';
import { fitScore, matchJob, suggestedSearches, type JobMatch } from '../utils/cvMatch';
import { JOBICY_HOME, type GeoOption } from '../utils/jobicy';
import { filterJobs, plural } from '../utils/jobs';
import { colors, font } from '../theme';
import { useTabBar } from '../context/TabBarContext';

type Mode = 'live' | 'sample';
type Sort = 'match' | 'newest';

const LEVELS: ExperienceLevel[] = ['Entry', 'Mid', 'Senior', 'Lead', 'Executive'];
const LOCATIONS = ['', 'Cape Town', 'Johannesburg', 'Durban', 'Pretoria', 'Remote'];
const GEOS: { value: GeoOption; label: string }[] = [
  { value: 'all', label: 'All regions' },
  { value: 'anywhere', label: 'Worldwide' },
  { value: 'emea', label: 'EMEA' },
];
const CHIP_HIT = { top: 6, bottom: 6, left: 2, right: 2 };
const DEBOUNCE_MS = 500;

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      style={[styles.chip, active && styles.chipActive]}
      onPress={onPress}
      hitSlop={CHIP_HIT}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function SearchScreen() {
  const tabBar = useTabBar();
  const sample = useJobs();
  const { cv } = useCv();
  const [mode, setMode] = useState<Mode>('live');  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [level, setLevel] = useState<ExperienceLevel | null>(null);
  const [location, setLocation] = useState('');
  const [geo, setGeo] = useState<GeoOption>('all');
  const [sort, setSort] = useState<Sort>('match');

  // Live search state
  const [live, setLive] = useState<Job[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const requestId = useRef(0);

  // Start the search from the CV: its main kind of work, or its top skill.
  // Runs once per CV, so clearing the box leaves it clear.
  const autoFor = useRef<string | null>(null);
  useEffect(() => {
    if (!cv) return;
    const key = cv.fileName + (cv.text?.length ?? 0);
    if (autoFor.current === key) return;
    autoFor.current = key;
    const first = suggestedSearches(cv.skills, 1, cv.text ?? '')[0];
    if (first && !query.trim()) setQuery(first);
  }, [cv]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (mode !== 'live') return;
    if (debounced.length === 1) return; // the API needs at least 2 characters
    const ctrl = new AbortController();
    const id = ++requestId.current;
    setLiveLoading(true);
    setLiveError(null);
    searchJobicy({ query: debounced, level, geo }, ctrl.signal)
      .then(page => {
        if (id !== requestId.current) return;
        setLive(page.jobs);
        setCursor(page.nextCursor);
      })
      .catch(e => {
        if (id !== requestId.current || ctrl.signal.aborted) return;
        setLive([]);
        setCursor(null);
        setLiveError(e instanceof JobicyError ? e.message : 'Job search failed. Try again.');
      })
      .finally(() => { if (id === requestId.current) setLiveLoading(false); });
    return () => ctrl.abort();
  }, [mode, debounced, level, geo, retryKey]);

  const loadMore = async () => {
    if (mode !== 'live' || !cursor || loadingMore || liveLoading) return;
    const id = requestId.current;
    setLoadingMore(true);
    try {
      const page = await searchJobicy({ query: debounced, level, geo, cursor });
      if (id !== requestId.current) return;
      setLive(prev => {
        const seen = new Set(prev.map(j => j.id));
        return [...prev, ...page.jobs.filter(j => !seen.has(j.id))];
      });
      setCursor(page.nextCursor);
    } catch {
      // Keep what we have; the user can tap Load more again.
    } finally {
      setLoadingMore(false);
    }
  };

  const baseResults = useMemo(
    () => (mode === 'live' ? live : filterJobs(sample.jobs, { query, level, location, searchDescription: true })),
    [mode, live, sample.jobs, query, level, location],
  );
  const matches = useMemo(() => {
    const map = new Map<string, JobMatch | null>();
    if (cv?.skills.length) for (const j of baseResults) map.set(j.id, matchJob(cv.skills, j));
    return map;
  }, [cv, baseResults]);

  const results = useMemo(() => {
    if (!cv || (!cv.skills.length && !cv.text) || sort !== 'match') return baseResults;
    // Best fit first; jobs we can't score keep their order at the end.
    return baseResults
      .map((j, i) => ({ j, i, s: fitScore(cv, j) ?? -1 }))
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map(x => x.j);
  }, [baseResults, matches, sort, cv]);

  const loading = mode === 'live' ? liveLoading && live.length === 0 : sample.loading;
  const error = mode === 'live' ? liveError : sample.error;
  const suggestions = cv ? suggestedSearches(cv.skills, 6, cv.text ?? '') : [];

  const header = (
    <View>
      {/* Source */}
      <View style={styles.segment} accessibilityRole="tablist">
        {(['live', 'sample'] as Mode[]).map(m => (
          <TouchableOpacity
            key={m}
            style={[styles.segmentBtn, mode === m && styles.segmentBtnActive]}
            onPress={() => setMode(m)}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === m }}
          >
            <Text style={[styles.segmentText, mode === m && styles.segmentTextActive]}>
              {m === 'live' ? 'Live jobs' : 'Sample jobs'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {mode === 'live' && (
        <Text style={styles.note}>
          Real remote jobs, updated daily. Many are open to set regions only, so check each ad's location.
        </Text>
      )}

      {/* CV suggestions and sorting */}
      {cv && suggestions.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.filterLabel}>Searches from your CV</Text>
          <View style={styles.chipRow}>
            {suggestions.map(s => (
              <Chip key={s} label={s} active={query.trim().toLowerCase() === s.toLowerCase()} onPress={() => setQuery(s)} />
            ))}
          </View>
          <View style={[styles.chipRow, { marginTop: 8 }]}>
            <Chip label="Best match" active={sort === 'match'} onPress={() => setSort('match')} />
            <Chip label="Newest" active={sort === 'newest'} onPress={() => setSort('newest')} />
          </View>
        </View>
      ) : (
        <Text style={styles.note}>Add your CV on Home and search starts from the work it shows.</Text>
      )}

      <View style={styles.section}>
        <Text style={styles.filterLabel}>Experience Level</Text>
        <View style={styles.chipRow}>
          {LEVELS.map(l => (
            <Chip key={l} label={l} active={level === l} onPress={() => setLevel(level === l ? null : l)} />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.filterLabel}>{mode === 'live' ? 'Open to applicants in' : 'Location'}</Text>
        <View style={styles.chipRow}>
          {mode === 'live'
            ? GEOS.map(g => <Chip key={g.value} label={g.label} active={geo === g.value} onPress={() => setGeo(g.value)} />)
            : LOCATIONS.map(loc => (
                <Chip key={loc || 'anywhere'} label={loc || 'Anywhere'} active={location === loc} onPress={() => setLocation(loc)} />
              ))}
        </View>
      </View>

      <ExternalSearchPanel query={debounced || query} location={location || (mode === 'live' ? '' : '')} />

      {!loading && !error && (
        <Text style={styles.resultCount}>
          {plural(results.length, 'result')}
          {mode === 'live' && cursor ? ' so far' : ''}
          {mode === 'live' && liveLoading ? '  ·  updating…' : ''}
        </Text>
      )}
    </View>
  );

  const footer =
    mode === 'live' && !loading && !error ? (
      <View style={styles.footer}>
        {loadingMore && <ActivityIndicator color={colors.primary} style={{ marginBottom: 12 }} />}
        {cursor && !loadingMore && (
          <TouchableOpacity style={styles.moreBtn} onPress={loadMore} accessibilityRole="button">
            <Text style={styles.moreText}>Load more jobs</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={() => Linking.openURL(JOBICY_HOME)} accessibilityRole="link" hitSlop={8}>
          <Text style={styles.credit}>Live jobs from <Text style={styles.creditLink}>Jobicy</Text></Text>
        </TouchableOpacity>
      </View>
    ) : undefined;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.heading} accessibilityRole="header">Search</Text>

      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={18} color={colors.placeholder} style={{ marginRight: 8 }} />
        <TextInput
          style={styles.input}
          placeholder={mode === 'live' ? 'Job title or skill, e.g. sales, react' : 'Search jobs, skills, companies...'}
          placeholderTextColor={colors.placeholder}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          onSubmitEditing={() => setDebounced(query.trim())}
          accessibilityLabel="Search jobs"
          autoCorrect={false}
          maxLength={140}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={colors.placeholder} />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        onScroll={tabBar.onScroll}
        scrollEventThrottle={16}
        data={loading || error ? [] : results}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <JobCard job={item} match={matches.get(item.id)} />}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          <ListState
            loading={loading}
            error={error}
            onRetry={mode === 'live' ? () => setRetryKey(k => k + 1) : sample.reload}
            emptyIcon="🧐"
            emptyTitle="No results"
            emptySubtitle={mode === 'live' ? 'Try a broader word, like "developer" or "sales", or another region.' : 'Try different keywords or filters.'}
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
    marginBottom: 8,
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  input: { flex: 1, fontSize: 14, fontFamily: font.w400, color: colors.text },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    marginBottom: 10,
  },
  segmentBtn: { flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segmentBtnActive: { backgroundColor: colors.primary },
  segmentText: { fontSize: 13, fontFamily: font.w700, color: colors.muted },
  segmentTextActive: { color: '#fff' },
  note: { fontSize: 12, fontFamily: font.w400, color: colors.muted, marginBottom: 12, lineHeight: 17 },
  section: { marginBottom: 12 },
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
  resultCount: { fontSize: 12, fontFamily: font.w400, color: colors.muted, marginBottom: 10 },
  list: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 110 },
  footer: { alignItems: 'center', paddingTop: 4, paddingBottom: 8 },
  moreBtn: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  moreText: { fontSize: 14, fontFamily: font.w700, color: colors.primary },
  credit: { fontSize: 12, fontFamily: font.w400, color: colors.muted },
  creditLink: { color: colors.primary, fontFamily: font.w700, textDecorationLine: 'underline' },});
