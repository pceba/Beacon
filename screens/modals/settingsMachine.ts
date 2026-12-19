import { assertNever, MachineSpec } from '../../lib/machine';
import type { ConnectorStatus } from '../../services/claudeConnector';

// Máquina del conector MCP de Claude en Ajustes:
//   loading ──LOADED──▶ disconnected (idle | creating) ◀──REVOKE_OK── connected (idle | creating | revoking)
//                                      └──CREATE_OK────────────────────────▶┘
// Garantiza que nunca conviven un alta y una revocación a la vez, ni un enlace en estado desconectado.

export type ConnectorState =
  | { phase: 'loading' }
  | { phase: 'disconnected'; account: boolean; working: 'idle' | 'creating' }
  | { phase: 'connected'; lastUsedAt: string | null; link: string | null; working: 'idle' | 'creating' | 'revoking' };

export type ConnectorEvent =
  | { type: 'LOADED'; status: ConnectorStatus }
  | { type: 'LOAD_FAILED' }
  | { type: 'CREATE_START' }
  | { type: 'CREATE_OK'; url: string }
  | { type: 'CREATE_ERR' }
  | { type: 'REVOKE_START' }
  | { type: 'REVOKE_OK' }
  | { type: 'REVOKE_ERR' };

export type SettingsSheet =
  | 'none'
  | 'emailLink'
  | 'confirmNewLink'
  | 'confirmDisconnect'
  | 'confirmRestore'
  | 'confirmSeedDemo';

export const initialConnectorState = (): ConnectorState => ({ phase: 'loading' });

export const transitionConnector = (state: ConnectorState, event: ConnectorEvent): ConnectorState => {
  switch (event.type) {
    case 'LOADED': {
      const existingLink = state.phase === 'connected' ? state.link : null;
      if (event.status.active) {
        return {
          phase: 'connected',
          lastUsedAt: event.status.lastUsedAt,
          link: existingLink,
          working: 'idle',
        };
      }
      return {
        phase: 'disconnected',
        account: event.status.account,
        working: 'idle',
      };
    }

    case 'LOAD_FAILED':
      return state.phase === 'loading' ? { phase: 'disconnected', account: false, working: 'idle' } : state;

    case 'CREATE_START':
      if (state.phase === 'loading') return state;
      if (state.working !== 'idle') return state;
      return { ...state, working: 'creating' };

    case 'CREATE_OK':
      return {
        phase: 'connected',
        lastUsedAt: state.phase === 'connected' ? state.lastUsedAt : null,
        link: event.url,
        working: 'idle',
      };

    case 'CREATE_ERR':
      if (state.phase === 'loading' || state.working !== 'creating') return state;
      return { ...state, working: 'idle' };

    case 'REVOKE_START':
      if (state.phase !== 'connected' || state.working !== 'idle') return state;
      return { ...state, working: 'revoking' };

    case 'REVOKE_OK':
      return { phase: 'disconnected', account: true, working: 'idle' };

    case 'REVOKE_ERR':
      if (state.phase !== 'connected' || state.working !== 'revoking') return state;
      return { ...state, working: 'idle' };

    default:
      return assertNever(event);
  }
};

export const connectorMachine: MachineSpec<ConnectorState, ConnectorEvent> = {
  name: 'claudeConnector',
  initial: initialConnectorState,
  transition: transitionConnector,
};
