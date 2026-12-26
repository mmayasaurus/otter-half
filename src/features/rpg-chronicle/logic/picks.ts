// What was picked on a scene page, one card per mark (spec 4.6). Names are the page's own: a later rename changes nothing.
// No card says who was right, and nothing here counts.
import type { CheckBand, MemberId } from '@/kits/rpg-engine';
import { cleanName } from '@/kits/rpg-ui';
import { say } from '../content/strings';
import { FRAY, type ScenePageDoc } from './pages';

export interface Pick { id: string; name: string; label: string }
export type PickCard =
  | { k: 'pick'; text: string }
  | { k: 'cross'; sync: boolean; picks: Pick[]; settled?: string }
  | { k: 'check'; text: string; band: CheckBand; dice: number[]; kept: [number, number]; modifier: number; paw?: string }
  | { k: 'pull'; lines: string[] };

const bare = (s: string): string => s.trim().replace(/\.$/, '');
const tidy = (s: string): string => s.replace(/([!?…])\./g, '$1');

/** `later` names a member who came aboard after the page was made. */
export function nameOn(page: ScenePageDoc, id: string, later: (id: MemberId) => string | undefined): string {
  const raw = page.cast.find((h) => h.id === id)?.name ?? (id === FRAY ? 'Fray' : later(id));
  return (raw && cleanName(raw)) || 'A Tender';
}

export function picksOf(page: ScenePageDoc, later: (id: MemberId) => string | undefined = () => undefined, ends?: readonly [string, string]): PickCard[] {
  const name = (id: string): string => nameOn(page, id, later);
  const seat = (id: string): number => {
    const i = page.cast.findIndex((h) => h.id === id);
    return i < 0 ? page.cast.length : i;
  };
  const cards = page.marks.flatMap((m): PickCard[] => {
    if (m.k === 'choice') return [{ k: 'pick', text: say('pick.solo', { name: name(m.by), label: bare(m.label) }) }];
    if (m.k === 'check') {
      return [{
        k: 'check', text: say('pick.tried', { name: name(m.hero) }), band: m.band, dice: m.dice, kept: m.kept, modifier: m.total - m.kept[0] - m.kept[1],
        ...(m.paw ? { paw: say('pick.paw', { name: name(m.paw) }) } : {}),
      }];
    }
    const label = (id: string): string | undefined => (m.labels[id] === undefined ? undefined : bare(m.labels[id]));
    const picks = Object.entries(m.picks).sort((x, y) => seat(x[0]) - seat(y[0]))
      .flatMap(([id, option]): Pick[] => (label(option) ? [{ id, name: name(id), label: label(option)! }] : []));
    if (picks.length === 0) return [];
    if (m.how === 'alone' || m.how === 'solo') {
      const one = picks.find((p) => m.picks[p.id] === m.plays) ?? picks[0]!;
      return [{ k: 'pick', text: say('pick.solo', { name: one.name, label: one.label }) }];
    }
    const plays = label(m.plays);
    if (m.how === 'in-sync' || !plays) return [{ k: 'cross', sync: m.how === 'in-sync', picks }];
    return [{ k: 'cross', sync: false, picks, settled: tidy(say(m.how === 'sway' ? 'pick.sway' : 'pick.coin', { label: plays })) }];
  });
  if (page.pull) {
    const lines = page.pull.flatMap((e, i): string[] => {
      const end = ends?.[i] ?? say(i === 0 ? 'pick.end.one' : 'pick.end.other');
      const own = !e.by ? [] : e.by === FRAY || e.helped ? [say('pick.end.fray', { end })] : [say('pick.end', { end, name: name(e.by) })];
      return e.late ? [...own, say('pick.late', { name: name(e.late) })] : own;
    });
    if (lines.length > 0) cards.push({ k: 'pull', lines });
  }
  return cards;
}

/** Up to two short chips for a row of the timeline: who picked what, first decisions first. */
export function chipsOf(page: ScenePageDoc, later: (id: MemberId) => string | undefined = () => undefined): string[] {
  const m = page.marks.find((x) => x.k === 'cross') ?? page.marks.find((x) => x.k === 'choice');
  if (!m) return [];
  const pairs: [string, string | undefined][] = m.k === 'choice' ? [[m.by, m.label]] : Object.entries(m.picks).map(([id, o]) => [id, m.labels[o]]);
  const order = (id: string): number => page.cast.findIndex((h) => h.id === id);
  return pairs.sort((x, y) => order(x[0]) - order(y[0])).flatMap(([id, l]) => (l ? [say('row.chip', { name: nameOn(page, id, later), label: bare(l) })] : [])).slice(0, 2);
}
