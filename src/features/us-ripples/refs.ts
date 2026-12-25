// UsRef builders (spec 5.8). Every kind minted here is served by App.tsx as '/<kind>/<id>'.
import type { UsRef } from '@/kits/us-common-kit';
import { FEATURE } from './constants';
import { firstLine } from './wins';

export function rippleRef(id: string, r: { label: string; emoji: string }): UsRef {
  return { module: FEATURE, kind: 'ripple', id, title: r.label, emoji: r.emoji };
}
export function winRef(id: string, text: string): UsRef {
  return { module: FEATURE, kind: 'win', id, title: firstLine(text, 40), emoji: '🏆' };
}
export function printRef(id: string): UsRef {
  return { module: FEATURE, kind: 'print', id, title: 'Paw print', emoji: '🐾' };
}
export const squeezeRef: UsRef = { module: FEATURE, kind: 'squeeze', id: 'now', title: 'Squeeze', emoji: '🐾' };
export function squeezeDayRef(day: string): UsRef {
  return { module: FEATURE, kind: 'squeeze-day', id: day, title: 'Squeeze', emoji: '🐾' };
}
export function squeezeMilestoneRef(n: number): UsRef {
  return { module: FEATURE, kind: 'squeeze-milestone', id: String(n), title: 'Squeeze', emoji: '🐾' };
}
