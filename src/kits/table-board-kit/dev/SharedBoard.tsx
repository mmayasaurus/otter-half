// One board, two phones (spec 11.4): a 6 × 6 board with four checkers a side; any piece may step to an empty
// neighbour. No turns, no winner. Every step is one compare-and-set write, so two moves at once are one move.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { ConflictError, OfflineError, db, useConnection, useDoc, useMe, useSession, useSpace } from '@/core/sdk';
import { Button, Screen, toast } from '@/core/ui';
import { BOARD_LOOKS, Board, squareGrid, useBoardAnimator, useBoardLook, useSelectMove, type BoardAnim, type Mark, type Token } from '..';
import { useComfort } from '@/kits/table-core-kit';

const BENCH = 'table-board-kit.bench';
const G = squareGrid(6, 6, { checkered: true });
const START: Token[] = [1, 3, 5, 8].map((cell, i): Token => ({ id: `d${i}`, cell, side: 0 })).concat([27, 30, 32, 34].map((cell, i): Token => ({ id: `l${i}`, cell, side: 1 })));

const QUICKER = 'The other phone was quicker. Here is the board as it stands.';

interface BenchDoc { n: number; by: string; tokens: Token[]; last: BoardAnim[] }
/** Two phones can both make step 5: a step is its number and who took it. */
const stepOf = (d: BenchDoc | null | undefined): string | null => (d ? `${d.n} by ${d.by}` : null);

export function SharedBoard({ id }: { id: string }): ReactElement {
  const { status } = useSession();
  if (status !== 'ready') return <p className="p-6 text-ink-2">{status === 'loading' ? 'Opening the bench…' : 'Open this page signed in.'}</p>;
  return <Bench id={id} />;
}

function Bench({ id }: { id: string }): ReactElement {
  const me = useMe();
  const { members } = useSpace();
  const seat = members[0]?.id === me.id ? 0 : 1;
  const [comfort, setComfort] = useComfort();
  const { theme, style } = useBoardLook();
  const { doc, data, loading } = useDoc<BenchDoc>(BENCH, id);
  const [shown, setShown] = useState<BenchDoc | null>(null);
  const [trying, setTrying] = useState<{ n: number; token: string; from: number; to: number } | null>(null);
  const { online } = useConnection();
  const [note, setNote] = useState('Tap a piece, then a square.');
  const anim = useBoardAnimator(comfort.speed, { until: stepOf(shown) });
  const playing = useRef<string | null>(null);

  useEffect(() => {
    if (loading || data || !online) return;
    void db.load(BENCH).then(async () => {
      if (db.get(BENCH, id)) return;
      await db.set(BENCH, id, { n: 0, by: me.id, tokens: START, last: [] } as never, { ifRev: 0 });
    }).catch((e: unknown) => {
      if (!(e instanceof OfflineError)) ignoreRace(e); // offline: tried again when the connection returns
    });
  }, [id, loading, data, online, me.id]);

  // Follow the document: the newest step is animated, anything older is simply shown.
  const pawOf = useCallback((by: string) => {
    const mover = members.find((m) => m.id === by);
    return by === me.id || !mover ? null : { fur: mover.otter.fur, belly: mover.otter.belly };
  }, [members, me.id]);
  useEffect(() => {
    const step = stepOf(data);
    if (!data || playing.current === step) return;
    if (playing.current !== null) {
      // The step on the board was refused, or overtaken, while it was still being played.
      playing.current = null;
      anim.release();
      setShown(data);
      return;
    }
    if (stepOf(shown) === step) return;
    if (!shown || data.n !== shown.n + 1) {
      setShown(data);
      return;
    }
    playing.current = step;
    void anim.run(data.last, { paw: pawOf(data.by) }).then(() => {
      if (playing.current !== step) return;
      playing.current = null;
      setShown(data);
    });
  }, [data, shown, anim, pawOf]);

  const tokens = shown?.tokens ?? [];
  const sel = useSelectMove({
    enabled: Boolean(shown) && !trying,
    canSelect: (c) => tokens.some((t) => t.cell === c),
    targets: (from) => G.neighbours(from).filter((c) => !tokens.some((t) => t.cell === c)).map((cell) => ({ cell })),
    onMove: (from, to) => setTrying({ n: shown?.n ?? 0, token: tokens.find((t) => t.cell === from)?.id ?? '', from, to }),
    say: setNote,
  });
  // The board moved on underneath a move that was only lined up.
  if (trying && shown && trying.n !== shown.n) {
    setTrying(null);
    setNote(QUICKER);
  }

  const play = async (): Promise<void> => {
    if (!trying || !doc || !data) return;
    if (trying.n !== data.n) {
      setTrying(null);
      setNote(QUICKER);
      return;
    }
    const next: BenchDoc = {
      n: data.n + 1, by: me.id, last: [{ t: 'move', token: trying.token, from: trying.from, to: trying.to }],
      tokens: data.tokens.map((t) => (t.id === trying.token ? { ...t, cell: trying.to } : t)),
    };
    setTrying(null);
    try {
      await db.set(BENCH, id, next as never, { ifRev: doc.rev });
      setNote('Moved.');
    } catch (e) {
      if (e instanceof OfflineError) setNote("You're offline, so that move was not sent.");
      else {
        ignoreRace(e);
        setNote(QUICKER);
      }
      toast('That move was not played.');
    }
  };

  const last = shown?.last[0];
  const ghost = tokens.find((t) => t.id === trying?.token);
  const marks: Mark[] = [
    ...(last?.t === 'move' ? [{ cell: last.from ?? last.to, kind: 'last-from' as const }, { cell: last.to, kind: 'last-to' as const }] : []),
    ...sel.marks,
    ...(trying && ghost ? [{ cell: trying.from, kind: 'selected' as const }, { cell: trying.to, kind: 'ghost' as const, side: ghost.side as 0 | 1 }] : []),
  ];
  return (
    <Screen title="Shared board" subtitle={`${me.name}, step ${shown?.n ?? '…'}`} back={false} tone="play" headerExtra={<a className="text-sm font-bold underline" href="?">Gallery</a>}>
      <div className="flex flex-col gap-4 pb-8" data-step={shown?.n ?? -1}>
        <Board geometry={G} tokens={tokens} marks={marks} piece="checker" flip={seat === 1} anim={anim} onCell={trying ? () => setTrying(null) : sel.onCell} label="Shared board" />
        <p className="min-h-6 text-sm text-ink-2" data-note="">{note}</p>
        <Button block disabled={!trying} onClick={() => void play()}>Play</Button>
        {BOARD_LOOKS.map((l) => (
          <div key={l.key} className="flex items-center gap-2" role="group" aria-label={l.label}>
            <span className="w-14 text-sm font-bold">{l.label}</span>
            {l.options.map((o) => (
              <button key={o.id} type="button" aria-label={o.label} aria-pressed={(l.key === 'boardTheme' ? theme : style).id === o.id} className="rounded-control border-2 border-line p-1 aria-pressed:border-primary" onClick={() => setComfort({ [l.key]: o.id })}>
                {o.swatch()}
              </button>
            ))}
          </div>
        ))}
      </div>
    </Screen>
  );
}

function ignoreRace(e: unknown): void {
  if (!(e instanceof ConflictError)) throw e;
}
