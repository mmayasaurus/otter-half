// Answer values: empty state, completeness, one-line summary, guess comparison (spec section 4.12). Pure.
import { renderText } from './text';
import type { AnswerForm, AnswerValue, Prompt } from './types';

export const TEXT_MAX = 2000;
export const FINISH_MAX = 300;
export const NOTE_MAX = 280;
export const MAX_PICKS = 3;
export const MAX_EMOJI = 3;
export const GUESSABLE_FORMS: AnswerForm[] = ['pick-one', 'this-or-that', 'slider'];

export const ECHO_LABEL: Record<'yes' | 'mostly' | 'changed', string> = {
  yes: 'Still true', mostly: 'Mostly', changed: "It's changed",
};

/** The form the inputs and views actually use: 'photo' and anything unknown degrade to text. */
export function formOf(p: Pick<Prompt, 'form'>): Exclude<AnswerForm, 'photo'> {
  switch (p.form) {
    case 'text': case 'finish': case 'pick-one': case 'pick-many': case 'this-or-that': case 'slider': case 'emoji':
      return p.form;
    default:
      return 'text';
  }
}

/** The starting value for an input. Slider, pick-one, this-or-that and echo start with no value at all. */
export function emptyAnswer(p: Prompt, echo?: boolean): AnswerValue | undefined {
  if (echo) return undefined;
  switch (formOf(p)) {
    case 'text': return { form: 'text', text: '' };
    case 'finish': return { form: 'finish', text: '' };
    case 'pick-many': return { form: 'pick-many', picks: [] };
    case 'emoji': return { form: 'emoji', emoji: [] };
    default: return undefined;
  }
}

function isInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n);
}

export function isComplete(p: Prompt, v: AnswerValue | undefined): boolean {
  if (!v || typeof v !== 'object') return false;
  const count = p.options?.length ?? 0;
  switch (v.form) {
    case 'echo': return v.still === 'yes' || v.still === 'mostly' || v.still === 'changed';
    case 'text': {
      const n = typeof v.text === 'string' ? v.text.trim().length : 0;
      return n >= 1 && n <= TEXT_MAX;
    }
    case 'finish': {
      const n = typeof v.text === 'string' ? v.text.trim().length : 0;
      return n >= 1 && n <= FINISH_MAX;
    }
    case 'pick-one': return isInt(v.pick) && v.pick >= 0 && v.pick < count;
    case 'this-or-that': return (v.pick === 0 || v.pick === 1) && v.pick < count;
    case 'pick-many': {
      if (!Array.isArray(v.picks) || v.picks.length < 1 || v.picks.length > MAX_PICKS) return false;
      if (new Set(v.picks).size !== v.picks.length) return false;
      return v.picks.every((i) => isInt(i) && i >= 0 && i < count);
    }
    case 'slider': return isInt(v.at) && v.at >= 0 && v.at <= 100;
    case 'emoji': return Array.isArray(v.emoji) && v.emoji.length >= 1 && v.emoji.length <= MAX_EMOJI
      && v.emoji.every((e) => typeof e === 'string' && e.length > 0);
    default: return false;
  }
}

function clip(text: string, max = 80): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  return `${flat.slice(0, max - 1).trimEnd()}…`;
}

export function sliderWords(at: number, slider: { left: string; right: string } | undefined): string {
  const left = slider?.left ?? 'one end';
  const right = slider?.right ?? 'the other';
  if (at <= 20) return `all the way ${left}`;
  if (at <= 40) return `leaning ${left}`;
  if (at <= 59) return 'right in the middle';
  if (at <= 79) return `leaning ${right}`;
  return `all the way ${right}`;
}

/**
 * One plain line, at most 80 characters. Never throws, whatever the stored value looks like. The prompt may still hold its
 * {partner} and {me} tokens: `names` says who they are, seen from the author of the answer ("your partner" without it).
 */
export function summarize(p: Prompt, v: AnswerValue, names: { me: string; partner: string; memory?: string } = { me: '', partner: '' }): string {
  const say = (text: string) => renderText(text, names);
  const opt = (i: number) => say(p.options?.[i] ?? '');
  switch (v?.form) {
    case 'text': return clip(String(v.text ?? ''));
    case 'finish': {
      const stem = say(p.text).replace(/\s*(…|\.\.\.)\s*$/, '');
      return clip(`${stem} ${String(v.text ?? '').trim()}`);
    }
    case 'pick-one': case 'this-or-that': return clip(opt(v.pick));
    case 'pick-many': return clip((Array.isArray(v.picks) ? v.picks : []).map(opt).filter(Boolean).join(', '));
    case 'slider': return clip(sliderWords(Number(v.at) || 0, p.slider && { left: say(p.slider.left), right: say(p.slider.right) }));
    case 'emoji': return clip((Array.isArray(v.emoji) ? v.emoji : []).join(' '));
    case 'echo': return ECHO_LABEL[v.still] ?? '';
    case 'photo': return clip(v.caption ?? 'A photo');
    default: {
      const anyText = (v as { text?: unknown } | undefined)?.text;
      return typeof anyText === 'string' ? clip(anyText) : '';
    }
  }
}

/** Only pick-one, this-or-that and slider can be guessed. Anything else compares as a surprise. */
export function compareGuess(_p: Prompt, guess: AnswerValue, actual: AnswerValue): 'spot-on' | 'close' | 'surprise' {
  if ((guess.form === 'pick-one' || guess.form === 'this-or-that') && guess.form === actual.form) {
    return guess.pick === actual.pick ? 'spot-on' : 'surprise';
  }
  if (guess.form === 'slider' && actual.form === 'slider') {
    const diff = Math.abs(guess.at - actual.at);
    return diff <= 10 ? 'spot-on' : diff <= 25 ? 'close' : 'surprise';
  }
  return 'surprise';
}

/** The optional note on choice answers, trimmed; undefined when empty. */
export function noteOf(v: AnswerValue | undefined): string | undefined {
  if (!v || v.form === 'text' || v.form === 'finish' || v.form === 'photo') return undefined;
  const note = v.note?.trim();
  return note ? note : undefined;
}
