// The Kettle's nine ways of asking: how each is filled in, and how the two halves read once the lid is off.
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx, TextArea, TextField } from '@/core/ui';
import { useRpgUiPrefs } from '@/kits/rpg-ui';
import { COUNT_FROM, EXTRA_MAX, formOf, isBurnt, lengthOf, TEXT_MAX, toAnswer } from './keep';
import type { Pair, Written } from './keep';
import { FIELD, quote, t } from './strings';
import type { AnswerDoc, Draft, NightDoc, NightPrompt, Seat } from './types';
import type { NightView } from './useNight';

const QUIET = 600;
const blank = (promptId: string): Draft => ({ promptId, text: '' });

export interface Answering { draft: Draft; written: Written | null; changed: boolean; set(d: Partial<Draft>): void; seal(): void; swap(): void }
/** My half while I am writing it: kept on the server as a private draft, and never lost to a swap, a reload or a phone call. */
export function useAnswer(v: NightView): Answering {
  const prompt = v.night?.prompt;
  const promptId = prompt?.id ?? '';
  const saved = v.draft?.promptId === promptId ? v.draft : undefined;
  const [draft, setDraft] = useState<Draft>(saved ?? blank(promptId));
  const [changed, setChanged] = useState(false);
  const { saveDraft } = v.act;
  const late = useRef<{ timer?: ReturnType<typeof setTimeout>; draft: Draft | null; save(d: Draft | null): void; mine: boolean }>({ draft: null, save: saveDraft, mine: false });
  late.current.save = saveDraft;

  const flush = useCallback(() => {
    const l = late.current;
    clearTimeout(l.timer);
    if (l.draft) l.save(l.draft);
    l.draft = null;
  }, []);
  useEffect(() => {
    const hidden = (): void => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hidden);
    return () => { window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', hidden); flush(); };
  }, [flush]);

  // the question changed under my pen: what I had written stays with the old one
  if (draft.promptId !== promptId && promptId) {
    setDraft(saved ?? blank(promptId));
    if (draft.promptId) setChanged(!late.current.mine);
  }
  // an answer taken back out comes back as the draft it was
  const taken = useRef(Boolean(v.pair.mine));
  useEffect(() => {
    if (taken.current && !v.pair.mine && saved) { setDraft(saved); taken.current = false; }
    if (v.pair.mine) taken.current = true;
  }, [v.pair.mine, saved]);

  const written = prompt ? toAnswer(prompt, draft) : null;
  return {
    draft, written, changed,
    set(d) {
      const next = { ...draft, ...d };
      setDraft(next);
      setChanged(false);
      late.current.mine = false;
      late.current.draft = next;
      clearTimeout(late.current.timer);
      late.current.timer = setTimeout(flush, QUIET);
    },
    seal() {
      if (!written) return;
      clearTimeout(late.current.timer);
      late.current.draft = null;
      v.act.seal(written);
    },
    swap() {
      flush();
      late.current.mine = true;
      v.act.swap();
    },
  };
}

function left(text: string, max: number): ReactNode {
  const n = max - lengthOf(text);
  return n <= COUNT_FROM ? <span className="nums">{t('count.left', { n: Math.max(0, n) })}</span> : undefined;
}
const clip = (s: string, max: number): string => (lengthOf(s) > max ? [...s].slice(0, max).join('') : s);

function Pill({ name, value, checked, onPick, children }: { name: string; value: string; checked: boolean; onPick(): void; children: ReactNode }) {
  return (
    <label className={cx(
      'flex min-h-12 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-control border-2 px-3 py-2 text-center font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
      checked ? 'border-adventure bg-adventure-soft' : 'border-line bg-surface',
    )}
    >
      <input type="radio" name={name} value={value} className="oh-sr" checked={checked} onChange={() => { haptics.tap(); sfx.play('tap'); onPick(); }} />
      <span className="min-w-0 wrap-anywhere">{checked && <span aria-hidden="true">✓ </span>}{children}</span>
    </label>
  );
}

