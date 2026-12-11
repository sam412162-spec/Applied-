import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import HomeScreen from '../screens/HomeScreen';
import SearchScreen from '../screens/SearchScreen';
import SavedScreen from '../screens/SavedScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { useSaved } from '../context/SavedContext';

const Tab = createBottomTabNavigator();

const ICONS: Record<string, [string, string]> = {
  Home: ['home', 'home-outline'],
  Search: ['search', 'search-outline'],
  Saved: ['bookmark', 'bookmark-outline'],
  Profile: ['person', 'person-outline'],
};

export default function TabNavigator() {
  const { savedIds } = useSaved();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: '#0B6B57',
        // #6b7280 on white is 4.8:1. The old #aaa was 2.3:1.
        tabBarInactiveTintColor: '#6b7280',
        // No fixed height or bottom padding: let React Navigation add the
        // home-indicator inset on iPhones and gesture-nav Androids.
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 0,
          elevation: 20,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -3 },
          shadowOpacity: 0.08,
          shadowRadius: 10,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarIcon: ({ color, size, focused }) => {
          const [filled, outline] = ICONS[route.name] ?? ['help', 'help-outline'];
          return <Ionicons name={(focused ? filled : outline) as any} size={size} color={color} />;
        },
      })}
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
  );
}
