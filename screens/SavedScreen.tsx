import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AddLeadModal from '../components/AddLeadModal';
import JobCard from '../components/JobCard';
import LeadCard from '../components/LeadCard';
import ListState from '../components/ListState';
import { useJobs } from '../context/JobsContext';
import { useLeads } from '../context/LeadsContext';
import { useSaved } from '../context/SavedContext';
import { plural } from '../utils/jobs';
import { colors, font } from '../theme';
import { useTabBar } from '../context/TabBarContext';

export default function SavedScreen() {
  const tabBar = useTabBar();
  const { jobs, loading, error, reload } = useJobs();
  const { savedIds, appliedIds } = useSaved();
  const { leads, removeLead } = useLeads();
  const [addingLead, setAddingLead] = useState(false);

  const savedJobs = jobs.filter(j => savedIds.has(j.id));
  const appliedCount = appliedIds.size;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.headingRow}>
        <Text style={styles.heading} accessibilityRole="header">Saved & Applied</Text>
        <TouchableOpacity style={styles.addLeadBtn} onPress={() => setAddingLead(true)} accessibilityRole="button" accessibilityLabel="Add a job from a link, a file or a picture">
          <Ionicons name="add" size={18} color={colors.primary} />
          <Text style={styles.addLeadText}>Add a job</Text>
        </TouchableOpacity>
      </View>

      {appliedCount > 0 && (
        <View style={styles.appliedBanner}>
          <Ionicons name="checkmark-circle" size={18} color={colors.successText} />
          <Text style={styles.appliedText}>
            You've applied to <Text style={styles.appliedCount}>{plural(appliedCount, 'job')}</Text>
          </Text>
        </View>
      )}

      <FlatList
        onScroll={tabBar.onScroll}
        scrollEventThrottle={16}
        data={loading || error ? [] : savedJobs}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <JobCard job={item} />}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            {leads.length > 0 && (
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.sectionLabel}>{plural(leads.length, 'lead')} from links you added</Text>
                {leads.map(lead => <LeadCard key={lead.id} lead={lead} onRemove={removeLead} />)}
              </View>
            )}
            {savedJobs.length > 0 && !loading && !error && (
              <Text style={styles.sectionLabel}>{plural(savedJobs.length, 'saved job')}</Text>
            )}
          </View>
        }
        ListEmptyComponent={
          leads.length > 0 ? undefined : (
            <ListState
              loading={loading}
              error={error}
              onRetry={reload}
              emptyIcon="🔖"
              emptyTitle="No saved jobs yet"
              emptySubtitle="Tap the bookmark icon on any job to save it here, or add one above from a link, a file or a picture."
            />
          )
        }
      />

      <AddLeadModal visible={addingLead} onClose={() => setAddingLead(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  headingRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16,
  },
  heading: {
    fontSize: 30,
    fontFamily: font.w800,
    color: colors.text,
    letterSpacing: -0.6,
  },
  addLeadBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderWidth: 1.5, borderColor: colors.primaryTint, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  addLeadText: { fontSize: 13, fontFamily: font.w700, color: colors.primary },
  appliedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: colors.successBg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  appliedText: { fontSize: 13, fontFamily: font.w400, color: colors.successText },
  appliedCount: { fontFamily: font.w700 },
  sectionLabel: {
    fontSize: 12,
    fontFamily: font.w700,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  list: { padding: 20, paddingTop: 8, paddingBottom: 110 },
});
