import React, { memo, useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, MoreHorizontal, Plus, TrendingUp } from 'lucide-react-native';
import { Card } from '../../../components/ui/Card';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type } from '../../../constants/typography';
import { formatLastTime, LoggedSet } from '../../../utils/exerciseProgress';
import { suggestProgression } from '../progressionEngine';
import { anteriorRows, NO_ANTERIOR, prSetIds } from '../sessionMath';
import { ExerciseDraft } from '../sessionReducer';
import { SET_COLUMNS, SetRow, SetRowHandlers } from './SetRow';

export type ExerciseHandlers = SetRowHandlers & {
  onAddSet: (exerciseId: string) => void;
  onExerciseMenu: (exerciseId: string) => void;
  onApplyTarget?: (exerciseId: string, weight: string, reps: string) => void;
};

type Props = {
  exercise: ExerciseDraft;
  previous: LoggedSet[] | null;
  best: number | null;
  handlers: ExerciseHandlers;
};

const NO_SETS: LoggedSet[] = [];

export const ExerciseCard = memo(({ exercise, previous, best, handlers }: Props) => {
  const anteriors = useMemo(() => anteriorRows(previous), [previous]);
  const lastTime = useMemo(() => formatLastTime(previous ?? NO_SETS), [previous]);
  const progression = useMemo(() => suggestProgression(previous), [previous]);
  const hasPendingSet = exercise.sets.some((set) => !set.completed);
  const prIds = useMemo(() => new Set(prSetIds(exercise.sets, best)), [best, exercise.sets]);
  const onAddSet = useCallback(() => handlers.onAddSet(exercise.id), [exercise.id, handlers]);
  const onMenu = useCallback(() => handlers.onExerciseMenu(exercise.id), [exercise.id, handlers]);
  const onApplyProgression = useCallback(() => {
    if (!progression || !handlers.onApplyTarget) return;
    handlers.onApplyTarget(exercise.id, progression.weightInput, progression.repsInput);
  }, [exercise.id, handlers, progression]);

  return (
    <Card style={styles.card}>
      <View style={styles.titleRow}>
        <Text style={styles.title} numberOfLines={2}>
          {exercise.name}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Opciones de ${exercise.name}`}
          onPress={onMenu}
          style={({ pressed }) => [styles.more, pressed ? styles.morePressed : null]}
        >
          <MoreHorizontal color={Colors.text3} size={20} />
        </Pressable>
      </View>
      {exercise.notes ? <Text style={styles.notes}>{exercise.notes}</Text> : null}
      {lastTime ? <Text style={styles.last}>{lastTime}</Text> : null}
      {progression && hasPendingSet && handlers.onApplyTarget ? (
        <View style={styles.progBar}>
          <TrendingUp color={Colors.ink} size={13} strokeWidth={2.3} />
          <View style={styles.progCopy}>
            <Text numberOfLines={1} style={styles.progLabel}>{progression.label}</Text>
            <Text numberOfLines={1} style={styles.progReason}>{progression.reason}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Aplicar ${progression.label}`}
            onPress={onApplyProgression}
            style={({ pressed }) => [styles.progBtn, pressed ? styles.addSetPressed : null]}
          >
            <Text style={styles.progBtnText}>Aplicar</Text>
          </Pressable>
        </View>
      ) : null}
      <View style={styles.header}>
        <Text style={[styles.label, styles.serie]}>Serie</Text>
        <Text style={[styles.label, styles.anterior]}>Anterior</Text>
        <Text style={[styles.label, styles.kg]}>Kg</Text>
        <Text style={[styles.label, styles.reps]}>Reps</Text>
        <View style={styles.check}>
          <Check color={Colors.text3} size={14} strokeWidth={2.5} />
        </View>
        <View style={styles.remove} />
      </View>
      {exercise.sets.map((set, index) => (
        <SetRow
          key={set.id}
          exerciseId={exercise.id}
          set={set}
          index={index}
          anterior={anteriors[index] ?? NO_ANTERIOR}
          isPr={prIds.has(set.id)}
          handlers={handlers}
        />
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Añadir serie"
        onPress={onAddSet}
        style={({ pressed }) => [styles.addSet, pressed ? styles.addSetPressed : null]}
      >
        <Plus color={Colors.ink} size={15} strokeWidth={2.4} />
        <Text style={styles.addSetText}>Añadir serie</Text>
      </Pressable>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: -6 },
  title: { ...Type.section, color: Colors.ink, flex: 1 },
  more: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  morePressed: { backgroundColor: Colors.fill },
  notes: { ...Type.caption, color: Colors.text2 },
  last: { ...Type.caption, color: Colors.text3, marginBottom: 4 },
  progBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    marginBottom: 4,
  },
  progCopy: { flex: 1, minWidth: 0, gap: 1 },
  progLabel: { ...Type.caption, fontSize: 12.5, color: Colors.ink, fontFamily: 'Inter_600SemiBold' },
  progReason: { ...Type.caption, fontSize: 11, color: Colors.text3 },
  progBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroBg,
  },
  progBtnText: { ...Type.caption, fontSize: 11.5, color: Colors.surface, fontFamily: 'Inter_600SemiBold' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 28, marginTop: 6 },
  label: { ...Type.label, color: Colors.text3 },
  serie: { minWidth: SET_COLUMNS.serie, paddingLeft: 4 },
  anterior: { flex: 1 },
  kg: { width: SET_COLUMNS.kg, textAlign: 'center' },
  reps: { width: SET_COLUMNS.reps, textAlign: 'center' },
  check: { width: SET_COLUMNS.check, alignItems: 'center' },
  remove: { width: SET_COLUMNS.remove },
  addSet: {
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  addSetPressed: { opacity: 0.74, transform: [{ scale: 0.98 }] },
  addSetText: { ...Type.bodyStrong, fontSize: 14, color: Colors.ink },
});
