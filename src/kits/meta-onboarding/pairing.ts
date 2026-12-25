import type { Pairing } from './types';

export function usePairing(): Pairing {
  return {
    state: 'no-raft',
    askMeToConfirm: false,
    regenerate: async () => '',
    join: async () => ({ ok: false, reason: 'offline' }),
    confirmPartner: async () => {},
    peek: async () => ({ ok: false, reason: 'offline' }),
    share: async () => 'dismissed',
  };
}