const stemOf = (p: NightPrompt, seat: Seat): string => p.stems?.[seat === 'a' ? 0 : 1] ?? '';

/** The input for tonight's form. */
export function Answer({ v, answer }: { v: NightView; answer: Answering }) {
  const prompt = v.night!.prompt;
  const form = formOf(prompt);
  const { draft, set } = answer;
  const max = TEXT_MAX[form];
  const partner = v.partnerName;
  const text = (label: string, o: { hint?: ReactNode; rows?: number } = {}): ReactNode => (
    <TextArea label={label} value={draft.text} minRows={o.rows ?? 3} maxRows={6} hint={left(draft.text, max) ?? o.hint} onChange={(s) => set({ text: clip(s, max) })} />
  );
  switch (form) {
    case 'guess': return (
      <div className="flex flex-col gap-3">
        <TextField label={t('field.guess')} value={draft.text} hint={left(draft.text, max)} onChange={(s) => set({ text: clip(s, max) })} />
        <TextField label={t('field.guess.extra', { partner })} value={draft.extra ?? ''} hint={left(draft.extra ?? '', EXTRA_MAX)} onChange={(s) => set({ extra: clip(s, EXTRA_MAX) })} />
      </div>
    );
    case 'either-or': return (
      <div className="flex flex-col gap-3">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="oh-sr">{t('field.either-or')}</legend>
          {([0, 1] as const).map((i) => <Pill key={i} name="either-or" value={String(i)} checked={draft.choice === i} onPick={() => set({ choice: i })}>{prompt.options![i]}</Pill>)}
        </fieldset>
        <TextField label={t('field.either-or.extra')} optional value={draft.extra ?? ''} hint={left(draft.extra ?? '', EXTRA_MAX)} onChange={(s) => set({ extra: clip(s, EXTRA_MAX) })} />
      </div>
    );
    case 'co-written': return (
      <div className="flex flex-col gap-2">
        <p className="font-display text-lg leading-snug font-semibold">{stemOf(prompt, v.seat)}</p>
        {text(t('field.co-written'), { rows: 2 })}
      </div>
    );
    case 'dare': return (
      <div className="flex flex-col gap-3">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="oh-sr">{t('field.either-or')}</legend>
          {(['done', 'later'] as const).map((x) => <Pill key={x} name="dare" value={x} checked={draft.text === x} onPick={() => set({ text: x })}>{t(x === 'done' ? 'dare.done' : 'dare.later')}</Pill>)}
        </fieldset>
        <TextArea label={t('field.dare')} minRows={2} maxRows={5} value={draft.text === 'done' || draft.text === 'later' ? '' : draft.text} hint={left(draft.text, max)} onChange={(s) => set({ text: clip(s, max) })} />
      </div>
    );
    case 'naming': return <TextField label={t('field.naming')} value={draft.text} hint={left(draft.text, max)} onChange={(s) => set({ text: clip(s, max) })} />;
    default: return text(t(FIELD[form]));
  }
}

const words = (prompt: NightPrompt, x: AnswerDoc): string =>
  (formOf(prompt) === 'dare' && (x.text === 'done' || x.text === 'later') ? t(x.text === 'done' ? 'dare.done' : 'dare.later') : x.text);

