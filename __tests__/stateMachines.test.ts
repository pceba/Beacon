import { emailCodeMachine, initialEmailCodeState, transitionEmailCode } from '../components/auth/emailCodeMachine';
import { initialSheetLifecycle, stepSheetLifecycle } from '../components/ui/sheet/sheetLifecycleMachine';
import { initialToastState, transitionToast } from '../components/ui/toastMachine';
import { initialPlanNavState, transitionPlanNav } from '../features/plan/planNavigationMachine';
import { initialRestTimerState, REST_DEFAULT, restDurationOf, transitionRestTimer } from '../features/training/restTimerMachine';
import { initialSessionFlowState, isSessionFlowBusy, transitionSessionFlow } from '../features/training/sessionFlowMachine';
import { initialConnectorState, transitionConnector } from '../screens/modals/settingsMachine';
import { fromKey } from '../utils/dates';

describe('sheetLifecycleMachine', () => {
  it('mide antes de abrir una hoja desmontable y resetea al cerrar', () => {
    let state = initialSheetLifecycle(false);
    expect(state).toEqual({ phase: 'unmounted', measured: false });

    let res = stepSheetLifecycle(state, { type: 'SHOW', keepMounted: false });
    expect(res).toEqual({ state: { phase: 'measuring', measured: false }, effect: 'none' });
    state = res.state;

    res = stepSheetLifecycle(state, { type: 'MEASURED', height: 320 });
    expect(res).toEqual({ state: { phase: 'open', measured: true }, effect: 'parkAndOpen' });
    state = res.state;

    res = stepSheetLifecycle(state, { type: 'HIDE', keepMounted: false });
    expect(res).toEqual({ state: { phase: 'closing', measured: true }, effect: 'animateClose' });
    state = res.state;

    res = stepSheetLifecycle(state, { type: 'CLOSE_FINISHED', keepMounted: false });
    expect(res).toEqual({ state: { phase: 'unmounted', measured: false }, effect: 'resetHeight' });
  });

  it('evita animar el cierre si se oculta antes de medir', () => {
    const measuring = stepSheetLifecycle(initialSheetLifecycle(false), { type: 'SHOW', keepMounted: false }).state;
    const hidden = stepSheetLifecycle(measuring, { type: 'HIDE', keepMounted: false });
    expect(hidden).toEqual({ state: { phase: 'unmounted', measured: false }, effect: 'resetHeight' });
  });

  it('interrumpe el cierre al reabrir e ignora el callback obsoleto', () => {
    let state = stepSheetLifecycle(initialSheetLifecycle(true), { type: 'MEASURED', height: 400 }).state;
    expect(state).toEqual({ phase: 'parked', measured: true });

    state = stepSheetLifecycle(state, { type: 'SHOW', keepMounted: true }).state;
    expect(state.phase).toBe('open');

    state = stepSheetLifecycle(state, { type: 'HIDE', keepMounted: true }).state;
    expect(state.phase).toBe('closing');

    const reopened = stepSheetLifecycle(state, { type: 'SHOW', keepMounted: true });
    expect(reopened).toEqual({ state: { phase: 'open', measured: true }, effect: 'animateOpen' });

    // El callback tardío del cierre cancelado no desmonta ni aparca la hoja.
    const stale = stepSheetLifecycle(reopened.state, { type: 'CLOSE_FINISHED', keepMounted: true });
    expect(stale).toEqual({ state: reopened.state, effect: 'none' });
  });
});

describe('toastMachine', () => {
  it('oculta avisos normales al cambiar de pantalla y conserva los que tienen acción', () => {
    let state = initialToastState('Today');
    state = transitionToast(state, { type: 'ROUTE_CHANGED', route: 'Today' });
    state = transitionToast(state, { type: 'SHOW', payload: { message: 'Guardado' } });
    expect(state.phase).toBe('visible');

    state = transitionToast(state, { type: 'ROUTE_CHANGED', route: 'PlanHomeScreen' });
    expect(state.phase).toBe('hidden');

    state = transitionToast(state, {
      type: 'SHOW',
      payload: { message: 'Eliminado', action: { label: 'Deshacer', onPress: () => undefined } },
    });
    state = transitionToast(state, { type: 'ROUTE_CHANGED', route: 'Today' });
    expect(state.phase).toBe('visible');
  });

  it('permite animar swipe-out y ignora cierres obsoletos si llega otro aviso', () => {
    let state = transitionToast(initialToastState(), { type: 'SHOW', payload: { message: 'Uno' } });
    if (state.phase !== 'visible') throw new Error('expected visible');
    const firstId = state.item.id;

    state = transitionToast(state, { type: 'SWIPE_DISMISS', id: firstId });
    expect(state.phase).toBe('dismissing');

    state = transitionToast(state, { type: 'SHOW', payload: { message: 'Dos' } });
    expect(state.phase).toBe('visible');

    // El final de la animación del primero no puede ocultar el segundo.
    state = transitionToast(state, { type: 'DISMISS_DONE', id: firstId });
    expect(state.phase).toBe('visible');
    if (state.phase === 'visible') expect(state.item.message).toBe('Dos');
  });
});

