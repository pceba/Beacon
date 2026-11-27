import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Trophy } from 'lucide-react-native';
import { ChartPoint, LineChart } from '../../components/charts/LineChart';
import { Card } from '../../components/ui/Card';
import { HeroCard } from '../../components/ui/HeroCard';
import { InlineError } from '../../components/ui/InlineError';
import { Segmented } from '../../components/ui/Segmented';
import { SkeletonBlock } from '../../components/ui/Skeleton';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { getCurrentUserId } from '../../services/authService';
import { getStrengthEntries } from '../../services/workoutService';
import { RootStackParamList } from '../../types/navigation';
import { exerciseSummaries, ExerciseSummary, formatBestSet } from '../../utils/exerciseProgress';
import { formatFlexible, formatNumber } from '../../utils/format';
import { shortDay } from '../../utils/labels';

type Metric = 'e1rm' | 'weight';

type LoadState =
  | { phase: 'loading' }
  | { phase: 'error' }
  | { phase: 'empty' }
  | { phase: 'ready'; summary: ExerciseSummary };

const todayKey = () => new Date().toISOString().slice(0, 10);

export const ExerciseProgressScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'ExerciseProgressScreen'>>();
  const [metric, setMetric] = useState<Metric>('e1rm');
  const [inspected, setInspected] = useState<ChartPoint | null>(null);
  const [loadState, setLoadState] = useState<LoadState>({ phase: 'loading' });

  const onSelectPoint = useCallback((point: ChartPoint | null) => setInspected(point), []);

  const load = useCallback(async () => {
    setLoadState({ phase: 'loading' });
    try {
      const userId = await getCurrentUserId();
      const entries = await getStrengthEntries(userId);
      const match = exerciseSummaries(entries).find((item) => item.key === route.params.exerciseKey) ?? null;
      setLoadState(match ? { phase: 'ready', summary: match } : { phase: 'empty' });
    } catch (error) {
      console.error(error);
      setLoadState({ phase: 'error' });
    }
  }, [route.params.exerciseKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const summary = loadState.phase === 'ready' ? loadState.summary : null;
  const plotted = (summary?.series ?? []).filter((session) => (metric === 'e1rm' ? session.e1rm : session.topWeight) != null);
  const best = metric === 'e1rm' ? summary?.bestE1rm : summary?.bestWeight;
  const markIndex = best ? plotted.findIndex((session) => session.date.slice(0, 10) === best.date && (metric === 'e1rm' ? session.e1rm : session.topWeight) === best.value) : -1;
  const points: ChartPoint[] = plotted.map((session) => {
    const value = (metric === 'e1rm' ? session.e1rm : session.topWeight) as number;
    const when = shortDay(session.date);
    return {
      value,
      tooltip: `${formatFlexible(value, 1)} kg · ${when}`,
      accessibilityLabel: `${formatFlexible(value, 1)} kilogramos, ${when}`,
    };
  });
  const endLabel = plotted.length && plotted[plotted.length - 1].date.slice(0, 10) === todayKey() ? 'hoy' : plotted.length ? shortDay(plotted[plotted.length - 1].date) : '';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.md, paddingBottom: insets.bottom + 36 }]}>
      <HeroCard accent="#4C73FF" accentOpacity={0.26} style={styles.hero}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Atrás"
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.back, pressed ? styles.pressed : null]}
        >
          <ArrowLeft color={Colors.heroText} size={16} strokeWidth={2.3} />
          <Text style={styles.backText}>Atrás</Text>
        </Pressable>

        <View style={styles.titleBlock}>
          <Text style={styles.kicker}>
            {summary ? `${formatNumber(summary.sessions)} sesiones · última ${shortDay(summary.lastDate)}` : 'Progreso de fuerza'}
          </Text>
          <Text style={styles.title}>{summary?.name ?? 'Ejercicio'}</Text>
        </View>

        {summary && (summary.bestE1rm || summary.bestWeight) ? (
          <View style={styles.recordGrid}>
            {summary.bestE1rm ? (
              <View style={styles.recordTile}>
                <View style={styles.recordLabelRow}>
                  <Trophy color="#93B4FF" size={12} strokeWidth={2.4} />
                  <Text style={styles.recordLabel}>MEJOR 1RM</Text>
                </View>
                <Text style={styles.recordValue}>{formatFlexible(summary.bestE1rm.value, 1)} kg</Text>
                <Text style={styles.recordDate}>{shortDay(summary.bestE1rm.date)}</Text>
              </View>
            ) : null}
            {summary.bestWeight ? (
              <View style={styles.recordTile}>
                <Text style={styles.recordLabel}>PESO MÁXIMO</Text>
                <Text style={styles.recordValue}>{formatFlexible(summary.bestWeight.value, 1)} kg</Text>
                <Text style={styles.recordDate}>{shortDay(summary.bestWeight.date)}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <Segmented
          value={metric}
          options={[
            { value: 'e1rm', label: '1RM estimado' },
            { value: 'weight', label: 'Peso máximo' },
          ]}
          onChange={(next) => {
            setInspected(null);
            setMetric(next);
          }}
          tone="dark"
        />
      </HeroCard>

      {loadState.phase === 'loading' ? (
        <Card style={styles.skeletonCard}>
          <SkeletonBlock width="42%" height={18} />
          <SkeletonBlock width="100%" height={148} style={{ borderRadius: Radius.md }} />
          <SkeletonBlock width="100%" height={44} />
          <SkeletonBlock width="100%" height={44} />
        </Card>
      ) : null}
      {loadState.phase === 'error' ? (
        <InlineError title="No se ha podido cargar el ejercicio" body="Revisa la conexión y vuelve a intentarlo." onRetry={() => void load()} />
      ) : null}
      {loadState.phase === 'empty' ? (
        <Card>
          <Text style={styles.empty}>Este ejercicio aún no tiene dos sesiones con peso.</Text>
        </Card>
      ) : null}
      {summary && points.length > 0 ? (
        <Card style={styles.chartCard}>
          <View style={styles.chartHead}>
            <Text style={styles.sectionTitle}>Evolución</Text>
            {inspected ? (
              <View style={styles.inspectPill}>
                <View style={styles.inspectDot} />
                <Text numberOfLines={1} style={styles.inspectText}>
                  {inspected.tooltip}
                </Text>
              </View>
            ) : null}
          </View>
          <LineChart
            points={points}
            color={Colors.workout}
            startLabel={shortDay(plotted[0].date)}
            endLabel={endLabel}
            markIndex={markIndex >= 0 ? markIndex : null}
            markLabel={best ? `PR ${formatFlexible(best.value, 1)}` : undefined}
            hideTooltip
            onSelect={onSelectPoint}
          />
          <Text style={styles.chartNote}>
            {inspected ? 'Toca otro punto o el mismo para cerrar.' : 'Toca cualquier punto de la curva para inspeccionar esa sesión.'}
          </Text>
        </Card>
      ) : null}
      {summary ? (
        <Card inset>
          {[...summary.series].reverse().map((session, index, all) => (
            <View key={session.workoutId} style={[styles.session, index === all.length - 1 ? styles.sessionLast : null]}>
              <Text style={styles.sessionDate}>{shortDay(session.date)}</Text>
              <Text style={styles.sessionSet}>{formatBestSet(session.bestSet)}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  content: { paddingHorizontal: Spacing.lg, gap: Spacing.md },
  hero: { padding: 18, gap: 14 },
  back: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  backText: { ...Type.bodyStrong, fontSize: 13.5, color: Colors.heroText },
  pressed: { opacity: 0.74, transform: [{ scale: 0.96 }] },
  titleBlock: { gap: 3 },
  kicker: { ...Type.label, ...tabular, fontSize: 10.5, color: Colors.heroSubtle, letterSpacing: 0.8 },
  title: { ...Type.title, fontSize: 27, lineHeight: 32, letterSpacing: -0.6, color: Colors.heroText },
  recordGrid: { flexDirection: 'row', gap: 10 },
  recordTile: {
    flex: 1,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: Radius.md,
    padding: 12,
    gap: 2,
  },
  recordLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  recordLabel: { ...Type.label, fontSize: 10, color: Colors.heroSubtle },
  recordValue: { ...Type.headline, fontSize: 22, lineHeight: 26, ...tabular, color: Colors.heroText },
  recordDate: { ...Type.caption, fontSize: 11.5, color: Colors.heroMuted },
  skeletonCard: { gap: Spacing.sm },
  empty: { ...Type.body, color: Colors.text3 },
  chartCard: { gap: 8 },
  chartHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { ...Type.section, color: Colors.ink },
  inspectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroBg,
  },
  inspectDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.workout },
  inspectText: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.heroText, fontFamily: 'Outfit_600SemiBold' },
  chartNote: { ...Type.caption, fontSize: 12, color: Colors.text3 },
  session: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  sessionLast: { borderBottomWidth: 0 },
  sessionDate: { ...Type.body, color: Colors.ink },
  sessionSet: { ...Type.bodyStrong, ...tabular, color: Colors.ink },
});
