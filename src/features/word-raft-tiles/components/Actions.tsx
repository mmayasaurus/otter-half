import { ArrowLeftRight, Shuffle, SkipForward, StickyNote, Undo2 } from 'lucide-react';
import { getFeature } from '@/core/registry';
import { useNav } from '@/core/nav';
import { Button, IconButton } from '@/core/ui';
import { copy } from '../data/copy';

export interface ActionRowProps {
  arranged: boolean;
  play: { enabled: boolean; score: number | null };
  busy: boolean;
  bagEmpty: boolean;
  leftHanded: boolean;
  /** null where there is nobody to read one. */
  note: { set: boolean; open(): void } | null;
  onPlay(): void;
  onShuffle(): void;
  onRecall(): void;
  onSwap(): void;
  onPass(): void;
}

export function ActionRow(p: ActionRowProps) {
  const { actions } = copy;
  return (
    <div className={`flex h-12 items-center gap-1.5 px-3 ${p.leftHanded ? 'flex-row-reverse' : ''}`} data-testid="actions">
      {p.arranged
        ? <IconButton label={actions.recall} icon={Undo2} variant="soft" onClick={p.onRecall} />
        : <IconButton label={actions.shuffle} icon={Shuffle} variant="soft" onClick={p.onShuffle} />}
      {p.bagEmpty
        ? <IconButton label={actions.pass} icon={SkipForward} variant="soft" onClick={p.onPass} />
        : <IconButton label={actions.swap} icon={ArrowLeftRight} variant="soft" onClick={p.onSwap} />}
      {p.note && <IconButton label={copy.note.button} icon={StickyNote} variant="soft" badge={p.note.set} onClick={p.note.open} />}
      <Button className="min-w-0 flex-1" disabled={!p.play.enabled} loading={p.busy} onClick={p.onPlay} data-testid="play">
        {p.play.score === null ? actions.play : `${actions.play} · ${p.play.score}`}
      </Button>
    </div>
  );
}

export interface WaitingPanelProps {
  text: string;
  /** Empty in Solo: the otter answers within a second. */
  links: boolean;
  otherTurn: string | null;
  hasSolo: boolean;
  onShuffle(): void;
}

/** Not my turn: no clock, no nudge, and up to three other places to be. */
export function WaitingPanel({ text, links, otherTurn, hasSolo, onShuffle }: WaitingPanelProps) {
  const nav = useNav();
  const tide = getFeature('word-tide-table') !== undefined;
  // An in-app link of the Match kit: '/f/<feature>/<path>'
  const other = otherTurn?.replace(/^\/f\/[^/]+/, '') ?? null;
  return (
    <div className="flex min-h-12 items-center gap-2 px-3" data-testid="waiting">
      <IconButton label={copy.actions.shuffle} icon={Shuffle} variant="soft" onClick={onShuffle} />
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-tight font-bold text-ink">{text}</p>
        {links && (
          <p className="flex flex-wrap gap-x-4 text-sm leading-tight font-bold text-primary">
            {other && <button type="button" className="min-h-7 underline underline-offset-2" onClick={() => nav.go(other)}>{copy.wait.otherRaft}</button>}
            <button type="button" className="min-h-7 underline underline-offset-2" onClick={() => nav.go(hasSolo ? '/solo' : '/new/solo')}>{hasSolo ? copy.wait.solo : copy.wait.otter}</button>
            {tide && <button type="button" className="min-h-7 underline underline-offset-2" onClick={() => nav.open('word-tide-table')}>{copy.wait.tide}</button>}
          </p>
        )}
      </div>
    </div>
  );
}
