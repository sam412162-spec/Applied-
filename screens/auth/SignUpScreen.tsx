import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';

import { colors, font } from '../../theme';

interface Props {
  onGoSignIn: () => void;
}

export default function SignUpScreen({ onGoSignIn }: Props) {
  const { signUp, continueAsGuest } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSignUp = async () => {
    if (loading) return;
    if (!fullName.trim() || !email.trim() || !password) { setError('Please fill in all fields.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Enter a valid email address.'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    setLoading(true);
    setError(null);
    const { error } = await signUp(email.trim(), password, fullName.trim());
    setLoading(false);
    if (error) { setError(error); return; }
    setSuccess(true);
  };

  if (success) {
    return (
      <View style={styles.successContainer}>
        <Text style={styles.successIcon}>🎉</Text>
        <Text style={styles.successTitle}>You're in!</Text>
        <Text style={styles.successSub}>Check your email to confirm your account, then sign in.</Text>
        <TouchableOpacity style={styles.btn} onPress={onGoSignIn}>
          <Text style={styles.btnText}>Go to Sign In</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={styles.logoBlock}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoText}>A</Text>
          </View>
          <Text style={styles.appName}>Applied</Text>
          <Text style={styles.tagline}>Your career, accelerated.</Text>
        </View>

        <Text style={styles.heading}>Create account</Text>

        {error && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={15} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.field}>
          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Jane Doe"
            placeholderTextColor={colors.placeholder}
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
            returnKeyType="next"
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor={colors.placeholder}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            accessibilityLabel="Email"
            returnKeyType="next"
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Password</Text>
          <View style={styles.pwRow}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Min. 6 characters"
              placeholderTextColor={colors.placeholder}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPw}
              returnKeyType="done"
              onSubmitEditing={handleSignUp}
            />
            <TouchableOpacity onPress={() => setShowPw(v => !v)} style={styles.eyeBtn} hitSlop={12} accessibilityRole="button" accessibilityLabel={showPw ? "Hide password" : "Show password"}>
              <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.placeholder} />
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.btn, loading && styles.btnDisabled]}
          onPress={handleSignUp}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Create Account</Text>}
        </TouchableOpacity>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity onPress={onGoSignIn}>
            <Text style={styles.footerLink}>Sign in</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.dividerLine} />
        </View>

        <TouchableOpacity
          style={styles.guestBtn}
          onPress={() => continueAsGuest()}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityHint="Skip sign-up and try the app with local test data only, no account needed"
        >
          <Ionicons name="flask-outline" size={18} color={colors.primary} style={{ marginRight: 8 }} />
          <Text style={styles.guestBtnText}>Continue as Guest (test mode)</Text>
        </TouchableOpacity>
        <Text style={styles.guestHint}>No account needed. Your test data stays on this device only.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  inner: { flexGrow: 1, paddingHorizontal: 28, justifyContent: 'center', paddingVertical: 40 },
  logoBlock: { alignItems: 'center', marginBottom: 32 },
  logoCircle: {
    width: 64, height: 64, borderRadius: 20,
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  logoText: { fontSize: 28, fontFamily: font.w800, color: '#fff' },
  appName: { fontSize: 26, fontFamily: font.w800, color: colors.text, letterSpacing: -0.5 },
  tagline: { fontSize: 13, fontFamily: font.w400, color: colors.placeholder, marginTop: 2 },
  heading: { fontSize: 22, fontFamily: font.w800, color: colors.text, marginBottom: 20 },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    backgroundColor: colors.dangerBg, borderRadius: 10, padding: 12, marginBottom: 14,
  },
  errorText: { fontSize: 13, fontFamily: font.w400, color: colors.danger, flex: 1 },
  field: { marginBottom: 16 },
  label: { fontSize: 13, fontFamily: font.w600, color: colors.muted, marginBottom: 6 },
  input: {
    backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 16, minHeight: 52,
    borderWidth: 1, borderColor: colors.borderStrong,
    fontSize: 15, fontFamily: font.w400, color: colors.text,
  },
  pwRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyeBtn: { padding: 4 },
  btn: {
    backgroundColor: colors.primary, borderRadius: 16, minHeight: 56, justifyContent: 'center',
    alignItems: 'center', marginTop: 8, marginBottom: 20,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { fontSize: 16, fontFamily: font.w700, color: '#fff' },
  footer: { flexDirection: 'row', justifyContent: 'center' },
  footerText: { fontSize: 14, fontFamily: font.w400, color: colors.placeholder },
  footerLink: { fontSize: 14, fontFamily: font.w700, color: colors.primary },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 24, marginBottom: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontSize: 12, color: colors.placeholder, marginHorizontal: 10, fontFamily: font.w600 },
  guestBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.primary, borderRadius: 16, minHeight: 52,
  },
  guestBtnText: { fontSize: 14, fontFamily: font.w700, color: colors.primary },
  guestHint: { fontSize: 11, fontFamily: font.w400, color: colors.placeholder, textAlign: 'center', marginTop: 8 },
  successContainer: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 40 },
  successIcon: { fontSize: 60, fontFamily: font.w400, marginBottom: 16 },
  successTitle: { fontSize: 26, fontFamily: font.w800, color: colors.text, marginBottom: 8 },
  successSub: { fontSize: 15, fontFamily: font.w400, color: colors.placeholder, textAlign: 'center', marginBottom: 32, lineHeight: 22 },
});
