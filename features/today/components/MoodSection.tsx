import React, { memo, useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { Card } from '../../../components/ui/Card';
import { MoodFace } from '../../../components/ui/MoodFace';
import { Colors } from '../../../constants/colors';
import { Motion } from '../../../constants/motion';
import { cardShadow, Radius } from '../../../constants/spacing';
import { useReduceMotion } from '../../../hooks/useReduceMotion';
import { MOODS } from '../../../utils/mood';
import { Entrance } from '../hooks/useEntrance';
import { sectionStyles } from './sectionStyles';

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
      <Animated.View style={[styles.mood, selected ? styles.moodOn : null, animStyle]}>
        <MoodFace index={index} color={selected ? Colors.surface : Colors.text2} size={26} />
        <Text style={[styles.moodLabel, selected ? styles.moodLabelOn : null]}>{label}</Text>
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
  },
  moodOn: {
    backgroundColor: Colors.heroBg,
    borderColor: Colors.heroBg,
    ...cardShadow,
  },
  moodLabel: { fontFamily: 'Outfit_600SemiBold', fontSize: 11, color: Colors.text2, textAlign: 'center' },
  moodLabelOn: { color: Colors.surface },
});
