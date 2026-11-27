import React, { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { Check, Timer } from 'lucide-react-native';
import { Colors } from '../../../constants/colors';
import { Motion } from '../../../constants/motion';
import { heroShadow, Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { useReduceMotion } from '../../../hooks/useReduceMotion';
import { formatRest } from '../numbers';
import { Rest } from '../hooks/useRestTimer';

type Props = {
  rest: Rest;
  bottom: number;
  onAdjust: (delta: number) => void;
  onSkip: () => void;
};

// Barra flotante de descanso en obsidiana: máxima legibilidad entre series.
export const RestBar = memo(({ rest, bottom, onAdjust, onSkip }: Props) => {
  const reduce = useReduceMotion();
  const [now, setNow] = useState(() => Date.now());
  const running = rest.phase === 'running';
  const endsAt = running ? rest.endsAt : null;

  useEffect(() => {
    if (endsAt == null) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [endsAt]);

  const remaining = running ? Math.max(0, (rest.endsAt - now) / 1000) : 0;
  const progress = running && rest.total > 0 ? Math.min(1, remaining / rest.total) : 0;
  const entering = reduce ? FadeIn.duration(Motion.reduced).reduceMotion(ReduceMotion.Never) : FadeInDown.duration(Motion.enter);

  return (
    <Animated.View entering={entering} exiting={FadeOut.duration(Motion.exit)} style={[styles.bar, { bottom }]}>
      <View style={styles.row}>
        {!running ? (
          <View style={styles.doneRow}>
            <View style={styles.doneIcon}>
              <Check color="#6EE7B7" size={14} strokeWidth={2.6} />
            </View>
            <Text accessibilityLiveRegion="polite" style={styles.doneLabel}>
              Descanso terminado
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.clockWrap}>
              <Timer color="#FF8A5B" size={16} strokeWidth={2.3} />
              <Text accessibilityLabel={`Quedan ${formatRest(remaining)}`} maxFontSizeMultiplier={1.3} style={styles.clock}>
                {formatRest(remaining)}
              </Text>
            </View>
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Quitar 15 segundos"
                onPress={() => onAdjust(-15)}
                style={({ pressed }) => [styles.chip, pressed ? styles.pressed : null]}
              >
                <Text style={styles.chipText}>−15</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Añadir 15 segundos"
                onPress={() => onAdjust(15)}
                style={({ pressed }) => [styles.chip, pressed ? styles.pressed : null]}
              >
                <Text style={styles.chipText}>+15</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Saltar descanso"
                onPress={onSkip}
                style={({ pressed }) => [styles.skipBtn, pressed ? styles.pressed : null]}
              >
                <Text style={styles.skip}>Saltar</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    height: 60,
    borderRadius: 18,
    backgroundColor: Colors.heroBg,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    overflow: 'hidden',
    justifyContent: 'center',
    ...heroShadow,
  },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: Spacing.sm },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  doneIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(16, 185, 129, 0.18)', alignItems: 'center', justifyContent: 'center' },
  doneLabel: { ...Type.bodyStrong, fontSize: 15, color: '#A7F3D0' },
  clockWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  clock: { ...Type.headline, fontSize: 20, lineHeight: 24, ...tabular, color: Colors.heroText },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chip: {
    minWidth: 42,
    height: 34,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  chipText: { ...Type.caption, fontSize: 12.5, ...tabular, color: Colors.heroText, fontFamily: 'Outfit_600SemiBold' },
  skipBtn: {
    height: 34,
    borderRadius: Radius.pill,
    backgroundColor: Colors.workout,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  skip: { ...Type.caption, fontSize: 12.5, color: '#FFFFFF', fontFamily: 'Outfit_600SemiBold' },
  pressed: { opacity: 0.74, transform: [{ scale: 0.95 }] },
  track: { height: 3, backgroundColor: 'rgba(255,255,255,0.10)' },
  fill: { height: 3, backgroundColor: '#4C73FF' },
});
