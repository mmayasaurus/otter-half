// I have my partner's exact board and three free moves on it.
import { useCallback, useState } from 'react';
import { now, type Doc, type Member } from '@/core/sdk';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Screen, Sheet, cx, toast } from '@/core/ui';
import { useComfort } from '@/kits/arcade-kit';
import { CurrentMarker, ObjectiveBar, SwapBoard } from '@/kits/arcade-seaglass-kit';
import { RETURN_PRESETS, copy } from '../../content/copy';
import { dropHelpDraft, returnWheel, saveHelpDraft, useVoyageSettings } from '../../data/store';
import { COMFORT_HINT_MS, GAME_ID, HELP_MOVES } from '../../logic/constants';
import { addHelpMove, helpFinished, isOpen, type HelpRun } from '../../logic/rescue';
import type { RescueDoc } from '../../logic/types';
import { NoteField } from '../RescueSheet';
import { NoteBubble } from '../bits';
import { BoardFit } from '../level/Play';
import { useBoard, type BoardStep } from '../useBoard';

export function HelperView({ rescue, partner, initial }: { rescue: Doc<RescueDoc>; partner: Member | null; initial: HelpRun }) {
  const nav = useNav();
  const { id: rid, data } = rescue;
  const name = partner?.name ?? 'Your partner';
  const [comfort] = useComfort(GAME_ID);
  const { hint } = useVoyageSettings();
  const [sending, setSending] = useState(() => helpFinished(initial));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const apply = useCallback((run: HelpRun, move: Parameters<typeof addHelpMove>[1]): BoardStep<HelpRun> | null => {
    const r = addHelpMove(run, move);
    return r.ok ? r : null;
  }, []);
  const board = useBoard<HelpRun>(initial, apply, ({ run }) => saveHelpDraft(rid, run));
  const { run } = board;
  const left = HELP_MOVES - run.moves.length;
  const finished = helpFinished(run);
  const gone = !isOpen(data, now()) && data.status !== 'returned';
  const settle = board.boardProps.onStepsDone;
  const onStepsDone = useCallback(() => {
    settle?.();
    if (helpFinished(board.peek())) setSending(true);
  }, [settle, board]);

  const send = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await returnWheel(rid, board.peek(), note.trim());
      if (result === 'offline') { toast(copy.offlineReturn); return; }
      if (result === 'gone') { toast(copy.sailedOn(name)); nav.go('/', { replace: true }); return; }
      sfx.play('whoosh');
      toast(`Sent back to ${name}.`, { icon: '⛵' });
      nav.go('/', { replace: true });
    } finally { setBusy(false); }
  };

  return (
    <Screen
      title={`${name}’s board`} subtitle={`Level ${data.level}`} back tone="play" scroll={false}
      footer={gone ? (
        <Button block onClick={() => { dropHelpDraft(); nav.go('/', { replace: true }); }}>Back to the lobby</Button>
      ) : (
        <Button block size="lg" disabled={run.moves.length === 0 || board.busy} variant={finished ? 'primary' : 'secondary'} onClick={() => setSending(true)}>
          {finished ? 'Send it back' : run.moves.length === 0 ? 'Make a move first' : 'Send back now'}
        </Button>
      )}
    >
      <div className="mx-auto flex h-full w-full max-w-md flex-col gap-2 pb-2" data-testid="sgv-helper">
        {gone && <p className="rounded-card bg-warn-soft px-4 py-2 text-sm font-bold">{copy.sailedOn(name)}</p>}
        {data.note && <NoteBubble member={partner} note={data.note} />}
        <div className="flex flex-wrap items-center gap-2">
          <ObjectiveBar state={run.state} compact />
          <span className="ml-auto rounded-pill bg-surface px-3 py-1 text-sm font-bold nums" data-testid="sgv-their-moves">{name}’s moves: {run.state.movesLeft}</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-bold" role="img" aria-label={`Your free moves: ${left} of ${HELP_MOVES} left`} data-testid="sgv-pips" data-left={left}>
            Your three moves
            <span className="flex gap-1.5">
              {Array.from({ length: HELP_MOVES }, (_, i) => (
                <span key={i} className={cx('size-4 rounded-pill border-2 border-tone transition-transform duration-300', i < left ? 'scale-100 bg-tone' : 'scale-75 bg-transparent')} />
              ))}
            </span>
          </span>
          {run.state.level.current && <CurrentMarker spec={run.state.level.current} movesUntil={run.state.currentIn} />}
        </div>
        <div className="min-h-0 flex-1">
          <BoardFit>
            <SwapBoard {...board.boardProps} onStepsDone={onStepsDone} disabled={sending || finished || gone} hintAfterMs={hint ? COMFORT_HINT_MS[comfort] : null} />
          </BoardFit>
        </div>
      </div>
      <Sheet open={sending && !gone} onClose={() => setSending(false)} title="Send it back" tone="play">
        <div className="flex flex-col gap-4 pb-2" data-testid="sgv-send-back">
          <p className="text-ink-2">
            {run.state.status === 'won' ? `That did it! The level is cleared, and ${name} gets the stars.` : `${name} gets the board just as you leave it, with every move you made to watch.`}
          </p>
          <NoteField value={note} onChange={setNote} presets={RETURN_PRESETS} />
          <Button block size="lg" loading={busy} onClick={() => void send()}>Send it back</Button>
        </div>
      </Sheet>
    </Screen>
  );
}
