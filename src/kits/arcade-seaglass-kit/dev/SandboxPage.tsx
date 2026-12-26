import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Select, Stepper, Switch } from '@/core/ui';
import { CalmEffectsRow, setCalmEffects } from '@/kits/arcade-board-kit';
import {
  applyMove, botMove, createState, CurrentMarker, describeCell, deserializeState, freePlayLevel, generateLevel, legalMoves, MovesPill, objectiveLabel,
  ObjectiveBar, serializeState, SgSettingsRows, sgRng, starsFor, stateFromArt, SwapBoard, useSwapGame, VOYAGE_LEVELS,
  type BoardBeat, type LevelDef, type Move, type SgState,
} from '../index';

interface Hooks {
  packed(): string;
  play(move: Move): boolean;
  load(packed: string): void;
  /** Adopt a partner's move the way a shared document would deliver it. */
  receive(move: Move, packed: string): 'animated' | 'adopted';
  legal(): Move[];
  score(): number;
  animating(): boolean;
  /** Animation frames requested by the page since it loaded. */
  frames(): number;
  /** Script time of the recent frames in ms: the median and the slowest of twenty. */
  frameWork(): { median: number; p95: number; frames: number };
  beats(): string[];
}
declare global { interface Window { __sg?: Hooks; } }

let frames = 0;
const realRaf = window.requestAnimationFrame.bind(window);
let work: number[] = [];
window.requestAnimationFrame = (fn) => {
  frames++;
  return realRaf((now) => { const start = performance.now(); fn(now); work.push(performance.now() - start); if (work.length > 2000) work = work.slice(-1000); });
};

const ZOO = {
  tiles: [
    'a. b. c. d. e. f. M.',
    'b- d| a@ c- f@ e| A.',
    'ck a. fk b. ek d. bk',
    '1. 2. 3. d. c. 1. f.',
    'c. d. e. a. b. c. d.',
    'a. b. c. f. #. e. a.',
    'f. e. b. a. #. c. b.',
    'd. c. a. b. f. d. e.',
  ],
  floor: ['.......', '.......', 's......', '...s...', '.......', 'sss....', 'SSS....', 'SSSss.S'],
};
const zoo = (): SgState => stateFromArt(ZOO.tiles, {
  floor: ZOO.floor, movesLeft: 9,
  level: {
    glasses: 6, current: { row: 4, dir: 1, every: 4 },
    objectives: [{ kind: 'clear-sand' }, { kind: 'collect', glass: 2, count: 24 }, { kind: 'sink-anchors', count: 1 }, { kind: 'crack-barnacles', count: 4 }],
  },
});

function pickLevel(name: string): LevelDef {
  if (name === 'free') return freePlayLevel(7, 15);
  if (name === 'zoo') return zoo().level;
  const n = Math.max(1, Number(name) || 1);
  return VOYAGE_LEVELS[n - 1] ?? generateLevel(n - 1, n);
}

/** Boards that are a nuisance to reach by hand, for looking at. */
function staged(level: LevelDef, seed: number, at: string | null): SgState | undefined {
  const start = createState(level, seed);
  if (at === 'end') return { ...start, movesLeft: 3 };
  if (at === 'due') return { ...start, currentIn: 1 };
  if (at === 'last') return { ...start, movesLeft: 1 };
  if (at === 'win') return { ...start, level: { ...level, objectives: [{ kind: 'score', target: 30 }] }, progress: [0], movesLeft: 6 };
  return undefined;
}

export function Sandbox({ query }: { query: URLSearchParams }) {
  const [name, setName] = useState(query.get('level') ?? '10');
  const [seed, setSeed] = useState(Number(query.get('seed') ?? 7));
  useEffect(() => { if (query.has('calm')) setCalmEffects(query.get('calm') === '1'); }, [query]);
  return <Play key={`${name}|${seed}`} name={name} seed={seed} setName={setName} setSeed={setSeed} query={query} />;
}

