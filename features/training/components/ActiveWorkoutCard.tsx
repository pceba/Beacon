import React, { memo, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { ArrowRight } from 'lucide-react-native';
import { HeroCard } from '../../../components/ui/HeroCard';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { useReduceMotion } from '../../../hooks/useReduceMotion';
import { Workout } from '../../../types/database';
import { formatNumber } from '../../../utils/format';
import { useMinuteTick } from '../hooks/useMinuteTick';
import { minutesSince } from '../numbers';

type Props = { workout: Workout; onContinue: () => void; onDiscard: () => void };

// Empezar con un entreno en curso: tarjeta obsidiana viva con «Continuar» y «Descartar».
export const ActiveWorkoutCard = memo(({ workout, onContinue, onDiscard }: Props) => {
  const now = useMinuteTick();
  const minutes = minutesSince(workout.started_at, now);
  const reduce = useReduceMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduce) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(withSequence(withTiming(0.35, { duration: 850 }), withTiming(1, { duration: 850 })), -1, false);
  }, [pulse, reduce]);

  const dotStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <HeroCard accent="#4C73FF" accentOpacity={0.28} style={styles.card}>
      <View style={styles.badge}>
        <Animated.View style={[styles.dot, dotStyle]} />
        <Text style={styles.badgeText}>Entreno en curso · {formatNumber(minutes)} min</Text>
      </View>
      <Text numberOfLines={1} style={styles.title}>
        {workout.name}
      </Text>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continuar entreno"
          onPress={onContinue}
          style={({ pressed }) => [styles.primary, pressed ? styles.pressed : null]}
        >
          <Text style={styles.primaryText}>Continuar</Text>
          <ArrowRight color={Colors.heroBg} size={16} strokeWidth={2.5} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Descartar entreno en curso"
          onPress={onDiscard}
          style={({ pressed }) => [styles.discard, pressed ? styles.pressed : null]}
        >
          <Text style={styles.discardText}>Descartar</Text>
        </Pressable>
      </View>
    </HeroCard>
  );
});

const styles = StyleSheet.create({
  card: { padding: 18, gap: 12 },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(76, 115, 255, 0.20)',
    borderWidth: 1,
    borderColor: 'rgba(147, 180, 255, 0.34)',
  },
  dot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#60A5FA' },
  badgeText: { ...Type.caption, ...tabular, fontSize: 12, color: '#DBEAFE', fontFamily: 'Outfit_600SemiBold' },
  title: { ...Type.headline, fontSize: 24, lineHeight: 29, letterSpacing: -0.5, color: Colors.heroText },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: 4 },
  primary: {
    flex: 1,
    minHeight: 48,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryText: { ...Type.bodyStrong, fontSize: 15, color: Colors.heroBg },
  discard: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardText: { ...Type.bodyStrong, fontSize: 14, color: '#FCA5A5' },
  pressed: { opacity: 0.76, transform: [{ scale: 0.97 }] },
});
