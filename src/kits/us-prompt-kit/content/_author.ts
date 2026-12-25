// The authoring helper (spec section 6.2): pack files stay one row per prompt and pack() fills the defaults.
import type { AnswerForm, Depth, Pack, Prompt, TopicTag } from '../types';
import { genericChips } from './chips';

export type RowExtra = {
  why?: string;
  options?: string[];
  slider?: [left: string, right: string];
  topics?: TopicTag[];
  secs?: number;
  apart?: false;                 // not suitable when the two are apart
  room?: false;                  // not suitable in the same room
  ask?: string[];                // hand-written ask-more chips
  guess?: true;
  echo?: true;
  closer?: true;
  lintOk?: string[];             // authoring only: words the linter should let through for this row
};
export type Row = [id: string, depth: Depth, form: AnswerForm, text: string, extra?: RowExtra];

/** Authoring-only facts the linter needs; never shipped inside a Prompt. */
export interface RowNote { handAsk: boolean; lintOk: string[]; extraKeys: string[] }

export interface PackDef { pack: Pack; prompts: Prompt[]; notes: Record<string, RowNote> }

const SECS: Record<string, number | [number, number, number, number]> = {
  text: [45, 75, 120, 180], finish: 30, 'pick-one': 15, 'pick-many': 20, 'this-or-that': 10, slider: 10, emoji: 15,
};

export function defaultSecs(form: AnswerForm, depth: Depth): number {
  const s = SECS[form] ?? SECS.text!;
  return typeof s === 'number' ? s : s[depth - 1]!;
}

const KNOWN_KEYS = ['why', 'options', 'slider', 'topics', 'secs', 'apart', 'room', 'ask', 'guess', 'echo', 'closer', 'lintOk'];

export function pack(meta: Omit<Pack, 'count' | 'depths'>, rows: Row[]): PackDef {
  const notes: Record<string, RowNote> = {};
  const prompts = rows.map(([id, depth, form, text, extra]): Prompt => {
    const x = extra ?? {};
    notes[id] = {
      handAsk: Array.isArray(x.ask),
      lintOk: (x.lintOk ?? []).map((w) => w.toLowerCase()),
      extraKeys: Object.keys(x).filter((k) => !KNOWN_KEYS.includes(k)),
    };
    // A closer has to fit in a minute, so an unstated estimate is capped there.
    const secs = x.secs ?? (x.closer ? Math.min(60, defaultSecs(form, depth)) : defaultSecs(form, depth));
    const p: Prompt = {
      id, text, depth, form,
      topics: x.topics ? x.topics.slice() : [],
      pack: meta.id, secs,
      apartOk: x.apart !== false, sameRoomOk: x.room !== false,
      askMore: x.ask ? x.ask.slice() : genericChips(id, form, depth),
    };
    if (x.why) p.why = x.why;
    if (x.options) p.options = x.options.slice();
    if (x.slider) p.slider = { left: x.slider[0], right: x.slider[1] };
    if (x.guess) p.guessable = true;
    if (x.echo) p.echoable = true;
    if (x.closer) p.closer = true;
    return p;
  });
  let lo: Depth = 4;
  let hi: Depth = 1;
  for (const p of prompts) {
    if (p.depth < lo) lo = p.depth;
    if (p.depth > hi) hi = p.depth;
  }
  if (prompts.length === 0) { lo = 1; hi = 1; }
  return { pack: { ...meta, depths: [lo, hi], count: prompts.length }, prompts, notes };
}