function Play({ name, seed, setName, setSeed, query }: {
  name: string; seed: number; setName: (n: string) => void; setSeed: (n: number) => void; query: URLSearchParams;
}) {
  const level = useMemo(() => pickLevel(name), [name]);
  const initial = useMemo(() => (name === 'zoo' ? zoo() : staged(level, seed, query.get('at'))), [name, level, seed, query]);
  const game = useSwapGame(level, seed, { initial });
  const [tint, setTint] = useState(query.get('tint') === '1');
  const [auto, setAuto] = useState(false);
  const [note, setNote] = useState('');
  const beats = useRef<BoardBeat[]>([]);
  const { state, hud, play, load } = game;

  const live = useRef(game);
  useEffect(() => { live.current = game; });
  useEffect(() => {
    window.__sg = {
      packed: () => serializeState(live.current.state),
      play: (move) => live.current.play(move).valid,
      load: (packed) => live.current.load(packed),
      receive: (move, packed) => {
        const r = applyMove(live.current.state, move);
        if (r.tally.valid && serializeState(r.state) === packed) { live.current.load(r.state, r.steps); return 'animated'; }
        live.current.load(packed);
        return 'adopted';
      },
      legal: () => legalMoves(live.current.state),
      score: () => live.current.state.score,
      animating: () => live.current.animating,
      frames: () => frames,
      frameWork: () => {
        const sorted = [...work].sort((x, y) => x - y);
        work = [];
        const at = (q: number): number => sorted[Math.floor(q * (sorted.length - 1))] ?? 0;
        return { median: at(0.5), p95: at(0.95), frames: sorted.length };
      },
      beats: () => beats.current,
    };
    return () => { delete window.__sg; };
  }, []);

  const rng = useRef(sgRng(seed));
  const bot = useCallback(() => {
    const now = live.current.state;
    if (now.status === 'playing') play(botMove(now, rng.current, 0.8));
  }, [play]);
  useEffect(() => { if (auto && !game.animating) { const t = setTimeout(bot, 250); return () => clearTimeout(t); } }, [auto, game.animating, bot, state]);

  const options = [
    { value: 'free', label: 'Score run, 15 swaps' }, { value: 'zoo', label: 'Every piece' },
    ...Array.from({ length: 120 }, (_, i) => ({ value: String(i + 1), label: `Level ${i + 1}` })),
  ];
  const bare = query.get('bare') === '1';
  return (
    <div className="mx-auto flex max-w-[480px] flex-col gap-3 pb-8">
      <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
        <ObjectiveBar state={hud} />
        <MovesPill movesLeft={hud.movesLeft} />
      </div>
      {/* A line of its own: a HUD that wraps while the board plays would move the board under the finger. */}
      <div className="flex px-3 empty:hidden">
        {level.current && <CurrentMarker spec={level.current} movesUntil={hud.currentIn} />}
      </div>
      <SwapBoard
        {...game.boardProps}
        hintAfterMs={query.has('hint') ? Number(query.get('hint')) : 7000}
        tintFor={tint ? (g) => (g < 2 ? 'mine' : g < 4 ? 'theirs' : null) : undefined}
        onBeat={(beat) => { beats.current.push(beat); setNote(beat); }}
      />
      <p className="px-3 text-ink-2" data-testid="sg-status">
        {hud.status} · <span className="tabular-nums">{hud.score.toLocaleString('en-US')}</span> points · {starsFor(level, hud.score)} of 3 stars
        {note && ` · last beat: ${note}`}
      </p>
      {!bare && (
        <div className="flex flex-col gap-3 px-3">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={bot}>Bot plays</Button>
            <Button size="sm" variant="secondary" onClick={() => setAuto((on) => !on)}>{auto ? 'Stop' : 'Bot keeps playing'}</Button>
            <Button size="sm" variant="secondary" onClick={() => game.restart()}>Restart</Button>
          </div>
          <Select label="Level" value={name} options={options} onChange={setName} />
          <Stepper label="Seed" value={seed} min={0} max={9999} onChange={setSeed} />
          <Switch label="Ownership rims" value={tint} onChange={setTint} />
          <CalmEffectsRow />
          <SgSettingsRows />
          <p className="text-sm text-ink-2">{level.objectives.map(objectiveLabel).join(' · ') || 'Score run'}. {describeCell(state, 0)}</p>
          <code className="block break-all text-xs text-ink-2">{serializeState(state)}</code>
          <Button size="sm" variant="ghost" onClick={() => load(deserializeState(serializeState(state)))}>Pack and unpack</Button>
        </div>
      )}
    </div>
  );
}
