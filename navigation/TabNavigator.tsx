import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import FloatingTabBar from '../components/FloatingTabBar';
import HomeScreen from '../screens/HomeScreen';
import SearchScreen from '../screens/SearchScreen';
import SavedScreen from '../screens/SavedScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { useSaved } from '../context/SavedContext';
import { TabBarProvider } from '../context/TabBarContext';

const Tab = createBottomTabNavigator();

export default function TabNavigator() {
  const { savedIds } = useSaved();

  return (
    <TabBarProvider>
    <Tab.Navigator
      tabBar={props => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Search" component={SearchScreen} />
      <Tab.Screen
        name="Saved"
        component={SavedScreen}
        options={{
          tabBarBadge: savedIds.size > 0 ? (savedIds.size > 9 ? '9+' : savedIds.size) : undefined,
        }}
      />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
    </TabBarProvider>
  );
}
