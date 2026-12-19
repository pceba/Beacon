import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Check, LucideIcon } from 'lucide-react-native';
import { Colors } from '../../../constants/colors';
import { Motion } from '../../../constants/motion';
import { cardShadow, Radius } from '../../../constants/spacing';
import { Type, Typography, tabular } from '../../../constants/typography';
import { useReduceMotion } from '../../../hooks/useReduceMotion';

export const CellLabel = ({
  name,
  icon: Icon,
  met,
  children,
}: {
  name: string;
  color: string;
  soft: string;
  icon: LucideIcon;
  met?: boolean;
  children?: React.ReactNode;
}) => (
  <View style={cellStyles.metricLabel}>
    <View style={[cellStyles.iconBadge, met ? cellStyles.iconBadgeMet : cellStyles.iconBadgeObsidian]}>
      {met ? <Check color="#FFFFFF" size={13} strokeWidth={2.8} /> : <Icon color="#FFFFFF" size={13} strokeWidth={2.2} />}
    </View>
    <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={cellStyles.metricName}>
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
  cellMet: { backgroundColor: 'rgba(19, 109, 66, 0.035)' },
  cellEdge: { borderRightWidth: 0 },
  cellBottom: { borderBottomWidth: 0 },
  metricLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBadge: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    borderWidth: 1,
  },
  iconBadgeObsidian: {
    backgroundColor: Colors.heroBg,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    ...cardShadow,
  },
  iconBadgeMet: {
    backgroundColor: Colors.success,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  metricName: { ...Type.label, color: Colors.text2, flexShrink: 1 },
  valueBlock: { gap: 2 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'nowrap', gap: 4 },
  valueLine: { minWidth: 0, flexDirection: 'row', alignItems: 'baseline', flexWrap: 'nowrap', gap: 4 },
  figure: { ...tabular, flexShrink: 1, minWidth: 0, fontFamily: Typography.fontBold, fontSize: 27, lineHeight: 32, letterSpacing: -0.9, color: Colors.ink },
  unit: { flexShrink: 0, fontFamily: Typography.fontMedium, fontSize: 13, lineHeight: 18, color: Colors.text3 },
  copy: { gap: 2 },
  stateTitle: { fontFamily: Typography.fontBold, fontSize: 19, lineHeight: 24, letterSpacing: -0.4, color: Colors.ink },
  stateTitleDone: { color: Colors.ink },
  caption: { fontFamily: Typography.fontRegular, fontSize: 12, lineHeight: 16, color: Colors.text3 },
  captionMet: { fontFamily: Typography.fontBold, color: Colors.success },
  pill: {
    marginLeft: 'auto',
    alignSelf: 'center',
    height: 24,
    minWidth: 40,
    paddingHorizontal: 8,
    marginVertical: -4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    flexShrink: 0,
  },
  pillText: { fontFamily: Typography.fontBold, fontSize: 11.5, color: Colors.ink },
  pillWorkout: { backgroundColor: Colors.workoutSoft },
  pillWorkoutText: { color: Colors.workout },
  pillFood: { backgroundColor: Colors.fill },
  pillFoodText: { color: Colors.text2 },
  pillFoodMet: { backgroundColor: Colors.foodSoft },
  pillFoodMetText: { color: Colors.food },
  track: { height: 4, borderRadius: 99, backgroundColor: Colors.track, overflow: 'hidden', marginTop: 'auto' },
  fill: { height: 4, borderRadius: 99 },
});
