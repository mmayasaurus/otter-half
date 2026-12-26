import { describe, expect, it } from 'vitest';
import { EAR_MS, EAR_PROMPT_MS, SWIPE_MAX_PX, SWIPE_REPLY_PX, TYPING_SEND_MS, TYPING_TTL_MS, WINDOW_INITIAL, WINDOW_MAX, WINDOW_STEP } from '../model';
import type { EarPin } from '../model';
import { anyActive, choiceAfter, cleanNote, isActive, needsPrompt, newPin } from './ear';
import { completesExchange } from './exchange';
import { classify, isDoubleTap, movedTooFar, pastThreshold, rubberBand } from './gesture';
import { TYPING_IDLE, isTyping, shouldSendTyping, typingReducer } from './typing';
import { around, atTail, grow, reanchor, tail, trim } from './window';
import { A, B, T0, msg } from './testkit';

describe('typingReducer', () => {
  it('shows for five seconds after the last "typing"', () => {
    let s = typingReducer(TYPING_IDLE, { t: 'typing' }, 1000);
    expect(isTyping(s, 1000)).toBe(true);
    expect(isTyping(s, 1000 + TYPING_TTL_MS - 1)).toBe(true);
    expect(isTyping(s, 1000 + TYPING_TTL_MS)).toBe(false);
    s = typingReducer(s, { t: 'typing' }, 4000);
    expect(isTyping(s, 1000 + TYPING_TTL_MS)).toBe(true);
    expect(isTyping(s, 4000 + TYPING_TTL_MS)).toBe(false);
  });
  it('clears at once on stop, on a new message, and when presence drops', () => {
    for (const t of ['stop', 'message', 'offline'] as const) {
      const s = typingReducer(typingReducer(TYPING_IDLE, { t: 'typing' }, 1000), { t }, 1500);
      expect(isTyping(s, 1500)).toBe(false);
    }
    expect(typingReducer(TYPING_IDLE, { t: 'stop' }, 5)).toBe(TYPING_IDLE);
  });
  it('sender throttles to one "typing" per three seconds', () => {
    expect(shouldSendTyping(0, 10_000)).toBe(true);
    expect(shouldSendTyping(10_000, 10_000 + TYPING_SEND_MS - 1)).toBe(false);
    expect(shouldSendTyping(10_000, 10_000 + TYPING_SEND_MS)).toBe(true);
  });
});

describe('ear pins', () => {
  const pin = (patch: Partial<EarPin> = {}): EarPin => ({ ...newPin('listen', undefined, T0, { m: '2026-12', id: 'x' }), ...patch });
  it('a new pin lasts two hours', () => {
    const p = newPin('think', '  the   interview ', T0, { m: '2026-12', id: 'x' });
    expect(p.expiresAt).toBe(T0 + EAR_MS);
    expect(p.note).toBe('the interview');
    expect(newPin('hug', '   ', T0, { m: '2026-12', id: 'x' }).note).toBeUndefined();
    expect(cleanNote('n'.repeat(200))).toHaveLength(80);
  });
  it('isActive boundaries', () => {
    expect(isActive(pin(), T0)).toBe(true);
    expect(isActive(pin(), T0 + EAR_MS - 1)).toBe(true);
    expect(isActive(pin(), T0 + EAR_MS)).toBe(false);
    expect(isActive(pin({ endedAt: T0 + 5 }), T0 + 10)).toBe(false);
    expect(isActive(undefined, T0)).toBe(false);
    expect(anyActive([undefined, pin({ endedAt: 1 }), pin()], T0)).toBe(true);
    expect(anyActive([undefined, null], T0)).toBe(false);
  });
  it('needsPrompt only after expiry, within a day, and only when never closed', () => {
    expect(needsPrompt(pin(), T0 + EAR_MS - 1)).toBe(false);
    expect(needsPrompt(pin(), T0 + EAR_MS)).toBe(true);
    expect(needsPrompt(pin(), T0 + EAR_MS + EAR_PROMPT_MS - 1)).toBe(true);
    expect(needsPrompt(pin(), T0 + EAR_MS + EAR_PROMPT_MS)).toBe(false);
    expect(needsPrompt(pin({ endedAt: T0 + EAR_MS + 1 }), T0 + EAR_MS + 2)).toBe(false);
    expect(needsPrompt(null, T0)).toBe(false);
  });
});

describe('arrow keys in a list of choices', () => {
  it('go round, and other keys are left alone', () => {
    expect(choiceAfter('ArrowDown', 0, 5)).toBe(1);
    expect(choiceAfter('ArrowRight', 4, 5)).toBe(0);
    expect(choiceAfter('ArrowUp', 0, 5)).toBe(4);
    expect(choiceAfter('ArrowLeft', 3, 5)).toBe(2);
    expect(choiceAfter('Tab', 3, 5)).toBeNull();
  });
});

