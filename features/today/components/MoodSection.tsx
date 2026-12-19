import React, { memo, useCallback, useEffect, useId, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Card } from '../../../components/ui/Card';
import { MoodFace } from '../../../components/ui/MoodFace';
import { Colors } from '../../../constants/colors';
import { Motion } from '../../../constants/motion';
import { cardShadow, Radius } from '../../../constants/spacing';
import { Typography } from '../../../constants/typography';
import { useReduceMotion } from '../../../hooks/useReduceMotion';
import { MOODS } from '../../../utils/mood';
import { Entrance } from '../hooks/useEntrance';
import { sectionStyles } from './sectionStyles';

const MOOD_AURAS = ['#EF4444', '#F59E0B', '#94A3B8', '#60A5FA', '#34D399'] as const;

type Props = { mood: number | null; enter: Entrance['enter']; onChange: (score: number) => void };

export const MoodSection = memo(({ mood, enter, onChange }: Props) => (
  <>
    <Animated.View entering={enter(6)}>
      <Text style={sectionStyles.title}>¿Cómo estás hoy?</Text>
    </Animated.View>
    <Card style={styles.card}>
      <View style={styles.moods}>
        {MOODS.map(({ score, label }, index) => (
          <MoodButton key={score} score={score} label={label} index={index} selected={mood === score} onChange={onChange} />
        ))}
      </View>
    </Card>
  </>
));

type ButtonProps = { score: number; label: string; index: number; selected: boolean; onChange: (score: number) => void };

const MoodButton = memo(({ score, label, index, selected, onChange }: ButtonProps) => {
  const reduce = useReduceMotion();
  const rawId = useId();
  const gradId = `ma-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const aura = MOOD_AURAS[index] ?? '#94A3B8';
  const prevSelected = useRef(selected);
  const scale = useSharedValue(1);
  const press = useCallback(() => onChange(score), [onChange, score]);

  useEffect(() => {
    const justSelected = !prevSelected.current && selected;
    prevSelected.current = selected;
    if (justSelected && !reduce) {
      scale.value = withSequence(withSpring(1.07, Motion.springPop), withSpring(1, Motion.spring));
    }
  }, [reduce, scale, selected]);

  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPressIn={() => {
        if (!reduce) scale.value = withSpring(0.93, Motion.springSnappy);
      }}
      onPressOut={() => {
        if (!reduce) scale.value = withSpring(1, Motion.spring);
      }}
      onPress={press}
      style={styles.moodSlot}
    >
      <Animated.View
        style={[
          styles.mood,
          selected ? [styles.moodOn, { borderColor: `${aura}88` }] : null,
          animStyle,
        ]}
      >
        {selected ? (
          <View pointerEvents="none" style={styles.auraHost}>
            <Svg width="100%" height="100%" viewBox="0 0 80 80" preserveAspectRatio="none">
              <Defs>
                <RadialGradient id={gradId} cx="50%" cy="6%" r="78%">
                  <Stop offset="0%" stopColor={aura} stopOpacity={0.38} />
                  <Stop offset="100%" stopColor={Colors.heroBg} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width="80" height="80" fill={`url(#${gradId})`} />
            </Svg>
          </View>
        ) : null}
        <MoodFace index={index} color={selected ? Colors.surface : Colors.text2} size={24} />
        <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.moodLabel, selected ? styles.moodLabelOn : null]}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { padding: 12 },
  moods: { flexDirection: 'row', gap: 6 },
  moodSlot: { flex: 1 },
  mood: {
    minHeight: 74,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    overflow: 'hidden',
  },
  moodOn: {
    backgroundColor: Colors.heroBg,
    ...cardShadow,
  },
  auraHost: { ...StyleSheet.absoluteFillObject },
  moodLabel: { fontFamily: Typography.fontBold, fontSize: 11, color: Colors.text2, textAlign: 'center' },
  moodLabelOn: { color: Colors.surface },
});
