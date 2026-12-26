// Every sentence of a chapter a player can read, with its kind and where it is. Used by this pack's tests only: it is
// imported by no runtime file, so it never reaches the app.
import type { Beat, Id } from '@/kits/rpg-engine';
import type { ChapterInput } from './build';

export type TextKind = 'name' | 'item' | 'title' | 'button' | 'card' | 'toast' | 'desc' | 'prompt' | 'line';
export interface Text { at: string; kind: TextKind; text: string }

/** Longest allowed length per kind (`rpg-content` 4.14). */
export const LIMITS: Record<TextKind, number> = {
  name: 22, item: 28, title: 28, button: 18, card: 60, toast: 60, desc: 90, prompt: 140, line: 220,
};

/** A hero's name counts as twelve letters, the longest a hero can have. */
export const printedLength = (text: string): number => text.replace(/\{(a|b|hero|star)\}/g, 'x'.repeat(12)).length;

function beatTexts(at: string, beat: Beat): Text[] {
  if (beat.k === 'line' || beat.k === 'spotlight') return [{ at, kind: 'line', text: beat.text }];
  if (beat.k === 'choice' || beat.k === 'crossroads') {
    return beat.options.map((o) => ({ at: `${at}.${o.id}`, kind: 'button', text: o.label }));
  }
  return [];
}

export function textsOf(ch: ChapterInput): Text[] {
  const out: Text[] = [];
  const put = (kind: TextKind, at: string, ...texts: (string | undefined)[]) =>
    texts.forEach((text, i) => text !== undefined && out.push({ at: texts.length > 1 ? `${at}.${i}` : at, kind, text }));
  const each = (kind: TextKind, at: string, of: Record<Id, string>) => Object.entries(of).forEach(([id, text]) => put(kind, `${at}.${id}`, text));

  const { chapter: c, region: r } = ch;
  put('title', `${ch.id}.title`, c.title);
  c.expeditions.forEach((e) => put('title', `${ch.id}.exp${e.index}`, e.title));
  put('line', `${ch.id}.regroup`, ...c.regroup.lines);
  Object.entries(c.regroup.hints ?? {}).forEach(([id, hints]) => put('line', `${id}.hints`, ...hints));
  put('line', `${ch.id}.together`, ...Object.values(c.together));
  put('line', `${ch.id}.feed`, ...Object.values(c.feed));
  put('line', `${ch.id}.recap`, ...c.recap);
  put('name', r.id, r.name);
  put('line', `${r.id}.blurb`, r.blurb);
  for (const x of ch.conditions) { put('name', x.id, x.name); put('desc', `${x.id}.desc`, x.desc); }
  for (const x of ch.npcs) { put('name', x.id, x.name); put('desc', `${x.id}.role`, x.role); }
  for (const x of ch.looseEnds) put('name', x.id, x.name);
  for (const x of ch.snarls) put('name', x.id, x.name);
  for (const x of ch.moves) { put('name', x.id, x.name); put('card', `${x.id}.card`, x.card); }
  for (const x of ch.items) { put('item', x.id, x.name); put('desc', `${x.id}.text`, x.text); }
  for (const x of ch.twins) { put('item', x.id, x.name); put('desc', `${x.id}.line`, x.line); }
  for (const x of ch.prompts) put('prompt', x.id, x.text);
  for (const x of ch.traders) { put('title', x.id, x.shell); put('line', `${x.id}.greetings`, ...(x.greetings ?? [])); }
  for (const x of ch.pickLists) {
    put('title', x.id, x.title);
    x.options.forEach((o) => { put('name', `${x.id}.${o.id}`, o.label); put('desc', `${x.id}.${o.id}.blurb`, o.blurb); });
  }
  for (const x of ch.quests) {
    put('title', x.id, x.title); put('line', `${x.id}.blurb`, x.blurb);
    x.steps.forEach((s) => put('line', `${x.id}.${s.id}`, s.text));
  }
  for (const x of ch.camps) x.vignettes.forEach((v) => put('line', v.id, v.text));
  for (const x of ch.banter) x.exchanges.forEach((e, i) => put('line', `${x.id}.${i}`, ...e.lines.map(([, text]) => text)));
  for (const p of ch.pulls) {
    put('title', `${p.id}.title`, p.title);
    put('line', p.id, p.prompt, p.intro, p.done, p.fray);
    put('title', `${p.id}.ends`, ...p.ends);
    p.steps?.forEach((s, i) => {
      put('line', `${p.id}.${i}.heave`, s.heave);
      s.puzzles?.forEach((z) => {
        put('line', `${p.id}.${i}.${z.askedOf}`, z.clue, z.prompt, ...Object.values(z.wrong));
        put('button', `${p.id}.${i}.${z.askedOf}.options`, ...z.options.map((o) => o.label));
      });
    });
  }
  for (const s of ch.scenes) {
    put('title', s.id, s.title); put('desc', `${s.id}.alt`, s.alt); put('line', `${s.id}.yarn`, s.yarn);
    for (const sec of s.sections) sec.beats.forEach((b, i) => out.push(...beatTexts(`${s.id}.${sec.id}.${i}`, b)));
  }
  each('line', 'lines', ch.lines);
  each('desc', 'looks', ch.extras.looks);
  each('desc', 'settle', ch.extras.settleLines);
  each('desc', 'codex', ch.extras.codexLines);
  Object.entries(ch.extras.cards).forEach(([id, cards]) => put('card', `card.${id}`, ...cards));
  return out;
}
