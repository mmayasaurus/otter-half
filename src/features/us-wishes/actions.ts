// Taking a dream somewhere else in the app. Each answers false when that feature is not there, and the button hides.
import { canHandoff, handoff } from '@/kits/us-common-kit';
import type { DreamRow } from './logic/dreams';
import { dreamRef } from './refs';
import { background, setSent } from './store';

export const canPlan = (): boolean => canHandoff('us-calendar', 'new-event');
export function plan(r: DreamRow): void {
  background(setSent(r.id, true));
  handoff({ to: 'us-calendar', action: 'new-event', draft: { title: r.data.title, ...(r.data.cat === 'places' ? { kind: 'trip' } : {}), from: dreamRef(r.id, r.data.title) } });
}
export const canShare = (): boolean => canHandoff('us-chat', 'compose');
export const share = (r: DreamRow): void => handoff({ to: 'us-chat', action: 'compose', draft: { share: dreamRef(r.id, r.data.title) } });
export const canPick = (): boolean => canHandoff('us-picks', 'new-pick');
export const letFairPickDecide = (titles: string[]): void => handoff({ to: 'us-picks', action: 'new-pick', draft: { question: 'Which dream next?', options: titles } });
