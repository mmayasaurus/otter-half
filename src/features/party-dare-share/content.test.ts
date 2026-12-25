import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { lintDeck, type Card, type Deck } from '@/kits/party-deck-kit';
import { checkCopy } from '@/kits/party-play-kit';
import {
  COZY_MOODS, DARE_CATEGORIES, LIVELY_MOODS, SHARE_CATEGORIES, daresDeck, sharesDeck, type DareCard, type ShareCard,
} from './decks';
import { LINES, RESTING_LINE } from './lines';
import { countLines, countWords } from './textCheck';

const HOME = fileURLToPath(new URL('.', import.meta.url));
const load = async <P>(deck: Deck<P>, id: string) =>
  (await deck.def.packs.find((p) => p.id === id)?.load()) ?? [];

let shares: ShareCard[]; let warmShares: ShareCard[];
let core: DareCard[]; let props: DareCard[]; let warmDares: DareCard[];
beforeAll(async () => {
  [shares, warmShares, core, props, warmDares] = await Promise.all([
    load(sharesDeck, 'core'), load(sharesDeck, 'warm'), load(daresDeck, 'core'), load(daresDeck, 'props'), load(daresDeck, 'warm'),
  ]);
});

type AnyCard = ShareCard | DareCard;
const energy = (c: AnyCard): 'cozy' | 'lively' | 'mixed' => {
  const moods = c.mood ?? [];
  if (moods.length && moods.every((m) => COZY_MOODS.includes(m))) return 'cozy';
  if (moods.length && moods.every((m) => LIVELY_MOODS.includes(m))) return 'lively';
  return 'mixed';
};
const count = <T,>(list: T[], pick: (t: T) => boolean): number => list.filter(pick).length;
/** Within ten per cent of the quota. */
const near = (have: number, want: number, what: string) => {
  expect(have, what).toBeGreaterThanOrEqual(Math.floor(want * 0.9));
  expect(have, what).toBeLessThanOrEqual(Math.ceil(want * 1.1));
};
const errors = (cards: AnyCard[], maxHeat: 1 | 2, categories: string[]) =>
  lintDeck(cards as Card<unknown>[], { maxHeat, categories, require: ['category', 'mood', 'minutes'] }).filter((i) => i.level === 'error');

describe('every file', () => {
  it('passes the deck kit lint', () => {
    expect(errors(shares, 1, SHARE_CATEGORIES)).toEqual([]);
    expect(errors(warmShares, 2, ['closer'])).toEqual([]);
    expect(errors(core, 1, DARE_CATEGORIES)).toEqual([]);
    expect(errors(props, 1, DARE_CATEGORIES)).toEqual([]);
    expect(errors(warmDares, 2, DARE_CATEGORIES)).toEqual([]);
  });

  it('has the number of cards its pack promises, all with their own id', () => {
    const promised = [...sharesDeck.def.packs, ...daresDeck.def.packs].map((p) => p.count);
    expect(promised).toEqual([shares.length, warmShares.length, core.length, props.length, warmDares.length]);
    expect(promised).toEqual([200, 36, 170, 30, 24]);
    const ids = [...shares, ...warmShares, ...core, ...props, ...warmDares].map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps one energy to a card and speaks calmly', () => {
    for (const c of [...shares, ...warmShares, ...core, ...props, ...warmDares]) {
      expect(energy(c), c.id).not.toBe('mixed');
      const spoken = [c.text, 'alt' in c ? c.alt : '', ...(c.followUps ?? [])].join(' ');
      expect(spoken, c.id).not.toMatch(/!|\p{Extended_Pictographic}/u);
      expect(spoken, c.id).not.toMatch(/\b(selfie|photo of you|phone call|post it|alcohol|wine|beer)\b/i);
      expect(c.text.length, c.id).toBeLessThanOrEqual(120);
    }
  });
});

describe('shares', () => {
  it('hold the mix', () => {
    for (const cat of SHARE_CATEGORIES) near(count(shares, (c) => c.category === cat), 25, cat);
    near(count(shares, (c) => c.depth === 1), 80, 'splash');
    near(count(shares, (c) => c.depth === 2), 80, 'wade');
    near(count(shares, (c) => c.depth === 3), 40, 'swim');
    expect(count(shares, (c) => c.depth > 3)).toBe(0);
    near(count(shares, (c) => c.heat === 0), 150, 'heat 0');
    near(count(shares, (c) => c.heat === 1), 50, 'heat 1');
    near(count(shares, (c) => energy(c) === 'cozy'), 120, 'cozy');
    near(count(shares, (c) => energy(c) === 'lively'), 80, 'lively');
    expect(count(shares, (c) => c.setting === 'together')).toBeLessThanOrEqual(10);
  });
  it('offer a follow-up on at least a hundred', () => {
    const asked = [...shares, ...warmShares].filter((c) => c.followUps);
    for (const c of asked) { expect(c.followUps, c.id).toHaveLength(1); expect(c.followUps?.[0], c.id).toMatch(/^Ask them: .+[?.]$/); }
    expect(count(shares, (c) => Boolean(c.followUps))).toBeGreaterThanOrEqual(100);
  });
});

