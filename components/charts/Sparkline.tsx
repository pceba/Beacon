import React, { memo, useId, useMemo } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useChartWidth } from './useChartWidth';

type Props = {
  values: Array<number | null>;
  color: string;
  style?: StyleProp<ViewStyle>;
};

const HEIGHT = 32;

const smoothLine = (pts: Array<{ x: number; y: number }>) => {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${cp1x.toFixed(1)} ${cp1y.toFixed(1)} ${cp2x.toFixed(1)} ${cp2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
};

export const Sparkline = memo(({ values, color, style }: Props) => {
  const { width, onLayout } = useChartWidth();
  const rawId = useId();
  const gradId = `spark-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;

  const { path, area, last } = useMemo(() => {
    const points = values
      .map((value, index) => (value == null || !Number.isFinite(value) ? null : { index, value }))
      .filter((point): point is { index: number; value: number } => point != null);
    if (width <= 0 || points.length <= 1) return { path: '', area: '', last: null };
    const min = Math.min(...points.map((point) => point.value));
    const max = Math.max(...points.map((point) => point.value));
    const span = max - min || 1;
    const padX = 6;
    const padY = 6;
    const usable = Math.max(width - padX * 2, 1);
    const steps = Math.max(values.length - 1, 1);
    const plotted = points.map((point) => ({
      x: padX + (point.index / steps) * usable,
      y: HEIGHT - padY - ((point.value - min) / span) * (HEIGHT - padY * 2),
    }));
    const curve = smoothLine(plotted);
    const first = plotted[0];
    const end = plotted[plotted.length - 1];
    return {
      path: curve,
      area: `${curve} L${end.x.toFixed(1)} ${HEIGHT} L${first.x.toFixed(1)} ${HEIGHT} Z`,
      last: end,
    };
  }, [values, width]);

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onLayout={onLayout} style={[{ height: HEIGHT }, style]}>
      {width > 0 && path && last ? (
        <Svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`}>
          <Defs>
            <LinearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={color} stopOpacity={0.2} />
              <Stop offset="100%" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={area} fill={`url(#${gradId})`} />
          <Path d={path} fill="none" stroke={color} strokeOpacity={0.78} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={last.x} cy={last.y} r={6} fill={color} fillOpacity={0.18} />
          <Circle cx={last.x} cy={last.y} r={3.2} fill={color} stroke="#FFFFFF" strokeWidth={1.8} />
        </Svg>
      ) : null}
    </View>
  );
});
