// The game screen's sheets. Each only shows and asks; the screen does the playing.
import { useState } from 'react';
import { Button, SegmentedControl, Sheet, Switch, TextField } from '@/core/ui';
import { LetterTile, OwnerBadge } from '@/kits/word-play-kit';
import { REASON_COPY, tileValue } from '@/kits/word-tiles-kit';
import { NOTE_MAX } from '../config';
import { copy } from '../data/copy';
import { cleanNote, deedOf } from '../game/defs';
import { unseenTiles } from '../game/view';
import type { GameView } from '../game/view';
import type { Player } from '../hooks/useGame';
import type { BoardValues, RaftSettings } from '../hooks/useRaftSettings';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');
interface Shown {
  open: boolean;
  onClose(): void;
}

export function BlankPicker({ open, onPick }: { open: boolean; onPick(letter: string | null): void }) {
  return (
    <Sheet
      open={open} onClose={() => onPick(null)} title={copy.blank.title}
      footer={<Button block variant="ghost" onClick={() => onPick(null)}>{copy.blank.cancel}</Button>}
    >
      <div className="grid grid-cols-7 justify-items-center gap-y-2" data-testid="blank-picker">
        {ALPHABET.map((ch) => <LetterTile key={ch} letter={ch} size="md" onPress={() => onPick(ch)} label={ch.toUpperCase()} />)}
      </div>
    </Sheet>
  );
}

export function SwapSheet({ open, onClose, view, rack, warning, busy, onSwap, onPass }: Shown & {
  view: GameView; rack: readonly string[]; warning: string | null; busy: boolean; onSwap(letters: string[]): void; onPass(): void;
}) {
  const [marked, setMarked] = useState<ReadonlySet<number>>(new Set());
  const { rules, bagCount } = view.state;
  const allowed = bagCount >= rules.swapMinBag;
  const close = () => {
    setMarked(new Set());
    onClose();
  };
  const toggle = (i: number) => setMarked((m) => {
    const next = new Set(m);
    if (!next.delete(i)) next.add(i);
    return next;
  });
  const letters = [...marked].sort((a, b) => a - b).flatMap((i) => rack[i] ?? []);
  return (
    <Sheet
      open={open} onClose={close} title={copy.swap.title} description={allowed ? copy.swap.body : REASON_COPY['bag-too-small']}
      footer={
        <div className="flex flex-col gap-2">
          {allowed && (
            <Button block disabled={letters.length === 0} loading={busy} onClick={() => { onSwap(letters); close(); }}>{copy.swap.button(letters.length)}</Button>
          )}
          <Button block variant={allowed ? 'ghost' : 'secondary'} onClick={() => { close(); onPass(); }}>{copy.swap.instead}</Button>
        </div>
      }
    >
      {allowed && (
        <div className="-mx-2 flex justify-center gap-0.5 py-1 min-[400px]:gap-2" data-testid="swap-rack">
          {rack.map((ch, i) => (
            <span key={i} className="rt-slot" data-blank={ch === '?' ? 'true' : undefined}>
              <LetterTile
                letter={ch === '?' ? '' : ch} size="md" index={i} value={ch === '?' ? undefined : tileValue(ch, false, rules)}
                state={marked.has(i) ? 'picked' : 'idle'} onPress={() => toggle(i)}
                label={`${ch === '?' ? 'Blank tile' : ch.toUpperCase()}, ${marked.has(i) ? 'goes back' : 'stays'}`}
              />
            </span>
          ))}
        </div>
      )}
      {warning && <p className="mt-3 text-sm font-bold text-warn">{warning}</p>}
    </Sheet>
  );
}

export function PassSheet({ open, onClose, warning, busy, onPass }: Shown & { warning: string | null; busy: boolean; onPass(): void }) {
  return (
    <Sheet
      open={open} onClose={onClose} title={copy.pass.title} description={copy.pass.body}
      footer={
        <div className="flex gap-2">
          <Button className="flex-1" variant="secondary" loading={busy} onClick={onPass}>{copy.actions.pass}</Button>
          <Button className="flex-1" onClick={onClose}>{copy.actions.keepPlaying}</Button>
        </div>
      }
    >
      {warning && <p className="text-sm font-bold text-warn">{warning}</p>}
    </Sheet>
  );
}

const inWords = (rack: readonly string[]): string => rack.map((ch) => (ch === '?' ? copy.result.blankTile : ch.toUpperCase())).join(', ') || copy.left.none;

