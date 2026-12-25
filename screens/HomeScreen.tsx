import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import BrandMark from '../components/BrandMark';
import JobCard from '../components/JobCard';
import ListState from '../components/ListState';
import { useAuth } from '../context/AuthContext';
import { useCv } from '../context/CvContext';
import DocumentsHub from '../components/DocumentsHub';
import { useTabBar } from '../context/TabBarContext';
import { useJobs } from '../context/JobsContext';
import { ALL_JOB_TYPES, JobType, LISTINGS_CHECKED_ON, Platform } from '../data/jobs';
import { cvRoles, fitScore, matchJob } from '../utils/cvMatch';
import { filterJobs, greetingFor, initialOf, plural, shortDate } from '../utils/jobs';
import { colors, font } from '../theme';

const PILL_HIT = { top: 8, bottom: 8, left: 2, right: 2 };
// Natural height of the greeting + "Find your next role" block, so it can
// shrink away as the list scrolls instead of eating space the whole time.
const TITLE_HEIGHT = 78;

export default function HomeScreen() {
  const { user } = useAuth();
  const { jobs, loading, error, reload } = useJobs();
  const scrollY = useRef(new Animated.Value(0)).current;
  // Only offer sources that have listings, so no filter leads to an empty page.
  const platforms = useMemo(() => [...new Set(jobs.map(j => j.platform))] as Platform[], [jobs]);
  const { cv } = useCv();
  const tabBar = useTabBar();
  const [search, setSearch] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | null>(null);
  const [selectedType, setSelectedType] = useState<JobType | null>(null);
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersHeight, setFiltersHeight] = useState(140);
  const filterAnim = useRef(new Animated.Value(0)).current;

  const filtered = useMemo(
    () => filterJobs(jobs, { query: search, platform: selectedPlatform, jobType: selectedType, remoteOnly }),
    [jobs, search, selectedPlatform, selectedType, remoteOnly],
  );

  const matches = useMemo(() => {
    const map = new Map<string, ReturnType<typeof matchJob>>();
    if (cv?.skills.length) for (const j of filtered) map.set(j.id, matchJob(cv.skills, j));
    return map;
  }, [cv, filtered]);

  // With a CV added, the jobs that fit it come first; the rest keep their order.
  const personal = !!cv && (cv.skills.length > 0 || !!cv.text);
  const ordered = useMemo(() => {
    if (!cv || !personal) return filtered;
    return filtered
      .map((j, i) => ({ j, i, s: fitScore(cv, j) ?? -1 }))
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map(x => x.j);
  }, [cv, personal, filtered]);
  const fitLine = useMemo(() => {
    if (!cv || !personal) return '';
    const like = [...cvRoles(cv.text ?? ''), ...cv.skills].slice(0, 3);
    return like.length ? `Jobs that fit your CV come first, like ${like.join(', ').toLowerCase()}.` : 'Jobs that fit your CV come first.';
  }, [cv, personal]);

  const hasFilters = !!(search || selectedPlatform || selectedType || remoteOnly);
  const activeFilterCount = Number(!!selectedPlatform) + Number(!!selectedType) + Number(remoteOnly);
  const clearFilters = () => {
    setSearch('');
    setSelectedPlatform(null);
    setSelectedType(null);
    setRemoteOnly(false);
  };

  useEffect(() => {
    Animated.timing(filterAnim, { toValue: filtersOpen ? 1 : 0, duration: 200, useNativeDriver: false }).start();
  }, [filtersOpen, filterAnim]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.brand}>
          <BrandMark size={36} />
          <Text style={styles.brandName}>Applied</Text>
        </View>
        <View style={styles.avatar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={styles.avatarText}>{initialOf(user?.user_metadata?.full_name ?? user?.email)}</Text>
        </View>
      </View>
      <Animated.View
        style={[
          styles.titleBlock,
          {
            height: scrollY.interpolate({ inputRange: [0, TITLE_HEIGHT], outputRange: [TITLE_HEIGHT, 0], extrapolate: 'clamp' }),
            opacity: scrollY.interpolate({ inputRange: [0, TITLE_HEIGHT * 0.6], outputRange: [1, 0], extrapolate: 'clamp' }),
          },
        ]}
      >
        <Text style={styles.greeting}>{greetingFor(new Date().getHours())}</Text>
        <Text style={styles.title} accessibilityRole="header">Find your next role</Text>
      </Animated.View>

      {/* Search */}
      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={18} color={colors.placeholder} style={{ marginRight: 8 }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Job title, company, skill..."
          placeholderTextColor={colors.placeholder}
          value={search}
          onChangeText={setSearch}
          onFocus={() => setFiltersOpen(true)}
          returnKeyType="search"
          accessibilityLabel="Search jobs"
          autoCorrect={false}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={colors.placeholder} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={() => setFiltersOpen(v => !v)}
          hitSlop={12}
          style={styles.filterToggle}
          accessibilityRole="button"
          accessibilityLabel="Filters"
          accessibilityState={{ expanded: filtersOpen }}
        >
          <Ionicons name="options-outline" size={20} color={activeFilterCount > 0 ? colors.primary : colors.placeholder} />
          {activeFilterCount > 0 && <View style={styles.filterDot} />}
        </TouchableOpacity>
      </View>

      {/* Remote toggle + platform/type filters — tucked away until search is tapped */}
      <Animated.View
        style={{
          maxHeight: filterAnim.interpolate({ inputRange: [0, 1], outputRange: [0, filtersHeight] }),
          opacity: filterAnim,
          overflow: 'hidden',
        }}
      >
        <View onLayout={e => setFiltersHeight(e.nativeEvent.layout.height)}>
          <View style={styles.remoteRow}>
            <TouchableOpacity
              style={[styles.remoteToggle, remoteOnly && styles.remoteToggleOn]}
              onPress={() => setRemoteOnly(v => !v)}
              hitSlop={PILL_HIT}
              accessibilityRole="switch"
              accessibilityState={{ checked: remoteOnly }}
              accessibilityLabel="Remote only"
            >
              <Ionicons name="wifi-outline" size={14} color={remoteOnly ? '#fff' : colors.successText} />
              <Text style={[styles.remoteToggleText, remoteOnly && { color: '#fff' }]}>Remote only</Text>
            </TouchableOpacity>
            {!loading && !error && <Text style={styles.resultsCount}>{plural(filtered.length, 'job')}</Text>}
          </View>

          {/* Platform filter */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.pillScroll}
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
            {platforms.map(p => {
              const active = selectedPlatform === p;
              return (
                <TouchableOpacity
                  key={p}
                  style={[styles.pill, active && styles.pillActive]}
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
            style={[styles.pillScroll, { marginTop: 4 }]}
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
        </View>
      </Animated.View>

      {/* Job list */}
      <Animated.FlatList
        data={loading || error ? [] : ordered}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <JobCard job={item} match={matches.get(item.id)} />}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshing={false}
        onRefresh={reload}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false, listener: tabBar.onScroll })}
        onScrollBeginDrag={() => setFiltersOpen(false)}
        scrollEventThrottle={16}
        ListHeaderComponent={
          <>
          <DocumentsHub compact />
          {!!fitLine && ordered.length > 0 && <Text style={styles.fitLine}>{fitLine}</Text>}
          {jobs.length > 0 ? (
            <Text style={styles.sampleNote}>Real Cape Town ads, checked {shortDate(LISTINGS_CHECKED_ON)}, plus live searches for job types we don't have a checked ad for yet. A card marked "live search" opens current results, not one fixed ad — others open the exact ad, so check the date before you apply.</Text>
          ) : null}
          </>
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
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandName: { fontSize: 20, fontFamily: font.w800, color: colors.text, letterSpacing: -0.2 },
  titleBlock: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 4, overflow: 'hidden' },
  greeting: {
    fontSize: 14, fontFamily: font.w600,
    color: colors.primary,
    marginBottom: 4,
  },
  title: {
    fontSize: 30,
    lineHeight: 34,
    fontFamily: font.w800,
    color: colors.text,
    letterSpacing: -0.6,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.text,
    fontFamily: font.w700,
    fontSize: 16,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginVertical: 12,
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  searchInput: {
    flex: 1,
    fontSize: 14, fontFamily: font.w400,
    color: colors.text,
  },
  filterToggle: {
    marginLeft: 10,
    paddingLeft: 10,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  filterDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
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
    borderColor: colors.successText,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    backgroundColor: colors.surface,
  },
  remoteToggleOn: {
    backgroundColor: colors.successText,
    borderColor: colors.successText,
  },
  remoteToggleText: {
    fontSize: 13,
    fontFamily: font.w600,
    color: colors.successText,
  },
  fitLine: { fontSize: 13, fontFamily: font.w600, color: colors.primary, marginBottom: 10 },
  resultsCount: {
    fontSize: 12, fontFamily: font.w400,
    color: colors.muted,
  },
  pillScroll: {
    height: 48,
    flexGrow: 0,
    flexShrink: 0,
  },
  pillContent: {
    paddingHorizontal: 20,
    gap: 7,
    alignItems: 'center',
  },
  pill: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.surface,
  },
  pillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pillText: {
    fontSize: 12,
    fontFamily: font.w600,
    color: colors.muted,
  },
  pillTextActive: {
    color: '#fff',
  },
  list: {
    padding: 20,
    paddingTop: 12,
    paddingBottom: 110,
  },
  sampleNote: {
    fontSize: 12, fontFamily: font.w400,
    color: colors.draftText,
    backgroundColor: colors.draftBg,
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
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearText: { fontFamily: font.w700, color: colors.primary },
});
