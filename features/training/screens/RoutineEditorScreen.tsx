import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { FormScreen } from '../../../components/ui/FormScreen';
import { HeroCard } from '../../../components/ui/HeroCard';
import { InlineError } from '../../../components/ui/InlineError';
import { Sheet } from '../../../components/ui/Sheet';
import { SkeletonBlock } from '../../../components/ui/Skeleton';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { success } from '../../../lib/haptics';
import { toast } from '../../../lib/toast';
import { getCurrentUserId } from '../../../services/authService';
import { ROUTINE_LIMITS, RoutineDraft, saveRoutine } from '../../../services/routineService';
import { LogStackParamList } from '../../../types/navigation';
import { formatNumber } from '../../../utils/format';
import { uuid } from '../../../utils/uuid';
import { ExercisePicker } from '../components/ExercisePicker';
import { FieldError } from '../components/FieldError';
import { RoutineExerciseCard, RoutineItem, RoutineItemHandlers } from '../components/RoutineExerciseCard';
import { refreshRoutines } from '../navigation';
import { sanitizeDecimal, toWeightKg, weightText } from '../numbers';
import { trainingQueries } from '../trainingQueries';

type Route = RouteProp<LogStackParamList, 'RoutineEditorScreen'>;

// Ciclo de vida del editor: impide sobrescribir una rutina si falló la carga y bloquea el selector mientras guarda.
type EditorPhase = 'loading' | 'loadError' | 'editing' | 'picking' | 'saving';

const clamp = (value: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, value));

const toItems = (draft: RoutineDraft): RoutineItem[] =>
  draft.exercises.map((exercise) => ({ id: exercise.id, name: exercise.name, sets: exercise.sets, reps: exercise.reps, weight: weightText(exercise.weightKg) }));

const RoutineSkeleton = () => (
  <View style={styles.skeletonWrap}>
    <SkeletonBlock width="100%" height={110} style={{ borderRadius: Radius.lg }} />
    <Card style={styles.skeletonCard}>
      <SkeletonBlock width="54%" height={18} />
      <SkeletonBlock width="100%" height={40} />
    </Card>
    <Card style={styles.skeletonCard}>
      <SkeletonBlock width="46%" height={18} />
      <SkeletonBlock width="100%" height={40} />
    </Card>
  </View>
);

