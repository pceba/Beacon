import React, { memo, useId } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Colors } from '../../constants/colors';
import { heroShadow } from '../../constants/spacing';

type Props = {
  children: React.ReactNode;
  accent?: string;
  accentOpacity?: number;
  style?: StyleProp<ViewStyle>;
};

const HeroGlow = memo(({ accent, accentOpacity }: { accent: string; accentOpacity: number }) => {
  const rawId = useId();
  const gradId = `hero-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View pointerEvents="none" style={styles.glow}>
      <Svg width="100%" height="100%" viewBox="0 0 320 220" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={gradId} cx="88%" cy="14%" r="70%">
            <Stop offset="0%" stopColor={accent} stopOpacity={accentOpacity} />
            <Stop offset="55%" stopColor={accent} stopOpacity={accentOpacity * 0.24} />
            <Stop offset="100%" stopColor={Colors.heroBg} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="320" height="220" fill={`url(#${gradId})`} />
      </Svg>
    </View>
  );
});

// Tarjeta arquitectónica en obsidiana con aura radial sutil: pieza central de cabecera en Beacon.
export const HeroCard = ({ children, accent = '#4C73FF', accentOpacity = 0.24, style }: Props) => (
  <View style={[styles.card, style]}>
    <HeroGlow accent={accent} accentOpacity={accentOpacity} />
    {children}
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.heroBg,
    borderRadius: 26,
    padding: 20,
    gap: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    ...heroShadow,
  },
  glow: { ...StyleSheet.absoluteFillObject },
});
