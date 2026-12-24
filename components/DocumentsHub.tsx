import { StyleSheet, Text, View } from 'react-native';
import { useCv } from '../context/CvContext';
import DocumentCard from './DocumentCard';
import { colors, font } from '../theme';

/**
 * The heart of the app: the person's CV and cover letter, each with three
 * ways in (file, photo, camera). Sits at the top of Home and on Profile.
 */
export default function DocumentsHub({ compact = false }: { compact?: boolean }) {
  const { cv, letter } = useCv();
  const done = (cv ? 1 : 0) + (letter ? 1 : 0);
  return (
    <View style={styles.wrap}>
      <View style={styles.headRow}>
        <Text style={styles.heading} accessibilityRole="header">Your documents</Text>
        <Text style={styles.count}>{done} of 2 added</Text>
      </View>
      <Text style={styles.sub}>
        {cv
          ? 'Tap any job and Applied tailors your CV and cover letter to that ad.'
          : 'Start here. Add your CV and cover letter as a file, a photo, or take a picture of the paper copy.'}
      </Text>
      <DocumentCard kind="cv" compact={compact} />
      <DocumentCard kind="letter" compact={compact} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 8 },
  headRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  heading: { fontSize: 18, fontFamily: font.w800, color: colors.text },
  count: { fontSize: 12, fontFamily: font.w700, color: colors.primary },
  sub: { fontSize: 13, fontFamily: font.w400, color: colors.muted, marginTop: 4, marginBottom: 12, lineHeight: 19 },
});
