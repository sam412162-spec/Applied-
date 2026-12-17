import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme';

/**
 * The app's "A" mark: a single monoline stroke so it reads cleanly at any
 * size, on a soft diagonal gradient rather than a flat fill.
 */
export default function BrandMark({ size = 36 }: { size?: number }) {
  const radius = Math.round(size * 0.3);
  const stroke = Math.max(2, Math.round(size * 0.1));

  return (
    <View
      style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <LinearGradient
        colors={[colors.primary, colors.primaryDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        <Svg width={size * 0.52} height={size * 0.52} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 20 L11 4 a1.1 1.1 0 0 1 2 0 L20 20 M7.6 13.5 H16.4"
            stroke="#fff"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </LinearGradient>
    </View>
  );
}
