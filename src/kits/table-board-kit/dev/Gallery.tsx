import { useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { PREF, setPref } from '@/core/prefs';
import { useReducedMotion } from '@/core/fx';
import { Button, Screen, SegmentedControl, Switch } from '@/core/ui';
import {
  BOARD_LOOKS, BOARD_THEMES, Board, Checker, ChessPiece, Disc, EdgeGrid, PIECE_STYLES, Pebbles, PieceRow, Stone, at, graphBoard, hexRhombus, pitBoard,
  pointsBoard, squareGrid, useBoardAnimator, useSelectMove, type BoardProps, type CellId, type Geometry, type Token,
} from '..';
import { FIXTURES, TWO_BOXES, finalOf, type Fixture } from '../fixtures';
import { DEMO_PAW } from './paw';

export interface Setup { look: { theme: string; style: string }; flip: boolean; speed: 0.5 | 1 | 2 | 'off' }

const SPEEDS = ['0.5', '1', '2', 'off'] as const;

export function Part({ id, title, children }: { id: string; title: string; children: ReactNode }): ReactElement {
  return (
    <section id={id} className="flex flex-col gap-3">
      <h2 className="text-lg">{title}</h2>
      {children}
    </section>
  );
}

function Played({ f, s, still }: { f: Fixture; s: Setup; still: boolean }): ReactElement {
  const [done, setDone] = useState(false);
  const anim = useBoardAnimator(s.speed);
  const play = (): void => {
    anim.release();
    setDone(false);
    // The next frame, so the board is back at the start before the steps begin.
    requestAnimationFrame(() => void anim.run(f.anims ?? [], { paw: f.id === 'long-lap' ? 'tide' : DEMO_PAW }).then(() => setDone(true)));
  };
  return (
    <Part id={f.id} title={f.title}>
      <Board
        geometry={f.geometry} tokens={done || still ? finalOf(f) : f.tokens} marks={f.marks} flip={s.flip} look={s.look} piece={f.piece} tones={f.tones} anim={anim} label={f.title}
        onCell={() => {}}
      />
      {f.anims && <div className="flex gap-2"><Button size="sm" onClick={play}>Play it</Button><Button size="sm" variant="ghost" onClick={() => anim.skip()}>Skip</Button></div>}
    </Part>
  );
}

const TAPS = squareGrid(6, 6, { checkered: true });
/** Free moves on a small board, with a piece that refuses. */
function Selecting({ s }: { s: Setup }): ReactElement {
  const [tokens, setTokens] = useState<Token[]>([
    { id: 'a', cell: 31, side: 1 }, { id: 'b', cell: 33, side: 1 }, { id: 'c', cell: 8, side: 0 }, { id: 'd', cell: 10, side: 0 }, { id: 'e', cell: 26, side: 0 },
  ]);
  const [line, setLine] = useState('Tap a light piece, then a square. Or drag it.');
  const anim = useBoardAnimator(s.speed);
  const near = TAPS.neighbours;
  const sel = useSelectMove({
    canSelect: (c) => tokens.some((t) => t.cell === c && t.side === 1),
    targets: (from) => [...near(from), from - 7, from - 5].filter((c) => c >= 0 && !tokens.some((t) => t.cell === c && t.side === 1)).map((cell) => ({ cell, capture: tokens.some((t) => t.cell === cell) })),
    onMove: (from, to) => {
      const id = tokens.find((t) => t.cell === from)?.id ?? '';
      const taken = tokens.find((t) => t.cell === to);
      void anim.run([{ t: 'move', token: id, to }, ...(taken ? [{ t: 'remove' as const, cell: to, token: taken.id, with: true, delay: 160 }] : [])]).then(() => {
        setTokens((ts) => ts.filter((t) => t.id !== taken?.id).map((t) => (t.id === id ? { ...t, cell: to } : t)));
        setLine('Lovely. Another?');
      });
    },
    why: (c) => (tokens.some((t) => t.cell === c) ? { line: 'The dark ones are not yours to move. These two are.', pulse: tokens.filter((t) => t.side === 1).map((t) => t.cell) } : null),
    say: setLine,
  });
  return (
    <Part id="select" title="Tap a piece, tap a square">
      <Board
        geometry={TAPS} tokens={tokens} marks={sel.marks} piece="checker" flip={s.flip} look={s.look} anim={anim} label="Practice board"
        onCell={sel.onCell} onDrag={sel.onDrag} onDragStart={sel.onDragStart} canDrag={(c) => tokens.some((t) => t.cell === c && t.side === 1)}
      />
      <p className="text-sm text-ink-2">{line}</p>
    </Part>
  );
}

const LAKE = squareGrid(13, 13, { on: 'points', stars: [42, 48, 84, 120, 126] });
function Lens({ s }: { s: Setup }): ReactElement {
  const [ghost, setGhost] = useState<CellId | null>(84);
  return (
    <Part id="loupe" title="Small cells: hold for the lens">
      <Board geometry={LAKE} loupe tokens={FIXTURES.find((f) => f.id === 'stones')?.tokens.slice(0, 40) ?? []} marks={ghost === null ? [] : [{ cell: ghost, kind: 'ghost', side: 0 }]} onCell={setGhost} flip={s.flip} look={s.look} label="Lake" />
    </Part>
  );
}

function Boxes({ s, still }: { s: Setup; still: boolean }): ReactElement {
  const [closed, setClosed] = useState(still);
  const [settled, setSettled] = useState(0);
  const [ghost, setGhost] = useState<string | null>('h:3:1');
  const edges = closed ? { ...TWO_BOXES.edges, [TWO_BOXES.line]: 0 as const } : TWO_BOXES.edges;
  const boxes = closed ? TWO_BOXES.boxes.map((b, i) => (TWO_BOXES.closes.includes(i) ? 0 : b)) : TWO_BOXES.boxes;
  return (
    <Part id="edges" title="Dots and boxes: one line, two boxes">
      <EdgeGrid
        rows={TWO_BOXES.rows} cols={TWO_BOXES.cols} edges={edges} boxes={boxes} last={closed ? [TWO_BOXES.line] : ['h:3:3']} ghost={ghost} ghostSide={1} look={s.look} speed={s.speed}
        names={['Pebble', 'Marlow']} onEdge={setGhost} onSettled={() => setSettled((n) => n + 1)}
      />
      <div className="flex items-center gap-3">
        <Button size="sm" onClick={() => setClosed(!closed)}>{closed ? 'Take it back' : 'Draw the line'}</Button>
        <span className="text-sm text-ink-2" data-settled={settled}>Settled {settled}, lined up {ghost ?? 'nothing'}</span>
      </div>
    </Part>
  );
}

const MORRIS: [number, number][] = [
  [50, 50], [350, 50], [650, 50], [650, 350], [650, 650], [350, 650], [50, 650], [50, 350], [150, 150], [350, 150], [550, 150], [550, 350], [550, 550], [350, 550], [150, 550], [150, 350],
  [250, 250], [350, 250], [450, 250], [450, 350], [450, 450], [350, 450], [250, 450], [250, 350],
];
const ring = (o: number): [number, number][] => Array.from({ length: 8 }, (_, i) => [o + i, o + ((i + 1) % 8)]);
const morris = graphBoard(MORRIS.map(([x, y]) => ({ x, y })), [...ring(0), ...ring(8), ...ring(16), ...[1, 3, 5, 7].flatMap((i): [number, number][] => [[i, i + 8], [i + 8, i + 16]])]);
const lap = graphBoard(
  Array.from({ length: 16 }, (_, i) => (i < 6 ? { x: 80 + i * 120, y: 80 } : i < 8 ? { x: 680, y: 80 + (i - 5) * 120 } : i < 14 ? { x: 680 - (i - 8) * 120, y: 440 } : { x: 80, y: 440 - (i - 13) * 120 })),
  Array.from({ length: 16 }, (_, i) => [i, (i + 1) % 16]), { kind: 'track', width: 760, height: 520 },
);
const hex = hexRhombus(9);
const points = pointsBoard();
const pile = (cell: CellId, side: 0 | 1, n: number): Token[] => Array.from({ length: n }, (_, i) => ({ id: `${cell}-${i}`, cell, side, kind: 'checker', stack: i }));

function Shape({ id, title, s, ...p }: { id: string; title: string; s: Setup } & Omit<BoardProps, 'look' | 'flip'>): ReactElement {
  return <Part id={id} title={title}><Board {...p} flip={s.flip} look={s.look} label={title} onCell={() => {}} /></Part>;
}

function Pieces({ s }: { s: Setup }): ReactElement {
  const g: Geometry = squareGrid(2, 10);
  const kinds = ['K', 'Q', 'R', 'B', 'N', 'P'] as const;
  return (
    <Part id="pieces" title="Pieces at 48, 33 and 25 px, in your own settings">
      {[48, 33, 25].map((size) => (
        <div key={size} className="flex flex-col gap-1">
          {(['dark', 'light'] as const).map((tone) => (
            <div key={tone} className="flex flex-wrap gap-0.5">
              <Disc size={size} tone={tone} /><Stone size={size} tone={tone} /><Checker size={size} tone={tone} /><Checker size={size} tone={tone} crowned />
              {kinds.map((kind) => <ChessPiece key={kind} kind={kind} size={size} tone={tone} />)}
            </div>
          ))}
        </div>
      ))}
      <Board geometry={g} look={s.look} label="Simple art" tokens={kinds.flatMap((kind, i): Token[] => [{ id: `${kind}0`, cell: at(g, 0, i), side: 0, kind }, { id: `${kind}1`, cell: at(g, 1, i), side: 1, kind }])} />
      <div className="flex items-center gap-2">{[0, 1, 3, 7, 12, 19].map((n) => <Pebbles key={n} count={n} size={48} seed={n} />)}</div>
      <PieceRow label="Captured by Marlow" pieces={[{ kind: 'P', side: 1, count: 2 }, { kind: 'R', side: 1, count: 1 }, { kind: 'Q', side: 0, count: 0 }]} />
    </Part>
  );
}

function Swatches(): ReactElement {
  return (
    <Part id="swatches" title="Pickers">
      {BOARD_LOOKS.map((l) => (
        <div key={l.key} className="flex items-center gap-3">
          <span className="w-14 text-sm font-bold">{l.label}</span>
          {l.options.map((o) => <span key={o.id} className="flex flex-col items-center gap-1 text-xs text-ink-2">{o.swatch()}{o.label}</span>)}
        </div>
      ))}
    </Part>
  );
}

function RackPart({ s }: { s: Setup }): ReactElement {
  const f = FIXTURES.find((x) => x.id === 'full-column') as Fixture;
  const anim = useBoardAnimator(s.speed);
  const [done, setDone] = useState(false);
  return (
    <Part id="rack" title="Behind a rack face, layer beside the board">
      <div className="relative" style={{ aspectRatio: '7 / 6' }} data-rack="">
        <Board geometry={f.geometry} tokens={done ? finalOf(f) : f.tokens} marks={done ? [21, 26, 31, 36].map((cell) => ({ cell, kind: 'win' as const })) : f.marks} look={s.look} label="Rack" onCell={() => {}} />
        {anim.layer}
        <svg viewBox="0 0 700 600" className="pointer-events-none absolute inset-0 text-surface-2" aria-hidden="true">
          <path fill="currentColor" fillRule="evenodd" d={`M0 0H700V600H0Z${f.geometry.cells.map((c) => `M${c.x - 40} ${c.y}a40 40 0 1 0 80 0a40 40 0 1 0 -80 0Z`).join('')}`} />
        </svg>
      </div>
      <Button size="sm" onClick={() => { setDone(false); anim.release(); requestAnimationFrame(() => void anim.run([f.anims?.[0] as never], { paw: DEMO_PAW }).then(() => setDone(true))); }}>Drop one</Button>
    </Part>
  );
}

const TALL: CSSProperties & Record<'--table-view-h', string> = { '--table-view-h': '320px' };

export function Gallery({ query }: { query: URLSearchParams }): ReactElement {
  const [theme, setTheme] = useState(query.get('board') ?? 'driftwood');
  const [style, setStyle] = useState(query.get('style') ?? 'seaglass');
  const [flip, setFlip] = useState(query.has('flip'));
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>('1');
  const reduced = useReducedMotion();
  const still = query.has('still');
  const s: Setup = { look: { theme, style }, flip, speed: speed === 'off' ? 'off' : (Number(speed) as 0.5 | 1 | 2) };
  const parts: Record<string, ReactElement> = {
    ...Object.fromEntries(FIXTURES.map((f) => [f.id, <Played key={f.id} f={f} s={s} still={still} />])),
    rack: <RackPart s={s} />,
    select: <Selecting s={s} />,
    edges: <Boxes s={s} still={still} />,
    pieces: <Pieces s={s} />,
    swatches: <Swatches />,
    loupe: <Lens s={s} />,
    'mark-pits': <Shape id="mark-pits" title="Marks on pits" s={s} geometry={pitBoard(6)} tokens={[4, 4, 0, 12, 1, 4, 22, 4, 4, 30, 2, 0, 4, 8].map((count, i): Token => ({ id: `pit${i}`, cell: i, side: 'neutral', count }))} marks={[{ cell: 0, kind: 'legal' }, { cell: 1, kind: 'selected' }, { cell: 3, kind: 'forced' }, { cell: 4, kind: 'last-from' }, { cell: 6, kind: 'last-to' }, { cell: 9, kind: 'threat' }, { cell: 12, kind: 'hint' }]} />,
    'mark-rack': <Shape id="mark-rack" title="Marks in a rack" s={s} geometry={FIXTURES[4]?.geometry as Geometry} tokens={Array.from({ length: 42 }, (_, i): Token => ({ id: `${i}`, cell: i, side: (i % 6 === 1 ? 0 : 1) as 0 | 1 })).filter((t) => t.cell % 6 === 1 || t.cell % 6 === 2 || t.cell % 6 === 4)} marks={(['last-from', 'last-to', 'selected', 'threat', 'forced', 'legal', 'capture', 'ghost', 'hint', 'win', 'hit', 'miss', 'win', 'win'] as const).flatMap((kind, i) => [0, 1, 2].map((k) => ({ cell: (i % 7) * 6 + (i < 7 ? 0 : 3) + k, kind, side: 0 as const })))} />,
    morris: <Shape id="morris" title="A graph" s={s} geometry={morris} tokens={[0, 3, 9, 12, 17].map((cell, i): Token => ({ id: `${cell}`, cell, side: (i % 2) as 0 | 1 }))} marks={[{ cell: 1, kind: 'legal' }, { cell: 12, kind: 'selected' }, { cell: 9, kind: 'last-to' }]} />,
    track: <Shape id="track" title="A track" s={s} geometry={lap} tokens={[0, 5, 9].map((cell, i): Token => ({ id: `${cell}`, cell, side: (i % 2) as 0 | 1 }))} marks={[{ cell: 7, kind: 'ghost', side: 1 }]} />,
    hex: <Shape id="hex" title="Hexagons" s={s} geometry={hex} loupe tokens={[30, 31, 40, 41, 49, 50, 22].map((cell, i): Token => ({ id: `${cell}`, cell, side: (i % 2) as 0 | 1 }))} marks={[{ cell: 50, kind: 'last-to' }, { cell: 58, kind: 'ghost', side: 1 }, { cell: 13, kind: 'legal' }]} strokes={[{ cells: [31, 41, 50], side: 1 }]} />,
    points: <Shape id="points" title="Points, bar and trays" s={s} geometry={points} tokens={[...pile(5, 0, 5), ...pile(7, 0, 3), ...pile(12, 0, 8), ...pile(23, 0, 2), ...pile(18, 1, 5), ...pile(16, 1, 3), ...pile(11, 1, 5), ...pile(24, 0, 1), ...pile(27, 1, 3)]} marks={[{ cell: 3, kind: 'legal' }, { cell: 18, kind: 'selected' }]} />,
    short: <Part id="short" title="In a view 320 px tall"><div style={TALL}><Board geometry={squareGrid(8, 8, { checkered: true, coords: true })} tokens={FIXTURES[1]?.tokens ?? []} look={s.look} flip={flip} label="Short board" /></div></Part>,
  };
  const only = query.get('part')?.split(',');
  return (
    <Screen
      title="Board Kit" subtitle="Everything on the driftwood table" back={false} tone="play"
      headerExtra={only ? undefined : (
        <div className="flex flex-col gap-2">
          <a className="text-sm font-bold underline" href="?bench=main">Shared board, for two phones</a>
          <SegmentedControl label="Board" size="sm" value={theme} onChange={setTheme} options={BOARD_THEMES.map((t) => ({ value: t.id, label: t.name }))} />
          <SegmentedControl label="Pieces" size="sm" value={style} onChange={setStyle} options={PIECE_STYLES.map((t) => ({ value: t.id, label: t.name }))} />
        </div>
      )}
    >
      <div className="flex flex-col gap-8 pb-10">
        {!only && (
          <div className="flex flex-col gap-3">
            <SegmentedControl label="Speed" size="sm" value={speed} onChange={setSpeed} options={SPEEDS} />
            <Switch label="Look from the other side" value={flip} onChange={setFlip} />
            <Switch label="Reduced motion" value={reduced} onChange={(on) => setPref(PREF.reducedMotion, on)} />
          </div>
        )}
        {Object.entries(parts).filter(([id]) => !only || only.includes(id)).map(([id, part]) => <div key={id}>{part}</div>)}
      </div>
    </Screen>
  );
}