describe('emailCodeMachine', () => {
  it('valida, avanza al código, permite cambiar email y descarta respuestas tras reset', () => {
    let state = emailCodeMachine.initial(undefined);
    state = transitionEmailCode(state, { type: 'EDIT_EMAIL', value: 'sin-arroba' });
    state = transitionEmailCode(state, { type: 'SUBMIT_EMAIL' });
    expect(state).toMatchObject({ step: 'email', status: 'editing', error: 'Escribe un email válido.' });

    state = transitionEmailCode(state, { type: 'EDIT_EMAIL', value: '  Ana@Test.com ' });
    expect(state.error).toBeNull();
    state = transitionEmailCode(state, { type: 'SUBMIT_EMAIL' });
    expect(state).toMatchObject({ step: 'email', status: 'sending', email: 'ana@test.com' });
    const req1 = state.requestId;

    state = transitionEmailCode(state, { type: 'REQUEST_OK', requestId: req1, email: 'ana@test.com' });
    expect(state).toMatchObject({ step: 'code', status: 'editing', email: 'ana@test.com', code: '' });

    state = transitionEmailCode(state, { type: 'EDIT_CODE', value: '12a34567' });
    expect(state.step === 'code' && state.code).toBe('123456');

    // Mientras verifica no se puede reenviar ni volver atrás.
    state = transitionEmailCode(state, { type: 'SUBMIT_CODE' });
    expect(state.status).toBe('verifying');
    const verifyReq = state.requestId;
    expect(transitionEmailCode(state, { type: 'RESEND_CODE' })).toBe(state);
    expect(transitionEmailCode(state, { type: 'BACK_TO_EMAIL' })).toBe(state);

    // Un reset invalida la petición en vuelo.
    state = transitionEmailCode(state, { type: 'RESET' });
    expect(state).toMatchObject({ step: 'email', email: '', status: 'editing' });
    expect(transitionEmailCode(state, { type: 'VERIFY_ERR', requestId: verifyReq, message: 'tarde' })).toBe(state);
  });

  it('vuelve al paso de email conservando la dirección', () => {
    let state = initialEmailCodeState();
    state = transitionEmailCode(state, { type: 'EDIT_EMAIL', value: 'a@b.es' });
    state = transitionEmailCode(state, { type: 'SUBMIT_EMAIL' });
    state = transitionEmailCode(state, { type: 'REQUEST_OK', requestId: state.requestId, email: 'a@b.es' });
    state = transitionEmailCode(state, { type: 'BACK_TO_EMAIL' });
    expect(state).toMatchObject({ step: 'email', email: 'a@b.es', status: 'editing' });
  });
});

describe('connectorMachine (Settings)', () => {
  it('impide acciones concurrentes y limpia el enlace al desconectar', () => {
    let state = initialConnectorState();
    expect(state.phase).toBe('loading');

    state = transitionConnector(state, {
      type: 'LOADED',
      status: { account: true, active: false, createdAt: null, lastUsedAt: null },
    });
    expect(state).toEqual({ phase: 'disconnected', account: true, working: 'idle' });

    state = transitionConnector(state, { type: 'CREATE_START' });
    expect(state).toMatchObject({ phase: 'disconnected', working: 'creating' });
    // No se puede revocar ni volver a crear mientras crea.
    expect(transitionConnector(state, { type: 'CREATE_START' })).toBe(state);
    expect(transitionConnector(state, { type: 'REVOKE_START' })).toBe(state);

    state = transitionConnector(state, { type: 'CREATE_OK', url: 'https://example/lpp_123' });
    expect(state).toEqual({ phase: 'connected', lastUsedAt: null, link: 'https://example/lpp_123', working: 'idle' });

    // Refrescar el estado conserva el enlace recién generado.
    state = transitionConnector(state, {
      type: 'LOADED',
      status: { account: true, active: true, createdAt: '2026-10-01', lastUsedAt: null },
    });
    expect(state).toEqual({ phase: 'connected', lastUsedAt: null, link: 'https://example/lpp_123', working: 'idle' });

    state = transitionConnector(state, { type: 'REVOKE_START' });
    expect(state).toMatchObject({ phase: 'connected', working: 'revoking' });
    expect(transitionConnector(state, { type: 'CREATE_START' })).toBe(state);

    state = transitionConnector(state, { type: 'REVOKE_OK' });
    expect(state).toEqual({ phase: 'disconnected', account: true, working: 'idle' });
  });
});

