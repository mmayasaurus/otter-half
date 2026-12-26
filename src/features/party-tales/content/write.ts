// Small helpers the tales are written with, so that a tale file is nearly all story.
import type { Air, Choice, ChoiceId, Half, TaleEnding, TaleNode } from '../types';

/** Straight quotes are typed, curly ones are printed. */
export const curl = (text: string): string =>
  text.replace(/(^|[\s(“])'/g, '$1‘').replace(/'/g, '’').replace(/(^|[\s(‘])"/g, '$1“').replace(/"/g, '”');

const all = (text: string[]): string[] => text.map(curl);
const air = (value?: Air): { air?: Air } => (value ? { air: value } : {});

type HalfRow = [text: string, plain: string, dramatic: string];
type ChoiceRow = [label: string, did: string, to: string];

const half = ([text, plain, dramatic]: HalfRow): Half => ({ text: curl(text), gists: [curl(plain), curl(dramatic)] });

/** An ordinary page. */
export const page = (id: string, next: string, text: string[], weather?: Air): TaleNode =>
  ({ id, text: all(text), next, ...air(weather) });

/** A page where each reader sees a half of their own. */
export const split = (id: string, next: string, text: string[], a: HalfRow, b: HalfRow, weather?: Air): TaleNode =>
  ({ id, text: all(text), next, split: { a: half(a), b: half(b) }, ...air(weather) });

const IDS: ChoiceId[] = ['a', 'b', 'c'];

/** A page that ends in a vote; `third` is where two different votes meet. */
export const fork = (id: string, text: string[], choices: ChoiceRow[], third?: [to: string, line: string], weather?: Air): TaleNode => ({
  id,
  text: all(text),
  choices: choices.map(([label, did, to], i): Choice => ({ id: IDS[i] as ChoiceId, label: curl(label), did: curl(did), to })),
  ...(third ? { compromise: { to: third[0], line: curl(third[1]) } } : {}),
  ...air(weather),
});

export const end = (id: string, text: string[], ending: TaleEnding, weather?: Air): TaleNode => ({
  id,
  text: all(text),
  ending: { ...ending, title: curl(ending.title), line: curl(ending.line), ask: curl(ending.ask) },
  ...air(weather),
});
