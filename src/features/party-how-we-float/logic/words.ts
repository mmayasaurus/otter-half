// Answers and spots in words. The interface never shows a number, so this is the only way a place is described.
import type { FloatAnswer, Line, Question } from '../types';

/** "Loose plan" inside a sentence becomes "loose plan"; "I'd stay" keeps its capital. */
export function midSentence(text: string): string {
  return /^I(?![a-z])/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1);
}

/** Five worded steps for a slider and for a saved slide answer. */
export function towards(v: number, low: string, high: string): string {
  if (v >= 40 && v <= 60) return 'In the middle';
  const end = midSentence(v < 40 ? low : high);
  return v <= 10 || v >= 90 ? `All the way towards ${end}` : `Leaning towards ${end}`;
}

/** The options an answer names, most wanted first; null when this app does not know one of them. */
export function answerParts(q: Question, a: FloatAnswer): string[] | null {
  const from = (list: readonly { id: string; text: string }[], ids: readonly string[]): string[] | null => {
    const texts = ids.map((id) => list.find((o) => o.id === id)?.text);
    return texts.every((t): t is string => t !== undefined) ? texts : null;
  };
  if (q.form === 'pick' && a.k === 'pick') return 'other' in a ? [`“${a.other}”`] : from(q.options, [a.opt]);
  if (q.form === 'slide' && a.k === 'slide') return [towards(a.v, q.low, q.high)];
  if (q.form === 'rank' && a.k === 'rank') return from(q.items, a.top);
  if (q.form === 'toss' && a.k === 'toss') return [q[a.opt].text];
  return null;
}

export function answerText(q: Question, a: FloatAnswer): string | null {
  return answerParts(q, a)?.join(', then ') ?? null;
}

const seat = (v: number, line: Line): string => {
  if (v >= 40 && v <= 60) return 'near the middle';
  return `towards ${midSentence(v < 40 ? line.low : line.high)}`;
};

/** The text equivalent of a drawn line. */
export function lineAria(line: Line, who: readonly { name: string; spot: number }[]): string {
  const head = `${line.low} to ${midSentence(line.high)}.`;
  if (!who.length) return head;
  return `${head} ${who.map((w, i) => `${w.name} ${i === 0 ? 'sits ' : ''}${seat(w.spot, line)}`).join(', ')}.`;
}

/** At most `max` characters, cut at a word. */
export function cutAtWord(text: string, max: number): string {
  const chars = Array.from(text);
  if (chars.length <= max) return text;
  const head = chars.slice(0, max - 1).join('');
  const space = head.lastIndexOf(' ');
  return `${(space > max / 2 ? head.slice(0, space) : head).replace(/[\s,.;:]+$/, '')}…`;
}
export const STORY_MAX = 120;
export function storyLine(label: string, nudge: string): string { return cutAtWord(`${label}: ${nudge}`, STORY_MAX); }

export function listOf(items: readonly string[]): string {
  if (items.length < 2) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
