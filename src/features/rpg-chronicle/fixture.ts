// The fixture book (spec 11.5): two outings in the practice chapter with one of every kind of entry, three scene pages
// that hold every kind of mark, and a festival. Pure data for the tests and for /dev; nothing that ships imports it.
import type { Id, MemberId, YarnEntry } from '@/kits/rpg-engine';

export const FX = 'fx0';
const MIN = 60_000;

export interface FixtureOpts { a: MemberId; b: MemberId | null; aName: string; bName: string; /** The time of the last entry. */ now: number }
export interface FixtureBook {
  yarn: YarnEntry[];
  /** `rpg-story.pages.fx0` by run id. */
  pages: Record<string, Record<string, unknown>>;
  festival: Record<string, unknown>;
  codex: { id: Id; firstAt: number; count: number }[];
}

const plus = { brawn: [0, 0], finesse: [0, 0], wits: [0, 0], heart: [0, 0] };
const hero = (id: string, name: string, calling: string): Record<string, unknown> =>
  ({ id, name, calling, origin: 'or-fx', temperaments: ['dry', 'warm'], traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 }, plus });

export function buildBook(o: FixtureOpts): FixtureBook {
  const { a } = o;
  const b = o.b ?? 'fray';
  const second = o.b ?? 'both';
  const cast = [hero(a, o.aName, 'breakwater'), hero(b, o.b ? o.bName : 'Fray', 'whipcord')];
  const list: [kind: Id, by: string, data: Record<string, string | number>][] = [
    ['hero.sworn', a, { name: o.aName, calling: 'breakwater' }],
    ...(o.b ? [['hero.sworn', o.b, { name: o.bName, calling: 'whipcord' }] as [Id, string, Record<string, string | number>]] : []),
    ['expedition.set-out', 'both', { expeditionId: 'x-1', index: 0 }],
    ['run.scene', 'both', { defId: 'fx0-hello', runId: 'fx-r1', fray: 0, result: 'done' }],
    ['run.untangle', a, { defId: 'fx0-two-threads', runId: 'fx-r2', fray: 1, result: 'settled', rounds: 3, best: 12 }],
    ['run.untangle', 'both', { defId: 'fx0-sock-and-sulk', runId: 'fx-r3', fray: 0, result: 'settled', rounds: 4, best: 19 }],
    ['run.untangle', second, { defId: 'fx0-two-threads', runId: 'fx-r4', fray: 1, result: 'settled', rounds: 2, best: 9 }],
    ['waymark.left', a, { expeditionId: 'x-1', nodeId: 'n4', row: 4 }],
    ['run.scene', a, { defId: 'fx0-fork', runId: 'fx-r5', fray: 1, result: 'done', pick: 'Pay in biscuit' }],
    ['run.camp', 'both', { defId: 'fx0-camp', runId: 'fx-r6', fray: 0, result: 'done' }],
    ['kettle.answered', 'both', { runId: 'fx-r6', prompt: 'k-1' }],
    ['level.up', 'both', { to: 2 }],
    ['run.regroup', 'both', { defId: 'fx0-the-muddle', runId: 'fx-r7', fray: 0 }],
    ['gift.given', a, { baseId: 'fx-shell', to: b }],
    ['expedition.set-out', 'both', { expeditionId: 'x-2', index: 1 }],
    ['run.knotty', 'both', { defId: 'fx0-granny', runId: 'fx-r8', fray: 0, result: 'settled', rounds: 5, best: 24, splice: 'breakwater-whipcord' }],
    ['run.scene', 'both', { defId: 'fx0-vote', runId: 'fx-r9', fray: 0, result: 'done', band: 'flourish', trait: 'finesse', total: 14, pick: 'Take the low rope' }],
    ['twokey.made', 'both', { baseId: 'fx-shell' }],
    ['run.snarl', 'both', { defId: 'fx0-the-muddle', runId: 'fx-r10', fray: 0, result: 'settled', rounds: 7, best: 31 }],
    ['run.tieup', 'both', { defId: 'fx0-tie-up', runId: 'fx-r11', fray: 0, result: 'tied' }],
    ['line.tied', 'both', { chapterId: FX }],
    ['star.named', a, { chapterId: FX, name: 'Second Helping' }],
    ['station.built', 'both', { station: 'hearth', level: 2 }],
    ['errand.back', second, { errandId: 'e-1', hero: b, waved: 0 }],
    ['errand', a, { questId: 'q-1', title: 'The Biscuit Run' }],
    ['galley.page', second, { recipe: 'Slow Kelp Soup' }],
    ['fish.first', a, { fish: 'Moon Dab', spot: 'the old pier' }],
    ['path.taken', second, { path: 'tidewall' }],
    ['knack.picked', 'both', { knack: 'kn-1' }],
    ['fray.held', second, { frayFor: a, frayRule: 2, fraySkill: 'sk-none', runId: 'fx-r4' }],
    ['weather.report', 'both', { clouds: 3 }],
  ];
  const start = o.now - (list.length - 1) * 20 * MIN;
  const yarn = list.map(([kind, by, data], i): YarnEntry => ({ id: `fx-e${String(i).padStart(2, '0')}`, at: start + i * 20 * MIN, by, kind, chapterId: FX, data }));
  const atOf = (runId: string): number => yarn.find((e) => e.data.runId === runId && e.kind.startsWith('run.'))!.at;

  const page = (runId: string, sceneId: string, title: string, more: Record<string, unknown>): Record<string, unknown> => ({
    v: 1, runId, sceneId, title, regionId: 'fx0-practice-shoal', chapterId: FX, at: atOf(runId) - 5 * MIN, openedBy: a, facts: {}, cast, marks: [],
    took: o.b ? [a, o.b] : [a], doneAt: atOf(runId), ...more,
  });
  const cross = (beat: string, how: string, mine: string, theirs: string, plays: string): Record<string, unknown> => ({
    beat, visit: 0, at: 1, k: 'cross', how, plays, labels: { high: 'Take the high rope', low: 'Take the low rope' },
    picks: how === 'alone' || how === 'solo' ? { [a]: mine } : { [a]: mine, [b]: theirs },
  });
  const pages = {
    'fx-r1': page('fx-r1', 'fx0-hello', 'Mind the Step', {}),
    'fx-r5': page('fx-r5', 'fx0-fork', 'The Toll Goose', {
      took: [a],
      marks: [
        { beat: 'toll', visit: 0, at: 1, k: 'choice', pick: 'pay', label: 'Pay in biscuit', by: a },
        cross('ways', 'alone', 'high', '', 'high'),
        { beat: 'b', visit: 0, at: 1, k: 'check', hero: 'fray', by: a, trait: 0, difficulty: 1, grit: 0, bonus: 1, dice: [2, 1], kept: [2, 1], total: 4, band: 'setback', gritGain: 1 },
        { beat: 'z', visit: 0, at: 1, k: 'telescope', pick: 'x' },
      ],
    }),
    'fx-r9': page('fx-r9', 'fx0-vote', 'High Rope, Low Rope', {
      marks: [
        cross('ways', 'sway', 'high', 'low', 'low'), cross('more', 'in-sync', 'low', 'low', 'low'), cross('last', 'coin', 'low', 'high', 'low'),
        {
          beat: 'balance', visit: 0, at: 1, k: 'check', hero: b, by: o.b ?? a, ...(o.b ? { paw: a } : {}), trait: 1, difficulty: 1, grit: 0, bonus: 2,
          dice: o.b ? [6, 6, 2] : [6, 6], kept: [6, 6], total: 14, band: 'flourish', gritGain: 0,
        },
      ],
    }),
    'fx-r11': page('fx-r11', 'fx0-tie-up', 'Two Ends of a Short Rope', {
      pull: { beat: 'pull', ends: [{ by: a, step: 3, picks: [], doneAt: 1 }, { by: b, step: 3, picks: [], doneAt: 1 }] },
    }),
  };
  return {
    yarn, pages,
    festival: { v: 1, chapterId: FX, runId: 'fx-r11', at: atOf('fx-r11'), star: { offers: [{ by: a, name: 'Second Helping', at: 1 }], settled: { name: 'Second Helping', at: 1 } } },
    codex: [
      ['le-stray-thread', 3], ['le-kink', 1], ['le-granny-knot', 1], ['le-odd-sock', 2], ['le-lone-mitten', 1], ['le-sulk', 1],
    ].map(([id, count], i) => ({ id: String(id), count: Number(count), firstAt: start + (i + 4) * 20 * MIN })),
  };
}
