import { assertNever, MachineSpec } from '../../lib/machine';

// Temporizador de descanso entre series:
//   disabled ◀──TOGGLE_ENABLED──▶ idle ──START──▶ running ──TICK (vencido)──▶ finished ──EXPIRE_DONE──▶ idle
//                                  ▲                │                             │
//                                  └─────SKIP───────┴─────────────SKIP────────────┘
// 90 s por defecto, de 15 en 15 entre 30 y 300; en almacenamiento 0 significa desactivado.

export const REST_DEFAULT = 90;
export const REST_MIN = 30;
export const REST_MAX = 300;
export const REST_DONE_MS = 2000;

export const clampRestSeconds = (value: number) =>
  Math.min(REST_MAX, Math.max(REST_MIN, Math.round(value / 15) * 15));

export type RestTimerState =
  | { phase: 'disabled' }
  | { phase: 'idle'; durationSeconds: number }
  | { phase: 'running'; durationSeconds: number; endsAt: number; total: number }
  | { phase: 'finished'; durationSeconds: number };

export type ActiveRest = Extract<RestTimerState, { phase: 'running' | 'finished' }>;

export type RestTimerEvent =
  | { type: 'HYDRATE'; storedSeconds: number }
  | { type: 'START'; now: number }
  | { type: 'ADJUST'; deltaSeconds: number; now: number }
  | { type: 'TICK'; now: number }
  | { type: 'EXPIRE_DONE' }
  | { type: 'SKIP' }
  | { type: 'TOGGLE_ENABLED' };

export const restDurationOf = (state: RestTimerState): number =>
  state.phase === 'disabled' ? 0 : state.durationSeconds;

export const initialRestTimerState = (): RestTimerState => ({
  phase: 'idle',
  durationSeconds: REST_DEFAULT,
});

export const transitionRestTimer = (state: RestTimerState, event: RestTimerEvent): RestTimerState => {
  switch (event.type) {
    case 'HYDRATE': {
      if (!Number.isFinite(event.storedSeconds)) return state;
      if (event.storedSeconds <= 0) return { phase: 'disabled' };
      const durationSeconds = clampRestSeconds(event.storedSeconds);
      if (state.phase === 'running') {
        return { ...state, durationSeconds };
      }
      if (state.phase === 'finished') {
        return { phase: 'finished', durationSeconds };
      }
      return { phase: 'idle', durationSeconds };
    }

    case 'START': {
      if (state.phase === 'disabled') return state;
      const total = state.durationSeconds;
      return { phase: 'running', durationSeconds: total, endsAt: event.now + total * 1000, total };
    }

    case 'ADJUST': {
      if (state.phase !== 'running') return state;
      const total = clampRestSeconds(state.total + event.deltaSeconds);
      const endsAt = state.endsAt + (total - state.total) * 1000;
      if (endsAt <= event.now) {
        return { phase: 'finished', durationSeconds: total };
      }
      return { phase: 'running', durationSeconds: total, endsAt, total };
    }

    case 'TICK': {
      if (state.phase !== 'running') return state;
      if (event.now >= state.endsAt) {
        return { phase: 'finished', durationSeconds: state.durationSeconds };
      }
      return state;
    }

    case 'EXPIRE_DONE':
      return state.phase === 'finished' ? { phase: 'idle', durationSeconds: state.durationSeconds } : state;

    case 'SKIP':
      if (state.phase === 'running' || state.phase === 'finished') {
        return { phase: 'idle', durationSeconds: state.durationSeconds };
      }
      return state;

    case 'TOGGLE_ENABLED':
      return state.phase === 'disabled' ? { phase: 'idle', durationSeconds: REST_DEFAULT } : { phase: 'disabled' };

    default:
      return assertNever(event);
  }
};

export const restTimerMachine: MachineSpec<RestTimerState, RestTimerEvent> = {
  name: 'restTimer',
  initial: initialRestTimerState,
  transition: transitionRestTimer,
};
