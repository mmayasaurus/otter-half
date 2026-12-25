// Typing indicator state. Nothing about typing is ever stored; this is ephemeral channel traffic (spec 4.10).
import { TYPING_SEND_MS, TYPING_TTL_MS } from '../model';

export interface TypingState { until: number }
export type TypingEvent =
  | { t: 'typing' }   // the partner's phone said "typing"
  | { t: 'stop' }     // the partner's phone said "stop"
  | { t: 'message' }  // a new partner message arrived
  | { t: 'offline' }; // presence went offline

export const TYPING_IDLE: TypingState = { until: 0 };

export function typingReducer(state: TypingState, event: TypingEvent, t: number): TypingState {
  if (event.t === 'typing') return { until: t + TYPING_TTL_MS };
  return state.until === 0 ? state : TYPING_IDLE;
}

export function isTyping(state: TypingState, t: number): boolean {
  return t < state.until;
}

/** Sender side: "typing" goes out at most once every TYPING_SEND_MS. */
export function shouldSendTyping(lastSentAt: number, t: number): boolean {
  return t - lastSentAt >= TYPING_SEND_MS;
}
