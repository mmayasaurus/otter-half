import { describe, expect, it } from 'vitest';
import { TABLE_CATALOG } from '@/kits/table-core-kit';
import { CONFIRM, EMPTY, NIGHT_LINES, PLANK_LINES, QUIET, STAKE_LINES, TOAST, TROPHY_COPY, TWIST_LINES, clip, fill, pickFor } from './copy';
import { MOTIFS } from './motifs';
import { STAMPS, stampArt } from './stamps';

describe('stamps', () => {
  it('every game has one, and there are no others', () => {
    expect(STAMPS.map((s) => s.game).sort()).toEqual(TABLE_CATALOG.map((e) => e.id).sort());
    expect(new Set(STAMPS.map((s) => s.port)).size).toBe(28);
    expect(new Set(STAMPS.map((s) => s.caption)).size).toBe(28);
  });

  it('fit on the page and suit their family', () => {
    const shapes = { board: ['round', 'shield', 'hex'], hands: ['oval', 'ticket'], dice: ['scallop', 'round'] };
    for (const s of STAMPS) {
      expect(s.port.length, s.port).toBeLessThanOrEqual(20);
      expect(s.port.split(/[\s-]/).length, s.port).toBeLessThanOrEqual(3);
      expect(s.caption.length, s.caption).toBeLessThanOrEqual(48);
      const { family } = TABLE_CATALOG.find((e) => e.id === s.game)!;
      expect(shapes[family], s.game).toContain(s.shape);
    }
    for (const family of ['board', 'hands', 'dice']) {
      const inks = STAMPS.filter((s) => TABLE_CATALOG.find((e) => e.id === s.game)!.family === family).map((s) => s.ink);
      expect(new Set(inks).size).toBeGreaterThan(3);
    }
  });

  it('an unknown game still gets a plain one', () => {
    expect(stampArt('table-new', 'New')).toEqual({ game: 'table-new', port: 'New', caption: '', shape: 'round', ink: 'primary' });
  });
});

describe('copy', () => {
  const lines = (x: unknown): string[] => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(lines) : []);
  const all = [PLANK_LINES, EMPTY, QUIET, CONFIRM, TOAST, TWIST_LINES, NIGHT_LINES, STAKE_LINES, TROPHY_COPY].flatMap(lines);

  it('has the variants the spec counts', () => {
    expect(TWIST_LINES).toHaveLength(8);
    expect(QUIET.bodies).toHaveLength(4);
    expect(Object.values(NIGHT_LINES).map((l) => l.length)).toEqual([4, 4, 4, 4, 4]);
    for (const t of Object.values(TROPHY_COPY)) expect([t.handover.length, t.claim.length]).toEqual([3, 2]);
    expect(Object.keys(TOAST)).toHaveLength(9);
  });

  it('fills every slot and repeats nothing', () => {
    const words = { name: 'Sam', game: 'Go', Game: 'Go', W: 'Sam', L: 'Robin', w: 1, l: 0, preset: 'Pop Out', stake: 'Tea' };
    for (const line of all) expect(fill(line, words)).not.toMatch(/[{}]/);
    const long = all.filter((l) => l.length > 24);
    expect(new Set(long).size).toBe(long.length);
  });

  it('never counts days, keeps score of anyone or scolds', () => {
    for (const line of all) expect(line).not.toMatch(/\b(streak|lost|loser|days? ago|waiting for you|haven't|forfeit|quit)\b/i);
  });

  it('picks the same line for the same key and clips by characters', () => {
    expect(pickFor(QUIET.bodies, 'm1')).toBe(pickFor(QUIET.bodies, 'm1'));
    expect(new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((k) => pickFor(QUIET.bodies, k))).size).toBeGreaterThan(2);
    expect(clip('loser makes tea and toast', 12)).toBe('loser makes…');
    expect(clip('tea', 12)).toBe('tea');
  });
});

describe('stamp pictures', () => {
  it('there is a different one for every game', () => {
    expect(Object.keys(MOTIFS).sort()).toEqual(TABLE_CATALOG.map((e) => e.id).sort());
    expect(new Set(Object.values(MOTIFS)).size).toBe(28);
    for (const d of Object.values(MOTIFS)) expect(d).not.toMatch(/NaN|undefined/);
  });
});
