// The editor's draft, and the schedule it stands for (spec 3.3). Pure.
import type { CareItem, CareItemInput, CareKind, MemberId, Schedule } from '@/kits/pet-cove-kit';
import type { HoldfastTemplate } from '../content/templates';
import { ID, PER_DAY_MAX, TINY_MAX, TITLE_MAX } from './constants';
import type { HoldfastMode } from './types';

export type When = 'daily' | 'weekdays' | 'times-per-week' | 'every-n-days' | 'anytime';
export type Part = NonNullable<Schedule['part']>;
export interface Draft {
  icon: string;
  title: string;
  mode: HoldfastMode;
  kind?: CareKind;
  when: When;
  weekdays: number[];
  times: number;
  n: number;
  part: Part;
  tiny: string;
  perDay: number;
}
const MODES: readonly string[] = ['parallel', 'either', 'side-by-side'];
const within = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.round(v)));

function fromSchedule(s: Schedule): Pick<Draft, 'when' | 'weekdays' | 'times' | 'n' | 'part'> {
  return {
    when: s.kind === 'once' ? 'anytime' : s.kind,
    weekdays: s.weekdays ?? [6], times: within(s.times ?? 3, 1, 6), n: within(s.n ?? 3, 2, 30), part: s.part ?? 'any',
  };
}
export function blankDraft(t?: HoldfastTemplate, prefill: { title?: string | null; icon?: string | null; mode?: string | null } = {}): Draft {
  return {
    icon: prefill.icon || t?.icon || '🌱',
    title: [...(prefill.title || t?.title || '')].slice(0, TITLE_MAX).join(''),
    mode: prefill.mode && MODES.includes(prefill.mode) ? (prefill.mode as HoldfastMode) : (t?.mode ?? 'parallel'),
    kind: t?.kind, ...fromSchedule(t?.schedule ?? { kind: 'times-per-week', times: 3 }), tiny: '', perDay: 1,
  };
}
export function draftOf(item: CareItem, me: MemberId): Draft {
  const mode = item.mode as HoldfastMode;
  const mine = item.per?.[me];
  return {
    icon: item.icon, title: item.title, mode, kind: item.kind, ...fromSchedule(item.schedule),
    tiny: (mode === 'parallel' ? mine?.tiny : item.tiny) ?? '', perDay: within(mine?.perDay ?? 1, 1, PER_DAY_MAX),
  };
}

export function scheduleOf(d: Draft): Schedule {
  const part = d.part === 'any' ? {} : { part: d.part };
  switch (d.when) {
    case 'daily': return { kind: 'daily', ...part };
    case 'weekdays': return { kind: 'weekdays', weekdays: [...new Set(d.weekdays)].sort((a, b) => a - b), ...part };
    case 'times-per-week': return { kind: 'times-per-week', times: d.times, ...part };
    case 'every-n-days': return { kind: 'every-n-days', n: d.n, ...part };
    default: return { kind: 'anytime', ...part };
  }
}

export type Problem = 'title' | 'days';
export function problemOf(d: Draft): Problem | null {
  const length = [...d.title.trim()].length;
  if (length < 1 || length > TITLE_MAX) return 'title';
  return d.when === 'weekdays' && d.weekdays.length === 0 ? 'days' : null;
}

/** What the kit is asked to store. My tiny version and my times a day are mine; nobody else's size is touched. */
export function itemInput(d: Draft, me: MemberId, before?: CareItem): CareItemInput {
  const tiny = [...d.tiny.trim()].slice(0, TINY_MAX).join('') || undefined;
  const twin = d.mode === 'parallel';
  return {
    ...before,
    owner: 'raft', mode: d.mode, module: ID, title: d.title.trim(), icon: d.icon, share: 'full',
    kind: d.kind ?? (d.mode === 'side-by-side' ? 'ritual' : 'goal'),
    schedule: scheduleOf(d), tiny: twin ? before?.tiny : tiny,
    per: twin ? { ...before?.per, [me]: { ...before?.per?.[me], tiny, perDay: d.perDay } } : before?.per,
  };
}
