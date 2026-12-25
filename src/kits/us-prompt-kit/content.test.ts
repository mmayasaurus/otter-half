// Runs the content linter over every shipped pack (spec section 6.8) and proves each lint rule can fire.
import { beforeAll, describe, expect, it } from 'vitest';
import { LOADERS, PACKS, loadPack, packIdsFor } from './content';
import type { PackDef, Row } from './content/_author';
import { pack } from './content/_author';
import { CHIP_SETS } from './content/chips';
import { lintAll, lintPack } from './content/_lint';

let defs: PackDef[] = [];
beforeAll(async () => {
  defs = (await Promise.all(PACKS.map((p) => loadPack(p.id)))).filter((d): d is PackDef => d !== undefined);
}, 60_000);

const show = (list: { id: string; rule: string; detail: string }[]) => list.map((f) => `${f.id} [${f.rule}] ${f.detail}`);

describe('shipped content', () => {
  it('has a loader for every pack and nothing else', () => {
    expect(Object.keys(LOADERS).sort()).toEqual(PACKS.map((p) => p.id).sort());
    expect(PACKS).toHaveLength(23);
  });

  it('passes the linter, pack by pack', () => {
    expect(show(defs.flatMap((d) => lintPack(d)))).toEqual([]);
  });

  it('has the exact volumes and the required mix', () => {
    expect(show(lintAll(defs))).toEqual([]);
    expect(defs.reduce((n, d) => n + d.prompts.length, 0)).toBe(1024);
  });

  it('never asks the same question twice', () => {
    const seen = new Map<string, string>();
    const twins: string[] = [];
    for (const p of defs.flatMap((d) => d.prompts)) {
      const key = p.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (seen.has(key)) twins.push(`${seen.get(key)} = ${p.id}`);
      seen.set(key, p.id);
    }
    expect(twins).toEqual([]);
  });

  it('resolves kinds and pack ids', () => {
    expect(packIdsFor('daily')).toEqual(['daily-splash', 'daily-wade', 'daily-swim']);
    expect(packIdsFor(['deck-low-tide', 'nope', 'check-in'])).toHaveLength(5);
  });

  it('keeps every generic chip short', () => {
    for (const chip of Object.values(CHIP_SETS).flat(2)) expect(chip.length).toBeLessThanOrEqual(40);
  });
});

describe('the linter catches bad rows', () => {
  const lint = (rows: Row[], id = 'deck-small-hours') => {
    const { count: _c, depths: _d, ...meta } = PACKS.find((p) => p.id === id)!;
    return lintPack(pack(meta, rows)).filter((f) => f.id !== id);
  };
  const deep = { why: 'Saying it tends to help a little.', ask: ['Go on?', 'And then?'] };
  const cases: [string, Row, string][] = [
    ['a wrong prefix', ['lt-001', 1, 'text', 'What made you smile today?'], 'id'],
    ['a short text', ['sh-001', 1, 'text', 'Why?'], 'text'],
    ['a missing end mark', ['sh-001', 1, 'text', 'Tell me about a nice thing'], 'text'],
    ['a finish without an ellipsis', ['sh-001', 1, 'finish', 'The best thing today was.'], 'text'],
    ['an unknown token', ['sh-001', 1, 'text', 'What would {otter} say to that?'], 'token'],
    ['{memory} elsewhere', ['sh-001', 1, 'text', '{memory}: what was the best bit?'], 'token'],
    ['three topic tags', ['sh-001', 1, 'text', 'What made you smile today?', { topics: ['home', 'work', 'future'] }], 'topics'],
    ['too few options', ['sh-001', 1, 'pick-one', 'Which one would you take?', { options: ['A', 'B'] }], 'form'],
    ['a slider without labels', ['sh-001', 1, 'slider', 'How are you feeling now?'], 'form'],
    ['a long slider label', ['sh-001', 1, 'slider', 'How are you feeling now?', { slider: ['a label that is far too long', 'ok'] }], 'form'],
    ['options on text', ['sh-001', 1, 'text', 'What made you smile today?', { options: ['A', 'B', 'C'] }], 'form'],
    ['a photo prompt', ['sh-001', 1, 'photo', 'Show me something blue.'], 'form'],
    ['a spicy key', ['sh-001', 1, 'text', 'What made you smile today?', { spicy: true } as never], 'form'],
    ['a long chip', ['sh-001', 1, 'text', 'What made you smile today?', { ask: ['x'.repeat(41), 'Why?'] }], 'ask'],
    ['one chip only', ['sh-001', 1, 'text', 'What made you smile today?', { ask: ['Why was that?'] }], 'ask'],
    ['a silly time estimate', ['sh-001', 1, 'text', 'What made you smile today?', { secs: 900 }], 'secs'],
    ['an echo at depth 3', ['sh-001', 3, 'text', 'What do you hope for this month?', { ...deep, echo: true }], 'flags'],
    ['a guessable text prompt', ['sh-001', 1, 'text', 'What made you smile today?', { guess: true }], 'flags'],
    ['a deep closer', ['sh-001', 3, 'text', 'What do you hope for this month?', { ...deep, closer: true }], 'flags'],
    ['depth 3 without a why', ['sh-001', 3, 'text', 'What do you hope for this month?', { ask: deep.ask }], 'why'],
    ['depth 3 without its own chips', ['sh-001', 3, 'text', 'What do you hope for this month?', { why: deep.why }], 'ask'],
    ['a topic leak', ['sh-001', 1, 'text', 'What did your boss say today?'], 'topic-leak'],
    ['a relationship assumption', ['sh-001', 1, 'text', 'What would your wife say to that?'], 'banned'],
    ['a drinking assumption', ['sh-001', 1, 'text', 'Which wine suits this evening?'], 'banned'],
    ['a rating', ['sh-001', 1, 'text', 'How was today, out of ten?'], 'banned'],
    ['fishing for criticism', ['sh-001', 1, 'text', 'What annoys you about mornings?'], 'banned'],
    ['an absolute at depth 2', ['sh-001', 2, 'text', 'What do you always do on Sundays?'], 'banned'],
  ];
  it.each(cases)('%s', (_name, row, rule) => {
    expect(lint([row]).map((f) => f.rule)).toContain(rule);
  });

  it('a duplicate id, and a missing needs tag', () => {
    expect(lint([['sh-001', 1, 'text', 'What made you smile today?'], ['sh-001', 1, 'text', 'What made you hum today?']]).map((f) => f.detail)).toContain('duplicate id');
    expect(lint([['kt-001', 1, 'text', 'What made you smile today?']], 'deck-kitchen-table').map((f) => f.rule)).toContain('needs');
  });

  it('lets a clean row and an excused word through', () => {
    expect(lint([['sh-001', 1, 'text', 'What made you smile today?']])).toEqual([]);
    expect(lint([['sh-001', 2, 'text', 'What would you never throw away?', { lintOk: ['never'] }]])).toEqual([]);
  });

  it('notices missing volume and mix', () => {
    const { count: _c, depths: _d, ...meta } = PACKS.find((p) => p.id === 'deck-low-tide')!;
    const def = pack(meta, [['lt-001', 1, 'text', 'What made you smile today?']]);
    const rules = lintPack(def).map((f) => f.rule);
    expect(rules).toContain('volume');
    expect(rules).toContain('mix');
    expect(lintAll([def]).some((f) => f.detail.includes('need 1024'))).toBe(true);
  });
});
