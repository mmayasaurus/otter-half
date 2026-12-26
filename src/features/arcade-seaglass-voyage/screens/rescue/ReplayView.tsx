// What my partner did with my board, move by move: a paw shows the two tiles, then the glass moves.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { ChevronsRight } from 'lucide-react';
import type { Doc, Member } from '@/core/sdk';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, OtterAvatar, Screen, Switch, confirmDialog } from '@/core/ui';
import { cellCenter, fitBoard, useCalmEffects } from '@/kits/arcade-board-kit';
import { ObjectiveBar, SG_SIZE, SwapBoard, type Move, type SgState } from '@/kits/arcade-seaglass-kit';
import { copy } from '../../content/copy';
import { takeBack, useVoyageSettings } from '../../data/store';
import { KEEP_ASK_MOVES } from '../../logic/constants';
import type { AttemptRun } from '../../logic/attempt';
import { chartLevel } from '../../logic/levels';
import { moveCaption, replayRescue } from '../../logic/rescue';
import type { RescueDoc } from '../../logic/types';
import { NoteBubble } from '../bits';
import { BoardFit } from '../level/Play';
import { useBoard } from '../useBoard';

const MARK_MS = 500;
const GAP_MS = 400;
const START_MS = 700;

export function ReplayView({ rescue, me, partner, saved }: { rescue: Doc<RescueDoc>; me: Member; partner: Member | null; saved: AttemptRun | null }) {
  const nav = useNav();
  const { id: rid, data } = rescue;
  const mine = data.from === me.id;
  const name = partner?.name ?? 'Your partner';
  const who = mine ? name : 'You';
  const { replayFast, setReplayFast } = useVoyageSettings();
  const calm = useCalmEffects();
  const replay = useMemo(() => replayRescue(data.before ?? '', data.moves ?? [], data.after ?? data.before ?? ''), [data.before, data.moves, data.after]);
  const { frames, final } = replay;
  const board = useBoard<{ state: SgState }>(() => ({ state: frames.length ? replay.start : final }), () => null);
  const { busy, show, load } = board;
  const [at, setAt] = useState(frames.length ? 0 : -1);           // the move being shown; -1 = finished
  const [mark, setMark] = useState<Move | null>(null);
  const [captions, setCaptions] = useState<string[]>([]);
  const [taking, setTaking] = useState(false);
  const wasBusy = useRef(false);
  const speed = replayFast ? 0.5 : 1;

  useEffect(() => {
    const frame = at >= 0 ? frames[at] : undefined;
    if (!frame) return undefined;
    const lead = (at === 0 ? START_MS : GAP_MS) * speed;
    const a = setTimeout(() => { setMark(frame.move); sfx.play('tap'); haptics.light(); }, lead);
    const b = setTimeout(() => {
      setMark(null);
      setCaptions((c) => [...c, moveCaption(who, frame.move, frame.steps)]);
      if (calm) load({ state: frame.state }); else show({ state: frame.state }, frame.steps);
      if (calm) setAt((i) => (i + 1 < frames.length ? i + 1 : -1));
    }, lead + MARK_MS * speed + (calm ? 700 : 0));
    return () => { clearTimeout(a); clearTimeout(b); };
    // Changing the speed in the middle of a move applies from the next one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, frames, who, calm]);
  useEffect(() => {
    if (wasBusy.current && !busy) setAt((i) => (i < 0 ? i : i + 1 < frames.length ? i + 1 : -1));
    wasBusy.current = busy;
  }, [busy, frames.length]);

  const skip = useCallback((): void => {
    setMark(null);
    setCaptions(frames.map((f) => moveCaption(who, f.move, f.steps)));
    wasBusy.current = false;
    load({ state: final });
    setAt(-1);
  }, [frames, final, load, who]);
  const again = (): void => { setCaptions([]); wasBusy.current = false; load({ state: replay.start }); setAt(0); };

  const over = at < 0;
  const arrived = mine && !data.seen;
  useEffect(() => { if (arrived) sfx.play('notify'); }, [arrived]);
  const take = async (): Promise<void> => {
    // The board that went out is the one coming back. Any other board in the slot, begun in earnest, is worth a question.
    if (saved?.level !== undefined && saved.rescueId !== rid && saved.state.status === 'playing' && saved.state.movesMade >= KEEP_ASK_MOVES) {
      const ok = await confirmDialog({ title: copy.replaceTitle, body: copy.replayReplaces(saved.level), confirmLabel: 'Take it from here', cancelLabel: 'Not yet' });
      if (!ok) return;
    }
    setTaking(true);
    try {
      // The comfort of a board that is no longer saved here is read off its moves, so the plain level has to be at hand.
      const base = saved?.rescueId === rid ? final.level : await chartLevel(data.level).catch(() => final.level);
      takeBack(rid, data, replay, saved, base.moves);
      nav.go(`/level/${data.level}?play=1`, { replace: true });
    } finally { setTaking(false); }
  };

  const last = captions[captions.length - 1];
  return (
    <Screen
      title={mine ? `${name} took the wheel` : `Sent back to ${name}`} subtitle={`Level ${data.level}`} back tone="play" scroll={false}
      footer={(
        <div className="flex flex-col gap-2">
          {arrived ? <Button block size="lg" variant={over ? 'primary' : 'secondary'} loading={taking} onClick={() => void take()}>Take it from here</Button>
            : <Button block size="lg" onClick={() => nav.go('/map', { replace: true })}>Back to the chart</Button>}
        </div>
      )}
    >
      <div className="mx-auto flex h-full w-full max-w-md flex-col gap-2 pb-2" data-testid="sgv-replay" data-over={over}>
        {mine ? data.backNote && <NoteBubble member={partner} note={data.backNote} /> : <p className="text-ink-2">Here is what you did with it.</p>}
        {!replay.faithful && <p className="text-sm text-ink-2">The moves could not be replayed here, so this is the board as it came back.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <ObjectiveBar state={board.run.state} compact />
          <span className="ml-auto rounded-pill bg-surface px-3 py-1 text-sm font-bold nums" data-testid="sgv-replay-moves" data-moves={board.run.state.movesLeft}>
            {mine ? 'Your' : `${name}’s`} moves: {board.run.state.movesLeft}
          </span>
        </div>
        <div className="min-h-0 flex-1">
          <BoardFit>
            <SwapBoard {...board.boardProps} disabled hintAfterMs={null} />
            {mine && !over && partner && (
              <motion.span className="absolute -top-9 right-3 -z-10" initial={calm ? false : { y: 34 }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 16, delay: 0.3 }}>
                <OtterAvatar look={partner.otter} size={52} mood="excited" />
              </motion.span>
            )}
            <PawMarks move={mark} color={(mine ? partner : me)?.color ?? me.color} />
          </BoardFit>
        </div>
        <p className="min-h-10 text-center text-sm" aria-live="polite" data-testid="sgv-caption">
          {last ?? (frames.length ? `${who === 'You' ? 'You' : name} made ${frames.length} ${frames.length === 1 ? 'move' : 'moves'}.` : '')}
          {over && data.won && <strong> {mine ? 'And that cleared it. The stars are yours.' : 'And that cleared it.'}</strong>}
        </p>
        {frames.length > 0 && (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1"><Switch label="Quicker replay" value={replayFast} onChange={setReplayFast} /></div>
            {over ? <Button size="sm" variant="ghost" onClick={again}>Watch again</Button> : <Button size="sm" variant="ghost" icon={ChevronsRight} onClick={skip}>Skip</Button>}
          </div>
        )}
      </div>
    </Screen>
  );
}

/** Two paw rings over the tiles about to change places, in the helper's colour. */
function PawMarks({ move, color }: { move: Move | null; color: string }): ReactNode {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const layout = useMemo(() => (box && move ? fitBoard(SG_SIZE, { w: box.clientWidth, h: box.clientHeight }, { pad: 6, maxCell: 76 }) : null), [box, move]);
  return (
    <div ref={setBox} className="pointer-events-none absolute inset-0" aria-hidden="true">
      {layout && move && [move.a, move.b].map((cell) => {
        const { x, y } = cellCenter(layout, cell % SG_SIZE.cols, Math.floor(cell / SG_SIZE.cols));
        const r = layout.cell * 1.02;
        return (
          <svg key={cell} viewBox="0 0 48 48" width={r} height={r} className="sgv-paw absolute" style={{ left: x, top: y }}>
            <rect x="3" y="3" width="42" height="42" rx="14" fill="none" stroke="#22405C" strokeWidth="7" /><rect x="3" y="3" width="42" height="42" rx="14" fill="none" stroke={color} strokeWidth="4" />
            <g fill={color} stroke="#22405C" strokeWidth="1.5"><ellipse cx="24" cy="29" rx="7" ry="6" /><circle cx="15.5" cy="21" r="3" /><circle cx="21" cy="16.5" r="3" /><circle cx="27" cy="16.5" r="3" /><circle cx="32.5" cy="21" r="3" /></g>
          </svg>
        );
      })}
    </div>
  );
}
