// The sealing: paper rolls, drops in, cork, wax paw, splash, away. About 1.4 s; a tap skips to the end.
import { useEffect, useRef, type ReactElement } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import type { Member } from '@/core/sdk';
import { Button } from '@/core/ui';
import { BottleArt, bobStyle } from './Bottle';
import { SENT_LINES } from './copy';
import { instantOf, keyDateOptions, pickLine, type SealCtx } from './logic';
import { routes, type DraftRule, type PaperId } from './model';
import { PaperSheet } from './Paper';
import { clockIn, dayWords } from './time';
import { Waves } from './Tide';
import type { Us } from './useNotes';

export interface SentNote { id: string; paper: PaperId; sticker?: string; rule: DraftRule; ctx: SealCtx; label: string; stash: boolean }

export function Corking({ note, me, onDone }: { note: SentNote; me: Member; onDone(): void }): ReactElement {
  const still = useReducedMotion();
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const steps: [number, () => void][] = still
      ? [[0, () => { sfx.play('place'); haptics.medium(); }], [200, () => done.current()]]
      : [
          [40, () => sfx.play('flip', { volume: 0.6 })],
          [600, () => { sfx.play('place'); haptics.light(); }],
          [790, () => { sfx.tone(196, 0.12); haptics.medium(); }],
          [1120, () => sfx.play('splash', { volume: 0.5 })],
          [1420, () => done.current()],
        ];
    const timers = steps.map(([at, run]) => setTimeout(run, at));
    return () => timers.forEach(clearTimeout);
  }, [still]);
  if (still) return <div className="ub-paper--in flex h-72 items-center justify-center"><BottleArt id={note.id} size={124} sticker={note.sticker} wax={me.color} /></div>;
  return (
    <button type="button" aria-label="Skip" onClick={onDone} className="ub-scene block w-full" data-corking>
      <PaperSheet paper={note.paper} className="ub-scene__roll" style={{ padding: 0 }}>{null}</PaperSheet>
      <span className="ub-scene__bottle">
        <span className="ub-scene__bare"><BottleArt id={note.id} size={124} look="empty" className="[&_svg>g:nth-of-type(1)]:hidden" /></span>
        <span className="ub-scene__letter block"><BottleArt id={note.id} size={124} look="open" sticker={note.sticker} /></span>
        <span className="ub-scene__cork" />
        <span className="ub-scene__wax" style={{ background: me.color }}>🐾</span>
      </span>
      <span className="ub-scene__sea ub-sea block" style={{ minHeight: 0, background: 'none' }}><Waves /><span className="block h-full" style={{ background: 'var(--ub-water)' }} /></span>
    </button>
  );
}

/** "It opens on Sat 14 Feb at 9:00, their time." */
export function ruleInWords(rule: DraftRule, us: Us, ctx: SealCtx): string {
  if (rule.rk === 'now') return `It's bobbing in ${us.name}'s bay, ready to open.`;
  if (rule.rk === 'when') return `${us.Name} decides when the moment has come.`;
  if (rule.rk === 'key') {
    const kd = keyDateOptions(ctx.keyDates, ctx.today).find((k) => k.id === rule.keyDateId);
    return kd ? `It opens on ${dayWords(kd.day, ctx.today)}, for ${kd.title}.` : 'It opens on its day.';
  }
  const at = instantOf(rule, ctx);
  if (at === null) return 'It opens at its moment.';
  const theirs = rule.zone === 'theirs' && us.theirTz !== undefined;
  const { day, minute } = clockIn(at, theirs ? us.theirTz ?? us.myTz : us.myTz);
  const time = new Date(Date.UTC(2020, 0, 1, 0, minute)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
  return `It opens on ${dayWords(day, ctx.today)} at ${time}${theirs ? ', their time' : ''}.`;
}

export function SentPanel({ note, us }: { note: SentNote; us: Us }): ReactElement {
  const nav = useNav();
  const still = useReducedMotion();
  const surprise = (note.rule.rk === 'at' || note.rule.rk === 'key') && note.rule.surprise;
  return (
    <div className="ub-sea ub-paper--in rounded-card px-5 pt-10 pb-6 text-center" style={{ minHeight: '24rem' }} data-still={still ? '' : undefined} data-sent>
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        <span className="ub-float__bob" style={bobStyle(note.id)}><BottleArt id={note.id} size={112} sticker={note.sticker} wax={us.me.color} /></span>
        <Waves className="-mt-9 w-52 rounded-pill" />
        <h2 className="font-display text-3xl text-balance" role="status">{pickLine(note.id, 'sent', SENT_LINES)}</h2>
        <p className="font-bold">{note.label}</p>
        <p className="text-ink-2">{ruleInWords(note.rule, us, note.ctx)}</p>
        {surprise && <p className="text-sm text-ink-2">Until then, not a ripple on {us.name}'s side.</p>}
      </div>
      <div className="mt-6 flex flex-col gap-2">
        <Button block onClick={() => nav.back()}>Done</Button>
        <Button block variant="ghost" onClick={() => nav.go(note.stash ? routes.stash : routes.fresh, { replace: true })}>{note.stash ? 'Next idea' : 'Write another'}</Button>
      </div>
    </div>
  );
}
