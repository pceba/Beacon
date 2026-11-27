import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BeaconMark } from '../../components/ui/BeaconMark';
import { BeaconRing } from '../../components/ui/BeaconRing';
import { HeroCard } from '../../components/ui/HeroCard';
import { InlineError } from '../../components/ui/InlineError';
import { Segmented } from '../../components/ui/Segmented';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, tabClearance } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { RootStackParamList } from '../../types/navigation';
import { formatNumber } from '../../utils/format';
import { KpiBoard } from './components/KpiBoard';
import { PatternsSection } from './components/PatternsSection';
import { HabitsSection, TrainingSection, WeightSection } from './components/PeriodSections';
import { SleepSection } from './components/SleepSection';
import { StrengthSection } from './components/StrengthSection';
import { useInsightsData } from './hooks/useInsightsData';
import { Kpi, Period, periodPhrase } from './insightsMath';

const PERIODS: Array<{ value: Period; label: string }> = [
  { value: '7', label: 'Semana' },
  { value: '30', label: 'Mes' },
  { value: '90', label: '3 meses' },
];

const NO_KPIS: Kpi[] = [];

export const DatosScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [period, setPeriod] = useState<Period>('7');
  const [refreshing, setRefreshing] = useState(false);
  const { data, strength, failed, refetchAll } = useInsightsData(period);
  // Mientras llega el periodo nuevo, las secciones siguen pintando el anterior con su forma.
  const shownPeriod = data?.period ?? period;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetchAll();
    setRefreshing(false);
  }, [refetchAll]);

  const logSleep = useCallback(() => navigation.navigate('LogSleepScreen', { fromToday: false }), [navigation]);
  const logWeight = useCallback(() => navigation.navigate('LogBodyScreen'), [navigation]);
  const addHabit = useCallback(() => navigation.navigate('AddHabitModal'), [navigation]);
  const startWorkout = useCallback(() => navigation.navigate('LogWorkoutScreen', { fromToday: false }), [navigation]);
  const openExercise = useCallback((exerciseKey: string) => navigation.navigate('ExerciseProgressScreen', { exerciseKey }), [navigation]);

  const contentStyle = useMemo(
    () => [styles.content, { paddingTop: insets.top + Spacing.lg, paddingBottom: tabClearance(insets.bottom) + 24 }],
    [insets.bottom, insets.top],
  );

  const hasHabits = (data?.habits.length ?? 0) > 0;
  const heroSubtitle = data
    ? [
        hasHabits ? `${formatNumber(data.habitRate)} % hábitos` : null,
        data.trainCount > 0 ? `${formatNumber(data.trainCount)} ${data.trainCount === 1 ? 'entreno' : 'entrenos'}` : null,
      ]
        .filter(Boolean)
        .join(' · ') || `Resumen ${periodPhrase(shownPeriod)}`
    : 'Calculando tendencias…';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={contentStyle}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={Colors.ink} />}
    >
      <HeroCard accent="#4C73FF" accentOpacity={0.26} style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroCopy}>
            <Text style={styles.overline}>{data?.range || 'Tendencias'}</Text>
            <Text style={styles.title}>Datos</Text>
            <View style={styles.pill}>
              <View style={styles.pillDot} />
              <Text numberOfLines={1} style={styles.pillText}>
                {heroSubtitle}
              </Text>
            </View>
          </View>
          {hasHabits && data ? (
            <BeaconRing
              done={data.habitRate}
              total={100}
              segments={7}
              size={66}
              centerLabel={`${formatNumber(data.habitRate)}%`}
              accentFrom="#FFFFFF"
              accentTo="#A5B4FC"
            />
          ) : (
            <View style={styles.emblem}>
              <BeaconMark size={28} color="#FFFFFF" dimOpacity={0.24} />
            </View>
          )}
        </View>
        <Segmented value={period} options={PERIODS} onChange={setPeriod} tone="dark" />
      </HeroCard>
      {failed ? <InlineError title="No se han podido cargar los datos" body="Tira hacia abajo o inténtalo otra vez." onRetry={() => void onRefresh()} /> : null}
      <KpiBoard kpis={data?.kpis ?? NO_KPIS} loading={!data && !failed} />
      {data?.patterns.length ? <PatternsSection patterns={data.patterns} /> : null}
      <SleepSection data={data} period={shownPeriod} onLog={logSleep} />
      <HabitsSection data={data} period={shownPeriod} onAction={addHabit} />
      <WeightSection data={data} onLog={logWeight} />
      <TrainingSection data={data} period={shownPeriod} onAction={startWorkout} />
      <StrengthSection exercises={strength} onOpen={openExercise} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  content: { paddingHorizontal: Spacing.lg, gap: Spacing.lg },
  hero: { padding: 18, gap: 16 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  heroCopy: { flex: 1, minWidth: 0, gap: 4 },
  overline: { ...Type.label, fontSize: 10.5, color: Colors.heroSubtle, letterSpacing: 0.9 },
  title: { ...Type.title, fontSize: 29, lineHeight: 34, letterSpacing: -0.7, color: Colors.heroText },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  pillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#A5B4FC' },
  pillText: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.heroMuted, fontFamily: 'Outfit_600SemiBold' },
  emblem: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
