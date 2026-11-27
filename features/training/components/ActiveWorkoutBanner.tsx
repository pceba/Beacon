import React, { memo, useCallback, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { ArrowRight } from 'lucide-react-native';
import { PressableScale } from '../../../components/PressableScale';
import { Colors } from '../../../constants/colors';
import { heroShadow, Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { useReduceMotion } from '../../../hooks/useReduceMotion';
import { formatNumber } from '../../../utils/format';
import { useActiveWorkout } from '../hooks/useActiveWorkout';
import { useMinuteTick } from '../hooks/useMinuteTick';
import { openWorkout } from '../navigation';
import { minutesSince } from '../numbers';

const Minutes = memo(({ startedAt }: { startedAt: string }) => {
  const now = useMinuteTick();
  return <Text style={styles.minutes}>{formatNumber(minutesSince(startedAt, now))} min</Text>;
});

const LiveDot = memo(() => {
  const reduce = useReduceMotion();
  const glow = useSharedValue(1);

  useEffect(() => {
    if (reduce) {
      glow.value = 1;
      return;
    }
    glow.value = withRepeat(withSequence(withTiming(0.35, { duration: 900 }), withTiming(1, { duration: 900 })), -1, false);
  }, [glow, reduce]);

  const pulse = useAnimatedStyle(() => ({ opacity: glow.value }));

  return (
    <View style={styles.dotWrap}>
      <Animated.View style={[styles.dotHalo, pulse]} />
      <View style={styles.dot} />
    </View>
  );
});

// Hoy: tarjeta viva «Entreno en curso · 23 min» + «Continuar». Nada si no hay entreno en curso.
export const ActiveWorkoutBanner = memo(() => {
  const workout = useActiveWorkout();
  const id = workout?.id;
  const open = useCallback(() => {
    if (id) openWorkout(id, 'live', true);
  }, [id]);
  if (!workout) return null;

  return (
    <PressableScale accessibilityLabel="Entreno en curso. Continuar" onPress={open} style={styles.card}>
      <LiveDot />
      <View style={styles.copy}>
        <Text numberOfLines={1} style={styles.text}>
          Entreno en curso
        </Text>
        <Text style={styles.sub}>
          <Minutes startedAt={workout.started_at} />
        </Text>
      </View>
      <View style={styles.pill}>
        <Text style={styles.action}>Continuar</Text>
        <ArrowRight color="#FFFFFF" size={14} strokeWidth={2.5} />
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.s16,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    backgroundColor: Colors.heroBg,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    ...heroShadow,
  },
  dotWrap: { width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  dotHalo: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: Colors.workout },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#60A5FA' },
  copy: { flex: 1, minWidth: 0, gap: 1 },
  text: { ...Type.bodyStrong, fontSize: 15, color: Colors.heroText },
  sub: { ...Type.caption, fontSize: 12, color: Colors.heroMuted },
  minutes: { ...tabular },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    backgroundColor: Colors.workout,
  },
  action: { ...Type.caption, fontFamily: 'Outfit_600SemiBold', color: '#FFFFFF' },
});
