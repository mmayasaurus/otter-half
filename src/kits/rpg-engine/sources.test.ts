import { expect, it, vi } from 'vitest';
import {
  buildIndex, checkOdds, describeOrder, echoAction, foeIntents, legalActions, levelFromXp, previewAction, resolveRound, rollCheck, rollKey, startBattle, stateHash,
  YARN_TEMPLATES, type HeroStats, type StatusDef,
} from './index';
import * as kit from './index';
import { fixtures } from './fixtures';
import { ofKind, partyOf } from './testkit';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

const raw = import.meta.glob<string>('./**/*.ts', { query: '?raw', import: 'default', eager: true });
const files = Object.keys(raw).filter((f) => !/\.test\.ts$|testkit\.ts$/.test(f)).sort();
/** Code without comments, so that a comment may name what the code may not use. */
const code = (f: string): string => raw[f]!.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

it('uses nothing that could differ between two phones, and nothing outside its folder', () => {
  expect(files.length).toBeGreaterThan(20);
  const banned = /Math\.(random|pow|sin|cos|tan|exp|log|sqrt|cbrt|hypot|atan2?)\b|\bDate\b|\*\*|\bIntl\b|\blocaleCompare\b|\btoLocale|\bperformance\b|@\/|\bstructuredClone\b|\bconsole\b/;
  expect(files.filter((f) => banned.test(code(f)))).toEqual([]);
  for (const f of files) {
    for (const [, from] of code(f).matchAll(/from '([^']+)'/g)) {
      expect(from, f).toMatch(/^\.\.?\//);
      expect(f.startsWith('./battle/') || !from!.startsWith('../'), `${f} imports ${from}`).toBe(true);
    }
  }
  expect(files.filter((f) => /@ts-ignore|@ts-expect-error|\bas any\b|: any\b|TODO/.test(raw[f]!))).toEqual([]);
});

/** Every sentence a player can read that is written in this kit. */
it('speaks kindly, and never of a hero as he or she', () => {
  const avoided = /\b(kill|slay|slain|destroy|defeat|die|dies|died|dead|death|attack|weapon|damage|enem(y|ies)|boss|fight|streak|miss(ed)?|fail(ed|s)?|lapsed|forgot|overdue|should|must|host|guest|carry|carries|sidekick|behind|he|she|him|her|his|hers|himself|herself)\b|waiting on you|catch(ing)? up|colour|favour|grey\b/i;
  const strings: string[] = [];
  for (const t of Object.values(YARN_TEMPLATES)) strings.push(...t.one, ...(t.many ?? []));
  for (const f of ['./battle/log.ts', './battle/orders.ts', './content.ts']) {
    for (const [, a, b, c] of code(f).matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
      const text = a ?? b ?? c ?? '';
      if (/[a-z] [a-z]/i.test(text) || /^[A-Z]/.test(text)) strings.push(text);
    }
  }
  const bare = buildIndex({ ...fixtures.core, statuses: [] }, [fixtures.chapter]);
  for (const s of bare.all('status') as StatusDef[]) strings.push(s.name, s.desc);
  expect(strings.length).toBeGreaterThan(140);
  expect(strings.filter((s) => avoided.test(s))).toEqual([]);
});

it('exports what the spec lists', () => {
  const functions = Object.entries(kit).filter(([, v]) => typeof v === 'function').map(([k]) => k).sort();
  expect(functions).toHaveLength(53);
});

it('a state with everything in it stays small', () => {
  const party = partyOf('breakwater', 'rigger', { level: 30, tether: 5 });
  const mods: NonNullable<HeroStats['mods']> = [
    { k: 'markTurns', mark: 'any', plus: 1 }, { k: 'cashBonusPct', mark: 'any', pct: 25 }, { k: 'onCash', mark: 'any', effects: [{ op: 'focus', amount: 1, to: 'self' }], perRound: 1 },
    { k: 'onGuard', to: 'partner', effects: [{ op: 'cover', power: 30, turns: 1 }] }, { k: 'startCover', power: 60 }, { k: 'spliceCost', minus: 1, uses: 1 }, { k: 'rallyPct', pct: 45 },
  ];
  for (const h of party.heroes) h.stats = { ...h.stats, mods };
  let s = startBattle({ ...fixtures.index.encounter('fx-the-muddle'), foes: ['fx-ticker', 'fx-limpet', 'fx-gloom'], level: 30 }, party, fixtures.index, 'large');
  let state = 0;
  let events = 0;
  while (!s.outcome) {
    const a = echoAction(s, 'a', fixtures.orders, fixtures.index, 'large').action;
    const out = resolveRound(s, { a, b: echoAction(s, 'b', fixtures.orders, fixtures.index, 'large', { partnerAction: a }).action }, fixtures.index, 'large');
    s = out.state;
    state = Math.max(state, JSON.stringify(s).length);
    events = Math.max(events, JSON.stringify(out.events).length);
  }
  console.log(`size: state <= ${state} B, events <= ${events} B`);
  expect(state).toBeLessThan(4096);
  expect(events).toBeLessThan(3072);
});

it('the usage examples run as printed', () => {
  const { index, party, seedKey } = fixtures;
  let s = startBattle(index.encounter('fx-two-threads'), party, index, seedKey);
  expect(foeIntents(s, index, seedKey, 3)).toHaveLength(3);
  expect(legalActions(s, 'a', index).length).toBeGreaterThan(5);
  expect(previewAction(s, 'a', { use: 'fx-douse', targets: ['f0'] }, index).hits).toHaveLength(1);
  const a = { use: 'fx-douse', targets: ['f0'] };
  const b = echoAction(s, 'b', fixtures.orders, index, seedKey, { partnerAction: a, partnerSignal: 'setting-up' });
  const out = resolveRound(s, { a, b: b.action }, index, seedKey);
  s = out.state;
  expect(stateHash(s)).toMatch(/^[0-9a-f]+$/);
  expect(ofKind(out.events, 'round')).toHaveLength(1);
  expect(checkOdds(2 - 1, true)).toEqual({ setback: 11, mixed: 37, clean: 32, flourish: 20 });
  const roll = rollCheck({ seed: seedKey, key: rollKey('scene', 'run', 0, 'm-a', 'check', 2), trait: 2, difficulty: 1, pawLent: true, gritSpent: 0 });
  expect(['setback', 'mixed', 'clean', 'flourish']).toContain(roll.band);
  expect(levelFromXp(676)).toEqual({ level: 10, into: 0, toNext: 151 });
  expect(describeOrder(fixtures.orders.rules[0]!, index)).toContain('Wring');
});
