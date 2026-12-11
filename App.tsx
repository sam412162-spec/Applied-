import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './context/AuthContext';
import { JobsProvider } from './context/JobsContext';
import { SavedProvider } from './context/SavedContext';
import RootNavigator from './navigation/RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <JobsProvider>
          <SavedProvider>
            <NavigationContainer>
              <StatusBar style="dark" />
              <RootNavigator />
            </NavigationContainer>
          </SavedProvider>
        </JobsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
