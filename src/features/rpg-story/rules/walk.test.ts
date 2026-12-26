import { describe, expect, it } from 'vitest';
import { loadIndex, manifest } from '@/kits/rpg-content';
import type { ContentIndex, Option, SceneDef } from '@/kits/rpg-engine';
import { A, B, CAST, QUIET, SOLO, answers, castHero, contextOf, page, script, scriptOf } from '../testkit';
import { conditionsOf, factKey } from '../script';
import type { PageDoc } from '../types';
import { MAX_BEATS, optionsFor, qualifies, readable, speak, spotlightSeat, tokensOf, walk } from './walk';

const line = (text: string, more: object = {}): object => ({ k: 'line', who: 'narrator', text, ...more });
const choice = (options: object[], id = 'c'): object => ({ k: 'choice', id, lead: 'either', options });
const texts = (w: ReturnType<typeof walk>): string[] => w.steps.flatMap((s) => (s.k === 'line' ? [s.text] : []));
const pick = (id: string, visit = 0, beat = 'c'): PageDoc['marks'][number] => ({ beat, visit, at: 1, k: 'choice', pick: id, label: id.toUpperCase(), by: A });

describe('walk', () => {
  it('stops at a decision, goes on with its mark, and sets the flags of the pick', () => {
    const s = script({
      start: [line('One.'), choice([{ id: 'x', label: 'X', to: 'next', set: [{ flag: 'f' }] }, { id: 'y', label: 'Y' }]), line('Fell through.')],
      next: [line('Set.', { if: [{ flag: 'f', op: 'set' }] }), line('Unset.', { if: [{ flag: 'f', op: 'unset' }] })],
    });
    const w = walk(s, page(), QUIET);
    expect([texts(w), w.gate?.k, w.gate?.key, w.ended]).toEqual([['One.'], 'choice', 'c#0', false]);
    expect(texts(walk(s, page({ marks: [pick('x')] }), QUIET))).toEqual(['One.', 'Set.']);
    const y = walk(s, page({ marks: [pick('y')] }), QUIET);
    expect([texts(y), y.ended]).toEqual([['One.', 'Fell through.'], true]);
  });

  it('asks again on a second visit', () => {
    const s = script({ start: [choice([{ id: 'again', label: 'Again', to: 'start' }, { id: 'on', label: 'On', to: 'end' }])], end: [line('Out.')] });
    expect(walk(s, page({ marks: [pick('again')] }), QUIET).gate?.key).toBe('c#1');
    expect(texts(walk(s, page({ marks: [pick('again'), pick('again', 1), pick('on', 2)] }), QUIET))).toEqual(['Out.']);
  });

  it('guards against a circle and a section nobody wrote', () => {
    expect(walk(script({ start: [{ k: 'goto', to: 'start' }] }), page(), QUIET).error).toBe('loop');
    expect(walk(script({ start: [{ k: 'goto', to: 'nowhere' }] }), page(), QUIET).error).toBe('section');
    const long = script({ start: Array.from({ length: MAX_BEATS }, () => line('x')) });
    expect(walk(long, page(), QUIET).ended).toBe(true);
  });

  it('keeps going when the content changed: stored label, first option, marks of vanished beats ignored', () => {
    const s = script({ start: [choice([{ id: 'new', label: 'New', to: 'n' }, { id: 'other', label: 'O' }])], n: [line('New way.')] });
    const w = walk(s, page({ marks: [pick('x', 0, 'vanished'), pick('old')] }), QUIET);
    expect(texts(w)).toEqual(['New way.']);
    expect(w.steps[0]).toMatchObject({ k: 'choice', mark: { label: 'OLD' } });
  });

  it('reads only the facts on the page', () => {
    const s = script({ start: [line('Known.', { if: [{ flag: 'f', op: 'gte', n: 2, chapterId: 'ch3' }] })] });
    expect(texts(walk(s, page({ facts: { 'ch3:f': 2 } }), QUIET))).toEqual(['Known.']);
    expect(texts(walk(s, page({ facts: { f: 2 } }), QUIET))).toEqual([]);
  });

  it('shows a decision of a newer build as something to update for', () => {
    const s = script({ start: [choice([{ id: 'x', label: 'X' }, { id: 'y', label: 'Y' }]), line('After.')] });
    const mark = { beat: 'c', visit: 0, at: 1, k: 'hologram' } as unknown as PageDoc['marks'][number];
    const w = walk(s, page({ marks: [mark] }), QUIET);
    expect([w.gate?.k, w.steps.length]).toEqual(['newer', 0]);
  });

  it('plays pick and unsaid through without a gate', () => {
    const w = walk(script({ start: [{ k: 'unsaid' }, { k: 'pick', listId: 'x' }, line('Gentle.', { if: [{ flag: 'sys-unsaid', op: 'unset' }] })] }), page(), QUIET);
    expect([w.ended, texts(w)[1]]).toEqual([true, 'Gentle.']);
    expect(texts(w)[0]).toContain('free bunk');
  });

  it('hides a parcel that only holds a flag', () => {
    const w = walk(script({ start: [{ k: 'give', bundle: { flags: { f: 1 } } }, { k: 'give', bundle: { mats: { rope: 1 } } }] }), page(), QUIET);
    expect([w.steps.length, readable(w.steps).length]).toEqual([2, 1]);
  });
});

