import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HomeScreen from '../screens/HomeScreen';
import SearchScreen from '../screens/SearchScreen';
import SavedScreen from '../screens/SavedScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { useSaved } from '../context/SavedContext';
import { colors, font } from '../theme';

const Tab = createBottomTabNavigator();

const ICONS: Record<string, [string, string]> = {
  Home: ['home', 'home-outline'],
  Search: ['search', 'search-outline'],
  Saved: ['bookmark', 'bookmark-outline'],
  Profile: ['person', 'person-outline'],
};

export default function TabNavigator() {
  const { savedIds } = useSaved();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: colors.primary,
        // colors.muted (#475467) on white is 7.6:1.
        tabBarInactiveTintColor: colors.muted,
        // Plus Jakarta Sans is taller than the system font, so the default bar
        // clips its labels. Size it explicitly and add the home-indicator inset.
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: 0,
          shadowOpacity: 0,
          height: 70 + insets.bottom,
          paddingTop: 8,
          paddingBottom: 12 + insets.bottom,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontFamily: font.w700,
          lineHeight: 16,
        },
        tabBarBadgeStyle: {
          backgroundColor: colors.primary,
          fontFamily: font.w700,
          fontSize: 11,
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
