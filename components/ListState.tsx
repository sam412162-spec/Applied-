import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, font } from '../theme';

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
        <ActivityIndicator color={colors.primary} />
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
  icon: { fontSize: 44, fontFamily: font.w400, marginBottom: 12 },
  title: { fontSize: 17, fontFamily: font.w700, color: colors.text, marginBottom: 6, textAlign: 'center' },
  sub: { fontSize: 14, fontFamily: font.w400, color: colors.muted, textAlign: 'center', lineHeight: 20 },
  retry: {
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 22,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: { color: '#fff', fontFamily: font.w700, fontSize: 14 },
});
