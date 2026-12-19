import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Sparkline } from '../../../components/charts/Sparkline';
import { SkeletonBlock } from '../../../components/ui/Skeleton';
import { Colors } from '../../../constants/colors';
import { cardShadow, Radius } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { Kpi } from '../insightsMath';
import { insightsStyles } from './insightsStyles';

const SKELETON_CELLS = [0, 1, 2, 3] as const;

export const KpiBoard = memo(({ kpis, loading }: { kpis: Kpi[]; loading?: boolean }) => (
  <View style={styles.board}>
    {kpis.length === 0 && loading
      ? SKELETON_CELLS.map((index) => (
          <View key={index} style={[styles.cell, index % 2 === 1 ? styles.cellEdge : null, index >= 2 ? styles.cellBottom : null, styles.skeletonCell]}>
            <SkeletonBlock width="46%" height={12} />
            <SkeletonBlock width="62%" height={26} />
            <SkeletonBlock width="78%" height={16} />
          </View>
        ))
      : kpis.map((kpi, index) => (
          <KpiCell key={kpi.label} kpi={kpi} edge={index % 2 === 1} bottom={index >= 2} />
        ))}
  </View>
));

const KpiCell = memo(({ kpi, edge, bottom }: { kpi: Kpi; edge: boolean; bottom: boolean }) => (
  <View style={[styles.cell, edge ? styles.cellEdge : null, bottom ? styles.cellBottom : null]}>
    <View style={styles.metricLabel}>
      <View style={[styles.dot, { backgroundColor: kpi.color }]} />
      <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={styles.metricName}>{kpi.label}</Text>
    </View>
    {kpi.empty ? (
      <>
        <Text maxFontSizeMultiplier={1.3} style={styles.kpiValue}>
          —
        </Text>
        <Text style={insightsStyles.note}>{kpi.emptyNote}</Text>
      </>
    ) : (
      <>
        <Text maxFontSizeMultiplier={1.3} style={styles.kpiValue}>
          {kpi.value}
          {kpi.unit ? <Text style={insightsStyles.unit}> {kpi.unit}</Text> : null}
        </Text>
        <Sparkline values={kpi.spark} color={kpi.color} />
        {kpi.delta ? (
          <View
            style={[
              styles.deltaPill,
              kpi.tone === 'up' ? styles.deltaUp : kpi.tone === 'down' ? styles.deltaDown : styles.deltaFlat,
            ]}
          >
            <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.delta, insightsStyles[kpi.tone]]}>
              {kpi.delta}
            </Text>
          </View>
        ) : null}
      </>
    )}
  </View>
));

const styles = StyleSheet.create({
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
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 6,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.line,
  },
  skeletonCell: { minHeight: 116, justifyContent: 'center', gap: 10 },
  cellEdge: { borderRightWidth: 0 },
  cellBottom: { borderBottomWidth: 0 },
  metricLabel: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  metricName: { ...Type.label, color: Colors.text3 },
  kpiValue: { ...tabular, fontFamily: 'Inter_600SemiBold', fontSize: 27, lineHeight: 32, letterSpacing: -0.7, color: Colors.ink },
  deltaPill: { alignSelf: 'flex-start', paddingHorizontal: 7, paddingVertical: 2, borderRadius: Radius.pill },
  deltaUp: { backgroundColor: Colors.successSoft },
  deltaDown: { backgroundColor: Colors.dangerSoft },
  deltaFlat: { backgroundColor: Colors.fill },
  delta: { ...tabular, fontFamily: 'Inter_600SemiBold', fontSize: 11.5, lineHeight: 15 },
});
