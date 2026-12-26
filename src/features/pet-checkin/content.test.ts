import { describe, expect, it } from 'vitest';
import * as insightCopy from './content/insightCopy';
import { INTENTS } from './content/intents';
import { SAVED_LINES, savedLine } from './content/lines';
import {
  GESTURES, LINES, OFFERS_DISTRACT, OFFERS_HELP, PROMPTS_GENERAL, PROMPTS_ROUGH, PROMPTS_STATE, PROMPTS_TAG, allContentIds, contentText,
} from './content/reactions';
import { STATES, STATE_LIST } from './content/states';
import { TAGS, TAG_GROUPS } from './content/tags';
import { WISHES, wishHeader } from './content/wishes';
import { WORDS, cleanCustomWord, wordLabel } from './content/words';

const BANNED = /\b(streaks?|missed|failed|lapsed|forgot|overdue|lonely|come back|should|must|pets?|depress\w*|anxiety|disorder|symptoms?|diagnos\w*|therapy|score of)\b/i;
const strings = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];

describe('content banks', () => {
  it('have the promised sizes', () => {
    for (const s of STATE_LIST) {
      expect(WORDS[s]).toHaveLength(15);
      expect(SAVED_LINES[s]).toHaveLength(4);
    }
    expect(new Set(Object.values(WORDS).flat()).size).toBe(60);
    for (const g of TAG_GROUPS) expect(TAGS.filter((t) => t.group === g)).toHaveLength(6);
    expect(new Set(TAGS.map((t) => t.id)).size).toBe(24);
    expect(WISHES).toHaveLength(7);
    expect(new Set(INTENTS.map((i) => i.id)).size).toBe(12);
    expect([LINES.listen.length, LINES.cheer.length, LINES.hug.length]).toEqual([6, 6, 4]);
    expect([PROMPTS_GENERAL.length, PROMPTS_STATE.sparkling?.length, PROMPTS_STATE.still?.length]).toEqual([8, 6, 6]);
    expect(Object.values(PROMPTS_TAG).map((l) => l.length)).toEqual([2, 2, 2, 2, 2]);
    expect([OFFERS_DISTRACT.length, OFFERS_HELP.length, Object.keys(GESTURES).length]).toEqual([8, 4, 8]);
  });
  it('keep their lengths', () => {
    for (const t of TAGS) expect(t.label.length).toBeLessThanOrEqual(16);
    for (const i of INTENTS) expect(i.label.length, i.label).toBeLessThanOrEqual(18);
    for (const id of allContentIds()) expect(contentText(id).length, id).toBeLessThanOrEqual(60);
    for (const l of Object.values(SAVED_LINES).flat()) expect(l.length, l).toBeLessThanOrEqual(80);
  });
  it('ask open questions and never "why"; the listening bank asks nothing', () => {
    for (const p of [...PROMPTS_GENERAL, ...PROMPTS_ROUGH, ...Object.values(PROMPTS_STATE).flat(), ...Object.values(PROMPTS_TAG).flat()]) {
      expect(p?.text).toMatch(/\?$/);
      expect(p?.text).not.toMatch(/\bwhy\b/i);
    }
    for (const l of LINES.listen) expect(l.text).not.toContain('?');
  });
  it('contain no banned or clinical word', () => {
    const all = [...strings([WORDS, SAVED_LINES, LINES, GESTURES, STATES, WISHES, INTENTS, insightCopy]), ...TAGS.map((t) => t.label), ...allContentIds().map(contentText)];
    for (const s of all) expect(s).not.toMatch(BANNED);
  });
});

describe('small helpers', () => {
  it('print words and headers', () => {
    expect(wordLabel('quietly-glad')).toBe('quietly glad');
    expect(wordLabel('semi-okay', true)).toBe('semi-okay');
    expect(cleanCustomWord('  a   very  long word that runs on and on ')).toBe('a very long word that ru');
    expect(wishHeader('cheer', 'Robin')).toBe('Robin would love a cheer.');
    expect(savedLine('still', 'x1')).toBe(savedLine('still', 'x1'));
  });
});
