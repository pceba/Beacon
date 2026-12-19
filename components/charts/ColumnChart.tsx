import React, { memo, useEffect, useId, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { Colors } from '../../constants/colors';
import { heroShadow } from '../../constants/spacing';
import { tabular } from '../../constants/typography';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { selection } from '../../lib/haptics';
import { formatFlexible } from '../../utils/format';
import { useChartWidth } from './useChartWidth';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export type ChartBar = {
  value: number;
  label: string;
  bold?: boolean;
  tooltip: string;
  accessibilityLabel: string;
};

type Props = {
  bars: ChartBar[];
  color: string;
  goal?: number;
  goalLabel?: string;
  animateKey: string;
  belowColor?: string;
  selectedColor?: string;
  hideTooltip?: boolean;
  onSelect?: (bar: ChartBar | null, index: number | null) => void;
};

const HEIGHT = 180;
const GUTTER = 34;
const TOP = 12;
const BASE = 142;

const niceMax = (value: number) => {
  const raw = Math.max(value, 1);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return nice * pow;
};

const tickLabel = (value: number) => (Number.isInteger(value) ? String(value) : formatFlexible(value, 1));

const BarShape = memo(({
  x0,
  x1,
  top,
  fill,
  opacity = 1,
  delay,
  animateKey,
  reduce,
}: {
  x0: number;
  x1: number;
  top: number;
  fill: string;
  opacity?: number;
  delay: number;
  animateKey: string;
  reduce: boolean;
}) => {
  const progress = useSharedValue(reduce ? 1 : 0);

  useEffect(() => {
    if (reduce) {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    progress.value = withDelay(delay, withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) }));
  }, [animateKey, delay, progress, reduce]);

  const animatedProps = useAnimatedProps(() => {
    const y = BASE - (BASE - top) * progress.value;
    const rise = Math.max(0, BASE - y);
    const width = Math.max(0, x1 - x0);
    const radius = Math.min(6, rise / 2, width / 2);
    if (rise < 0.5 || width < 0.5) return { d: `M${x0} ${BASE} L${x1} ${BASE} Z` };
    return {
      d: `M${x0} ${BASE} L${x0} ${y + radius} Q${x0} ${y} ${x0 + radius} ${y} L${x1 - radius} ${y} Q${x1} ${y} ${x1} ${y + radius} L${x1} ${BASE} Z`,
    };
  });

  return <AnimatedPath animatedProps={animatedProps} fill={fill} fillOpacity={opacity} />;
});

