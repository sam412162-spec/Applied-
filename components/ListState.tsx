import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  emptyIcon: string;
  emptyTitle: string;
  emptySubtitle: string;
}

/** Loading, error and empty states for a job list. */
export default function ListState({ loading, error, onRetry, emptyIcon, emptyTitle, emptySubtitle }: Props) {
  if (loading) {
    return (
      <View style={styles.box} accessibilityLabel="Loading jobs">
        <ActivityIndicator color="#0B6B57" />
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.box}>
        <Text style={styles.icon}>⚠️</Text>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.sub}>{error}</Text>
        <TouchableOpacity style={styles.retry} onPress={onRetry} accessibilityRole="button">
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }
  return (
    <View style={styles.box}>
      <Text style={styles.icon}>{emptyIcon}</Text>
      <Text style={styles.title}>{emptyTitle}</Text>
      <Text style={styles.sub}>{emptySubtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  icon: { fontSize: 44, marginBottom: 12 },
  title: { fontSize: 17, fontWeight: '700', color: '#101828', marginBottom: 6, textAlign: 'center' },
  sub: { fontSize: 14, color: '#555', textAlign: 'center', lineHeight: 20 },
  retry: {
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 22,
    borderRadius: 12,
    backgroundColor: '#0B6B57',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