export function LeftSheet({ open, onClose, view, players }: Shown & { view: GameView; players: readonly [Player, Player] }) {
  const { state, mySeat, kind } = view;
  const over = state.phase === 'over';
  const unseen = unseenTiles(state, mySeat);
  const opponent = players[mySeat === 0 ? 1 : 0];
  const { left } = copy;
  const head = over ? left.over(state.bagCount) : kind === 'coop' ? left.coop(state.bagCount)
    : left.versus(unseen.total, state.bagCount, unseen.total - state.bagCount, opponent.name);
  return (
    <Sheet open={open} onClose={onClose} title={left.title} description={head}>
      <ul className="grid grid-cols-7 gap-1.5" data-testid="left-grid">
        {[...ALPHABET, '?'].map((ch) => {
          const n = over ? 0 : unseen.counts[ch]!;
          return (
            <li
              key={ch} aria-label={`${ch === '?' ? 'Blank' : ch.toUpperCase()}: ${n}`} data-count={n}
              className={`flex flex-col items-center rounded-xl py-1.5 leading-none ${n === 0 ? 'bg-surface-2 text-ink-3' : 'bg-primary-soft text-ink'}`}
            >
              <span className="font-display text-lg font-semibold">{ch === '?' ? '□' : ch.toUpperCase()}</span>
              <span className="mt-1 text-xs font-bold tabular-nums">{n}</span>
            </li>
          );
        })}
      </ul>
      {over
        ? players.map((p, seat) => <p key={seat} className="mt-3 text-sm text-ink-2"><b className="text-ink">{left.rack(p)}:</b> {inWords(state.racks[seat]!)}</p>)
        : <p className="mt-4 text-center text-sm font-bold text-ink-2">{left.footer(unseen.vowels, unseen.consonants, unseen.blanks)}</p>}
    </Sheet>
  );
}

export function LogSheet({ open, onClose, view, players, onPoint }: Shown & { view: GameView; players: readonly [Player, Player]; onPoint(index: number): void }) {
  const { state, stored, mySeat } = view;
  return (
    <Sheet open={open} onClose={onClose} title={copy.log.title} description={state.history.length === 0 ? copy.log.empty : copy.log.start}>
      <ol className="divide-y divide-line" data-testid="turn-log">
        {state.history.map((entry, i) => ({ entry, i })).reverse().map(({ entry, i }) => {
          const p = players[entry.seat];
          const [mine, theirs] = mySeat === 0 ? entry.totalAfter : [entry.totalAfter[1], entry.totalAfter[0]];
          return (
            <li key={i}>
              <button type="button" className="flex w-full items-center gap-3 py-2.5 text-left" onClick={() => onPoint(i)}>
                <span className="w-6 flex-none text-right text-sm font-bold text-ink-3 tabular-nums">{i + 1}</span>
                {p.memberId ? <OwnerBadge owner={p.memberId} size="sm" /> : <span className="grid h-[22px] w-[22px] flex-none place-items-center rounded-full border-2 border-ink-2 text-xs font-bold text-ink">{p.name[0]}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-ink">
                    {entry.words.length > 0 ? entry.words.map((w) => `${w.word.toUpperCase()} ${w.score}`).join(' · ') : `${p.me ? 'You' : p.name} ${deedOf(entry)}`}
                    {entry.fullRack && ` · +${entry.bonus} ${copy.strip.fullHaul}`}
                  </span>
                  {stored.notes?.[i] && <span className="block text-sm text-ink-2 italic">“{stored.notes[i]}”</span>}
                </span>
                <span className="flex-none text-right leading-tight">
                  <span className="block font-display text-lg font-semibold text-ink tabular-nums">{entry.score}</span>
                  <span className="block text-xs text-ink-2 tabular-nums">{view.kind === 'coop' ? mine + theirs : `${mine}–${theirs}`}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </Sheet>
  );
}

export function SettingsSheet({ open, onClose, settings: s }: Shown & { settings: RaftSettings }) {
  const { settings: text } = copy;
  const quietly = (saving: Promise<void>) => void saving.catch(() => undefined);
  const row = ([label, description]: readonly string[], value: boolean, set: (v: boolean) => Promise<void>) => (
    <Switch label={label!} description={description} value={value} onChange={(v) => quietly(set(v))} />
  );
  return (
    <Sheet open={open} onClose={onClose} title={text.title}>
      <div className="flex flex-col gap-4">
        {row(text.liveCheck, s.liveCheck, s.setLiveCheck)}
        {row(text.confirmPlay, s.confirmPlay, s.setConfirmPlay)}
        {row(text.premiumLabels, s.premiumLabels, s.setPremiumLabels)}
        {row(text.leftHanded, s.leftHanded, s.setLeftHanded)}
        <div>
          <p className="mb-2 font-bold text-ink">{text.boardValues}</p>
          <SegmentedControl<BoardValues>
            label={text.boardValues} value={s.boardValues} onChange={(v) => quietly(s.setBoardValues(v))}
            options={(['auto', 'on', 'off'] as const).map((value) => ({ value, label: text.boardValuesOptions[value] }))}
          />
        </div>
      </div>
    </Sheet>
  );
}

export function NoteSheet({ open, onClose, note, partner, onChange }: Shown & { note: string; partner: string; onChange(note: string): void }) {
  return (
    <Sheet open={open} onClose={onClose} title={copy.note.title} footer={<Button block onClick={() => { onChange(cleanNote(note)); onClose(); }}>{copy.note.done}</Button>}>
      <TextField label={copy.note.placeholder(partner)} value={note} onChange={onChange} maxLength={NOTE_MAX} showCount hint={copy.note.helper} autoFocus />
    </Sheet>
  );
}
