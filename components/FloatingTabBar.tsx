import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useEffect, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, Text, TouchableOpacity, View } from 'react-native';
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

export default function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);
  const slide = useRef(new Animated.Value(state.index)).current;

  useEffect(() => {
    Animated.spring(slide, {
      toValue: state.index,
      useNativeDriver: true,
      speed: 18,
      bounciness: 7,
    }).start();
  }, [state.index, slide]);

  const slotWidth = (barWidth - BAR_PADDING * 2) / state.routes.length;

  const onBarLayout = (e: LayoutChangeEvent) => setBarWidth(e.nativeEvent.layout.width);

  return (
    <View style={{ position: 'absolute', left: BAR_MARGIN, right: BAR_MARGIN, bottom: insets.bottom + 12 }}>
      <View
        onLayout={onBarLayout}
        style={{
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
        {barWidth > 0 && (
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
        )}

        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const [filled, outline] = ICONS[route.name] ?? ['help', 'help-outline'];
          const badge = options.tabBarBadge;

          const onPress = () => {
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
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, gap: 2 }}
            >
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
              <Text
                style={{ fontSize: 11, fontFamily: focused ? font.w700 : font.w600, color: focused ? colors.primary : colors.muted }}
                numberOfLines={1}
              >
                {route.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