describe('dares', () => {
  it('hold the mix', () => {
    near(count(core, (c) => c.setting === 'together'), 55, 'together');
    near(count(core, (c) => c.setting === 'anywhere'), 65, 'anywhere');
    near(count(core, (c) => c.setting === 'apart'), 50, 'apart');
    near(count(core, (c) => c.apart?.via === 'photo'), 30, 'photo');
    near(count(core, (c) => c.apart?.via === 'text'), 40, 'text');
    near(count(core, (c) => c.apart?.via === 'report'), 45, 'report');
    expect(count(core, (c) => Boolean(c.apart?.check))).toBeGreaterThanOrEqual(30);
    expect(count(core, (c) => c.needs?.includes('movement') ?? false)).toBeGreaterThanOrEqual(25);
    expect(count(core, (c) => c.needs?.includes('voice') ?? false)).toBeGreaterThanOrEqual(15);
    near(count(core, (c) => c.heat === 0), 130, 'heat 0');
    near(count(core, (c) => c.heat === 1), 40, 'heat 1');
    const all = [...core, ...props];
    expect(count(all, (c) => c.minutes === 10)).toBeLessThanOrEqual(10);
    for (const cat of DARE_CATEGORIES) expect(count(all, (c) => c.category === cat), cat).toBeGreaterThanOrEqual(10);
  });

  it('balance cozy and lively, whatever Tonight says', () => {
    const all = [...core, ...props];
    for (const e of ['cozy', 'lively'] as const) {
      const n = count(all, (c) => energy(c) === e);
      expect(n, e).toBeGreaterThanOrEqual(90);
      expect(n, e).toBeLessThanOrEqual(110);
      for (const s of ['together', 'anywhere', 'apart'] as const) {
        const here = core.filter((c) => c.setting === s);
        expect(count(here, (c) => energy(c) === e) / here.length, `${e} ${s}`).toBeGreaterThanOrEqual(0.35);
      }
    }
  });

  it('are tagged so that everybody has a way to finish', () => {
    for (const c of [...core, ...props, ...warmDares]) {
      const needs = c.needs ?? [];
      expect(c.apart !== undefined, `${c.id} apart`).toBe(c.setting !== 'together');
      expect(needs.includes('camera'), `${c.id} camera`).toBe(c.apart?.via === 'photo');
      if (needs.includes('movement')) { expect(c.alt, c.id).toBeTruthy(); expect(c.setting, c.id).toBe('together'); }
      if (needs.includes('voice')) expect(c.setting, c.id).toBe('together');
      expect((c.alt ?? '').length, c.id).toBeLessThanOrEqual(100);
      expect((c.props ?? '').length, c.id).toBeLessThanOrEqual(30);
      expect((c.apart?.prompt ?? '').length, c.id).toBeLessThanOrEqual(60);
      if (c.apart?.via === 'report') expect(c.apart.prompt, c.id).toMatch(/\?$/);
    }
    for (const c of props) { expect(c.needs, c.id).toContain('props'); expect(c.props, c.id).toBeTruthy(); expect(c.setting, c.id).toBe('together'); }
    for (const c of core) { expect(c.needs ?? [], c.id).not.toContain('props'); expect(c.props, c.id).toBeUndefined(); }
  });

  it('only ask for text that can be written', () => {
    for (const c of [...core, ...warmDares]) {
      const check = c.apart?.check;
      if (!check) continue;
      expect(c.apart?.via, c.id).toBe('text');
      for (const [lo, hi] of [check.words, check.lines].filter((r) => r !== undefined)) {
        expect(lo, c.id).toBeGreaterThanOrEqual(1);
        expect(lo, c.id).toBeLessThanOrEqual(hi);
      }
      if (check.lines) expect(check.lines[0], c.id).toBeLessThanOrEqual(6);
      for (const word of check.includes ?? []) {
        expect(countWords(word), c.id).toBe(1);
        expect(countLines(word), c.id).toBe(1);
        for (const letter of check.avoids ?? '') expect(word, c.id).not.toContain(letter);
        expect(c.text, c.id).toContain(word);
      }
    }
  });
});

describe('Warm cards', () => {
  it('are tagged for the heat cap and the fence, and never want a camera or a prop', () => {
    for (const c of [...warmShares, ...warmDares]) {
      expect(c.heat, c.id).toBe(2);
      expect(c.topics, c.id).toContain('intimacy');
      expect(c.needs ?? [], c.id).not.toContain('camera');
      expect(c.needs ?? [], c.id).not.toContain('props');
    }
  });
  it('hold the mix', () => {
    expect(warmShares.every((c) => c.depth === 2 || c.depth === 3)).toBe(true);
    near(count(warmShares, (c) => energy(c) === 'cozy'), 26, 'cozy');
    near(count(warmShares, (c) => energy(c) === 'lively'), 10, 'lively');
    near(count(warmDares, (c) => c.setting === 'together'), 14, 'together');
    near(count(warmDares, (c) => c.apart?.via === 'text'), 6, 'text');
    near(count(warmDares, (c) => c.apart?.via === 'report'), 4, 'report');
  });
  it('are only ever loaded through the pack', () => {
    const files = readdirSync(HOME, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(tsx?|mjs)$/.test(f) && !f.endsWith('content.test.ts'));
    const mention = files.filter((f) => /['"`][^'"`\n]*\.warm(?:\.ts)?['"`]/.test(readFileSync(join(HOME, f), 'utf8'))).map((f) => relative('.', f));
    expect(mention).toEqual(['decks.ts']);
    const lines = readFileSync(join(HOME, 'decks.ts'), 'utf8').split('\n').filter((l) => l.includes(".warm'"));
    expect(lines).toHaveLength(2);
    for (const l of lines) expect(l).toMatch(/load: \(\) => import\('\.\/content\/\w+\.warm'\)/);
  });
});

describe('Barnacle', () => {
  it('has six dry lines for each moment, in words the house allows', () => {
    for (const set of Object.values(LINES)) {
      expect(new Set(set).size).toBe(6);
      for (const l of set) { expect(checkCopy(l), l).toEqual([]); expect(l).not.toContain('!'); expect(l.length).toBeLessThanOrEqual(80); }
    }
    expect(checkCopy(RESTING_LINE)).toEqual([]);
  });
});
