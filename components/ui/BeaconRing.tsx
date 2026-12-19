import React, { memo, useEffect, useId, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Check } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { tabular } from '../../constants/typography';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { formatNumber } from '../../utils/format';

type Props = {
  done: number;
  total: number;
  size?: number;
  // Permite reutilizar el anillo en Datos con un porcentaje (p. ej. "86%").
  centerLabel?: string;
  segments?: number;
  accentFrom?: string;
  accentTo?: string;
};

// Anillo vivo de Beacon: traduce el progreso real a la geometría del logotipo.
export const BeaconRing = memo(
  ({ done, total, size = 76, centerLabel, segments, accentFrom = '#FFFFFF', accentTo = '#A9BEFF' }: Props) => {
    const rawId = useId();
    const cleanId = rawId.replace(/[^a-zA-Z0-9]/g, '');
    const activeGrad = `brA-${cleanId}`;
    const doneGrad = `brD-${cleanId}`;
    const count = Math.max(4, Math.min(12, segments ?? (total || 7)));
    const ratio = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0;
    const lit = Math.min(count, Math.round(ratio * count));
    const complete = !centerLabel && total > 0 && done >= total;

    const arcs = useMemo(() => {
      const c = 50;
      const r = 38;
      const gap = count >= 9 ? 0.24 : 0.32;
      return Array.from({ length: count }, (_, index) => {
        const a0 = -Math.PI / 2 + (index * 2 * Math.PI) / count + gap / 2;
        const a1 = -Math.PI / 2 + ((index + 1) * 2 * Math.PI) / count - gap / 2;
        const x0 = (c + r * Math.cos(a0)).toFixed(2);
        const y0 = (c + r * Math.sin(a0)).toFixed(2);
        const x1 = (c + r * Math.cos(a1)).toFixed(2);
        const y1 = (c + r * Math.sin(a1)).toFixed(2);
        return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
      });
    }, [count]);

    const strokeUrl = complete ? `url(#${doneGrad})` : `url(#${activeGrad})`;
    const haloColor = complete ? '#34D399' : accentTo;
    const reduce = useReduceMotion();
    const prevDone = useRef(done);
    const pulseScale = useSharedValue(0.94);
    const pulseOpacity = useSharedValue(0);

    useEffect(() => {
      const increased = done > prevDone.current;
      prevDone.current = done;
      if (!increased || reduce || centerLabel) return;
      pulseScale.value = 0.94;
      pulseOpacity.value = 0.5;
      pulseScale.value = withTiming(1.18, { duration: 480, easing: Easing.out(Easing.cubic) });
      pulseOpacity.value = withTiming(0, { duration: 480, easing: Easing.out(Easing.cubic) });
    }, [centerLabel, done, pulseOpacity, pulseScale, reduce]);

    const pulseStyle = useAnimatedStyle(() => ({
      opacity: pulseOpacity.value,
      transform: [{ scale: pulseScale.value }],
    }));

    return (
      <View
        style={[styles.wrap, { width: size, height: size }]}
        accessible
        accessibilityLabel={centerLabel ?? `${formatNumber(done)} de ${formatNumber(total)} hechos hoy`}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pulseRing,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: complete ? '#6EE7B7' : Colors.accentHero,
            },
            pulseStyle,
          ]}
        />
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id={activeGrad} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={accentFrom} />
              <Stop offset="100%" stopColor={accentTo} />
            </LinearGradient>
            <LinearGradient id={doneGrad} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#6EE7B7" />
              <Stop offset="100%" stopColor="#10B981" />
            </LinearGradient>
          </Defs>
          {arcs.map((d, index) => {
            const isLit = index < lit;
            return (
              <React.Fragment key={index}>
                {isLit ? (
                  <Path
                    d={d}
                    fill="none"
                    stroke={haloColor}
                    strokeOpacity={0.22}
                    strokeWidth={13}
                    strokeLinecap="round"
                  />
                ) : null}
                <Path
                  d={d}
                  fill="none"
                  stroke={isLit ? strokeUrl : '#FFFFFF'}
                  strokeOpacity={isLit ? 1 : 0.14}
                  strokeWidth={7.5}
                  strokeLinecap="round"
                />
              </React.Fragment>
            );
          })}
        </Svg>
        <View pointerEvents="none" style={styles.center}>
          {centerLabel ? (
            <Text style={styles.custom}>{centerLabel}</Text>
          ) : complete ? (
            <Check color="#6EE7B7" size={22} strokeWidth={2.8} />
          ) : (
            <View style={styles.ratio}>
              <Text style={styles.done}>{formatNumber(done)}</Text>
              <Text style={styles.total}>/{formatNumber(total)}</Text>
            </View>
          )}
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  pulseRing: { position: 'absolute', borderWidth: 2 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  ratio: { flexDirection: 'row', alignItems: 'baseline' },
  done: { ...tabular, fontFamily: 'Inter_600SemiBold', fontSize: 20, lineHeight: 22, color: '#FFFFFF', letterSpacing: -0.4 },
  total: { ...tabular, fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 16, color: 'rgba(255,255,255,0.48)' },
  custom: { ...tabular, fontFamily: 'Inter_600SemiBold', fontSize: 15, lineHeight: 18, color: '#FFFFFF', letterSpacing: -0.3 },
});
