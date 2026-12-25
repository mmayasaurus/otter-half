import { describe, expect, it } from 'vitest';
import type { Prompt } from '@/kits/us-prompt-kit';
import { chooseDeal, maxDepthFor, nextSwap } from './deal';
import type { DealCtx, DealRequest } from './deal';
import { FIXTURES, fixture } from './fixtures';
import { newDay } from './model';
import type { TideDay } from './model';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
}

/** A stand-in for the prompt kit's dealer: deterministic for a seed, honours maxDepth, forms and exclude. */
function dealer(pool: Prompt[] = FIXTURES, honourExclude = true) {
  const calls: DealRequest[] = [];
  const dealOne = (o: DealRequest): Prompt | null => {
    calls.push(o);
    const c = pool.filter((p) => p.depth <= o.maxDepth && o.forms.includes(p.form)
      && !(honourExclude && o.exclude?.includes(p.id)));
    return c.length ? c[hash(o.seed) % c.length] : null;
  };
  return { dealOne, calls };
}

function ctx(patch: Partial<DealCtx> = {}): DealCtx {
  return {
    spaceId: 'raft-1', dayId: '2026-12-20', days: [], effectiveDepth: 3, apart: false,
    dealOne: dealer().dealOne, allowedForMe: () => true, ...patch,
  };
}
const day = (id: string, promptId: string, patch: Partial<TideDay> = {}): TideDay => ({ ...newDay(id, fixture(promptId)), ...patch });

describe('maxDepthFor', () => {
  it('follows the dial and never reaches Dive', () => {
    expect(maxDepthFor(ctx({ effectiveDepth: 1 }))).toBe(1);
    expect(maxDepthFor(ctx({ effectiveDepth: 2 }))).toBe(2);
    expect(maxDepthFor(ctx({ effectiveDepth: 4 }))).toBe(3);
  });
  it('holds Swim back when one of the 3 day docs just before was Swim', () => {
    const days = [day('2026-12-10', 'fx-010'), day('2026-12-15', 'fx-001'), day('2026-12-18', 'fx-002')];
    expect(maxDepthFor(ctx({ days }))).toBe(2);
    const spaced = [...days, day('2026-12-19', 'fx-003')];
    expect(maxDepthFor(ctx({ days: spaced }))).toBe(3);
  });
  it('only looks at earlier days', () => {
    expect(maxDepthFor(ctx({ days: [day('2026-12-21', 'fx-010')] }))).toBe(3);
  });
});