describe('words', () => {
  it('fills every token and never prints braces', () => {
    const v = tokensOf(page({ openedBy: B }), { hero: 'a' });
    expect(speak('{a} {b} {p} {q} {hero} {other} {lead} {star}', v)).toBe('Moss Pim Pim Moss Moss Pim Pim a star');
    expect(speak("{hero's} way, {nobody's} {what}", v)).toBe("Moss's way, Somebody's Somebody");
  });
  it('gives a spotlight to the higher Trait, and a level one to the same hero on both phones', () => {
    const beat = { id: 'spot', trait: 'wits', atLeast: 2 } as const;
    expect(spotlightSeat(beat, CAST, 'r')).toBe('b');
    expect(spotlightSeat({ ...beat, atLeast: 4 }, CAST, 'r')).toBeNull();
    const even = [castHero(A, 'x'), castHero(B, 'y')] as typeof CAST;
    const seen = new Set(Array.from({ length: 20 }, (_, i) => spotlightSeat(beat, even, `run-${i}`)));
    expect(seen).toEqual(new Set(['a', 'b']));
  });
});

describe('options', () => {
  const o = (id: string, more: Partial<Option> = {}): Option => ({ id, label: id, ...more });
  const show = (options: Option[], seat: 'a' | 'b' | null = null, cast = CAST): string[] => optionsFor(options, {}, 'ch0', cast, seat).map((s) => s.option.id + (s.hero ? `:${s.hero}` : ''));

  it('opens a gated option to a choice for either hero, and at a Crossroads only on that phone', () => {
    const set = [o('x'), o('y'), o('deep', { needs: { trait: 'wits', atLeast: 3 } }), o('light', { needs: { calling: 'lightkeeper' } })];
    expect(show(set)).toEqual(['x', 'y', 'deep:b', 'light:b']);
    expect(show(set, 'a')).toEqual(['x', 'y']);
    expect(show(set, 'b')).toEqual(['x', 'y', 'deep:b', 'light:b']);
  });
  it('keeps four, plain ones first, in the authored order', () => {
    const set = [o('g', { needs: { trait: 'wits', atLeast: 1 } }), o('1'), o('2'), o('3'), o('h', { needs: { trait: 'heart', atLeast: 1 } }), o('4')];
    expect(show(set)).toEqual(['1', '2', '3', '4']);
    expect(show(set.slice(0, 5))).toEqual(['g:a', '1', '2', '3']);
  });
  it('never leaves fewer than two', () => {
    expect(show([o('x'), o('y', { needs: { trait: 'brawn', atLeast: 9 } })])).toEqual(['x', 'y']);
    expect(show([o('x', { if: [{ flag: 'f', op: 'set' }] }), o('y')])).toEqual(['x', 'y']);
  });
  it('counts a level highest Trait, but never for Fray', () => {
    expect(qualifies({ topTrait: 'finesse' }, CAST[0])).toBe(true);
    expect(qualifies({ topTrait: 'wits' }, CAST[0])).toBe(true);
    expect(qualifies({ topTrait: 'heart' }, CAST[1])).toBe(false);
    expect(qualifies({ topTrait: 'heart' }, SOLO[1])).toBe(false);
  });
});

