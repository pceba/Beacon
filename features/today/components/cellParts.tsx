import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { LucideIcon } from 'lucide-react-native';
import { Colors } from '../../../constants/colors';
import { Motion } from '../../../constants/motion';
import { cardShadow, Radius } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { useReduceMotion } from '../../../hooks/useReduceMotion';

export const CellLabel = ({
  name,
  color,
  soft,
  icon: Icon,
  children,
}: {
  name: string;
  color: string;
  soft: string;
  icon: LucideIcon;
  children?: React.ReactNode;
}) => (
  <View style={cellStyles.metricLabel}>
    <View style={[cellStyles.iconBadge, { backgroundColor: soft }]}>
      <Icon color={color} size={13} strokeWidth={2.3} />
    </View>
    <Text numberOfLines={1} style={cellStyles.metricName}>
      {name}
    </Text>
    {children}
  </View>
);

export const Track = ({ percent, color, trackColor }: { percent: number; color: string; trackColor?: string }) => {
  const reduce = useReduceMotion();
  const clamped = Math.max(0, Math.min(100, percent));
  const progress = useSharedValue(clamped);

  useEffect(() => {
    progress.value = reduce ? clamped : withSpring(clamped, Motion.springBar);
  }, [clamped, progress, reduce]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.value}%`,
  }));

  return (
    <View style={[cellStyles.track, trackColor ? { backgroundColor: trackColor } : null]}>
      <Animated.View style={[cellStyles.fill, { backgroundColor: color }, fillStyle]} />
    </View>
  );
};

export const cellStyles = StyleSheet.create({
  board: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.hairline,
    ...cardShadow,
  },
  cell: {
    width: '50%',
    padding: 16,
    gap: 10,
    minHeight: 128,
    justifyContent: 'flex-start',
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.line,
  },
  cellPressed: { backgroundColor: Colors.fill },
  cellEdge: { borderRightWidth: 0 },
  cellBottom: { borderBottomWidth: 0 },
  metricLabel: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  iconBadge: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  metricName: { ...Type.label, color: Colors.text2, flexShrink: 1 },
  valueBlock: { gap: 2 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'nowrap', gap: 4 },
  valueLine: { minWidth: 0, flexDirection: 'row', alignItems: 'baseline', flexWrap: 'nowrap', gap: 4 },
  figure: { ...tabular, flexShrink: 1, minWidth: 0, fontFamily: 'Outfit_600SemiBold', fontSize: 28, lineHeight: 32, letterSpacing: -0.8, color: Colors.ink },
  unit: { flexShrink: 0, fontFamily: 'Outfit_500Medium', fontSize: 13, lineHeight: 18, color: Colors.text3 },
  copy: { gap: 2 },
  stateTitle: { fontFamily: 'Outfit_600SemiBold', fontSize: 19, lineHeight: 24, letterSpacing: -0.3, color: Colors.ink },
  stateTitleDone: { color: Colors.workout },
  caption: { fontFamily: 'Outfit_400Regular', fontSize: 12, lineHeight: 16, color: Colors.text3 },
  captionMet: { fontFamily: 'Outfit_600SemiBold', color: Colors.success },
  pill: {
    marginLeft: 'auto',
    alignSelf: 'center',
    height: 24,
    minWidth: 40,
    paddingHorizontal: 8,
    marginVertical: -4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.waterSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    flexShrink: 0,
  },
  pillText: { fontFamily: 'Outfit_600SemiBold', fontSize: 12, color: Colors.water },
  pillWorkout: { backgroundColor: Colors.workoutSoft },
  pillWorkoutText: { color: Colors.workout },
  pillFood: { backgroundColor: Colors.fill },
  pillFoodText: { color: Colors.text2 },
  pillFoodMet: { backgroundColor: Colors.foodSoft },
  pillFoodMetText: { color: Colors.food },
  track: { height: 4, borderRadius: 99, backgroundColor: Colors.track, overflow: 'hidden', marginTop: 'auto' },
  fill: { height: 4, borderRadius: 99 },
});
