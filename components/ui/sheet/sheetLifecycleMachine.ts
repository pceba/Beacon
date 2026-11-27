import { assertNever } from '../../../lib/machine';

// Ciclo de vida explícito de una hoja inferior (`SheetLayer`):
//   unmounted ──SHOW──▶ measuring ──MEASURED──▶ open ──HIDE──▶ closing ──CLOSE_FINISHED──▶ unmounted | parked
//   parked (measured=true) ──SHOW──▶ open
//   closing ──SHOW──▶ open  (interrumpe el cierre sin desmontar)
//   measuring ──HIDE──▶ unmounted | parked  (evita animar 4000 px antes de medir)

export type SheetLifecycleState =
  | { phase: 'unmounted'; measured: false }
  | { phase: 'parked'; measured: boolean }
  | { phase: 'measuring'; measured: false }
  | { phase: 'open'; measured: true }
  | { phase: 'closing'; measured: true };

export type SheetLifecycleEvent =
  | { type: 'SHOW'; keepMounted: boolean }
  | { type: 'HIDE'; keepMounted: boolean }
  | { type: 'MEASURED'; height: number }
  | { type: 'CLOSE_FINISHED'; keepMounted: boolean };

export type SheetLifecycleEffect = 'none' | 'animateOpen' | 'parkAndOpen' | 'parkAtMeasured' | 'animateClose' | 'resetHeight';

export type SheetLifecycleResult = {
  state: SheetLifecycleState;
  effect: SheetLifecycleEffect;
};

export const initialSheetLifecycle = (keepMounted: boolean): SheetLifecycleState =>
  keepMounted ? { phase: 'parked', measured: false } : { phase: 'unmounted', measured: false };

export const stepSheetLifecycle = (state: SheetLifecycleState, event: SheetLifecycleEvent): SheetLifecycleResult => {
  switch (event.type) {
    case 'SHOW':
      switch (state.phase) {
        case 'unmounted':
          return { state: { phase: 'measuring', measured: false }, effect: 'none' };
        case 'parked':
          return state.measured
            ? { state: { phase: 'open', measured: true }, effect: 'animateOpen' }
            : { state: { phase: 'measuring', measured: false }, effect: 'none' };
        case 'measuring':
        case 'open':
          return { state, effect: 'none' };
        case 'closing':
          return { state: { phase: 'open', measured: true }, effect: 'animateOpen' };
        default:
          return assertNever(state);
      }

    case 'HIDE':
      switch (state.phase) {
        case 'unmounted':
        case 'parked':
        case 'closing':
          return { state, effect: 'none' };
        case 'measuring':
          return event.keepMounted
            ? { state: { phase: 'parked', measured: false }, effect: 'none' }
            : { state: { phase: 'unmounted', measured: false }, effect: 'resetHeight' };
        case 'open':
          return { state: { phase: 'closing', measured: true }, effect: 'animateClose' };
        default:
          return assertNever(state);
      }

    case 'MEASURED':
      if (event.height <= 0) return { state, effect: 'none' };
      switch (state.phase) {
        case 'measuring':
          return { state: { phase: 'open', measured: true }, effect: 'parkAndOpen' };
        case 'parked':
          return { state: { phase: 'parked', measured: true }, effect: 'parkAtMeasured' };
        case 'open':
        case 'closing':
        case 'unmounted':
          return { state, effect: 'none' };
        default:
          return assertNever(state);
      }

    case 'CLOSE_FINISHED':
      if (state.phase !== 'closing') return { state, effect: 'none' };
      return event.keepMounted
        ? { state: { phase: 'parked', measured: true }, effect: 'none' }
        : { state: { phase: 'unmounted', measured: false }, effect: 'resetHeight' };

    default:
      return assertNever(event);
  }
};
