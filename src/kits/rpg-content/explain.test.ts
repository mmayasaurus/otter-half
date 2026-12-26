import { describe, expect, it } from 'vitest';
import { buildIndex } from '@/kits/rpg-engine';
import core from './core';
import fixture from './fixture';
import { altText, explainEffects, explainOrder, explainSkill, fx } from './index';
import { lintText } from './testing';

const c = buildIndex(core, [fixture]);

describe('explainSkill', () => {
  it.each(core.skills.map((s) => s.id))('%s', (id) => {
    const lines = explainSkill(c, id);
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) {
      expect(l).toMatch(/^[A-Z].*\.$/);
      expect(l).not.toMatch(/undefined|NaN|\[object/);
      expect(lintText(l).filter((r) => r !== 'text.length')).toEqual([]);
    }
  });
  it('states the numbers in the data', () => {
    expect(explainSkill(c, 'bw-slosh')).toEqual(['Loosens one Loose End by 90 percent of a basic move.', expect.stringMatching(/^Leaves it Soaked for \d rounds?\.$/)]);
    const cash = explainSkill(c, 'wc-wring-out');
    expect(cash.filter((l) => l.startsWith('Cashes in'))).toEqual([`Cashes in Soaked or Lit for 50 percent more.`]);
  });
});

describe('explainEffects', () => {
  it('has a sentence for every op', () => {
    const { hit, steady, cover, mark, cash, status, cleanse, focus, tether, untie, redirect, decoy, delay, rally, weather, when } = fx;
    const all = [
      hit(80, 3), steady(50, 'party'), cover(60, 2, 'partner'), mark('lit'), cash('lit', [tether(1)]), status('sipping', 2), cleanse('weather'), cleanse('bother'), focus(-1), focus(1),
      untie(1), untie(2), redirect(), decoy(), delay(), rally(40), weather(core.weathers[0]!.id, 2), when({ k: 'partnerFrazzled' }, [focus(1)], [hit(50)]),
    ];
    const lines = explainEffects(c, all);
    expect(lines).toContain('On a cash-in: adds 1 Tether.');
    expect(lines).toContain('When your partner is Frazzled: Gives the target 1 Focus.');
    expect(lines).toContain('Otherwise: Loosens the target by 50 percent of a basic move.');
    for (const l of lines) expect(l).not.toMatch(/undefined/);
    expect(lines.length).toBeGreaterThanOrEqual(all.length);
  });
});

describe('explainOrder', () => {
  it('writes a card for any Loose End rule, within the card limit', () => {
    for (const e of core.looseEnds) for (const o of e.ai) {
      const s = explainOrder(c, o, 'looseEnd');
      expect(s).toMatch(/^[A-Z].*\.$/);
      expect(s.length, s).toBeLessThanOrEqual(90);
    }
  });
  it('uses the engine\'s own words for a hero', () => {
    expect(explainOrder(c, { when: { k: 'always' }, use: 'basic', target: 'leastTangled' }, 'hero')).toBeTruthy();
  });
});

describe('altText', () => {
  it('describes everything that is drawn', () => {
    const all = [
      ...core.looseEnds.map((d) => ['looseEnd', d.id] as const), ...core.items.map((d) => ['item', d.id] as const), ...core.marks.map((d) => ['mark', d.id] as const),
      ...core.npcs.map((d) => ['npc', d.id] as const), ...core.materials.map((d) => ['material', d.id] as const),
    ];
    for (const [kind, id] of all) {
      const s = altText(c, kind, id);
      expect(s, id).not.toBe(id);
      expect(s.length).toBeGreaterThan(6);
      expect(s.length, s).toBeLessThanOrEqual(110);
    }
    for (const id of ['it-left-glove', 'it-right-glove']) expect(altText(c, 'item', id)).toMatch(/glove/);
    expect(altText(c, 'looseEnd', 'fx0-the-muddle')).toMatch(/shed/);
    expect(altText(c, 'npc', 'nobody')).toBe('nobody');
  });
});
