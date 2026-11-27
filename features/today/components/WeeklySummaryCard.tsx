import React, { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { ArrowUpRight, Flame, Sparkles, X } from 'lucide-react-native';
import { Card } from '../../../components/ui/Card';
import { Colors } from '../../../constants/colors';
import { Radius } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { useReduceMotion } from '../../../hooks/useReduceMotion';
import { formatNumber } from '../../../utils/format';
import { monthDay } from '../../../utils/labels';
import { useWeeklySummary } from '../hooks/useWeeklySummary';
import { weeklyStats } from '../weeklyStats';

// Tarjeta del resumen semanal en Hoy: solo domingo y lunes, y se puede cerrar por semana.
type Props = { todayKey: string; onOpen: () => void };

export const WeeklySummaryCard = memo(({ todayKey, onOpen }: Props) => {
  const { summary, dismiss } = useWeeklySummary(todayKey);
  const reduce = useReduceMotion();
  const stats = useMemo(() => (summary ? weeklyStats(summary) : []), [summary]);

  if (!summary) return null;

  const range =
    summary.start.getMonth() === summary.end.getMonth()
      ? `${formatNumber(summary.start.getDate())}–${monthDay(summary.end)}`
      : `${monthDay(summary.start)} – ${monthDay(summary.end)}`;

  return (
    <Animated.View entering={FadeIn.duration(reduce ? 120 : 220)} exiting={FadeOut.duration(reduce ? 120 : 160)}>
      <Card style={styles.card}>
        <View style={styles.head}>
          <View style={styles.badge}>
            <Sparkles color={Colors.accent} size={12} strokeWidth={2.4} />
            <Text style={styles.overline}>Tu semana · {range}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar resumen semanal" hitSlop={10} onPress={dismiss} style={styles.close}>
            <X size={16} color={Colors.text3} strokeWidth={2.2} />
          </Pressable>
        </View>

        <Text style={styles.headline}>{summary.headline}</Text>

        <View style={styles.grid}>
          {stats.map((stat) => (
            <View key={stat.label} style={styles.statTile}>
              <View style={styles.statLabel}>
                <View style={[styles.dot, { backgroundColor: stat.color }]} />
                <Text style={styles.statName}>{stat.label}</Text>
              </View>
              <Text style={styles.statValue} numberOfLines={1}>
                {stat.value}
              </Text>
              {stat.delta ? (
                <Text style={[styles.delta, stat.tone === 'up' ? styles.up : stat.tone === 'down' ? styles.down : null]}>{stat.delta} vs. ant.</Text>
              ) : stat.delta === '' ? (
                <Text style={styles.delta}>igual que la ant.</Text>
              ) : null}
            </View>
          ))}
        </View>

        {summary.bestStreak ? (
          <View style={styles.streakBox}>
            <Flame color={Colors.workout} size={14} strokeWidth={2.4} />
            <Text style={styles.streak}>
              Mejor racha: <Text style={styles.streakStrong}>{summary.bestStreak.name}</Text> · {formatNumber(summary.bestStreak.days)} días
            </Text>
          </View>
        ) : null}

        <Pressable accessibilityRole="button" onPress={onOpen} hitSlop={6} style={styles.link}>
          <Text style={styles.linkText}>Ver detalle en Datos</Text>
          <ArrowUpRight color={Colors.accent} size={15} strokeWidth={2.4} />
        </Pressable>
      </Card>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  card: { gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.accentSoft,
  },
  overline: { ...Type.label, fontSize: 10.5, color: Colors.accent },
  close: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: Colors.fill,
  },
  headline: { ...Type.headline, fontSize: 20, lineHeight: 26, color: Colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statTile: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: Colors.fill,
    borderRadius: Radius.md,
    padding: 12,
    gap: 3,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  statLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  statName: { ...Type.caption, fontSize: 12, color: Colors.text2 },
  statValue: { ...Type.headline, fontSize: 22, lineHeight: 26, ...tabular, color: Colors.ink },
  delta: { ...Type.caption, fontSize: 11.5, ...tabular, color: Colors.text3 },
  up: { color: Colors.success, fontFamily: 'Outfit_600SemiBold' },
  down: { color: Colors.danger, fontFamily: 'Outfit_600SemiBold' },
  streakBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Colors.workoutSoft,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  streak: { ...Type.caption, color: Colors.text2, flex: 1 },
  streakStrong: { color: Colors.ink, fontFamily: Type.bodyStrong.fontFamily },
  link: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 },
  linkText: { ...Type.bodyStrong, fontSize: 14, color: Colors.accent },
});
