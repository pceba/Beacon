import { assertNever, MachineSpec } from '../../lib/machine';

// Flujo de verificación por código de 6 cifras:
//   email (editing <-> sending) ──REQUEST_OK──▶ code (editing <-> verifying | resending) ──VERIFY_OK──▶ email (reset)
//                                                 └──BACK_TO_EMAIL──▶ email (editing)
//   Cada envío incrementa `requestId` para ignorar respuestas obsoletas si el usuario cierra o vuelve atrás.

export type EmailCodeState =
  | {
      step: 'email';
      email: string;
      status: 'editing' | 'sending';
      error: string | null;
      requestId: number;
    }
  | {
      step: 'code';
      email: string;
      code: string;
      status: 'editing' | 'resending' | 'verifying';
      error: string | null;
      requestId: number;
    };

export type EmailCodeEvent =
  | { type: 'EDIT_EMAIL'; value: string }
  | { type: 'EDIT_CODE'; value: string }
  | { type: 'SUBMIT_EMAIL' }
  | { type: 'RESEND_CODE' }
  | { type: 'BACK_TO_EMAIL' }
  | { type: 'REQUEST_OK'; requestId: number; email: string }
  | { type: 'REQUEST_ERR'; requestId: number; message: string }
  | { type: 'SUBMIT_CODE' }
  | { type: 'VERIFY_OK'; requestId: number }
  | { type: 'VERIFY_ERR'; requestId: number; message: string }
  | { type: 'RESET' };

export const initialEmailCodeState = (): EmailCodeState => ({
  step: 'email',
  email: '',
  status: 'editing',
  error: null,
  requestId: 0,
});

export const normalizeEmail = (value: string) => value.trim().toLowerCase();

export const isEmailValid = (value: string) => normalizeEmail(value).includes('@');

export const sanitizeOtpCode = (value: string) => value.replace(/\D/g, '').slice(0, 6);

export const transitionEmailCode = (state: EmailCodeState, event: EmailCodeEvent): EmailCodeState => {
  switch (event.type) {
    case 'EDIT_EMAIL':
      if (state.step !== 'email' || state.status !== 'editing') return state;
      return { ...state, email: event.value, error: null };

    case 'EDIT_CODE':
      if (state.step !== 'code' || state.status !== 'editing') return state;
      return { ...state, code: sanitizeOtpCode(event.value), error: null };

    case 'SUBMIT_EMAIL': {
      if (state.step !== 'email' || state.status !== 'editing') return state;
      const next = normalizeEmail(state.email);
      if (!next.includes('@')) {
        return { ...state, error: 'Escribe un email válido.' };
      }
      return { ...state, email: next, status: 'sending', error: null, requestId: state.requestId + 1 };
    }

    case 'RESEND_CODE':
      if (state.step !== 'code' || state.status !== 'editing') return state;
      return { ...state, status: 'resending', error: null, requestId: state.requestId + 1 };

    case 'BACK_TO_EMAIL':
      if (state.step !== 'code' || state.status !== 'editing') return state;
      return {
        step: 'email',
        email: state.email,
        status: 'editing',
        error: null,
        requestId: state.requestId + 1,
      };

    case 'REQUEST_OK':
      if (event.requestId !== state.requestId) return state;
      if ((state.step === 'email' && state.status === 'sending') || (state.step === 'code' && state.status === 'resending')) {
        return {
          step: 'code',
          email: event.email,
          code: '',
          status: 'editing',
          error: null,
          requestId: state.requestId,
        };
      }
      return state;

    case 'REQUEST_ERR':
      if (event.requestId !== state.requestId) return state;
      if (state.step === 'email' && state.status === 'sending') {
        return { ...state, status: 'editing', error: event.message };
      }
      if (state.step === 'code' && state.status === 'resending') {
        return { ...state, status: 'editing', error: event.message };
      }
      return state;

    case 'SUBMIT_CODE':
      if (state.step !== 'code' || state.status !== 'editing') return state;
      if (state.code.trim().length < 6) {
        return { ...state, error: 'El código tiene 6 cifras.' };
      }
      return { ...state, status: 'verifying', error: null, requestId: state.requestId + 1 };

    case 'VERIFY_OK':
      if (state.step !== 'code' || state.status !== 'verifying' || event.requestId !== state.requestId) return state;
      return { step: 'email', email: '', status: 'editing', error: null, requestId: state.requestId + 1 };

    case 'VERIFY_ERR':
      if (state.step !== 'code' || state.status !== 'verifying' || event.requestId !== state.requestId) return state;
      return { ...state, status: 'editing', error: event.message };

    case 'RESET':
      return {
        step: 'email',
        email: '',
        status: 'editing',
        error: null,
        requestId: state.requestId + 1,
      };

    default:
      return assertNever(event);
  }
};

export const emailCodeMachine: MachineSpec<EmailCodeState, EmailCodeEvent> = {
  name: 'emailCode',
  initial: initialEmailCodeState,
  transition: transitionEmailCode,
};
