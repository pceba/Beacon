import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, ListRenderItem, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { NavigationProp, RouteProp, StackActions, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Trophy } from 'lucide-react-native';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { HeroCard } from '../../../components/ui/HeroCard';
import { InlineError } from '../../../components/ui/InlineError';
import { SkeletonBlock } from '../../../components/ui/Skeleton';
import { Colors } from '../../../constants/colors';
import { Motion } from '../../../constants/motion';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { useReduceMotion } from '../../../hooks/useReduceMotion';
import { LogStackParamList } from '../../../types/navigation';
import { LoggedExercise, LoggedSet, maxE1rm, normalizeExerciseName } from '../../../utils/exerciseProgress';
import { finishLog, useReturnToToday } from '../../../utils/finishLog';
import { formatNumber } from '../../../utils/format';
import { ExerciseCard } from '../components/ExerciseCard';
import { SessionSheets } from '../components/SessionSheets';
import { SessionTopBar } from '../components/SessionTopBar';
import { useSession } from '../hooks/useSession';
import { useSessionFlow } from '../hooks/useSessionFlow';
import { weekdayDayMonth } from '../labels';
import { draftVolume, historyBefore, previousSession, sessionPrs } from '../sessionMath';
import { ExerciseDraft } from '../sessionReducer';
import { trainingQueries } from '../trainingQueries';

type Route = RouteProp<LogStackParamList, 'WorkoutDetailScreen'>;

const NO_HISTORY: LoggedExercise[] = [];
const keyOf = (exercise: ExerciseDraft) => exercise.id;

