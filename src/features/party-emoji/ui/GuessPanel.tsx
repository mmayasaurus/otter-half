// The guesser's side of an open glyph: the emoji, the blanks, three guesses (spec 3.3). The phrase itself never gets
// here: `boardOf` gives out the shape and the words found so far, and nothing else.
import { useEffect, useRef, useState } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { useConnection } from '@/core/sdk';
import { Button, Menu, Sheet, TextField, confirmDialog, cx, useKeyboardInset } from '@/core/ui';
import { ComfortPanel } from '@/kits/party-deck-kit';
import { PartnerOtter } from '@/kits/party-stage-kit';
import { GUESS_MAX, KEY, TRIES } from '../config';
import { categoryLabel } from '../content/deck';
import { missLine } from '../content/lines';
import { useWho } from '../hooks/people';
import { boardOf } from '../logic/board';
import { guessProblem, tidyGuess, triesLeft, triesText, worthNow } from '../logic/game';
import type { GlyphRound, Tier } from '../logic/types';
import type { UseGlyph } from '../store/rounds';
import { Blanks } from './Blanks';
import { GlyphView } from './GlyphView';
import { Guesses } from './Guesses';
import type { Frame } from './Page';
import { DriftedAway } from './Page';
import { Tries, Worth } from './Pips';

const seenGlyphs = new Set<string>();

export interface GuessPanelProps { round: GlyphRound; play: UseGlyph['play']; frame: Frame; label?: string }

export function GuessPanel({ round, play, frame, label }: GuessPanelProps) {
  const { online } = useConnection();
  const who = useWho();
  const maker = who(round.makerId);
  const { state } = round;
  const view = boardOf(state);
  const still = useReducedMotion();
  const inset = useKeyboardInset();
  const [always] = useMySetting<boolean>(KEY.nameThem, false);
  const [names, setNames] = useState<boolean | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [comfort, setComfort] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const [enter] = useState(() => !seenGlyphs.has(round.id));
  useEffect(() => { seenGlyphs.add(round.id); }, [round.id]);

  // what the last miss brought; a glyph opened again starts without a remark
  const [opened] = useState(state.guesses.length);
  const count = state.guesses.length;
  const warm = view.warm.at(-1) ?? [];
  const remark = count > opened ? missLine(`${round.id}:${count}`, warm) : null;
  const known = useRef(count);
  const foundNow = warm.length > 0;
  useEffect(() => {
    if (count <= known.current) return;
    known.current = count;
    if (foundNow) sfx.play('match', { volume: 0.7 });
    haptics.light();
  }, [count, foundNow]);

  const act = async (run: () => ReturnType<UseGlyph['play']>): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    setError(null);
    try {
      const r = await run();
      if (r.ok) return true;
      // on a conflict my other phone was faster: the latest board is on its way, the text stays
      if (r.reason !== 'conflict') setError(r.reason === 'offline' ? 'Needs a connection.' : r.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const submit = async (): Promise<void> => {
    const problem = guessProblem(state, text);
    if (problem) {
      setError(problem);
      field.current?.focus();
      return;
    }
    if (await act(() => play({ k: 'guess', t: tidyGuess(text) }))) setText('');
    field.current?.focus();
  };
  const stumped = async (): Promise<void> => {
    if (await confirmDialog({ title: 'Show the phrase?', body: 'The run starts fresh.', confirmLabel: 'Show it' })) await act(() => play({ k: 'stumped' }));
  };

  if (!view.readable) return frame({ children: <DriftedAway /> });
  const left = triesLeft(state);
  const small = inset > 0;
  const named = names ?? always;
  const spare = count > opened && state.spares.length > 0 && state.spares.length === count;
  return frame({
    menu: (
      <Menu label="More" items={[
        { label: "I'm stumped", disabled: !online || busy, onSelect: () => void stumped() },
        { label: named ? 'Hide the names' : 'Name them', onSelect: () => setNames(!named) },
        { label: 'Comfort', onSelect: () => setComfort(true) },
      ]} />
    ),
    footer: (
      <form className="flex items-start gap-2" onSubmit={(e) => { e.preventDefault(); if (online) void submit(); }}>
        <TextField ref={field} className="min-w-0 flex-1" label="Your guess" hideLabel placeholder="Your guess" value={text} maxLength={GUESS_MAX} error={error ?? undefined}
          autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="send" onChange={(v) => { setText(v); setError(null); }} />
        <Button type="submit" disabled={!online || busy || !text.trim()} loading={busy}>{online ? 'Guess' : 'Needs a connection'}</Button>
      </form>
    ),
    children: (
      <div className={cx('flex flex-col', small ? 'gap-2' : 'gap-5')} data-testid="guess-view">
        {!small && (
          <div className="flex items-center justify-center gap-2">
            <PartnerOtter who={maker} mood="smug" size={40} silent />
            <p className="font-semibold text-ink-2"><span className="font-extrabold text-ink">{maker.name}</span> made this{label ? ` · ${label}` : ''}</p>
          </div>
        )}
        <div className={cx('rounded-card bg-surface shadow-card', small ? 'sticky top-0 z-10 p-1.5' : 'px-2 py-5')}>
          <GlyphView glyph={state.glyph} spares={state.spares} enter={enter} small={small} names={named} onNames={() => setNames(!named)} from={maker.name} />
          {!small && !named && (
            <div className="mt-2 flex justify-center"><Button variant="ghost" size="sm" onClick={() => setNames(true)}>Name them</Button></div>
          )}
        </div>
        <Blanks blanks={view.blanks} />
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-pill bg-surface-2 px-3 py-1 text-sm font-bold text-ink">{categoryLabel(state.cat)}</span>
          <span data-testid="worth"><Worth value={worthNow(state) as Tier} label={`Worth ${worthNow(state)} now`} /></span>
          <Tries left={left} of={TRIES} />
        </div>
        <Guesses guesses={state.guesses.map((g) => g.t)} warm={view.warm} />
        <div role="status" className={cx('min-h-6 text-center text-[0.9375rem] font-semibold text-ink-2', !still && 'transition-opacity')} data-testid="remark">
          {remark && <p>{remark.before}{remark.word && <strong className="font-extrabold text-ink">{remark.word}</strong>}{remark.after}</p>}
          {spare && <p className="font-bold text-ink">One more from {maker.name}.</p>}
          {remark && <span className="sr-only">{triesText(left)}.</span>}
        </div>
        <Sheet open={comfort} onClose={() => setComfort(false)} title="Comfort" size="full"><ComfortPanel /></Sheet>
      </div>
    ),
  });
}
