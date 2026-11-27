import { assertNever, MachineSpec } from '../../lib/machine';
import type { ToastPayload } from '../../lib/toast';

// Ciclo de vida de los avisos (Toast):
//   hidden ──SHOW──▶ visible ──(TIMEOUT | ACTION_PRESSED | ROUTE_CHANGED sin acción)──▶ hidden
//                      │
//                SWIPE_DISMISS ──▶ dismissing ──DISMISS_DONE──▶ hidden
//   Los avisos con acción («Deshacer») sobreviven a un cambio de pantalla; cualquier nuevo SHOW reemplaza al actual.

export type ActiveToast = ToastPayload & { id: number };

export type ToastState =
  | { phase: 'hidden'; route: string; hasRoute: boolean; nextId: number }
  | { phase: 'visible'; route: string; hasRoute: boolean; nextId: number; item: ActiveToast }
  | { phase: 'dismissing'; route: string; hasRoute: boolean; nextId: number; item: ActiveToast };

export type ToastEvent =
  | { type: 'SHOW'; payload: ToastPayload }
  | { type: 'ROUTE_CHANGED'; route: string }
  | { type: 'TIMEOUT'; id: number }
  | { type: 'SWIPE_DISMISS'; id: number }
  | { type: 'DISMISS_DONE'; id: number }
  | { type: 'ACTION_PRESSED'; id: number };

export const TOAST_DURATION_MS = 4000;
export const TOAST_ACTION_DURATION_MS = 6000;

export const initialToastState = (route = 'Today'): ToastState => ({
  phase: 'hidden',
  route,
  hasRoute: false,
  nextId: 1,
});

export const transitionToast = (state: ToastState, event: ToastEvent): ToastState => {
  switch (event.type) {
    case 'SHOW':
      return {
        phase: 'visible',
        route: state.route,
        hasRoute: state.hasRoute,
        nextId: state.nextId + 1,
        item: { ...event.payload, id: state.nextId },
      };

    case 'ROUTE_CHANGED': {
      const changed = state.hasRoute && state.route !== event.route;
      if (changed && state.phase === 'visible' && !state.item.action) {
        return { phase: 'hidden', route: event.route, hasRoute: true, nextId: state.nextId };
      }
      if (state.route === event.route && state.hasRoute) return state;
      return { ...state, route: event.route, hasRoute: true };
    }

    case 'TIMEOUT':
    case 'ACTION_PRESSED':
      if (state.phase !== 'visible' || state.item.id !== event.id) return state;
      return { phase: 'hidden', route: state.route, hasRoute: state.hasRoute, nextId: state.nextId };

    case 'SWIPE_DISMISS':
      if (state.phase !== 'visible' || state.item.id !== event.id) return state;
      return {
        phase: 'dismissing',
        route: state.route,
        hasRoute: state.hasRoute,
        nextId: state.nextId,
        item: state.item,
      };

    case 'DISMISS_DONE':
      if (state.phase !== 'dismissing' || state.item.id !== event.id) return state;
      return { phase: 'hidden', route: state.route, hasRoute: state.hasRoute, nextId: state.nextId };

    default:
      return assertNever(event);
  }
};

export const toastMachine: MachineSpec<ToastState, ToastEvent, string | undefined> = {
  name: 'toast',
  initial: (route) => initialToastState(route),
  transition: transitionToast,
};
