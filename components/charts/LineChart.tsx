import React, { memo, useEffect, useId, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { Colors } from '../../constants/colors';
import { heroShadow } from '../../constants/spacing';
import { tabular } from '../../constants/typography';
import { selection } from '../../lib/haptics';
import { useChartWidth } from './useChartWidth';

export type ChartPoint = {
  value: number;
  tooltip: string;
  accessibilityLabel: string;
};

type Props = {
  points: ChartPoint[];
  startLabel: string;
  endLabel: string;
  markIndex?: number | null;
  markLabel?: string;
  color?: string;
  hideTooltip?: boolean;
  onSelect?: (point: ChartPoint | null, index: number | null) => void;
};

const HEIGHT = 152;
const GUTTER = 34;
const TOP = 18;
const BASE = 112;
const PAD = 10;

const bounds = (values: number[]) => {
  const lo = Math.floor(Math.min(...values));
  const hi = Math.ceil(Math.max(...values));
  if (hi === lo) return { min: lo - 1, max: lo + 1 };
  return { min: lo, max: hi };
};

const smoothCurve = (pts: Array<{ x: number; y: number }>) => {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(TOP - 4, Math.min(BASE, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.max(TOP - 4, Math.min(BASE, p2.y - (p3.y - p1.y) / 6));
    d += ` C${cp1x.toFixed(1)} ${cp1y.toFixed(1)} ${cp2x.toFixed(1)} ${cp2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
};

export const LineChart = memo(({
  points,
  startLabel,
  endLabel,
  markIndex = null,
  markLabel,
  color = Colors.ink,
  hideTooltip = false,
  onSelect,
}: Props) => {
  const { width, onLayout } = useChartWidth();
  const rawId = useId();
  const gradId = `line-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    setSelected(null);
    onSelect?.(null, null);
  }, [endLabel, onSelect, points.length, startLabel]);

  const { plotRight, yOf, plotted, line, area, ticks } = useMemo(() => {
    const values = points.map((point) => point.value);
    const { min, max } = values.length ? bounds(values) : { min: 0, max: 1 };
    const right = Math.max(width - GUTTER, PAD + 8);
    const yFn = (value: number) => TOP + ((max - value) / Math.max(max - min, 1)) * (BASE - TOP);
    const inner = Math.max(right - PAD - 16, 1);
    const xFn = (index: number) => (points.length <= 1 ? PAD + 8 : PAD + 8 + (index / (points.length - 1)) * inner);
    const pts = points.map((point, index) => ({ ...point, x: xFn(index), y: yFn(point.value) }));
    const curve = smoothCurve(pts);
    const fillArea = curve ? `${curve} L${pts[pts.length - 1].x.toFixed(1)} ${BASE} L${pts[0].x.toFixed(1)} ${BASE} Z` : '';
    const yTicks = max - min <= 4 ? Array.from({ length: max - min + 1 }, (_, index) => min + index) : [min, Math.round((min + max) / 2), max];
    return { plotRight: right, yOf: yFn, plotted: pts, line: curve, area: fillArea, ticks: yTicks };
  }, [points, width]);

  const choose = (index: number) => {
    const point = points[index];
    if (!point) return;
    selection();
    const next = selected === index ? null : index;
    setSelected(next);
    onSelect?.(next != null ? point : null, next);
  };

  const clear = () => {
    if (selected == null) return;
    setSelected(null);
    onSelect?.(null, null);
  };

  const selectedPoint = selected != null ? plotted[selected] ?? null : null;

  return (
    <View onLayout={onLayout} style={styles.wrap}>
      {width > 0 && plotted.length > 0 ? (
        <>
          <Svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`}>
            <Defs>
              <LinearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor={color} stopOpacity={0.18} />
                <Stop offset="100%" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {ticks.map((tick) => (
              <React.Fragment key={tick}>
                <Line x1={0} x2={plotRight} y1={yOf(tick)} y2={yOf(tick)} stroke={Colors.line} strokeDasharray="3 4" strokeWidth={1} />
                <SvgText x={width - 2} y={yOf(tick) + 4} textAnchor="end" fontSize={11} fill={Colors.text4} fontFamily="Inter_400Regular">
                  {String(tick)}
                </SvgText>
              </React.Fragment>
            ))}
            <Path d={area} fill={`url(#${gradId})`} />
            {selectedPoint ? (
              <Line
                x1={selectedPoint.x}
                x2={selectedPoint.x}
                y1={TOP - 4}
                y2={BASE}
                stroke={color}
                strokeOpacity={0.35}
                strokeDasharray="3 3"
                strokeWidth={1.2}
              />
            ) : null}
            <Path d={line} fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
            {plotted.map((point, index) => {
              if (index === markIndex && selected !== index) return null;
              const last = index === plotted.length - 1;
              const isSel = selected === index;
              const emphasized = isSel || (selected == null && last);
              return (
                <React.Fragment key={index}>
                  {emphasized ? <Circle cx={point.x} cy={point.y} r={isSel ? 11 : 9} fill={color} fillOpacity={isSel ? 0.2 : 0.14} /> : null}
                  <Circle
                    cx={point.x}
                    cy={point.y}
                    r={isSel ? 5.5 : emphasized ? 5 : 3}
                    fill={emphasized ? color : Colors.text2}
                    fillOpacity={selected != null && !isSel ? 0.45 : 1}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                </React.Fragment>
              );
            })}
            {markIndex != null && plotted[markIndex] && selected !== markIndex ? (
              <>
                <Circle cx={plotted[markIndex].x} cy={plotted[markIndex].y} r={10} fill={Colors.workout} fillOpacity={0.18} />
                <Circle cx={plotted[markIndex].x} cy={plotted[markIndex].y} r={5.5} fill={Colors.workout} stroke="#FFFFFF" strokeWidth={2} />
                {markLabel ? (
                  <SvgText
                    x={plotted[markIndex].x}
                    y={plotted[markIndex].y < 28 ? plotted[markIndex].y + 20 : plotted[markIndex].y - 13}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight="600"
                    fill={Colors.workout}
                    fontFamily="Inter_600SemiBold"
                  >
                    {markLabel}
                  </SvgText>
                ) : null}
              </>
            ) : null}
            <SvgText x={plotted[0].x} y={140} fontSize={11} fill={Colors.text4} fontFamily="Inter_400Regular">
              {startLabel}
            </SvgText>
            <SvgText x={plotted[plotted.length - 1].x} y={140} textAnchor="end" fontSize={11} fill={Colors.text4} fontFamily="Inter_400Regular">
              {endLabel}
            </SvgText>
          </Svg>
          <Pressable accessibilityLabel="Cerrar detalle" style={styles.dismiss} onPress={clear} />
          {plotted.map((point, index) => {
            const leftEdge = index === 0 ? 0 : (plotted[index - 1].x + point.x) / 2;
            const rightEdge = index === plotted.length - 1 ? plotRight : (point.x + plotted[index + 1].x) / 2;
            return (
              <Pressable
                key={`hit-${index}`}
                accessibilityRole="button"
                accessibilityLabel={point.accessibilityLabel}
                accessibilityState={{ selected: selected === index }}
                onPress={() => choose(index)}
                style={[styles.hitColumn, { left: leftEdge, width: Math.max(24, rightEdge - leftEdge), height: BASE + 10 }]}
              />
            );
          })}
          {!hideTooltip && selectedPoint ? (
            <View
              pointerEvents="none"
              style={[
                styles.tip,
                {
                  left: Math.max(4, Math.min(selectedPoint.x - 62, width - 134)),
                  top: Math.max(0, selectedPoint.y - 38),
                },
              ]}
            >
              <Text numberOfLines={1} style={styles.tipText}>
                {selectedPoint.tooltip}
              </Text>
            </View>
          ) : null}
        </>
      ) : (
        <View style={{ height: HEIGHT }} />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { minHeight: HEIGHT },
  dismiss: { ...StyleSheet.absoluteFillObject },
  hitColumn: { position: 'absolute', top: 0 },
  tip: {
    position: 'absolute',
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
