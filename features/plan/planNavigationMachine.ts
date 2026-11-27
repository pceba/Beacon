import { assertNever, MachineSpec } from '../../lib/machine';
import { addDays, fromKey, keyOf } from '../../utils/dates';
import { monthIndexOf, PlanView, weekIndexOf } from './planPeriods';

// Estado sincronizado de navegación en Plan (Mes · Semana · Día · Lista):
//   hydrating ──HYDRATED──▶ ready
// Mantiene `selected`, `monthIndex` y `weekIndex` siempre coherentes con `origin`
// y controla la hoja «Añadir» dentro de la misma máquina.

export type PlanNavState = {
  phase: 'hydrating' | 'ready';
  origin: Date;
  view: PlanView;
  selected: string;
  monthIndex: number;
  weekIndex: number;
  addSheetOpen: boolean;
};

export type PlanNavEvent =
  | { type: 'HYDRATED'; view: PlanView }
  | { type: 'CHANGE_VIEW'; view: PlanView }
  | { type: 'SELECT_DAY'; key: string }
  | { type: 'OPEN_DAY'; key: string }
  | { type: 'SHIFT_DAYS'; days: number }
  | { type: 'SET_MONTH_INDEX'; index: number }
  | { type: 'SET_WEEK_INDEX'; index: number }
  | { type: 'OPEN_ADD' }
  | { type: 'CLOSE_ADD' };

export type PlanNavInit = {
  origin: Date;
  today: string;
};

const syncIndexes = (date: Date, origin: Date) => ({
  monthIndex: monthIndexOf(date, origin),
  weekIndex: weekIndexOf(date, origin),
});

export const initialPlanNavState = ({ origin, today }: PlanNavInit): PlanNavState => ({
  phase: 'hydrating',
  origin,
  view: 'month',
  selected: today,
  ...syncIndexes(origin, origin),
  addSheetOpen: false,
});

export const transitionPlanNav = (state: PlanNavState, event: PlanNavEvent): PlanNavState => {
  switch (event.type) {
    case 'HYDRATED':
      if (state.phase === 'ready') return state;
      return { ...state, phase: 'ready', view: event.view };

    case 'CHANGE_VIEW': {
      const date = fromKey(state.selected);
      return {
        ...state,
        phase: 'ready',
        view: event.view,
        ...syncIndexes(date, state.origin),
      };
    }

    case 'SELECT_DAY': {
      const date = fromKey(event.key);
      return {
        ...state,
        selected: event.key,
        ...syncIndexes(date, state.origin),
      };
    }

    case 'OPEN_DAY': {
      const date = fromKey(event.key);
      return {
        ...state,
        phase: 'ready',
        view: 'day',
        selected: event.key,
        ...syncIndexes(date, state.origin),
      };
    }

    case 'SHIFT_DAYS': {
      const nextDate = addDays(fromKey(state.selected), event.days);
      return {
        ...state,
        selected: keyOf(nextDate),
        ...syncIndexes(nextDate, state.origin),
      };
    }

    case 'SET_MONTH_INDEX':
      return state.monthIndex === event.index ? state : { ...state, monthIndex: event.index };

    case 'SET_WEEK_INDEX':
      return state.weekIndex === event.index ? state : { ...state, weekIndex: event.index };

    case 'OPEN_ADD':
      return state.addSheetOpen ? state : { ...state, addSheetOpen: true };

    case 'CLOSE_ADD':
      return state.addSheetOpen ? { ...state, addSheetOpen: false } : state;

    default:
      return assertNever(event);
  }
};

export const planNavigationMachine: MachineSpec<PlanNavState, PlanNavEvent, PlanNavInit> = {
  name: 'planNavigation',
  initial: initialPlanNavState,
  transition: transitionPlanNav,
};