// Editor de rutina (DESIGN.md §7.2). Se guarda con «Guardar rutina», no al momento.
export const RoutineEditorScreen = () => {
  const navigation = useNavigation();
  const { templateId, fromWorkoutId } = useRoute<Route>().params ?? {};
  const routine = useQuery({ ...trainingQueries.routine(templateId ?? ''), enabled: !!templateId });
  const fromWorkout = useQuery({ ...trainingQueries.routineFromWorkout(fromWorkoutId ?? ''), enabled: !templateId && !!fromWorkoutId });
  const source = templateId ? routine : fromWorkoutId ? fromWorkout : null;
  const [phase, setPhase] = useState<EditorPhase>(() => (source ? 'loading' : 'editing'));
  const [name, setName] = useState('');
  const [items, setItems] = useState<RoutineItem[]>([]);
  const [error, setError] = useState<'name' | 'empty' | null>(null);
  const [focused, setFocused] = useState(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    if (phase !== 'loading' || !source?.data) return;
    setName(source.data.name);
    setItems(toItems(source.data));
    setPhase('editing');
  }, [phase, source?.data]);

  useEffect(() => {
    if (phase !== 'loading' || !source?.isError) return;
    setPhase('loadError');
  }, [phase, source?.isError]);

  const retryLoad = useCallback(() => {
    if (!source) return;
    setPhase('loading');
    void source.refetch();
  }, [source]);

  const handlers = useMemo<RoutineItemHandlers>(
    () => ({
      onStep: (id, field, delta) =>
        setItems((current) =>
          current.map((item) => (item.id === id ? { ...item, [field]: clamp(item[field] + delta, field === 'sets' ? ROUTINE_LIMITS.sets : ROUTINE_LIMITS.reps) } : item)),
        ),
      onWeight: (id, text) => setItems((current) => current.map((item) => (item.id === id ? { ...item, weight: sanitizeDecimal(text) } : item))),
      onMove: (id, delta) =>
        setItems((current) => {
          const from = current.findIndex((item) => item.id === id);
          const to = from + delta;
          if (from < 0 || to < 0 || to >= current.length) return current;
          const next = [...current];
          const [moved] = next.splice(from, 1);
          next.splice(to, 0, moved);
          return next;
        }),
      onRemove: (id) => {
        const index = itemsRef.current.findIndex((item) => item.id === id);
        const removed = itemsRef.current[index];
        if (!removed) return;
        setItems((current) => current.filter((item) => item.id !== id));
        toast.show({
          message: 'Ejercicio quitado',
          action: {
            label: 'Deshacer',
            onPress: () => setItems((current) => (current.some((item) => item.id === id) ? current : [...current.slice(0, index), removed, ...current.slice(index)])),
          },
        });
      },
    }),
    [],
  );

  const onPick = useCallback((names: string[]) => {
    setPhase((current) => (current === 'picking' ? 'editing' : current));
    setError((current) => (current === 'empty' ? null : current));
    setItems((current) => [...current, ...names.map((exerciseName) => ({ id: uuid(), name: exerciseName, sets: 3, reps: 10, weight: '' }))]);
  }, []);

  const save = async () => {
    if (phase !== 'editing') return;
    if (!name.trim()) return setError('name');
    if (items.length === 0) return setError('empty');
    setPhase('saving');
    try {
      await saveRoutine(await getCurrentUserId(), {
        id: templateId ?? null,
        name,
        exercises: items.map((item) => ({ id: item.id, name: item.name, sets: item.sets, reps: item.reps, weightKg: toWeightKg(item.weight) })),
      });
      void refreshRoutines();
      success();
      toast.show({ message: 'Rutina guardada', kind: 'success' });
      navigation.goBack();
    } catch (cause) {
      console.error(cause);
      setPhase('editing');
      toast.show({ message: 'No se ha guardado la rutina. Inténtalo otra vez.', kind: 'error' });
    }
  };

  const totalSets = useMemo(() => items.reduce((sum, item) => sum + item.sets, 0), [items]);

  return (
    <FormScreen title={templateId ? 'Editar rutina' : 'Rutina'} saveLabel="Guardar rutina" onSave={() => void save()} loading={phase === 'saving'}>
      {phase === 'loading' ? (
        <RoutineSkeleton />
      ) : phase === 'loadError' ? (
        <InlineError title="No se ha podido cargar la rutina" body="Revisa la conexión y vuelve a intentarlo." onRetry={retryLoad} />
      ) : (
        <>
          <HeroCard accent="#4C73FF" accentOpacity={0.26} style={styles.hero}>
            <View style={styles.heroTop}>
              <Text style={styles.heroKicker}>{templateId ? 'PLANTILLA DE ENTRENO' : 'NUEVA RUTINA'}</Text>
              <Text style={styles.heroMeta}>
                {formatNumber(items.length)} {items.length === 1 ? 'ej.' : 'ejs.'} · {formatNumber(totalSets)} series
              </Text>
            </View>
            <TextInput
              accessibilityLabel="Nombre de la rutina"
              value={name}
              onChangeText={(text) => {
                setName(text);
                if (error === 'name') setError(null);
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="Nombre de la rutina"
              placeholderTextColor={Colors.heroSubtle}
              maxLength={ROUTINE_LIMITS.name}
              style={[styles.name, focused ? styles.nameFocused : null]}
            />
          </HeroCard>
          {error === 'name' ? <FieldError title="Ponle un nombre" /> : null}
          {items.map((item, index) => (
            <RoutineExerciseCard key={item.id} item={item} first={index === 0} last={index === items.length - 1} handlers={handlers} />
          ))}
          {error === 'empty' ? <FieldError title="Añade al menos un ejercicio" /> : null}
          <View style={styles.add}>
            <Button
              title="Añadir ejercicios"
              variant="secondary"
              disabled={phase !== 'editing'}
              onPress={() => setPhase((current) => (current === 'editing' ? 'picking' : current))}
            />
          </View>
        </>
      )}
      <Sheet visible={phase === 'picking'} onClose={() => setPhase((current) => (current === 'picking' ? 'editing' : current))} fullHeight label="Elegir ejercicios">
        <ExercisePicker mode="multi" onConfirm={onPick} />
      </Sheet>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  skeletonWrap: { gap: Spacing.md },
  skeletonCard: { gap: Spacing.sm },
  hero: { padding: 18, gap: 8 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heroKicker: { ...Type.label, fontSize: 10, color: Colors.heroSubtle, letterSpacing: 1 },
  heroMeta: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.heroMuted, fontFamily: 'Outfit_600SemiBold' },
  name: {
    ...Type.headline,
    fontSize: 23,
    lineHeight: 29,
    color: Colors.heroText,
    paddingVertical: 4,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  nameFocused: { borderBottomColor: '#4C73FF' },
  add: { marginTop: Spacing.xs },
});