describe('chooseDeal', () => {
  it('gives identical output for identical input', () => {
    const a = chooseDeal(ctx());
    const b = chooseDeal(ctx());
    expect(a?.id).toBeTruthy();
    expect(a?.id).toBe(b?.id);
  });
  it('seeds with the Raft and the day and asks for the v1 forms only', () => {
    const d = dealer();
    chooseDeal(ctx({ dealOne: d.dealOne, apart: true }));
    expect(d.calls[0]).toMatchObject({ kind: 'daily', seed: 'raft-1:2026-12-20:0', apart: true, maxDepth: 3 });
    expect(d.calls[0].forms).toEqual(['text', 'pick-one', 'this-or-that', 'slider', 'emoji', 'finish']);
  });
  it('skips prompts already in any day doc or passed list, for every day of a long run', () => {
    const days: TideDay[] = [];
    for (let i = 1; i <= 9; i++) {
      const id = `2026-11-${String(i).padStart(2, '0')}`;
      const p = chooseDeal(ctx({ dayId: id, days, effectiveDepth: 2 }));
      expect(p).not.toBeNull();
      expect(days.some((d) => d.promptId === p!.id)).toBe(false);
      days.push(day(id, p!.id));
    }
    expect(new Set(days.map((d) => d.promptId)).size).toBe(9);
  });
  it('skips used ids even when the dealer ignores exclude', () => {
    const d = dealer(FIXTURES, false);
    const first = chooseDeal(ctx({ dealOne: d.dealOne }))!;
    const next = chooseDeal(ctx({ dealOne: d.dealOne, days: [day('2026-12-19', first.id)] }));
    expect(next?.id).not.toBe(first.id);
  });
  it('respects maxDepth and the Swim spacing rule', () => {
    const swimOnly = dealer(FIXTURES.filter((p) => p.depth === 3));
    expect(chooseDeal(ctx({ dealOne: swimOnly.dealOne, effectiveDepth: 2 }))).toBeNull();
    expect(chooseDeal(ctx({ dealOne: swimOnly.dealOne, effectiveDepth: 3 }))?.id).toBe('fx-010');
    const afterSwim = [day('2026-12-19', 'fx-010')];
    for (let i = 0; i < 20; i++) {
      const p = chooseDeal(ctx({ spaceId: `raft-${i}`, days: afterSwim }));
      expect(p!.depth).toBeLessThanOrEqual(2);
    }
  });
  it('never returns a deeper prompt than asked even if the dealer misbehaves', () => {
    const rogue = () => fixture('fx-010');
    expect(chooseDeal(ctx({ dealOne: rogue, effectiveDepth: 1 }))).toBeNull();
  });
  it('prefers a prompt allowed for this member', () => {
    const blocked = new Set(FIXTURES.filter((p) => p.form === 'text').map((p) => p.id));
    for (let i = 0; i < 20; i++) {
      const p = chooseDeal(ctx({ spaceId: `raft-${i}`, allowedForMe: (x) => !blocked.has(x.id) }));
      expect(blocked.has(p!.id)).toBe(false);
    }
  });
  it('falls back after 8 salts: a used prompt when the pool has run dry', () => {
    const pool = [fixture('fx-001'), fixture('fx-002')];
    const d = dealer(pool);
    const days = [day('2026-12-18', 'fx-001'), day('2026-12-19', 'fx-002')];
    const p = chooseDeal(ctx({ dealOne: d.dealOne, days }));
    expect(['fx-001', 'fx-002']).toContain(p?.id);
    expect(d.calls.length).toBe(16);
  });
  it('falls back to the last candidate when nothing is allowed, and to null when nothing exists', () => {
    expect(chooseDeal(ctx({ allowedForMe: () => false }))).not.toBeNull();
    expect(chooseDeal(ctx({ dealOne: () => null }))).toBeNull();
  });
});

describe('nextSwap', () => {
  const today = (promptId: string, patch: Partial<TideDay> = {}) => day('2026-12-20', promptId, patch);
  it('never goes deeper than the current question', () => {
    for (let i = 0; i < 20; i++) {
      const cur = today('fx-001');
      const p = nextSwap(ctx({ spaceId: `raft-${i}`, days: [cur] }), cur);
      expect(p!.depth).toBe(1);
      expect(p!.id).not.toBe('fx-001');
    }
  });
  it('never returns the current or a passed id', () => {
    const cur = today('fx-001', { passed: ['fx-002', 'fx-003'] });
    for (let i = 0; i < 20; i++) {
      const p = nextSwap(ctx({ spaceId: `raft-${i}`, days: [cur], effectiveDepth: 1 }), cur);
      expect(p?.id).toBe('fx-004');
    }
  });
  it('uses a seed that changes with each swap', () => {
    const d = dealer();
    const cur = today('fx-001', { passed: ['fx-002'] });
    nextSwap(ctx({ dealOne: d.dealOne, days: [cur] }), cur);
    expect(d.calls[0].seed).toBe('raft-1:2026-12-20:s2:0');
  });
  it('refuses at 3 swaps, once anyone has answered, and for custom questions', () => {
    const three = today('fx-001', { passed: ['a', 'b', 'c'] });
    expect(nextSwap(ctx({ days: [three] }), three)).toBeNull();
    const answered = today('fx-001', { answered: { m: { p: 'fx-001', at: 1, on: '2026-12-20' } } });
    expect(nextSwap(ctx({ days: [answered] }), answered)).toBeNull();
    const custom = today('fx-001', { source: 'custom' });
    expect(nextSwap(ctx({ days: [custom] }), custom)).toBeNull();
  });
  it('reuses an old prompt from another day rather than nothing, but returns null when only this day’s are left', () => {
    const pool = [fixture('fx-001'), fixture('fx-002')];
    const cur = today('fx-001');
    const other = day('2026-12-01', 'fx-002');
    expect(nextSwap(ctx({ dealOne: dealer(pool).dealOne, days: [cur, other] }), cur)?.id).toBe('fx-002');
    const stuck = today('fx-001', { passed: ['fx-002'] });
    expect(nextSwap(ctx({ dealOne: dealer(pool).dealOne, days: [stuck] }), stuck)).toBeNull();
  });
});
