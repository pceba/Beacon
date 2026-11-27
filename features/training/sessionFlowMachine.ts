import { assertNever, MachineSpec } from '../../lib/machine';
import type { SessionSummary } from './sessionMath';

// Máquina de estados de los menús, selector y cierre de una sesión de entreno.
// Cada estado lleva exactamente los datos que necesita su hoja; en `finishing` y `discarding`
// no se puede abrir ninguna otra hoja ni lanzar una segunda acción concurrente.

export type SessionFlowState =
  | { phase: 'idle' }
  | { phase: 'workoutMenu' }
  | { phase: 'workoutMeta' }
  | { phase: 'exerciseMenu'; exerciseId: string }
  | { phase: 'exerciseNotes'; exerciseId: string }
  | { phase: 'setMenu'; exerciseId: string; setId: string }
  | { phase: 'picker'; mode: 'multi' }
  | { phase: 'picker'; mode: 'single'; exerciseId: string }
  | { phase: 'confirmDiscard' }
  | { phase: 'unticked'; count: number }
  | { phase: 'confirmEmpty' }
  | { phase: 'finishing' }
  | { phase: 'discarding' }
  | { phase: 'summary'; summary: SessionSummary };

export type SessionFlowEvent =
  | { type: 'OPEN_WORKOUT_MENU' }
  | { type: 'OPEN_WORKOUT_META' }
  | { type: 'OPEN_EXERCISE_MENU'; exerciseId: string }
  | { type: 'OPEN_EXERCISE_NOTES' }
  | { type: 'OPEN_SET_MENU'; exerciseId: string; setId: string }
  | { type: 'OPEN_ADD_PICKER' }
  | { type: 'OPEN_REPLACE_PICKER' }
  | { type: 'OPEN_CONFIRM_DISCARD' }
  | { type: 'PROMPT_UNTICKED'; count: number }
  | { type: 'PROMPT_EMPTY' }
  | { type: 'START_FINISH' }
  | { type: 'FINISH_OK'; summary: SessionSummary }
  | { type: 'FINISH_ERR' }
  | { type: 'START_DISCARD' }
  | { type: 'DISCARD_DONE' }
  | { type: 'CLOSE_SHEET' };

export const isSessionFlowBusy = (state: SessionFlowState) =>
  state.phase === 'finishing' || state.phase === 'discarding';

export const initialSessionFlowState = (): SessionFlowState => ({ phase: 'idle' });

export const transitionSessionFlow = (state: SessionFlowState, event: SessionFlowEvent): SessionFlowState => {
  switch (event.type) {
    case 'OPEN_WORKOUT_MENU':
      return state.phase === 'idle' ? { phase: 'workoutMenu' } : state;

    case 'OPEN_WORKOUT_META':
      return state.phase === 'idle' || state.phase === 'workoutMenu' ? { phase: 'workoutMeta' } : state;

    case 'OPEN_EXERCISE_MENU':
      return state.phase === 'idle' ? { phase: 'exerciseMenu', exerciseId: event.exerciseId } : state;

    case 'OPEN_EXERCISE_NOTES':
      return state.phase === 'exerciseMenu' ? { phase: 'exerciseNotes', exerciseId: state.exerciseId } : state;

    case 'OPEN_SET_MENU':
      return state.phase === 'idle' ? { phase: 'setMenu', exerciseId: event.exerciseId, setId: event.setId } : state;

    case 'OPEN_ADD_PICKER':
      return state.phase === 'idle' ? { phase: 'picker', mode: 'multi' } : state;

    case 'OPEN_REPLACE_PICKER':
      return state.phase === 'exerciseMenu' ? { phase: 'picker', mode: 'single', exerciseId: state.exerciseId } : state;

    case 'OPEN_CONFIRM_DISCARD':
      return state.phase === 'idle' || state.phase === 'workoutMenu' ? { phase: 'confirmDiscard' } : state;

    case 'PROMPT_UNTICKED':
      return state.phase === 'idle' ? { phase: 'unticked', count: event.count } : state;

    case 'PROMPT_EMPTY':
      return state.phase === 'idle' || state.phase === 'unticked' ? { phase: 'confirmEmpty' } : state;

    case 'START_FINISH':
      return state.phase === 'idle' || state.phase === 'unticked' ? { phase: 'finishing' } : state;

    case 'FINISH_OK':
      return state.phase === 'finishing' ? { phase: 'summary', summary: event.summary } : state;

    case 'FINISH_ERR':
      return state.phase === 'finishing' ? { phase: 'idle' } : state;

    case 'START_DISCARD':
      return state.phase === 'confirmDiscard' || state.phase === 'confirmEmpty' ? { phase: 'discarding' } : state;

    case 'DISCARD_DONE':
      return state.phase === 'discarding' ? { phase: 'idle' } : state;

    case 'CLOSE_SHEET':
      return isSessionFlowBusy(state) ? state : { phase: 'idle' };

    default:
      return assertNever(event);
  }
};

export const sessionFlowMachine: MachineSpec<SessionFlowState, SessionFlowEvent> = {
  name: 'sessionFlow',
  initial: initialSessionFlowState,
  transition: transitionSessionFlow,
};
