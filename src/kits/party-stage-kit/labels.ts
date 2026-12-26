// The only strings the kit owns (spec 6.1), plus the provider that lets a caller override them.
import { createContext, createElement, useContext, useMemo } from 'react';
import type { JSX, ReactNode } from 'react';
import type { DeepPartial, StageLabels } from './types';

export const DEFAULT_LABELS: StageLabels = {
  exit: 'Leave game',
  stepOf: (n, of) => `Step ${n} of ${of}`,
  partner: {
    away: (name) => `${name} is away`,
    here: (name) => `${name} is here`,
    thinking: (name) => `${name} is thinking`,
    sealed: (name) => `${name} has sealed an answer`,
  },
  depth: ['Splash', 'Wade', 'Swim', 'Dive'],
  depthAria: (name) => `Depth: ${name}`,
  bottleFrom: (name) => `A bottle from ${name}`,
  choices: 'Pick one',
  filters: 'Filters',
  other: 'Other: type it',
  otherField: 'Your own answer',
  note: 'Short note',
  charsLeft: (n) => `${n} characters left`,
  seal: 'Seal it',
  sealed: 'Sealed',
  unseal: 'Change my answer',
  sealNotReady: 'Pick an answer to seal',
  bubble: {
    empty: 'No bubble yet',
    mine: 'Your answer is sealed',
    theirs: (name, count) => (count && count > 1
      ? `${count} bubbles from ${name} are ready for you` : `A bubble from ${name} is ready for you`),
    theirsAnon: (count) => (count && count > 1 ? `${count} bubbles are ready for you` : 'A bubble is ready for you'),
    both: 'Both in. Ready to pop',
  },
  reveal: {
    ready: 'Both answers are in.',
    answerOf: (name) => `${name}'s answer`,
    skipped: 'skipped this one',
    shown: 'answer shown',
    verdict: { twin: 'Twin Tide', split: 'Two different answers', discovery: 'New discovery' },
  },
  followUp: { later: 'Tell me later', laterDone: 'Saved for later', talking: "We're talking" },
  stamps: { funniest: 'Funniest', sweetest: 'Sweetest', unhinged: 'Most unhinged' },
  host: (text) => `Barnacle says: ${text}`,
  pass: { title: (name) => `Pass the phone to ${name}`, ready: (name) => `I'm ${name}` },
  talking: { title: 'Take your time', resume: 'Back to the game' },
  book: {
    page: (n, of) => `Page ${n} of ${of}`,
    by: (name) => `Written by ${name}`,
    wordsFrom: (name, words) => `Words from ${name}: ${words.join(', ')}`,
    prev: 'Previous page', next: 'Next page', close: 'Close book',
    end: 'The end', save: 'Keep this book', saved: 'On the shelf',
  },
  keepsake: {
    new: 'New',
    kinds: { doodle: 'doodle', book: 'book', reading: 'reading', collage: 'collage', ending: 'ending',
      title: 'title', glyph: 'glyph', discovery: 'discovery', night: 'evening', card: 'card', other: 'keepsake' },
    name: (title, kind, subtitle) => [title, kind, subtitle].filter(Boolean).join(', '),
  },
  meter: { stars: (n) => `${n} of 3 stars` },
  countdown: (seconds) => `${seconds} seconds left`,
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Deep merge of label overrides over a base. Functions, strings and arrays replace; `undefined` keeps the base. */
export function mergeLabels<T>(base: T, patch: DeepPartial<T> | undefined): T {
  if (patch === undefined || patch === null) return base;
  if (!isPlainObject(base) || !isPlainObject(patch)) return patch as T;
  const out: Record<string, unknown> = { ...base };
  for (const key of Object.keys(patch)) {
    const next = (patch as Record<string, unknown>)[key];
    if (next === undefined) continue;
    out[key] = mergeLabels((base as Record<string, unknown>)[key], next as never);
  }
  return out as T;
}

const LabelsContext = createContext<StageLabels>(DEFAULT_LABELS);

/** Overrides any of the kit's labels for everything rendered inside. Providers nest (inner wins). */
export function StageLabelsProvider(p: { value: DeepPartial<StageLabels>; children: ReactNode }): JSX.Element {
  const parent = useContext(LabelsContext);
  const merged = useMemo(() => mergeLabels<StageLabels>(parent, p.value), [parent, p.value]);
  return createElement(LabelsContext.Provider, { value: merged }, p.children);
}

/** Kit-internal: the labels in effect here. */
export function useStageLabels(): StageLabels {
  return useContext(LabelsContext);
}
