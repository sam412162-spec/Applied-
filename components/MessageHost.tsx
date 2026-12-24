import { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { setMessageHost } from '../utils/dialog';
import { colors, font } from '../theme';

/**
 * Shows the app's messages as its own card on the web, instead of the
 * browser's grey "sam412162-spec.github.io says" pop-up. Mounted once in App.
 */
export default function MessageHost() {
  const [queue, setQueue] = useState<{ title: string; message: string }[]>([]);

  useEffect(() => {
    setMessageHost((title, message) => setQueue(q => [...q, { title, message }]));
    return () => setMessageHost(null);
  }, []);

  const current = queue[0];
  const close = () => setQueue(q => q.slice(1));

  return (
    <Modal visible={!!current} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} accessibilityRole="alert">
          <Text style={styles.title}>{current?.title}</Text>
          <Text style={styles.message}>{current?.message}</Text>
          <TouchableOpacity style={styles.btn} onPress={close} accessibilityRole="button">
            <Text style={styles.btnText}>OK</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(16,24,40,0.5)', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: colors.surface, borderRadius: 20, padding: 22, gap: 10, maxWidth: 440, width: '100%', alignSelf: 'center' },
  title: { fontSize: 17, fontFamily: font.w800, color: colors.text },
  message: { fontSize: 14, lineHeight: 21, fontFamily: font.w400, color: colors.muted },
  btn: { marginTop: 6, backgroundColor: colors.primary, borderRadius: 14, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontSize: 15, fontFamily: font.w700 },
});
