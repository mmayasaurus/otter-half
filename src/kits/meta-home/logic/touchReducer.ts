// The phases of one outgoing touch (spec 4.4).
import type { TouchId, TouchStatus } from '../types';

export type TouchEvent =
  | {
      type: 'SEND';
      id: string;
      touch: TouchId;
      at: number;
      route: 'practice' | 'resting' | 'queued' | 'bottled' | 'sending';
      stocked?: boolean;
    }
  | { type: 'ACK'; id: string; at: number }
  | { type: 'TIMEOUT'; id: string; at: number; online: boolean; stocked?: boolean }
  | { type: 'IDLE'; id?: string };

export const IDLE: TouchStatus = { phase: 'idle' };

export function touchReducer(state: TouchStatus, event: TouchEvent): TouchStatus {
  switch (event.type) {
    case 'SEND':
      return {
        phase: event.route, touch: event.touch, id: event.id, at: event.at,
        ...(event.stocked ? { stocked: true } : {}),
      };
    case 'ACK':
      if (state.phase !== 'sending' || state.id !== event.id) return state;
      return { phase: 'landed', touch: state.touch, id: state.id, at: event.at };
    case 'TIMEOUT':
      if (state.phase !== 'sending' || state.id !== event.id) return state;
      return {
        phase: event.online ? 'bottled' : 'queued', touch: state.touch, id: state.id, at: event.at,
        ...(event.stocked ? { stocked: true } : {}),
      };
    case 'IDLE':
      if (state.phase === 'idle' || state.phase === 'sending') return state;
      if (event.id !== undefined && event.id !== state.id) return state;
      return IDLE;
    default:
      return state;
  }
}
