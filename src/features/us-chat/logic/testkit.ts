// Small builders shared by the unit tests.
import type { ChatMessage, Labels, Msg } from '../model';
import { monthKey } from './months';

export const A = 'mem-a';
export const B = 'mem-b';
export const T0 = Date.UTC(2026, 11, 25, 12, 0, 0);
export const MIN = 60_000;

let seq = 0;
/** A time-sortable id for a timestamp, like newId(): base-36 ms then a counter. */
export function idAt(at: number): string {
  seq += 1;
  return at.toString(36).padStart(9, '0') + seq.toString(36).padStart(9, '0');
}

export function msg(by: string, at: number, patch: Partial<ChatMessage> = {}, extra: Partial<Msg> = {}): Msg {
  const d: ChatMessage = { v: 1, at, kind: 'text', text: 'hi', ...patch };
  return { id: idAt(at), m: monthKey(at), by, pending: false, d, ...extra };
}

export const labels: Labels = {
  sticker: (id) => ({ 'otter-wave': 'Hi!', 'kelp-heart': 'Love' } as Record<string, string>)[id],
  tap: (id) => ({ wave: 'a wave', hug: 'a hug', 'on-my-way': 'On my way' } as Record<string, string>)[id],
};
