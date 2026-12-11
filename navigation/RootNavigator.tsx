import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import SignInScreen from '../screens/auth/SignInScreen';
import SignUpScreen from '../screens/auth/SignUpScreen';
import TabNavigator from './TabNavigator';

export default function RootNavigator() {
  const { user, loading } = useAuth();
  const [screen, setScreen] = useState<'signin' | 'signup'>('signin');

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F6F8' }}>
        <ActivityIndicator size="large" color="#0B6B57" />
      </View>
    );
  }

  if (!user) {
    if (screen === 'signup') {
      return <SignUpScreen onGoSignIn={() => setScreen('signin')} />;
    }
    return <SignInScreen onGoSignUp={() => setScreen('signup')} />;
  }

  return <TabNavigator />;
}
