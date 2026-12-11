import { Ionicons } from '@expo/vector-icons';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import JobCard from '../components/JobCard';
import ListState from '../components/ListState';
import { useJobs } from '../context/JobsContext';
import { useSaved } from '../context/SavedContext';
import { plural } from '../utils/jobs';

export default function SavedScreen() {
  const { jobs, loading, error, reload } = useJobs();
  const { savedIds, appliedIds } = useSaved();

  const savedJobs = jobs.filter(j => savedIds.has(j.id));
  const appliedCount = appliedIds.size;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.heading} accessibilityRole="header">Saved & Applied</Text>

      {appliedCount > 0 && (
        <View style={styles.appliedBanner}>
          <Ionicons name="checkmark-circle" size={18} color="#059669" />
          <Text style={styles.appliedText}>
            You've applied to <Text style={styles.appliedCount}>{plural(appliedCount, 'job')}</Text>
          </Text>
        </View>
      )}

      <FlatList
        data={loading || error ? [] : savedJobs}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <JobCard job={item} />}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          savedJobs.length > 0 && !loading && !error
            ? <Text style={styles.sectionLabel}>{plural(savedJobs.length, 'saved job')}</Text>
            : undefined
        }
        ListEmptyComponent={
          <ListState
            loading={loading}
            error={error}
            onRetry={reload}
            emptyIcon="🔖"
            emptyTitle="No saved jobs yet"
            emptySubtitle="Tap the bookmark icon on any job to save it here."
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
    paddingBottom: 16,
  },
  appliedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: '#dcfce7',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  appliedText: { fontSize: 13, color: '#166534' },
  appliedCount: { fontWeight: '700' },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#555',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  list: { padding: 20, paddingTop: 8, paddingBottom: 40 },
});
