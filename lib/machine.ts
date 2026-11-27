import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

// Utilidades ligeras para máquinas de estados explícitas (cero dependencias).
// Cada máquina vive en un módulo puro `*Machine.ts` con uniones discriminadas para
// estado y evento, y una función `transition(state, event)` exhaustiva.

export const assertNever = (value: never, label = 'Estado o evento no contemplado'): never => {
  throw new Error(`${label}: ${JSON.stringify(value)}`);
};

export type Transition<State, Event> = (state: State, event: Event) => State;

export type MachineSpec<State, Event, Arg = undefined> = {
  readonly name: string;
  readonly initial: (arg: Arg) => State;
  readonly transition: Transition<State, Event>;
};

// Ejecuta una máquina pura en React manteniendo una referencia síncrona al último estado
// para guardas dentro de callbacks asíncronos sin cierres obsoletos.
export function useMachine<State, Event>(spec: MachineSpec<State, Event, undefined>): {
  state: State;
  stateRef: React.MutableRefObject<State>;
  send: (event: Event) => void;
};
export function useMachine<State, Event, Arg>(
  spec: MachineSpec<State, Event, Arg>,
  arg: Arg,
): {
  state: State;
  stateRef: React.MutableRefObject<State>;
  send: (event: Event) => void;
};
export function useMachine<State, Event, Arg = undefined>(spec: MachineSpec<State, Event, Arg>, arg?: Arg) {
  const [state, dispatch] = useReducer(spec.transition, arg as Arg, spec.initial);
  const stateRef = useRef(state);
  stateRef.current = state;

  const send = useCallback((event: Event) => {
    dispatch(event);
  }, []);

  return { state, stateRef, send };
}

// Máquina mínima de envío único: `idle` -> `submitting` -> `idle`.
// Evita envíos duplicados al pulsar dos veces rápido y no actualiza estado tras desmontar.
export type SubmissionPhase = 'idle' | 'submitting';

export const useSubmission = () => {
  const [phase, setPhase] = useState<SubmissionPhase>('idle');
  const phaseRef = useRef<SubmissionPhase>('idle');
  const mountedRef = useRef(true);

  useEffect(
    () => () => {
      mountedRef.current = false;
    },
    [],
  );

  const run = useCallback(async <T,>(task: () => Promise<T>): Promise<T | undefined> => {
    if (phaseRef.current === 'submitting') return undefined;
    phaseRef.current = 'submitting';
    setPhase('submitting');
    try {
      return await task();
    } finally {
      phaseRef.current = 'idle';
      if (mountedRef.current) setPhase('idle');
    }
  }, []);

  return {
    phase,
    submitting: phase === 'submitting',
    run,
  };
};
