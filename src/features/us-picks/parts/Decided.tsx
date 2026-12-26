// The answer: a drum roll, a heave, and the board that stays (spec 8).
import { useEffect, useRef, type ReactElement } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Stack } from '@/core/ui';
import { ReactionRow, ThreadButton, canHandoff, handoff } from '@/kits/us-common-kit';
import { AFTER_TIDE, DRUM_ROLL, lineFor } from '../copy';
import { pickRef } from '../data';
import { useNames, useWorld } from '../hooks';
import { howLine, runnerUpLine } from '../logic/lines';
import type { Pick } from '../types';
import { useSaveUsual } from '../useAct';
import { Board } from './SeeSaw';

export type RevealPhase = 'drum' | 'heave' | 'done';
const DRUM_MS = 700;
const HEAVE_MS = 1_100;

export function Decided({ pick, phase, setPhase }: { pick: Pick; phase: RevealPhase; setPhase(p: RevealPhase): void }): ReactElement | null {
  const nav = useNav();
  const names = useNames();
  const { partner } = useWorld();
  const saveUsual = useSaveUsual();
  const board = useRef<HTMLDivElement>(null);
  const latest = useRef(setPhase);
  useEffect(() => {
    latest.current = setPhase;
  });
  useEffect(() => {
    if (phase === 'done') return;
    if (phase === 'drum') {
      sfx.tone(392, 0.18);
      sfx.tone(440, 0.18, { delay: 0.22 });
      sfx.tone(523, 0.24, { delay: 0.44 });
      haptics.light();
      const timer = setTimeout(() => latest.current('heave'), DRUM_MS);
      return () => clearTimeout(timer);
    }
    sfx.play('success');
    haptics.success();
    celebrate('stars', { origin: board.current ?? undefined });
    const timer = setTimeout(() => latest.current('done'), HEAVE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  const won = pick.result ? pick.options[pick.result.winner] : undefined;
  if (!won || !pick.result) return null;
  const how = howLine(pick, names);
  const second = runnerUpLine(pick);
  const ref = pickRef(pick);
  const options = pick.order.flatMap((id) => (pick.options[id] ? [pick.options[id]] : []));
  return (
    <Stack gap={5}>
      <div ref={board} className="pt-2" onClick={phase === 'done' ? undefined : () => setPhase('done')}>
        <Board phase={phase === 'drum' ? 'hidden' : phase}>
          {phase === 'drum' ? <p className="font-display text-xl italic text-ink-2">{lineFor(DRUM_ROLL, pick.id)}</p> : (
            <div className="up-answer grid justify-items-center gap-1">
              <span className="text-6xl leading-none" aria-hidden="true">{won.emoji ?? pick.emoji}</span>
              <h2 className="font-display text-3xl font-bold leading-tight text-balance [overflow-wrap:anywhere]" data-testid="winner">{won.title}</h2>
            </div>
          )}
        </Board>
        <p className="sr-only" role="status">{phase === 'drum' ? '' : `Decided: ${won.title}. ${how}`}</p>
      </div>
      {phase !== 'drum' && (
        <Stack gap={5} className={phase === 'heave' ? 'up-late' : undefined}>
          <div className="grid gap-1 text-center">
            <p className="font-semibold" data-testid="how">{how}</p>
            {second && <p className="text-ink-2">{second}</p>}
            {pick.result.via === 'tide' && <p className="text-ink-2">{lineFor(AFTER_TIDE, pick.id)}</p>}
            {pick.redoOf && <p className="text-sm text-ink-2">Asked again. <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => nav.go(`/pick/${pick.redoOf}`)}>The first answer</button></p>}
            {pick.redoneBy && <p className="text-sm text-ink-2">Asked again since. <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => nav.go(`/pick/${pick.redoneBy}`)}>See what came of it</button></p>}
          </div>
          {partner && <div className="flex flex-wrap items-center justify-center gap-2"><ReactionRow target={ref} align="start" /><span className="flex items-center gap-1 text-sm text-ink-2">Second thoughts? <ThreadButton target={ref} compact /></span></div>}
          <div className="grid gap-2">
            {canHandoff('us-chat', 'compose') && partner && <Button block variant="secondary" onClick={() => handoff({ to: 'us-chat', action: 'compose', draft: { text: `Decided: ${won.title}`, share: ref } })}>Tell the chat</Button>}
            {canHandoff('us-calendar', 'new-event') && <Button block variant="secondary" onClick={() => handoff({ to: 'us-calendar', action: 'new-event', draft: { title: won.title, from: ref } })}>Put it on the calendar</Button>}
            {!pick.setId && options.length >= 2 && <Button block variant="ghost" onClick={() => void saveUsual({ question: pick.question, emoji: pick.emoji, mode: pick.mode, options })}>Save options as a usual</Button>}
            <Button block variant="ghost" onClick={() => nav.go(`/new/again/${pick.id}`)}>Ask again, out loud</Button>
          </div>
        </Stack>
      )}
    </Stack>
  );
}
