import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '../../constants/colors';
import { Motion } from '../../constants/motion';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { light, medium } from '../../lib/haptics';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const CHECK = 24;

type Props = {
  done: boolean;
  label: string;
  onPress: () => void;
};

export const CheckBox = ({ done, label, onPress }: Props) => {
  const reduce = useReduceMotion();
  const prevDone = useRef(done);
  const fill = useSharedValue(done ? 1 : 0);
  const scale = useSharedValue(1);

  useEffect(() => {
    const justCompleted = !prevDone.current && done;
    prevDone.current = done;
    if (reduce) {
      fill.value = done ? 1 : 0;
      scale.value = 1;
      return;
    }
    fill.value = withSpring(done ? 1 : 0, Motion.spring);
    if (justCompleted) {
      scale.value = withSequence(withSpring(1.12, Motion.springPop), withSpring(1, Motion.spring));
    }
  }, [done, fill, reduce, scale]);

  const boxStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const fillStyle = useAnimatedStyle(() => ({
    opacity: fill.value,
    transform: [{ scale: 0.78 + fill.value * 0.22 }],
  }));
  const checkProps = useAnimatedProps(() => ({
    strokeDashoffset: CHECK * (1 - fill.value),
  }));

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: done }}
      hitSlop={11}
      onPressIn={() => {
        if (!reduce) scale.value = withSpring(0.88, Motion.springSnappy);
      }}
      onPressOut={() => {
        if (!reduce) scale.value = withSpring(1, Motion.spring);
      }}
      onPress={() => {
        if (done) light();
        else medium();
        onPress();
      }}
    >
      <Animated.View style={[styles.box, done ? styles.boxBorderOn : null, boxStyle]}>
        <Animated.View style={[styles.fill, fillStyle]}>
          <Svg width={14} height={14} viewBox="0 0 24 24">
            <AnimatedPath
              d="M20 6 9 17l-5-5"
              stroke={Colors.surface}
              strokeWidth={2.8}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={CHECK}
              animatedProps={checkProps}
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  box: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: Colors.text4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  boxBorderOn: { borderColor: Colors.ink },
  fill: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