/** One half, read back. `guess`: what the other one thought it would be, once there is something to put beside it. */
export function Half({ prompt, x, seat, guess }: { prompt: NightPrompt; x: AnswerDoc; seat: Seat; guess?: ReactNode }) {
  const calm = useReducedMotion();
  const { quickReveals } = useRpgUiPrefs();
  if (isBurnt(x) && x.text === '') return <p className="text-ink-2 italic">{t('kettle.ash')}</p>;
  const form = formOf(prompt);
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-lg leading-snug whitespace-pre-line wrap-anywhere">
        {form === 'co-written' && <span className="text-ink-2">{stemOf(prompt, seat)} </span>}{words(prompt, x)}
      </p>
      {form === 'either-or' && x.extra && <p className="text-ink-2 wrap-anywhere">{quote('kettle.because', { other: x.extra })}</p>}
      {guess && (
        <motion.p
          className="self-start rounded-control bg-surface-2 px-3 py-1.5 text-sm font-semibold wrap-anywhere"
          initial={quickReveals ? false : calm ? { opacity: 0 } : { opacity: 0, y: seat === 'a' ? 60 : -60 }} animate={{ opacity: 1, y: 0 }} transition={calm ? { duration: 0.15 } : { delay: 0.15, duration: 0.45, ease: 'easeOut' }}
        >{guess}</motion.p>
      )}
    </div>
  );
}

/** Mine beside their guess, and theirs beside mine. No tick and no score. */
export function halves(night: NightDoc, pair: Pair, seat: Seat, partner: string): { mine: ReactNode; theirs: ReactNode } {
  const { prompt } = night;
  const { mine, theirs } = pair;
  const guess = formOf(prompt) === 'guess' && mine && theirs;
  return {
    mine: mine && <Half prompt={prompt} x={mine} seat={seat} guess={guess && theirs.extra ? quote('kettle.guess.mine', { partner, other: theirs.extra }) : undefined} />,
    theirs: theirs && <Half prompt={prompt} x={theirs} seat={seat === 'a' ? 'b' : 'a'} guess={guess && mine.extra ? quote('kettle.guess.theirs', { other: mine.extra }) : undefined} />,
  };
}

/** What two halves make together: a legend in order, or a name with a second name. */
/** Read aloud in one breath, a line without its full stop would run into the next. */
const closed = (s: string): string => (/[.!?…"'”’)]$/.test(s) ? s : `${s}.`);
export function Joined({ night, pair, seat, still }: { night: NightDoc; pair: Required<Pair>; seat: Seat; still?: boolean }) {
  const calm = useReducedMotion();
  const { quickReveals } = useRpgUiPrefs();
  const [skipped, setSkipped] = useState(false);
  const { prompt } = night;
  const form = formOf(prompt);
  const whole = still || quickReveals || skipped;
  const [a, b] = seat === 'a' ? [pair.mine, pair.theirs] : [pair.theirs, pair.mine];
  if (!a.text || !b.text) return null;
  if (form === 'naming') {
    return <p className="rounded-card border-2 border-line bg-surface px-4 py-3 text-center font-display text-lg leading-snug font-semibold wrap-anywhere">{quote('kettle.name', { first: a.text, second: b.text })}</p>;
  }
  if (form !== 'co-written') return null;
  const lines = [prompt.text, `${stemOf(prompt, 'a')} ${closed(a.text)}`, `${stemOf(prompt, 'b')} ${closed(b.text)}`];
  return (
    <div key={whole ? 'whole' : 'line by line'} className="rounded-card border-2 border-line bg-surface px-4 py-3" data-testid="legend" onClick={() => setSkipped(true)}>
      <h3 className="mb-1 text-sm font-bold text-ink-2">{t('kettle.legend')}</h3>
      <p className="font-display text-lg leading-snug">
        {lines.map((line, i) => (
          <Fragment key={line}>
            <motion.span className="wrap-anywhere" initial={whole ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: calm ? 0 : 0.3 + i * 0.9, duration: calm ? 0.15 : 0.6 }}>{line}</motion.span>{' '}
          </Fragment>
        ))}
      </p>
    </div>
  );
}

/** For a screen reader, both at once. */
export const spoken = (night: NightDoc, pair: Required<Pair>, me: string, partner: string): string =>
  `${me}: ${words(night.prompt, pair.mine)}. ${partner}: ${words(night.prompt, pair.theirs)}.`;
