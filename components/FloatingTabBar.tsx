import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useTabBar } from '../context/TabBarContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius } from '../theme';

const ICONS: Record<string, [string, string]> = {
  Home: ['home', 'home-outline'],
  Search: ['search', 'search-outline'],
  Saved: ['bookmark', 'bookmark-outline'],
  Profile: ['person', 'person-outline'],
};

const BAR_MARGIN = 16;
const BAR_PADDING = 6;
/** Width of one tab when the bar is minimized: icon only. */
const MINI_SLOT = 54;

export default function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { minimized, setMinimized } = useTabBar();
  const slide = useRef(new Animated.Value(state.index)).current;
  const mini = useRef(new Animated.Value(0)).current;

  const n = state.routes.length;
  const fullWidth = width - BAR_MARGIN * 2;
  const miniWidth = Math.min(fullWidth, MINI_SLOT * n + BAR_PADDING * 2);

  useEffect(() => {
    Animated.spring(slide, {
      toValue: state.index,
      useNativeDriver: false,
      speed: 18,
      bounciness: 7,
    }).start();
  }, [state.index, slide]);

  // A new tab always opens with the full bar.
  useEffect(() => { setMinimized(false); }, [state.index, setMinimized]);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then(reduce => {
        if (cancelled) return;
        const toValue = minimized ? 1 : 0;
        if (reduce) mini.setValue(toValue);
        else Animated.spring(mini, { toValue, useNativeDriver: false, speed: 16, bounciness: 4 }).start();
      });
    return () => { cancelled = true; };
  }, [minimized, mini]);

  const barWidth = mini.interpolate({ inputRange: [0, 1], outputRange: [fullWidth, miniWidth] });
  const slotWidth = Animated.multiply(Animated.add(barWidth, -BAR_PADDING * 2), 1 / n);
  const labelOpacity = mini.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' });
  const labelHeight = mini.interpolate({ inputRange: [0, 1], outputRange: [15, 0] });
  const slotPadding = mini.interpolate({ inputRange: [0, 1], outputRange: [10, 9] });
  const lift = mini.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 12, alignItems: 'center' }}
    >
      <Animated.View
        style={{
          width: barWidth,
          transform: [{ translateY: lift }],
          flexDirection: 'row',
          backgroundColor: colors.surface,
          borderRadius: radius.pill + 10,
          padding: BAR_PADDING,
          borderWidth: 1,
          borderColor: colors.border,
          shadowColor: '#0B1F18',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.12,
          shadowRadius: 18,
          elevation: 10,
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: BAR_PADDING,
            bottom: BAR_PADDING,
            left: BAR_PADDING,
            width: slotWidth,
            borderRadius: radius.pill,
            backgroundColor: colors.primaryTint,
            transform: [{ translateX: Animated.multiply(slide, slotWidth) }],
          }}
        />

        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const [filled, outline] = ICONS[route.name] ?? ['help', 'help-outline'];
          const badge = options.tabBarBadge;

          const onPress = () => {
            setMinimized(false);
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          };

          return (
            <TouchableOpacity
              key={route.key}
              onPress={onPress}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={route.name}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
            >
              <Animated.View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: slotPadding, gap: 2 }}>
              <View>
                <Ionicons
                  name={(focused ? filled : outline) as any}
                  size={22}
                  color={focused ? colors.primary : colors.muted}
                />
                {badge != null && (
                  <View
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -9,
                      minWidth: 16,
                      height: 16,
                      borderRadius: 8,
                      paddingHorizontal: 3,
                      backgroundColor: colors.primary,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ color: '#fff', fontSize: 10, fontFamily: font.w700 }}>{badge}</Text>
                  </View>
                )}
              </View>
              <Animated.View style={{ height: labelHeight, opacity: labelOpacity, overflow: 'hidden' }}>
                <Text
                  style={{ fontSize: 11, fontFamily: focused ? font.w700 : font.w600, color: focused ? colors.primary : colors.muted }}
                  numberOfLines={1}
                >
                  {route.name}
                </Text>
              </Animated.View>
              </Animated.View>
            </TouchableOpacity>
          );
        })}
      </Animated.View>
    </View>
  );
}
