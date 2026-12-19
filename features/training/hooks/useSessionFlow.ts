import { MutableRefObject, useCallback, useMemo, useRef } from 'react';
import { light, selection, success } from '../../../lib/haptics';
import { useMachine } from '../../../lib/machine';
import { toast } from '../../../lib/toast';
import { LoggedExercise, maxE1rm } from '../../../utils/exerciseProgress';
import { ExerciseHandlers } from '../components/ExerciseCard';
import { UntickedChoice } from '../components/FinishSheets';
import { Anterior, previousSession, prSetIds, summarizeSession } from '../sessionMath';
import { planFinish, SessionState } from '../sessionReducer';
import { isSessionFlowBusy, sessionFlowMachine } from '../sessionFlowMachine';
import { SessionActions } from './useSession';

type Options = {
  actions: SessionActions;
  stateRef: MutableRefObject<SessionState>;
  history: LoggedExercise[];
  live: boolean;
  close: () => void;
  saveAsRoutine: () => void;
};

// Menús, selector y «Terminar» de la sesión. Las hojas se pintan en SessionSheets.
export const useSessionFlow = ({ actions, stateRef, history, live, close, saveAsRoutine }: Options) => {
  const { state, stateRef: flowRef, send } = useMachine(sessionFlowMachine);
  const celebrated = useRef(new Set<string>());
  const historyRef = useRef(history);
  historyRef.current = history;
  const liveRef = useRef(live);
  liveRef.current = live;

  const closeSheet = useCallback(() => send({ type: 'CLOSE_SHEET' }), [send]);
  const openWorkoutMenu = useCallback(() => send({ type: 'OPEN_WORKOUT_MENU' }), [send]);
  const openAddPicker = useCallback(() => send({ type: 'OPEN_ADD_PICKER' }), [send]);

  const onToggle = useCallback(
    (exerciseId: string, setId: string, anterior: Anterior) => {
      const set = actions.toggleSet(exerciseId, setId, anterior);
      if (!set?.completed) return;
      const exercise = stateRef.current.exercises.find((item) => item.id === exerciseId);
      const record = !!exercise && prSetIds(exercise.sets, maxE1rm(historyRef.current, exercise.name)).includes(setId);
      if (record && !celebrated.current.has(setId)) {
        celebrated.current.add(setId);
        success();
      } else {
        light();
      }
    },
    [actions, stateRef],
  );

  const onApplyTarget = useCallback(
    (exerciseId: string, weight: string, reps: string) => {
      const exercise = stateRef.current.exercises.find((item) => item.id === exerciseId);
      if (!exercise) return;
      const pending = exercise.sets.filter((set) => !set.completed);
      if (pending.length === 0) return;
      selection();
      pending.forEach((set) => {
        if (weight) actions.editSet(exerciseId, set.id, 'weight', weight);
        if (reps) actions.editSet(exerciseId, set.id, 'reps', reps);
        actions.flushSet(exerciseId, set.id);
      });
      toast.show({ message: 'Objetivo aplicado a series pendientes' });
    },
    [actions, stateRef],
  );

  const handlers = useMemo<ExerciseHandlers>(
    () => ({
      onEdit: actions.editSet,
      onBlur: actions.flushSet,
      onToggle,
      onCopy: (exerciseId, setId, anterior) => {
        selection();
        actions.copyToSet(exerciseId, setId, anterior);
      },
      onDelete: actions.removeSet,
      onMenu: (exerciseId, setId) => send({ type: 'OPEN_SET_MENU', exerciseId, setId }),
      onAddSet: actions.addSet,
      onExerciseMenu: (exerciseId) => send({ type: 'OPEN_EXERCISE_MENU', exerciseId }),
      onApplyTarget,
    }),
    [actions, onApplyTarget, onToggle, send],
  );

  const onPick = useCallback(
    (names: string[]) => {
      const current = flowRef.current;
      send({ type: 'CLOSE_SHEET' });
      if (names.length === 0 || current.phase !== 'picker') return;
      if (current.mode === 'single') {
        actions.patchExercise(current.exerciseId, { name: names[0] });
        return;
      }
      const counts = names.map((name) => Math.min(10, previousSession(historyRef.current, name)?.length ?? 1));
      actions.addExercises(names, counts);
    },
    [actions, flowRef, send],
  );

  const complete = useCallback(
    async (doneIds: string[], dropIds: string[]) => {
      if (isSessionFlowBusy(flowRef.current)) return;
      send({ type: 'START_FINISH' });
      try {
        await actions.finish(doneIds, dropIds);
        const session = stateRef.current;
        const summary = summarizeSession(session.exercises, historyRef.current, session.workout?.durationMinutes ?? 1);
        send({ type: 'FINISH_OK', summary });
      } catch (error) {
        console.error(error);
        send({ type: 'FINISH_ERR' });
        toast.show({ message: 'No se ha podido terminar el entreno. Inténtalo otra vez.', kind: 'error' });
      }
    },
    [actions, flowRef, send, stateRef],
  );

  // Las series vacías se descartan sin preguntar; si no queda ninguna hecha, se ofrece descartar.
  const proceed = useCallback(
    (doneIds: string[], dropIds: string[]) => {
      if (planFinish(stateRef.current.exercises).done + doneIds.length === 0) {
        send({ type: 'PROMPT_EMPTY' });
        return;
      }
      void complete(doneIds, dropIds);
    },
    [complete, send, stateRef],
  );

  const requestFinish = useCallback(async () => {
    if (flowRef.current.phase !== 'idle') return;
    await actions.flushAll();
    if (flowRef.current.phase !== 'idle') return;
    const plan = planFinish(stateRef.current.exercises);
    if (plan.unticked.length) {
      send({ type: 'PROMPT_UNTICKED', count: plan.unticked.length });
      return;
    }
    proceed([], plan.empty);
  }, [actions, flowRef, proceed, send, stateRef]);

  const onUnticked = useCallback(
    (choice: UntickedChoice) => {
      if (flowRef.current.phase !== 'unticked') return;
      if (choice === 'keep') {
        send({ type: 'CLOSE_SHEET' });
        return;
      }
      const plan = planFinish(stateRef.current.exercises);
      if (choice === 'mark') proceed(plan.unticked, plan.empty);
      else proceed([], [...plan.unticked, ...plan.empty]);
    },
    [flowRef, proceed, send, stateRef],
  );

  const discard = useCallback(async () => {
    const current = flowRef.current;
    if (current.phase !== 'confirmDiscard' && current.phase !== 'confirmEmpty') return;
    send({ type: 'START_DISCARD' });
    try {
      await actions.discard();
      toast.show({ message: liveRef.current ? 'Entreno descartado' : 'Entreno eliminado' });
      close();
    } catch (error) {
      console.error(error);
      toast.show({ message: 'No se ha podido borrar el entreno.', kind: 'error' });
    } finally {
      send({ type: 'DISCARD_DONE' });
    }
  }, [actions, close, flowRef, send]);

  const onWorkoutMenu = useCallback(
    (key: string) => {
      if (key === 'meta') send({ type: 'OPEN_WORKOUT_META' });
      else if (key === 'later') {
        send({ type: 'CLOSE_SHEET' });
        close();
      } else if (key === 'discard') send({ type: 'OPEN_CONFIRM_DISCARD' });
    },
    [close, send],
  );

  const onExerciseMenu = useCallback(
    (key: string) => {
      const current = flowRef.current;
      if (current.phase !== 'exerciseMenu') {
        send({ type: 'CLOSE_SHEET' });
        return;
      }
      const id = current.exerciseId;
      if (key === 'up' || key === 'down') {
        send({ type: 'CLOSE_SHEET' });
        actions.moveExercise(id, key === 'up' ? -1 : 1);
      } else if (key === 'replace') send({ type: 'OPEN_REPLACE_PICKER' });
      else if (key === 'notes') send({ type: 'OPEN_EXERCISE_NOTES' });
      else if (key === 'remove') {
        send({ type: 'CLOSE_SHEET' });
        actions.removeExercise(id);
      }
    },
    [actions, flowRef, send],
  );

  const onSetMenu = useCallback(
    (key: string) => {
      const current = flowRef.current;
      send({ type: 'CLOSE_SHEET' });
      if (key === 'remove' && current.phase === 'setMenu') {
        actions.removeSet(current.exerciseId, current.setId);
      }
    },
    [actions, flowRef, send],
  );

  const onSummaryDone = useCallback(() => {
    send({ type: 'CLOSE_SHEET' });
    close();
  }, [close, send]);

  const onSaveRoutine = useCallback(() => {
    send({ type: 'CLOSE_SHEET' });
    saveAsRoutine();
  }, [saveAsRoutine, send]);

  return {
    state,
    busy: isSessionFlowBusy(state),
    closeSheet,
    openWorkoutMenu,
    openAddPicker,
    handlers,
    onPick,
    requestFinish,
    onUnticked,
    discard,
    onWorkoutMenu,
    onExerciseMenu,
    onSetMenu,
    onSummaryDone,
    onSaveRoutine,
  };
};

export type SessionFlow = ReturnType<typeof useSessionFlow>;
