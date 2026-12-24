import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './context/AuthContext';
import { JobsProvider } from './context/JobsContext';
import { SavedProvider } from './context/SavedContext';
import { CvProvider } from './context/CvContext';
import { LeadsProvider } from './context/LeadsContext';
import RootNavigator from './navigation/RootNavigator';
import MessageHost from './components/MessageHost';
import { colors } from './theme';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  // If the fonts fail to load, carry on with the system font rather than blocking.
  if (!fontsLoaded && !fontError) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <JobsProvider>
          <SavedProvider>
            <CvProvider>
              <LeadsProvider>
                <NavigationContainer>
                  <StatusBar style="dark" />
                  <RootNavigator />
                  <MessageHost />
                </NavigationContainer>
              </LeadsProvider>
            </CvProvider>
          </SavedProvider>
        </JobsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
