import { describe, expect, it } from 'vitest';
import { EAR_MODES } from '../model';
import { COPY, REACTION_DEFAULTS, t } from './copy';
import { EAR_MODE_DEFS, earLabel, startersFor } from './ear';
import { EMPTY_LINES, emptyLine } from './empty';
import { QUICK_TAPS, quickTap, tapLabel } from './quickTaps';

describe('content', () => {
  it('has the six quick taps in the fixed order', () => {
    expect(QUICK_TAPS.map((q) => q.id)).toEqual(['wave', 'hug', 'kiss', 'on-my-way', 'home-safe', 'thinking-of-you']);
    expect(tapLabel('hug')).toBe('a hug');
    expect(quickTap('nope')).toBeUndefined();
  });
  it('has five ear modes with sixteen starters, none for "hug"', () => {
    expect(EAR_MODE_DEFS.map((m) => m.id)).toEqual([...EAR_MODES]);
    expect(EAR_MODE_DEFS.flatMap((m) => m.starters)).toHaveLength(16);
    expect(EAR_MODE_DEFS.find((m) => m.id === 'hug')!.starters).toEqual([]);
    expect(new Set(EAR_MODE_DEFS.flatMap((m) => m.starters)).size).toBe(16);
    expect(earLabel('listen')).toBe('just listen');
  });
  it('rotates three starters by seed', () => {
    expect(startersFor('listen', 0)).toHaveLength(3);
    expect(startersFor('listen', 1)).not.toEqual(startersFor('listen', 0));
    expect(startersFor('listen', 4)).toEqual(startersFor('listen', 0));
    expect(startersFor('hug', 3)).toEqual([]);
  });
  it('has twelve distinct empty-thread lines under 60 characters', () => {
    expect(EMPTY_LINES).toHaveLength(12);
    expect(new Set(EMPTY_LINES).size).toBe(12);
    for (const line of EMPTY_LINES) expect(line.length).toBeLessThan(60);
    expect(emptyLine(13)).toBe(EMPTY_LINES[1]);
    expect(emptyLine(-1)).toBe(EMPTY_LINES[11]);
  });
  it('copy fills placeholders and never frames absence as a debt', () => {
    expect(t('unsent.theirs', { name: 'Sam' })).toBe('Sam unsent a message');
    expect(t('pill.new', { n: 2 })).toBe('↓ 2 new');
    expect(t('seen')).toBe('seen');
    for (const s of Object.values(COPY)) expect(s).not.toMatch(/last seen|offline since|waiting on|you haven't|still waiting/i);
    expect(REACTION_DEFAULTS).toEqual(['❤️', '😂', '🥹', '👍', '🫶', '🔥']);
  });
});
