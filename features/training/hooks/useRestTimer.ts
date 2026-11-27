import { useCallback, useEffect } from 'react';
import { light } from '../../../lib/haptics';
import { useMachine } from '../../../lib/machine';
import { getStored, setStored } from '../../../lib/storage';
import {
  ActiveRest,
  clampRestSeconds,
  REST_DEFAULT,
  REST_DONE_MS,
  restDurationOf,
  restTimerMachine,
} from '../restTimerMachine';

export { REST_DEFAULT };
export type Rest = ActiveRest;

const KEY = 'lifepp_rest_seconds';

export const useRestTimer = () => {
  const { state, stateRef, send } = useMachine(restTimerMachine);

  useEffect(() => {
    let active = true;
    getStored(KEY)
      .then((raw) => {
        if (!active || raw == null) return;
        const value = Number(raw);
        if (!Number.isFinite(value)) return;
        send({ type: 'HYDRATE', storedSeconds: value });
      })
      .catch((error) => console.error(error));
    return () => {
      active = false;
    };
  }, [send]);

  // Transición exacta de running -> finished sin repintar la pantalla padre cada segundo.
  const endsAt = state.phase === 'running' ? state.endsAt : null;
  useEffect(() => {
    if (endsAt == null) return;
    const delay = Math.max(0, endsAt - Date.now());
    const timer = setTimeout(() => send({ type: 'TICK', now: Date.now() }), delay);
    return () => clearTimeout(timer);
  }, [endsAt, send]);

  // Al terminar, avisa con háptico y vuelve a `idle` tras mostrar el mensaje 2 s.
  useEffect(() => {
    if (state.phase !== 'finished') return;
    light();
    const timer = setTimeout(() => send({ type: 'EXPIRE_DONE' }), REST_DONE_MS);
    return () => clearTimeout(timer);
  }, [send, state.phase]);

  const persist = useCallback((value: number) => {
    setStored(KEY, String(value)).catch((error) => console.error(error));
  }, []);

  const start = useCallback(() => {
    send({ type: 'START', now: Date.now() });
  }, [send]);

  const adjust = useCallback(
    (delta: number) => {
      const current = stateRef.current;
      if (current.phase !== 'running') return;
      const nextTotal = clampRestSeconds(current.total + delta);
      persist(nextTotal);
      send({ type: 'ADJUST', deltaSeconds: delta, now: Date.now() });
    },
    [persist, send, stateRef],
  );

  const stop = useCallback(() => {
    send({ type: 'SKIP' });
  }, [send]);

  const toggleEnabled = useCallback(() => {
    const nextValue = stateRef.current.phase === 'disabled' ? REST_DEFAULT : 0;
    persist(nextValue);
    send({ type: 'TOGGLE_ENABLED' });
  }, [persist, send, stateRef]);

  const rest: ActiveRest | null = state.phase === 'running' || state.phase === 'finished' ? state : null;
  const seconds = restDurationOf(state);

  return { rest, seconds, start, adjust, stop, toggleEnabled };
};