export const ColumnChart = memo(({
  bars,
  color,
  goal,
  goalLabel,
  animateKey,
  belowColor = '#B8C6F5',
  selectedColor = '#1631A3',
  hideTooltip = false,
  onSelect,
}: Props) => {
  const { width, onLayout } = useChartWidth();
  const rawId = useId();
  const gradId = `col-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const reduce = useReduceMotion();
  const [selected, setSelected] = useState<number | null>(null);
  const fade = useSharedValue(1);

  useEffect(() => {
    setSelected(null);
    onSelect?.(null, null);
    if (!reduce) {
      fade.value = 1;
      return;
    }
    fade.value = 0;
    fade.value = withTiming(1, { duration: 120 });
  }, [animateKey, fade, onSelect, reduce]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const peak = Math.max(goal ?? 0, ...bars.map((bar) => bar.value), 1);
  const max = niceMax(peak);
  const plot = Math.max(width - GUTTER, 1);
  const slot = plot / Math.max(bars.length, 1);
  const yOf = (value: number) => BASE - (value / max) * (BASE - TOP);
  const ticks = [0, max / 2, max];
  const goalY = goal != null ? yOf(goal) : null;

  const choose = (index: number) => {
    const bar = bars[index];
    if (!bar) return;
    selection();
    const next = selected === index ? null : index;
    setSelected(next);
    onSelect?.(next != null ? bar : null, next);
  };

  const clear = () => {
    if (selected == null) return;
    setSelected(null);
    onSelect?.(null, null);
  };

  return (
    <View onLayout={onLayout} style={styles.wrap}>
      {width > 0 ? (
        <Animated.View style={fadeStyle}>
          <Svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`}>
            <Defs>
              <LinearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor={color} stopOpacity={1} />
                <Stop offset="100%" stopColor={color} stopOpacity={0.68} />
              </LinearGradient>
            </Defs>
            {selected != null && bars[selected] ? (
              <Rect
                x={slot * selected + Math.max(1, slot * 0.08)}
                y={TOP - 4}
                width={Math.max(4, slot * 0.84)}
                height={BASE - TOP + 8}
                rx={8}
                fill={color}
                fillOpacity={0.08}
              />
            ) : null}
            {ticks.map((tick) => {
              const y = yOf(tick);
              if (goalY != null && Math.abs(y - goalY) < 12 && tick !== 0) return null;
              return (
                <React.Fragment key={tick}>
                  <Line x1={0} x2={plot} y1={y} y2={y} stroke={Colors.line} strokeDasharray={tick === 0 ? undefined : '3 4'} strokeWidth={1} />
                  <SvgText x={width - 2} y={y + 4} textAnchor="end" fontSize={11} fill={Colors.text4} fontFamily="Inter_400Regular">
                    {tickLabel(tick)}
                  </SvgText>
                </React.Fragment>
              );
            })}
            {goalY != null && goalLabel ? (
              <>
                <Line x1={0} x2={plot} y1={goalY} y2={goalY} stroke={color} strokeDasharray="4 4" strokeOpacity={0.55} strokeWidth={1.2} />
                <SvgText x={width - 2} y={goalY + 4} textAnchor="end" fontSize={11} fontWeight="600" fill={color} fontFamily="Inter_600SemiBold">
                  {goalLabel}
                </SvgText>
              </>
            ) : null}
            {bars.map((bar, index) => {
              if (bar.value <= 0) return null;
              const barWidth = Math.min(24, slot * 0.62);
              const cx = slot * index + slot / 2;
              const isSelected = selected === index;
              const fill = isSelected ? selectedColor : goal != null && bar.value < goal ? belowColor : `url(#${gradId})`;
              const opacity = selected != null && !isSelected ? 0.36 : 1;
              return (
                <BarShape
                  key={`${animateKey}-${index}`}
                  x0={cx - barWidth / 2}
                  x1={cx + barWidth / 2}
                  top={yOf(bar.value)}
                  fill={fill}
                  opacity={opacity}
                  delay={index * 20}
                  animateKey={animateKey}
                  reduce={reduce}
                />
              );
            })}
            {bars.map((bar, index) => {
              if (!bar.label) return null;
              const cx = slot * index + slot / 2;
              const isSelected = selected === index;
              return (
                <SvgText
                  key={`label-${index}`}
                  x={cx}
                  y={172}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight="600"
                  fill={isSelected ? color : bar.bold ? Colors.ink : Colors.text3}
                  fontFamily="Inter_600SemiBold"
                >
                  {bar.label}
                </SvgText>
              );
            })}
          </Svg>
          <Pressable accessibilityLabel="Cerrar detalle" style={styles.dismiss} onPress={clear} />
          {bars.map((bar, index) => (
            <Pressable
              key={`hit-${index}`}
              accessibilityRole="button"
              accessibilityLabel={bar.accessibilityLabel}
              accessibilityState={{ selected: selected === index }}
              onPress={() => choose(index)}
              style={[styles.hit, { left: slot * index, width: slot, height: HEIGHT }]}
            />
          ))}
          {!hideTooltip && selected != null && bars[selected] ? (
            <View
              pointerEvents="none"
              style={[
                styles.tip,
                {
                  left: Math.max(4, Math.min(slot * selected + slot / 2 - 74, width - 156)),
                  top: Math.max(0, yOf(bars[selected].value) - 34),
                },
              ]}
            >
              <Text numberOfLines={1} style={styles.tipText}>
                {bars[selected].tooltip}
              </Text>
            </View>
          ) : null}
        </Animated.View>
      ) : (
        <View style={{ height: HEIGHT }} />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { minHeight: HEIGHT },
  dismiss: { ...StyleSheet.absoluteFillObject },
  hit: { position: 'absolute', top: 0 },
  tip: {
    position: 'absolute',
    minWidth: 72,
    maxWidth: 168,
    height: 28,
    borderRadius: 10,
    backgroundColor: Colors.heroBg,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    ...heroShadow,
  },
  tipText: { ...tabular, color: Colors.heroText, fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});
