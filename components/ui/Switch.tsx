import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Colors } from '../../constants/colors';
import { cardShadow } from '../../constants/spacing';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { selection } from '../../lib/haptics';

type Props = {
  value: boolean;
  onValueChange: (next: boolean) => void;
  label: string;
};

const SPRING = { damping: 18, stiffness: 280 };
const TRAVEL = 20;

export const Switch = ({ value, onValueChange, label }: Props) => {
  const reduce = useReduceMotion();
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.value = reduce ? (value ? 1 : 0) : withSpring(value ? 1 : 0, SPRING);
  }, [progress, reduce, value]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [Colors.border, Colors.food]),
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * TRAVEL }],
  }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      hitSlop={8}
      onPress={() => {
        selection();
        onValueChange(!value);
      }}
    >
      <Animated.View style={[styles.track, trackStyle]}>
        <Animated.View style={[styles.thumb, thumbStyle]} />
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  track: {
    width: 50,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  thumb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.surface,
    ...cardShadow,
  },
});
