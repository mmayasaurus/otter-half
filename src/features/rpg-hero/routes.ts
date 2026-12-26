import type { Id } from '@/kits/rpg-engine';
import type { HeroTab } from '@/kits/rpg-save';
import { firstIncomplete, STEPS, type HeroDraft, type Step } from './draft';

export const TABS: readonly HeroTab[] = ['sheet', 'skills', 'growth', 'orders', 'knacks'];

export const paths = {
  step: (s: Step): string => `/new/${s}`,
  welcome: '/welcome',
  hero: (memberId: Id, tab: HeroTab = 'sheet'): string => `/h/${encodeURIComponent(memberId)}/${tab}`,
};
export const isTab = (v: string | undefined): v is HeroTab => (TABS as readonly (string | undefined)[]).includes(v);
export const isStep = (v: string | undefined): v is Step => (STEPS as readonly (string | undefined)[]).includes(v);

/** The step a wizard address may show: the one asked for, never later than the first one that is not finished. */
export function allowedStep(asked: string | undefined, d: HeroDraft): Step {
  const first = firstIncomplete(d);
  const want = isStep(asked) ? asked : d.step;
  return STEPS.indexOf(want) <= STEPS.indexOf(first) ? want : first;
}

export type Where =
  | { at: 'redirect'; to: string } | { at: 'wizard'; step: string | undefined } | { at: 'welcome' }
  | { at: 'sheet'; memberId: Id; tab: HeroTab } | { at: 'empty'; memberId: Id | null } | { at: 'dev' };

/** Every guard of the module in one place. */
export function resolve(path: string, who: { me: Id; partner: Id | null; mine: boolean; theirs: boolean; dev: boolean; signing?: boolean }): Where {
  const [a, b, c, more] = path.split('/').filter(Boolean).map(decodeURIComponent);
  const home: Where = { at: 'redirect', to: who.mine ? paths.hero(who.me) : '/new' };
  if (more !== undefined) return home;
  if (a === 'dev' && b === undefined && who.dev) return { at: 'dev' };
  if (a === 'new' && c === undefined) return who.mine && !who.signing ? home : { at: 'wizard', step: b };
  if (a === 'welcome' && b === undefined) return who.mine ? { at: 'welcome' } : home;
  if (a !== 'h' || (c !== undefined && !isTab(c))) return home;
  // an unpaired Raft has a place for somebody who has no id yet
  if (b === 'other' && !who.partner) return { at: 'empty', memberId: null };
  if (b === who.me) return who.mine ? { at: 'sheet', memberId: b, tab: isTab(c) ? c : 'sheet' } : home;
  if (b !== undefined && b === who.partner) return who.theirs ? { at: 'sheet', memberId: b, tab: isTab(c) ? c : 'sheet' } : { at: 'empty', memberId: b };
  return home;
}
