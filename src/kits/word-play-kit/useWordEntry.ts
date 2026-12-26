import { useMemo, useRef, useState } from 'react';
import { now, session } from '@/core/sdk';
import { checkWord, isKnownFind, recordFind, useLexicon } from '@/kits/word-kit';
import type { CheckRules, Dictionary, Word } from '@/kits/word-kit';
import { cleanValue, planFeedback, typeInto } from './entry';
import { wordFx } from './fx';
import { say } from './toast';
import type { EntryResult, WordEntryOptions } from './types';
import { askState } from './vouch';

const DEFAULT_MAX = 8;

export interface WordEntry {
  value: string;
  /** dict !== null */
  ready: boolean;
  type(ch: string): void;
  backspace(): void;
  clear(): void;
  setValue(v: string): void;
  /** checks `value` */
  submit(): EntryResult;
  /** checks any string (rack word, traced letters); ignores `value` */
  submitWord(raw: string): EntryResult;
  /** +1 on every rejection; pass to WordRow / LetterRack `shake` */
  shakeKey: number;
  last: EntryResult | null;
}

/** Rewards, milestones and offline retries of deep finds are word-kit's; here the finder just gets to hear of it. */
function recordDeepFind(word: Word, moduleId: string, toasts: boolean): void {
  if (isKnownFind(word)) return;
  recordFind(word, moduleId).then(
    ({ first }) => {
      if (!first) return;
      if (toasts) say('deep-find', undefined, { word });
      else wordFx.deepFind();
    },
    (error: unknown) => console.warn('word-play-kit: a deep find was not recorded', error),
  );
}

/** Typing, checking and all the feedback of one word entry. The returned functions never change identity. */
export function useWordEntry(dict: Dictionary | null, rules: CheckRules, opts: WordEntryOptions): WordEntry {
  const [value, setValueState] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [last, setLast] = useState<EntryResult | null>(null);
  // Always the newest props, so a stable submit() sees this render's rules. Written in render on purpose: a key press
  // can arrive between commit and effects.
  const { entries } = useLexicon();
  const latest = useRef({ dict, rules, opts, entries });
  latest.current = { dict, rules, opts, entries };
  // The value as typed so far, ahead of React's state when two keys land in one frame.
  const typed = useRef('');

  const api = useMemo(() => {
    const cap = () => latest.current.opts.maxLength ?? latest.current.rules.maxLength ?? DEFAULT_MAX;
    const put = (next: string) => {
      typed.current = next;
      setValueState(next);
    };

    const submitWord = (raw: string): EntryResult => {
      const { dict: words, rules: r, opts: o, entries: lexicon } = latest.current;
      const result: EntryResult =
        words === null
          ? { ok: false, word: null, canVouch: false, reason: 'not-ready' }
          : raw.trim() === ''
            ? { ok: false, word: null, canVouch: false, reason: 'empty' }
            : checkWord(words, raw, r);
      const { me, partner } = session.get();
      // A game without the Raft's own words has nothing to ask or decide.
      const unknown = !result.ok && result.reason === 'unknown' && r.allowLexicon !== false;
      const plan = planFeedback(result, {
        minLength: r.minLength ?? words?.minLength ?? 3,
        maxLength: r.maxLength ?? words?.maxLength ?? cap(),
        hasPartner: partner !== null,
        partnerName: partner?.name,
        ask: unknown && me ? askState(result.word ?? '', { entries: lexicon, meId: me.id, hasPartner: partner !== null, nowMs: now() }) : undefined,
        opts: o,
      });
      setLast(result);
      if (plan.fx === 'accept') wordFx.accept(result.word?.length ?? 0);
      else wordFx.reject(plan.fx === 'bump' ? 'bump' : (plan.fx.slice('reject-'.length) as 'unknown' | 'repeat' | 'short' | 'rule'));
      if (plan.toast) {
        const vouch = plan.toast.vouch && result.word !== null ? { word: result.word, moduleId: o.moduleId } : {};
        say(plan.toast.kind, plan.toast.text, { silent: true, ...vouch });
      }
      if (plan.clear) put('');
      if (result.ok) {
        if (plan.record) recordDeepFind(result.word, o.moduleId, o.toasts !== false);
        o.onAccept?.(result);
      } else {
        if (result.reason !== 'not-ready' && result.reason !== 'empty') setShakeKey((k) => k + 1);
        o.onReject?.(result);
      }
      return result;
    };

    return {
      type(ch: string) {
        const next = typeInto(typed.current, ch, cap());
        if (next.bumped) wordFx.reject('bump');
        else put(next.value);
      },
      backspace: () => put(typed.current.slice(0, -1)),
      clear: () => put(''),
      setValue: (v: string) => put(cleanValue(v, cap())),
      submit: () => submitWord(typed.current),
      submitWord,
    };
  }, []);

  return useMemo(() => ({ value, ready: dict !== null, shakeKey, last, ...api }), [value, dict, shakeKey, last, api]);
}
