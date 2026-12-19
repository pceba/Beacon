import React, { memo, useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { HabitGrid } from '../../../components/charts/HabitGrid';
import { ChartPoint, LineChart } from '../../../components/charts/LineChart';
import { TrainingStrip } from '../../../components/charts/TrainingStrip';
import { Card } from '../../../components/ui/Card';
import { Colors } from '../../../constants/colors';
import { Radius } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { TrainingHistoryLink } from '../../training';
import { formatFlexible, formatNumber } from '../../../utils/format';
import { Period, periodPhrase, Snapshot } from '../insightsMath';
import { insightsStyles as shared } from './insightsStyles';

type Props = { data: Snapshot | null; period: Period; onAction?: () => void };

export const HabitsSection = memo(({ data, period, onAction }: Props) => (
  <Card style={shared.sectionCard}>
    <View style={shared.sectionHead}>
      <Text style={shared.section}>Hábitos</Text>
      {data && data.habits.length > 0 ? (
        <Text style={shared.meta}>
          {formatNumber(data.habitRate)} % {periodPhrase(period)}
        </Text>
      ) : null}
    </View>
    {!data ? null : data.habits.length === 0 ? (
      <View style={styles.emptyWrap}>
        <Text style={shared.empty}>Aún no hay hábitos.</Text>
        {onAction ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Añadir hábito"
            hitSlop={6}
            onPress={onAction}
            style={({ pressed }) => [styles.actionPill, pressed ? styles.pressed : null]}
          >
            <Text style={styles.link}>Añadir</Text>
          </Pressable>
        ) : null}
      </View>
    ) : (
      <HabitGrid mode={period === '7' ? 'week' : 'meter'} days={data.habitDays} rows={data.habits} />
    )}
  </Card>
));

export const WeightSection = memo(({ data, onLog }: { data: Snapshot | null; onLog?: () => void }) => {
  const [inspected, setInspected] = useState<ChartPoint | null>(null);
  const onSelect = useCallback((point: ChartPoint | null) => setInspected(point), []);

  const shownValue = inspected ? inspected.value : data?.weightValue ?? null;
  const inspectedDate = inspected?.tooltip.split(' · ')[1] ?? null;

  return (
    <Card style={shared.sectionCard}>
      <View style={shared.sectionHead}>
        <Text style={shared.section}>Peso</Text>
        {inspected ? (
          <View style={styles.inspectPill}>
            <Text numberOfLines={1} style={styles.inspectText}>
              {inspectedDate ? `Registro · ${inspectedDate}` : inspected.tooltip}
            </Text>
          </View>
        ) : data?.weightPhrase ? (
          <Text style={[shared.metaStrong, shared[data.weightTone]]}>{data.weightPhrase}</Text>
        ) : onLog ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Registrar peso"
            hitSlop={6}
            onPress={onLog}
            style={({ pressed }) => [styles.actionPill, pressed ? styles.pressed : null]}
          >
            <Text style={styles.link}>Registrar</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.weightRow}>
        <Text maxFontSizeMultiplier={1.3} style={styles.weightValue}>
          {shownValue != null ? formatFlexible(shownValue, 1) : '—'}
          {shownValue != null ? <Text style={shared.unit}> kg</Text> : null}
        </Text>
        {data?.weightPhrase && onLog ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Registrar peso"
            hitSlop={6}
            onPress={onLog}
            style={({ pressed }) => [styles.actionPill, pressed ? styles.pressed : null]}
          >
            <Text style={styles.link}>Registrar</Text>
          </Pressable>
        ) : null}
      </View>
      {data && data.weightPoints.length > 1 ? (
        <>
          <LineChart points={data.weightPoints} startLabel={data.weightStart} endLabel={data.weightEnd} hideTooltip onSelect={onSelect} />
          <Text style={shared.note}>
            {inspected ? 'Toca otro punto o el mismo para volver al último peso.' : 'Toca cualquier punto de la curva para ver su fecha.'}
          </Text>
        </>
      ) : data ? (
        <Text style={shared.empty}>Apunta el peso un par de días para ver la tendencia.</Text>
      ) : null}
    </Card>
  );
});

export const TrainingSection = memo(({ data, period, onAction }: Props) => {
  const [inspected, setInspected] = useState<string | null>(null);
  const onInspect = useCallback((label: string | null) => setInspected(label), []);

  return (
    <Card style={shared.sectionCard}>
      <View style={shared.sectionHead}>
        <Text style={shared.section}>Entrenos</Text>
        {inspected ? (
          <View style={styles.inspectPill}>
            <View style={[styles.inspectDot, { backgroundColor: Colors.workout }]} />
            <Text numberOfLines={1} style={styles.inspectText}>
              {inspected}
            </Text>
          </View>
        ) : data ? (
          <Text style={shared.meta}>{data.trainMeta}</Text>
        ) : null}
      </View>
      {data && data.trainCount > 0 ? (
        <TrainingStrip mode={period === '7' ? 'week' : 'bars'} days={data.trainDays} bars={data.trainBars} animateKey={period} hideTooltip onInspect={onInspect} />
      ) : data ? (
        <View style={styles.emptyWrap}>
          <Text style={shared.empty}>Aún no hay entrenos.</Text>
          {onAction ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Empezar entreno"
              hitSlop={6}
              onPress={onAction}
              style={({ pressed }) => [styles.actionPill, pressed ? styles.pressed : null]}
            >
              <Text style={styles.link}>Empezar</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <View style={styles.historyLink}>
        <TrainingHistoryLink />
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  historyLink: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.line },
  weightRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  weightValue: { ...tabular, fontFamily: 'Inter_600SemiBold', fontSize: 30, lineHeight: 36, letterSpacing: -0.8, color: Colors.ink },
  emptyWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  actionPill: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.74, transform: [{ scale: 0.96 }] },
  link: { ...Type.bodyStrong, fontSize: 13.5, color: Colors.accent },
  inspectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroBg,
    maxWidth: '72%',
  },
  inspectDot: { width: 6, height: 6, borderRadius: 3 },
  inspectText: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.heroText, fontFamily: 'Inter_600SemiBold' },
});
