import { useEffect, useMemo, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useDoc } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Avatar, Button, Card, EmptyState, Menu, Screen, TextField, formatDate, formatDuration } from '@/core/ui';
import { CAPTION_MAX, pieces } from '../content';
import { PUZZLES, SEEN, boardOf, countOf, perSeat, setCaption, titleOf, undrawable, useNote, useProgress, usePuzzle, useSeats } from '../data';
import { usePartnerAt } from '../live';
import type { Puzzle, Seats } from '../data';
import { makeCut } from '../logic/cut';
import { planFinish } from '../logic/board';
import { useSettle } from '../settle';
import { FEATURE } from '../types';
import type { SeenDoc } from '../types';
import { Picture } from '../ui/Picture';
import { askToRemove } from '../ui/remove';
import { useSynced } from '../ui/useSynced';

const SAVE_AFTER_MS = 700;

function Caption({ puzzle }: { puzzle: Puzzle }) {
  const stored = puzzle.data.caption ?? '';
  const [text, setText] = useState(stored);
  const dirty = useRef<string | null>(null);
  // My partner may be writing it too: follow them unless I am in the middle of a word.
  useEffect(() => {
    if (dirty.current === null) setText(stored);
  }, [stored]);
  const save = (): void => {
    if (dirty.current === null) return;
    const next = dirty.current;
    dirty.current = null;
    void setCaption(puzzle.id, next).catch(() => undefined);
  };
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });
  useEffect(() => {
    const timer = setTimeout(() => latest.current(), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [text]);
  useEffect(() => () => latest.current(), []);
  return (
    <TextField
      label="Caption" value={text} maxLength={CAPTION_MAX} placeholder="What's going on here?" hint="Either of you can change it."
      onChange={(v) => {
        dirty.current = v;
        setText(v);
      }}
      onBlur={save}
    />
  );
}

/** A mosaic finished out of reach of the server: it already hangs here, and is marked finished once it can be. */
function JustFinished({ puzzle, seats }: { puzzle: Puzzle; seats: Seats }) {
  const nav = useNav();
  const board = useProgress(puzzle);
  const synced = useSynced(boardOf(puzzle.id), SEEN);
  const { data: seen } = useDoc<SeenDoc>(SEEN, perSeat(puzzle.id, seats.mySeat));
  const { here } = usePartnerAt(puzzle.id);
  useSettle({ puzzle, board, seats, partnerHere: here });
  const whole = !!seen || board.complete;
  useEffect(() => {
    if (synced && !whole) nav.go(`/p/${puzzle.id}`, { replace: true });
  }, [synced, whole, nav, puzzle.id]);
  if (!whole) return <Screen title="Mosaic gallery">{null}</Screen>;
  return <Detail puzzle={puzzle} seats={seats} tally={planFinish(board)?.tally} />;
}

function Detail({ puzzle, seats, tally = puzzle.data.tally ?? [0, 0] }: { puzzle: Puzzle; seats: Seats; tally?: readonly [number, number] }) {
  const nav = useNav();
  const { data } = puzzle;
  const n = countOf(data);
  const note = useNote(puzzle.id);
  const [showLines] = useMySetting<boolean>(`${FEATURE}.cutLines`, false);
  const { cols, rows, ch, seed } = data;
  const cut = useMemo(() => (showLines ? makeCut({ cols, rows, ch, seed }) : undefined), [showLines, cols, rows, ch, seed]);
  const title = titleOf(puzzle, seats);
  return (
    <Screen
      title={title} subtitle={`Finished ${formatDate(data.doneAt ?? puzzle.updatedAt)} · ${pieces(n)}`}
      actions={<Menu label="More" items={[{ label: 'Remove from gallery', icon: Trash2, danger: true, onSelect: () => void askToRemove(puzzle, seats, () => nav.go('/gallery', { replace: true })) }]} />}
      footer={<Button block size="lg" onClick={() => nav.go(`/new?again=${puzzle.id}`)}>Puzzle it again</Button>}
    >
      <div className="flex flex-col gap-5 pt-3">
        <Card padded="sm"><Picture picture={data.source} crop={data.crop} cut={cut} alt={title} className="rounded-control" /></Card>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-bold tabular-nums" data-testid="gallery-tally">
          <span className="flex items-center gap-2"><Avatar member={seats.me} size={32} decorative />{seats.me.name} {tally[seats.mySeat]}</span>
          {seats.partner && <span className="flex items-center gap-2"><Avatar member={seats.partner} size={32} decorative />{seats.partner.name} {tally[seats.theirSeat]}</span>}
          {data.elapsedMs !== undefined && <span className="font-normal text-ink-2">{formatDuration(data.elapsedMs, 'clock')} on the table</span>}
        </div>
        {data.gift && note && (
          <Card variant="inset">
            <p className="text-sm font-bold text-ink-2">From {seats.at(data.by)?.name ?? 'your partner'}</p>
            <p className="mt-1 whitespace-pre-wrap break-words">{note.text}</p>
          </Card>
        )}
        <Caption puzzle={puzzle} />
      </div>
    </Screen>
  );
}

/** Whoever was away when the last piece went in sees the finish first, then the gallery (spec 3.4). */
function Finished({ puzzle, seats }: { puzzle: Puzzle; seats: Seats }) {
  const nav = useNav();
  const { id } = puzzle;
  const synced = useSynced(SEEN);
  const { data: seen, loading } = useDoc<SeenDoc>(SEEN, perSeat(id, seats.mySeat));
  const known = synced && !loading;
  const unseen = known && !seen && !undrawable.has(id);
  useEffect(() => {
    if (unseen) nav.go(`/p/${id}`, { replace: true });
  }, [unseen, nav, id]);
  if (!known || unseen) return <Screen title="Mosaic gallery">{null}</Screen>;
  return <Detail puzzle={puzzle} seats={seats} />;
}

export function GalleryDetail({ id }: { id: string }) {
  const nav = useNav();
  const seats = useSeats();
  const { puzzle } = usePuzzle(id);
  const synced = useSynced(PUZZLES);
  if (puzzle?.data.status === 'active') return <JustFinished key={id} puzzle={puzzle} seats={seats} />;
  if (puzzle) return <Finished key={id} puzzle={puzzle} seats={seats} />;
  return (
    <Screen title="Mosaic gallery">
      {synced && (
        <EmptyState icon="🖼️" title="That one's been taken down" body="It isn't in the gallery any more." action={<Button onClick={() => nav.go('/gallery', { replace: true })}>Back to the gallery</Button>} />
      )}
    </Screen>
  );
}