describe('every scene that is installed', () => {
  const PATHS = 2000;
  const ids = [...manifest.chapters.map((c) => c.id), 'fx0'];

  /** A cheap repeatable number source for the sampled part. */
  const dice = (seed: number) => (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;

  function explore(index: ContentIndex, id: string, facts: Record<string, number>): number {
    const s = scriptOf(index, id);
    const first = page({ sceneId: id, runId: `run-${id}`, facts, chapterId: 'ch0' });
    const ctx = contextOf(index, first);
    const queue: PageDoc[] = [first];
    const next = dice(id.length * 7919 + 1);
    let ends = 0;
    for (let tries = 0; queue.length > 0 && tries < PATHS; tries++) {
      // the first ones in order, and once the crowd is large, at random
      const p = queue.splice(queue.length > 400 ? Math.floor(next() * queue.length) : queue.length - 1, 1)[0]!;
      const w = walk(s, p, ctx);
      if (w.error) throw new Error(`${id}: ${w.error} after ${p.marks.map((m) => m.beat).join(', ')}`);
      for (const step of w.steps) if (step.k === 'line' && /[{}]/.test(step.text)) throw new Error(`${id}: ${step.text}`);
      if (w.ended) { ends++; continue; }
      const ways = answers(w.gate!, index, p);
      if (w.gate!.k === 'choice' && optionsFor((w.gate!.beat as { options: Option[] }).options, w.gate!.facts, 'ch0', CAST, null).length < 2) throw new Error(`${id}: ${w.gate!.key} has one option`);
      for (const way of ways) queue.push({ ...p, ...way });
    }
    return ends;
  }

  it('parses, never loses its way, and reaches an end', async () => {
    const index = await loadIndex(ids);
    const scenes = index.all('scene') as SceneDef[];
    expect(scenes.length).toBeGreaterThan(150);
    for (const def of scenes) {
      const flags = conditionsOf(scriptOf(index, def.id)).map((c) => factKey(c, 'ch0'));
      const all = Object.fromEntries(flags.map((f) => [f, 1]));
      for (const facts of [{}, all]) expect(explore(index, def.id, facts), def.id).toBeGreaterThan(0);
    }
  }, 120_000);

  it('gives two phones with the same page the same steps', async () => {
    const [one, two] = await Promise.all([loadIndex(ids), loadIndex(ids)]);
    const next = dice(4242);
    for (const def of one.all('scene') as SceneDef[]) {
      const [s1, s2] = [scriptOf(one, def.id), scriptOf(two, def.id)];
      let p = page({ sceneId: def.id, runId: `r-${def.id}` });
      for (let i = 0; i < 20; i++) {
        const w1 = walk(s1, p, contextOf(one, p));
        const w2 = walk(s2, JSON.parse(JSON.stringify(p)) as PageDoc, contextOf(two, p));
        expect(w2).toEqual(w1);
        if (!w1.gate) break;
        const ways = answers(w1.gate, one, p);
        p = { ...p, ...ways[Math.floor(next() * ways.length)]! };
      }
    }
  }, 120_000);
});
