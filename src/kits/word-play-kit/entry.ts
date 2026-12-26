// Pure cores of useWordEntry: what a keystroke does to the value, and what a check result should feel like.
import { copy } from './copy';
import type { EntryResult, FailReason, ToastKind, WordEntryOptions } from './types';
import { unknownLine } from './vouch';
import type { AskState } from './vouch';

export interface FeedbackPlan {
  /** `vouch`: the toast carries a button that opens the vouch sheet (to ask, or to decide) */
  toast: { kind: ToastKind; text: string; vouch: boolean } | null;
  fx: 'accept' | 'reject-unknown' | 'reject-repeat' | 'reject-short' | 'reject-rule' | 'bump';
  clear: boolean;
  record: boolean;
}

/** Adds one letter (or the pair 'qu'). Anything else is ignored; a full value bumps instead of growing. */
export function typeInto(value: string, ch: string, maxLength: number): { value: string; bumped: boolean } {
  const letter = ch.toLowerCase();
  if (!/^([a-z]|qu)$/.test(letter)) return { value, bumped: false };
  if (value.length + letter.length > maxLength) return { value, bumped: true };
  return { value: value + letter, bumped: false };
}

/** Lowercase a–z only, cut to maxLength. */
export function cleanValue(raw: string, maxLength: number): string {
  return raw.toLowerCase().replace(/[^a-z]/g, '').slice(0, maxLength);
}

const KIND: Readonly<Record<FailReason, ToastKind>> = {
  'not-letters': 'rule',
  'too-short': 'short',
  'too-long': 'rule',
  rule: 'rule',
  repeat: 'repeat',
  unknown: 'unknown',
};
const FX: Readonly<Record<'unknown' | 'repeat' | 'short' | 'rule', FeedbackPlan['fx']>> = {
  unknown: 'reject-unknown',
  repeat: 'reject-repeat',
  short: 'reject-short',
  rule: 'reject-rule',
};

export function planFeedback(
  result: EntryResult,
  ctx: {
    minLength: number;
    maxLength: number;
    hasPartner: boolean;
    opts: WordEntryOptions;
    partnerName?: string;
    /** where an unknown word stands between the two of you; without it only `result` is known */
    ask?: AskState;
  },
): FeedbackPlan {
  const { opts } = ctx;
  const toasts = opts.toasts !== false;
  const clearOn = opts.clearOn ?? 'ok';

  if (result.ok) {
    return {
      toast: toasts && opts.praise ? { kind: 'nice', text: copy.toast.nice(result.word.length, result.word), vouch: false } : null,
      fx: 'accept',
      clear: clearOn !== 'never',
      record: result.deepFind && opts.recordFinds !== false,
    };
  }
  // Nothing was judged, so nothing is thrown away: the value stays whatever clearOn says.
  if (result.reason === 'empty') return { toast: null, fx: 'bump', clear: false, record: false };
  if (result.reason === 'not-ready') {
    return { toast: toasts ? { kind: 'rule', text: copy.toast.notReady, vouch: false } : null, fx: 'bump', clear: false, record: false };
  }

  const { reason, word } = result;
  let vouch = false;
  let text: string;
  switch (reason) {
    case 'not-letters':
      text = copy.toast.notLetters;
      break;
    case 'too-short':
      text = copy.toast.short(ctx.minLength, word);
      break;
    case 'too-long':
      text = copy.toast.tooLong(ctx.maxLength);
      break;
    case 'rule':
      text = copy.toast.rule;
      break;
    case 'repeat':
      text = copy.toast.repeat(word);
      break;
    case 'unknown':
      if (ctx.hasPartner && ctx.ask && ctx.partnerName) {
        const line = unknownLine(word, { ask: ctx.ask, partnerName: ctx.partnerName, canVouch: result.canVouch });
        text = line.text;
        vouch = line.action !== null;
      } else {
        vouch = result.canVouch && ctx.hasPartner;
        text = vouch ? copy.toast.unknown(word) : ctx.hasPartner && result.vouch === 'asked' ? copy.toast.unknownWaiting : copy.toast.unknownPlain;
      }
      break;
  }
  const override = opts.messages?.[reason];
  if (override !== undefined) text = typeof override === 'function' ? override(word) : override;
  const kind = KIND[reason];
  return {
    toast: toasts ? { kind, text, vouch } : null,
    fx: FX[kind as 'unknown' | 'repeat' | 'short' | 'rule'],
    clear: clearOn === 'always',
    record: false,
  };
}