describe('completesExchange', () => {
  const mine = { at: T0, kind: 'text' };
  it('needs a partner message on the same chat day and an unrecorded day', () => {
    expect(completesExchange(mine, [msg(B, T0 - 3_600_000)], undefined)).toBe(true);
    expect(completesExchange(mine, [msg(B, T0 - 3_600_000)], '2026-12-24')).toBe(true);
    expect(completesExchange(mine, [msg(B, T0 - 3_600_000)], '2026-12-25')).toBe(false);
    expect(completesExchange(mine, [], undefined)).toBe(false);
  });
  it('yesterday, unsent and ear markers do not count', () => {
    expect(completesExchange(mine, [msg(B, T0 - 24 * 3_600_000)], undefined)).toBe(false);
    expect(completesExchange(mine, [msg(B, T0 - 1000, { unsentAt: T0, text: null })], undefined)).toBe(false);
    expect(completesExchange(mine, [msg(B, T0 - 1000, { kind: 'ear', ear: { mode: 'listen' } })], undefined)).toBe(false);
    expect(completesExchange({ at: T0, kind: 'ear' }, [msg(B, T0 - 1000)], undefined)).toBe(false);
  });
  it('uses the UTC day on both sides of midnight', () => {
    const justAfter = Date.UTC(2026, 11, 26, 0, 0, 5);
    const justBefore = Date.UTC(2026, 11, 25, 23, 59, 55);
    expect(completesExchange({ at: justAfter, kind: 'text' }, [msg(B, justBefore)], undefined)).toBe(false);
    expect(completesExchange({ at: justAfter, kind: 'text' }, [msg(B, justBefore), msg(B, justAfter - 1000)], undefined)).toBe(true);
  });
});

describe('render window', () => {
  const keys = (n: number, prefix = 'k'): string[] => Array.from({ length: n }, (_, i) => `${prefix}${i}`);
  it('tail mounts the last 120 rows', () => {
    expect(tail(50)).toEqual({ start: 0, end: 50 });
    expect(tail(1000)).toEqual({ start: 1000 - WINDOW_INITIAL, end: 1000 });
    expect(atTail(tail(1000), 1000)).toBe(true);
  });
  it('grow extends by 80 and trims the far end past 400', () => {
    expect(grow({ start: 880, end: 1000 }, 1000, 'up')).toEqual({ start: 800, end: 1000 });
    expect(grow({ start: 20, end: 200 }, 1000, 'up')).toEqual({ start: 0, end: 200 });
    const big = grow({ start: 600, end: 1000 }, 1000, 'up');
    expect(big).toEqual({ start: 520, end: 520 + WINDOW_MAX });
    expect(grow({ start: 100, end: 500 }, 1000, 'down')).toEqual({ start: 180, end: 580 });
    expect(grow({ start: 900, end: 990 }, 1000, 'down')).toEqual({ start: 900, end: 1000 });
    expect(WINDOW_STEP).toBe(80);
  });
  it('never mounts more than 400 rows', () => {
    let w = tail(3000);
    for (let i = 0; i < 60; i++) {
      w = grow(w, 3000, 'up');
      expect(w.end - w.start).toBeLessThanOrEqual(WINDOW_MAX);
    }
    expect(w.start).toBe(0);
    expect(trim({ start: 0, end: 900 }, 'bottom')).toEqual({ start: 500, end: 900 });
  });
  it('around mounts [i − 40, i + 120)', () => {
    expect(around(500, 1000)).toEqual({ start: 460, end: 620 });
    expect(around(10, 1000)).toEqual({ start: 0, end: 130 });
    expect(around(990, 1000)).toEqual({ start: 950, end: 1000 });
  });
  it('reanchor follows the tail when rows are appended', () => {
    const prev = keys(200);
    const next = [...prev, 'n1', 'n2'];
    expect(reanchor(tail(200), prev, next)).toEqual({ start: 80, end: 202 });
  });
  it('reanchor keeps the same rows when an older month is prepended', () => {
    const prev = keys(200);
    const next = [...keys(300, 'old'), ...prev];
    expect(reanchor({ start: 0, end: 200 }, prev, next)).toEqual({ start: 300, end: 500 });
    // scrolled up (not at tail): the window holds still while new rows arrive below
    expect(reanchor({ start: 10, end: 150 }, prev, [...prev, 'n1'])).toEqual({ start: 10, end: 150 });
  });
  it('reanchor survives vanished rows and an empty start', () => {
    const prev = keys(10);
    const next = prev.filter((k) => k !== 'k2' && k !== 'k6');
    expect(reanchor({ start: 2, end: 7 }, prev, next)).toEqual({ start: 2, end: 5 });
    expect(reanchor({ start: 0, end: 0 }, [], keys(500))).toEqual(tail(500));
    expect(reanchor({ start: 0, end: 3 }, keys(3), keys(3, 'z'))).toEqual(tail(3));
  });
});

describe('row gestures', () => {
  it('engages a swipe past 10 px within 30° of horizontal', () => {
    expect(classify(5, 0)).toBe('undecided');
    expect(classify(12, 2)).toBe('swipe');
    expect(classify(20, 11)).toBe('swipe');
    expect(classify(20, 12)).toBe('scroll');
    expect(classify(2, 12)).toBe('scroll');
    expect(classify(-30, 0)).toBe('scroll'); // leftward drags never start a reply
  });
  it('rubber-bands up to the maximum and reports the threshold', () => {
    expect(rubberBand(-5)).toBe(0);
    expect(rubberBand(30)).toBe(30);
    expect(rubberBand(SWIPE_REPLY_PX)).toBe(SWIPE_REPLY_PX);
    expect(rubberBand(100)).toBeGreaterThan(SWIPE_REPLY_PX);
    expect(rubberBand(5000)).toBeLessThan(SWIPE_MAX_PX);
    expect(rubberBand(200)).toBeGreaterThan(rubberBand(100));
    expect(pastThreshold(55)).toBe(false);
    expect(pastThreshold(56)).toBe(true);
  });
  it('tap helpers', () => {
    expect(movedTooFar(5, 5)).toBe(false);
    expect(movedTooFar(8, 3)).toBe(true);
    expect(isDoubleTap(0, 100)).toBe(false);
    expect(isDoubleTap(1000, 1250)).toBe(true);
    expect(isDoubleTap(1000, 1400)).toBe(false);
  });
});
