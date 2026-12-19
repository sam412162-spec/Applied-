import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { OAuthProvider, useAuth } from '../context/AuthContext';
import { colors, font } from '../theme';

// Google's own multicolour "G", as its sign-in branding asks for.
function GoogleG({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

interface Props {
  mode: 'signin' | 'signup';
  onError: (message: string | null) => void;
}

export default function SocialAuthButtons({ mode, onError }: Props) {
  const { signInWithProvider, authError } = useAuth();
  const [busy, setBusy] = useState<OAuthProvider | null>(null);

  // Show what went wrong if Apple / Google sent the person back with an error.
  useEffect(() => { if (authError) onError(authError); }, [authError]);
  const verb = mode === 'signup' ? 'Sign up' : 'Continue';

  const go = async (provider: OAuthProvider) => {
    if (busy) return;
    setBusy(provider);
    onError(null);
    const { error } = await signInWithProvider(provider);
    setBusy(null);
    if (error) onError(error);
  };

  return (
    <View style={styles.wrap}>
      <TouchableOpacity
        style={[styles.btn, styles.apple]}
        onPress={() => go('apple')}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`${verb} with Apple`}
      >
        {busy === 'apple' ? <ActivityIndicator color="#fff" /> : (
          <>
            <Ionicons name="logo-apple" size={20} color="#fff" style={styles.appleIcon} />
            <Text style={[styles.text, { color: '#fff' }]}>{verb} with Apple</Text>
          </>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.btn, styles.google]}
        onPress={() => go('google')}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`${verb} with Google`}
      >
        {busy === 'google' ? <ActivityIndicator color={colors.text} /> : (
          <>
            <GoogleG />
            <Text style={[styles.text, { color: '#1F1F1F' }]}>{verb} with Google</Text>
          </>
        )}
      </TouchableOpacity>

      <View style={styles.dividerRow}>
        <View style={styles.line} />
        <Text style={styles.dividerText}>or use your email</Text>
        <View style={styles.line} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, marginBottom: 6 },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    borderRadius: 16, minHeight: 52, paddingHorizontal: 16,
  },
  apple: { backgroundColor: '#000' },
  appleIcon: { marginTop: -2 },
  google: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#747775' },
  text: { fontSize: 15, fontFamily: font.w600 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, marginBottom: 6 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontSize: 12, color: colors.placeholder, marginHorizontal: 10, fontFamily: font.w600 },
});