describe('sessionFlowMachine', () => {
  it('mantiene el payload obligatorio en cada hoja y bloquea acciones mientras termina o descarta', () => {
    let state = initialSessionFlowState();
    state = transitionSessionFlow(state, { type: 'OPEN_EXERCISE_MENU', exerciseId: 'ex-1' });
    expect(state).toEqual({ phase: 'exerciseMenu', exerciseId: 'ex-1' });

    state = transitionSessionFlow(state, { type: 'OPEN_REPLACE_PICKER' });
    expect(state).toEqual({ phase: 'picker', mode: 'single', exerciseId: 'ex-1' });

    state = transitionSessionFlow(state, { type: 'CLOSE_SHEET' });
    expect(state).toEqual({ phase: 'idle' });

    state = transitionSessionFlow(state, { type: 'PROMPT_UNTICKED', count: 2 });
    expect(state).toEqual({ phase: 'unticked', count: 2 });

    state = transitionSessionFlow(state, { type: 'START_FINISH' });
    expect(isSessionFlowBusy(state)).toBe(true);
    // Mientras termina no se puede abrir otro menú ni cerrar la hoja.
    expect(transitionSessionFlow(state, { type: 'OPEN_WORKOUT_MENU' })).toBe(state);
    expect(transitionSessionFlow(state, { type: 'CLOSE_SHEET' })).toBe(state);

    const summary = { durationMinutes: 45, volumeKg: 2400, setsDone: 12, prs: [] };
    state = transitionSessionFlow(state, { type: 'FINISH_OK', summary });
    expect(state).toEqual({ phase: 'summary', summary });
  });
});

describe('restTimerMachine', () => {
  it('avanza idle -> running -> finished -> idle y soporta ajustes y desactivación', () => {
    let state = initialRestTimerState();
    expect(restDurationOf(state)).toBe(REST_DEFAULT);

    state = transitionRestTimer(state, { type: 'START', now: 1000 });
    expect(state).toEqual({ phase: 'running', durationSeconds: 90, endsAt: 91_000, total: 90 });

    state = transitionRestTimer(state, { type: 'ADJUST', deltaSeconds: -15, now: 10_000 });
    expect(state).toEqual({ phase: 'running', durationSeconds: 75, endsAt: 76_000, total: 75 });

    // Si el ajuste lleva el fin por debajo de `now`, pasa directamente a `finished`.
    state = transitionRestTimer(state, { type: 'ADJUST', deltaSeconds: -15, now: 70_000 });
    expect(state).toEqual({ phase: 'finished', durationSeconds: 60 });

    state = transitionRestTimer(state, { type: 'EXPIRE_DONE' });
    expect(state).toEqual({ phase: 'idle', durationSeconds: 60 });

    state = transitionRestTimer(state, { type: 'TOGGLE_ENABLED' });
    expect(state).toEqual({ phase: 'disabled' });
    expect(restDurationOf(state)).toBe(0);
    // Arrancar estando desactivado no hace nada.
    expect(transitionRestTimer(state, { type: 'START', now: 100_000 })).toBe(state);
  });
});

describe('planNavigationMachine', () => {
  it('sincroniza día seleccionado e índices de mes y semana en cada transición', () => {
    const origin = fromKey('2026-10-21');
    let state = initialPlanNavState({ origin, today: '2026-10-21' });
    expect(state.phase).toBe('hydrating');

    state = transitionPlanNav(state, { type: 'HYDRATED', view: 'week' });
    expect(state).toMatchObject({ phase: 'ready', view: 'week', selected: '2026-10-21' });

    const beforeWeek = state.weekIndex;
    state = transitionPlanNav(state, { type: 'SHIFT_DAYS', days: 7 });
    expect(state.selected).toBe('2026-10-28');
    expect(state.weekIndex).toBe(beforeWeek + 1);

    state = transitionPlanNav(state, { type: 'OPEN_DAY', key: '2026-11-05' });
    expect(state.view).toBe('day');
    expect(state.selected).toBe('2026-11-05');
    expect(state.monthIndex).toBe(initialPlanNavState({ origin, today: '2026-10-21' }).monthIndex + 1);
  });
});
