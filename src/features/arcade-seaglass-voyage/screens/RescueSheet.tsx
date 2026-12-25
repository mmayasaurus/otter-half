// "Ask for a paw": lend the exact board for three free moves, or hand the level over. Each card says why when it cannot.
import { useState, type ReactNode } from 'react';
import { now } from '@/core/sdk';
import { sfx } from '@/core/fx';
import { Button, Card, Chip, PartnerGate, Sheet, TextField, toast } from '@/core/ui';
import { PASS_PRESETS, WHEEL_PRESETS, copy } from '../content/copy';
import { cancelRescue, rescueRows, sendPass, sendWheel, type Voyage } from '../data/store';
import { NOTE_MAX } from '../logic/constants';
import type { AttemptRun } from '../logic/attempt';
import { canAskWheel, canPass, isOpen } from '../logic/rescue';

export function NoteField({ value, onChange, presets }: { value: string; onChange: (v: string) => void; presets: readonly string[] }) {
  return (
    <div className="flex flex-col gap-2">
      <TextField label="Tuck a note in" optional value={value} onChange={onChange} maxLength={NOTE_MAX} showCount />
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => <Chip key={p} size="sm" selected={value === p} onClick={() => onChange(value === p ? '' : p)}>{p}</Chip>)}
      </div>
    </div>
  );
}

/** Shared by the pause sheet and the out-of-moves sheet. */
export function passState(voyage: Voyage, level: number): ReturnType<typeof canPass> {
  const at = now();
  return canPass({
    hasPartner: voyage.partner !== null,
    cleared: voyage.chart.marks.has(level),
    openPass: voyage.rescues.some((r) => r.data.kind === 'pass' && r.data.level === level && isOpen(r.data, at)),
  });
}

export function passLevel(level: number, note: string, name: string): void {
  sendPass(level, note);
  sfx.play('whoosh');
  toast(`Passed to ${name}.`, { icon: '⛵' });
}

function Option({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <Card variant="outline" className="flex flex-col gap-3">
      <div>
        <p className="font-display text-lg leading-tight">{title}</p>
        <p className="mt-1 text-sm text-ink-2">{body}</p>
      </div>
      {children}
    </Card>
  );
}
const Why = ({ children }: { children: ReactNode }) => <p className="rounded-control bg-surface-2 px-3 py-2 text-sm font-bold">{children}</p>;

export function RescueSheet({ open, onClose, voyage, level, run, onSent }: {
  open: boolean; onClose(): void; voyage: Voyage; level: number;
  /** The board as it stands now. */
  run: AttemptRun;
  onSent(moored: AttemptRun): void;
}) {
  const { partner, me } = voyage;
  const [wheelNote, setWheelNote] = useState('');
  const [passNote, setPassNote] = useState('');
  const [busy, setBusy] = useState(false);
  const out = rescueRows(voyage, me.id, now()).out[0];
  const wheel = canAskWheel({
    hasPartner: partner !== null, status: run.state.status, movesLeft: run.state.movesLeft, wheelUsed: run.wheelUsed, otherOpenWheel: !!out,
  });
  const pass = passState(voyage, level);

  const send = async (): Promise<void> => {
    if (busy || !partner) return;
    setBusy(true);
    try {
      const moored = await sendWheel(run, wheelNote.trim());
      sfx.play('whoosh');
      toast(`Board sent. ${partner.name} has it now.`, { icon: '⛵' });
      onSent(moored);
    } finally { setBusy(false); }
  };
  const cancelOther = async (): Promise<void> => {
    if (!out) return;
    setBusy(true);
    const result = await cancelRescue(out.id);
    setBusy(false);
    if (result === 'offline') toast(copy.cancelOffline);
    else if (result === 'gone') toast('That board just came back. It is waiting in the lobby.');
  };

  return (
    <Sheet open={open} onClose={onClose} title="Ask for a paw" tone="play" size="full">
      <PartnerGate title="Two paws are better than one" body="Once your partner joins the Raft you can lend each other a paw on any level.">
        {(who) => (
          <div className="flex flex-col gap-4 pb-4" data-testid="sgv-rescue-sheet">
            <Option title="Take the wheel" body={`Send ${who.name} this exact board. They get three free moves on it, then it sails back to you with a replay. Your own moves stay untouched.`}>
              {wheel.ok ? (
                <>
                  <NoteField value={wheelNote} onChange={setWheelNote} presets={WHEEL_PRESETS} />
                  <Button block loading={busy} onClick={() => void send()}>Send the board</Button>
                </>
              ) : wheel.why === 'other-open' && out ? (
                <>
                  <Why>Your Level {out.data.level} board is still with {who.name}.</Why>
                  <Button variant="secondary" loading={busy} onClick={() => void cancelOther()}>Cancel that one</Button>
                </>
              ) : wheel.why === 'used' ? <Why>The wheel has already been borrowed on this board.</Why>
                : <Why>There is no board to send right now.</Why>}
            </Option>
            <Option title="Pass the level" body={`Hand this level to ${who.name} to clear on their own board. Whoever clears it opens the next one for you both.`}>
              {pass.ok ? (
                <>
                  <NoteField value={passNote} onChange={setPassNote} presets={PASS_PRESETS} />
                  <Button block variant="secondary" onClick={() => { passLevel(level, passNote.trim(), who.name); onClose(); }}>Pass it over</Button>
                </>
              ) : pass.why === 'already' ? (
                <Why>Already passed. It is waiting with {who.name}.</Why>
              ) : (
                <Why>{voyage.chart.marks.get(level)?.theirs ? `${who.name} has` : 'You have'} already charted this one, so there is nothing to pass.</Why>
              )}
            </Option>
          </div>
        )}
      </PartnerGate>
    </Sheet>
  );
}
