import { describe, expect, it } from 'vitest';
import { classifyCodeError, codeLink, codeProblemCopy, extractCode, formatCode, looksLikeCode, normalizeCode, timeLeft } from './codes';

describe('codes', () => {
  it('normalizes typed codes', () => {
    expect(normalizeCode(' k7m-q2x ')).toBe('K7MQ2X');
    expect(normalizeCode('k7m q2x!')).toBe('K7MQ2X');
  });
  it('formats codes in readable groups', () => {
    expect(formatCode('K7MQ2X')).toBe('K7M Q2X');
    expect(formatCode('ABCDEFGH')).toBe('ABCD EFGH');
    expect(formatCode('ABCDEFGHJ')).toBe('ABC DEF GHJ');
    expect(formatCode('ABC')).toBe('ABC');
  });
  it('extracts a code from a pasted link or bare text', () => {
    expect(extractCode('https://otterhalf.example/join/k7mq2x')).toBe('K7MQ2X');
    expect(extractCode('  /link/AB12-CD34 ')).toBe('AB12CD34');
    expect(extractCode('k7m q2x')).toBe('K7MQ2X');
    expect(extractCode('https://otterhalf.example/join/K7MQ2X?x=1')).toBe('K7MQ2X');
  });
  it('builds share links', () => {
    expect(codeLink('https://otterhalf.example/', 'join', 'k7m q2x')).toBe('https://otterhalf.example/join/K7MQ2X');
    expect(codeLink('http://127.0.0.1:5173', 'link', 'ABCD')).toBe('http://127.0.0.1:5173/link/ABCD');
  });
  it('knows what cannot be a code', () => {
    expect(looksLikeCode('K7MQ2X')).toBe(true);
    expect(looksLikeCode('ab')).toBe(false);
    expect(looksLikeCode('A'.repeat(20))).toBe(false);
  });
  it('classifies failures', () => {
    expect(classifyCodeError({ name: 'OfflineError' })).toBe('offline');
    expect(classifyCodeError(new TypeError('Failed to fetch'))).toBe('offline');
    expect(classifyCodeError({ status: 404 })).toBe('unknown');
    expect(classifyCodeError({ status: 410 })).toBe('expired');
    expect(classifyCodeError({ status: 400, message: 'code expired' })).toBe('expired');
    expect(classifyCodeError({ status: 409 })).toBe('full');
    expect(classifyCodeError({ status: 429 })).toBe('busy');
    expect(classifyCodeError({ status: 500 })).toBe('other');
    expect(classifyCodeError({ name: 'ApiError', code: 'raft_full', status: 0, message: 'no room' })).toBe('full');
    expect(classifyCodeError({ name: 'ApiError', code: 'bad_code', status: 0, message: 'nope' })).toBe('unknown');
    expect(classifyCodeError({ name: 'ApiError', code: 'rate_limited', status: 0, message: 'wait' })).toBe('busy');
    expect(classifyCodeError(null)).toBe('other');
  });
  it('explains every problem with a next step', () => {
    for (const p of ['unknown', 'expired', 'full', 'offline', 'busy', 'other'] as const) {
      for (const k of ['join', 'link'] as const) {
        const copy = codeProblemCopy(p, k);
        expect(copy.title.length).toBeGreaterThan(5);
        expect(copy.body.length).toBeGreaterThan(10);
      }
    }
    expect(codeProblemCopy('expired', 'link').body).toContain('other device');
  });
});

describe('timeLeft', () => {
  const MIN = 60_000;
  it('speaks in minutes, hours or days', () => {
    expect(timeLeft(10 * MIN)).toBe('Works once, for the next 10 minutes.');
    expect(timeLeft(20_000)).toBe('Works once, for the next 1 minute.');
    expect(timeLeft(60 * MIN)).toBe('Works once, for the next 1 hour.');
    expect(timeLeft(48 * 60 * MIN)).toBe('Works once, for the next 48 hours.');
    expect(timeLeft(7 * 24 * 60 * MIN - 5_000)).toBe('Works once, for the next 7 days.');
    expect(timeLeft(0)).toBe('This code has run out.');
  });
});