const SessionProgressBar = memo(({ pct }: { pct: number }) => {
  const reduce = useReduceMotion();
  const clamped = Math.max(0, Math.min(100, pct));
  const progress = useSharedValue(clamped);

  useEffect(() => {
    progress.value = reduce ? clamped : withSpring(clamped, Motion.springBar);
  }, [clamped, progress, reduce]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.value}%` }));

  return (
    <View style={styles.progressTrack}>
      <Animated.View style={[styles.progressFill, clamped >= 100 ? styles.progressFillDone : null, fillStyle]} />
    </View>
  );
});

const SessionSkeleton = ({ top }: { top: number }) => (
  <View style={[styles.screen, styles.skeletonWrap, { paddingTop: top + Spacing.md }]}>
    <View style={styles.skeletonBar}>
      <SkeletonBlock width={40} height={40} style={{ borderRadius: 20 }} />
      <SkeletonBlock width={96} height={36} style={{ borderRadius: 18 }} />
      <SkeletonBlock width={86} height={38} style={{ borderRadius: 19 }} />
    </View>
    <SkeletonBlock width="100%" height={148} style={{ borderRadius: Radius.lg }} />
    <Card style={styles.skeletonCard}>
      <SkeletonBlock width="58%" height={20} />
      <SkeletonBlock width="100%" height={42} />
      <SkeletonBlock width="100%" height={42} />
    </Card>
    <Card style={styles.skeletonCard}>
      <SkeletonBlock width="46%" height={20} />
      <SkeletonBlock width="100%" height={42} />
    </Card>
  </View>
);

export const WorkoutDetailScreen = () => {
  const route = useRoute<Route>();
  const navigation = useNavigation<NavigationProp<LogStackParamList>>();
  const insets = useSafeAreaInsets();
  const { workoutId, fromToday, mode } = route.params;
  useReturnToToday(fromToday);
  const { state, status, stateRef, actions } = useSession(workoutId);
  const strength = useQuery(trainingQueries.strength());
  const [nameFocused, setNameFocused] = useState(false);
  const workout = state.workout;
  const live = !!workout && !workout.completed && mode !== 'edit';

  const history = useMemo(
    () => historyBefore(strength.data ?? NO_HISTORY, workoutId, workout?.startedAt),
    [strength.data, workout?.startedAt, workoutId],
  );

  // Por nombre normalizado, para que cada tarjeta reciba siempre la misma referencia.
  const namesKey = state.exercises.map((exercise) => normalizeExerciseName(exercise.name)).join('\n');
  const lookups = useMemo(() => {
    const previous = new Map<string, LoggedSet[] | null>();
    const best = new Map<string, number | null>();
    namesKey.split('\n').forEach((key) => {
      if (!key || previous.has(key)) return;
      previous.set(key, previousSession(history, key));
      best.set(key, maxE1rm(history, key));
    });
    return { previous, best };
  }, [history, namesKey]);

  const telemetry = useMemo(() => {
    const totalSets = state.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
    const setsDone = state.exercises.reduce((sum, exercise) => sum + exercise.sets.filter((set) => set.completed).length, 0);
    const volumeKg = Math.round(draftVolume(state.exercises));
    const prCount = sessionPrs(state.exercises, history).length;
    const pct = totalSets > 0 ? Math.min(100, Math.round((setsDone / totalSets) * 100)) : 0;
    return { totalSets, setsDone, volumeKg, prCount, pct };
  }, [history, state.exercises]);

  const close = useCallback(() => finishLog(navigation, fromToday), [fromToday, navigation]);
  const saveAsRoutine = useCallback(
    () => navigation.dispatch(StackActions.replace('RoutineEditorScreen', { fromWorkoutId: workoutId })),
    [navigation, workoutId],
  );

  const flow = useSessionFlow({
    actions,
    stateRef,
    history,
    live,
    close,
    saveAsRoutine,
  });
  const { handlers, openWorkoutMenu, openAddPicker } = flow;

  const renderItem: ListRenderItem<ExerciseDraft> = useCallback(
    ({ item }) => {
      const key = normalizeExerciseName(item.name);
      return <ExerciseCard exercise={item} previous={lookups.previous.get(key) ?? null} best={lookups.best.get(key) ?? null} handlers={handlers} />;
    },
    [handlers, lookups],
  );

  const onSaveExerciseNotes = useCallback((id: string, notes: string) => actions.patchExercise(id, { notes: notes.trim() || null }), [actions]);
  const contentStyle = useMemo(() => [styles.content, { paddingBottom: insets.bottom + 48 }], [insets.bottom]);
  const onNameFocus = useCallback(() => setNameFocused(true), []);
  const onNameBlur = useCallback(() => {
    setNameFocused(false);
    void actions.flushAll();
  }, [actions]);

  const header = useMemo(() => {
    if (!workout) return null;
    return (
      <HeroCard accent={Colors.accentGlow} accentOpacity={0.28} style={styles.hero}>
        <Text style={styles.kicker}>{live ? 'SESIÓN EN CURSO' : weekdayDayMonth(workout.startedAt).toUpperCase()}</Text>
        <TextInput
          accessibilityLabel="Nombre del entreno"
          value={workout.name}
          onChangeText={actions.renameWorkout}
          onFocus={onNameFocus}
          onBlur={onNameBlur}
          placeholder="Entreno"
          placeholderTextColor={Colors.heroSubtle}
          maxLength={60}
          style={[styles.name, nameFocused ? styles.nameFocused : null]}
        />
        {workout.notes ? <Text style={styles.notes}>{workout.notes}</Text> : null}
        <View style={styles.statsRow}>
          <View style={styles.statTile}>
            <Text style={styles.statLabel}>SERIES</Text>
            <Text style={styles.statValue}>
              {formatNumber(telemetry.setsDone)}
              {telemetry.totalSets > 0 ? <Text style={styles.statUnit}> / {formatNumber(telemetry.totalSets)}</Text> : null}
            </Text>
          </View>
          <View style={styles.statTile}>
            <Text style={styles.statLabel}>VOLUMEN</Text>
            <Text style={styles.statValue}>
              {formatNumber(telemetry.volumeKg)}
              <Text style={styles.statUnit}> kg</Text>
            </Text>
          </View>
          <View style={[styles.statTile, telemetry.prCount > 0 ? styles.statTilePr : null]}>
            <View style={styles.prLabelRow}>
              {telemetry.prCount > 0 ? <Trophy color="#FCD34D" size={11} strokeWidth={2.4} /> : null}
              <Text style={[styles.statLabel, telemetry.prCount > 0 ? styles.statLabelPr : null]}>RÉCORDS</Text>
            </View>
            <Text style={[styles.statValue, telemetry.prCount > 0 ? styles.statValuePr : null]}>
              {formatNumber(telemetry.prCount)}
            </Text>
          </View>
        </View>
        {telemetry.totalSets > 0 ? <SessionProgressBar pct={telemetry.pct} /> : null}
      </HeroCard>
    );
  }, [actions.renameWorkout, live, nameFocused, onNameBlur, onNameFocus, telemetry, workout]);

  const footer = useMemo(
    () => (
      <View style={styles.footer}>
        {state.exercises.length === 0 ? <Text style={styles.empty}>Añade el primer ejercicio para empezar.</Text> : null}
        <Button title="Añadir ejercicios" variant="secondary" onPress={openAddPicker} />
      </View>
    ),
    [openAddPicker, state.exercises.length],
  );

  if (status !== 'ready' || !workout) {
    if (status === 'error') {
      return (
        <View style={[styles.screen, styles.center, { paddingTop: insets.top }]}>
          <View style={styles.error}>
            <InlineError title="No se ha podido abrir el entreno" body="Comprueba la conexión y vuelve a intentarlo." onRetry={() => void actions.reload()} />
            <Button title="Cerrar" variant="ghost" onPress={close} />
          </View>
        </View>
      );
    }
    return <SessionSkeleton top={insets.top} />;
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {live ? (
        <SessionTopBar mode="live" startedAt={workout.startedAt} onMenu={openWorkoutMenu} onFinish={() => void flow.requestFinish()} finishing={flow.busy} />
      ) : (
        <SessionTopBar mode="edit" title={weekdayDayMonth(workout.startedAt)} onMenu={openWorkoutMenu} onClose={close} />
      )}
      <FlatList
        data={state.exercises}
        keyExtractor={keyOf}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        contentContainerStyle={contentStyle}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        removeClippedSubviews={false}
      />
      <SessionSheets
        flow={flow}
        state={state}
        live={live}
        onSaveMeta={actions.setWorkoutMeta}
        onSaveExerciseNotes={onSaveExerciseNotes}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  error: { paddingHorizontal: Spacing.lg, alignSelf: 'stretch' },
  skeletonWrap: { paddingHorizontal: Spacing.lg, gap: Spacing.md },
  skeletonBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  skeletonCard: { gap: Spacing.sm },
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs, gap: Spacing.md },
  hero: { padding: 18, gap: 10 },
  kicker: { ...Type.label, fontSize: 10.5, color: Colors.heroSubtle, letterSpacing: 1 },
  name: {
    ...Type.headline,
    fontSize: 24,
    lineHeight: 30,
    color: Colors.heroText,
    paddingVertical: 2,
    borderBottomWidth: 1.5,
    borderBottomColor: 'transparent',
  },
  nameFocused: { borderBottomColor: Colors.accentGlow },
  notes: { ...Type.caption, color: Colors.heroMuted },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  statTile: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    gap: 3,
  },
  statTilePr: {
    backgroundColor: 'rgba(217, 119, 6, 0.16)',
    borderColor: 'rgba(252, 211, 77, 0.34)',
  },
  prLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statLabel: { ...Type.label, fontSize: 9.5, color: Colors.heroSubtle, letterSpacing: 0.8 },
  statLabelPr: { color: '#FDE68A' },
  statValue: { ...Type.bodyStrong, ...tabular, fontSize: 16, color: Colors.heroText },
  statValuePr: { color: '#FCD34D' },
  statUnit: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.heroSubtle },
  progressTrack: { height: 4, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden', marginTop: 2 },
  progressFill: { height: '100%', borderRadius: 99, backgroundColor: Colors.accentGlow },
  progressFillDone: { backgroundColor: '#34D399' },
  footer: { gap: Spacing.md, paddingTop: Spacing.xs },
  empty: { ...Type.body, color: Colors.text3, textAlign: 'center', paddingVertical: Spacing.lg },
});
