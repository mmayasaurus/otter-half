// Developer art sheet for arcade-board-kit (see components/BoardKitGallery.tsx). Reached from dev/demo.html;
// never part of a player's screen.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { rng } from '@/core/gamekit';
import { makeBag } from './bag';
import type { BoardKitGalleryProps } from './components/BoardKitGallery';
import { CalmEffectsRow } from './components/CalmEffectsRow';
import { PackedBoardPreview, type PreviewSwatch } from './components/PackedBoardPreview';
import { useScorePops } from './components/ScorePop';
import { SeaTokenIcon } from './components/SeaTokenIcon';
import { ShapeIcon } from './components/ShapeIcon';
import { drawPlankCell, drawSandCell } from './drawCells';
import { BOT_OTTER_COLORS, drawArcadeOtter, otterColors, type OtterColors, type OtterPose } from './drawOtter';
import { drawBoardFrame, drawWater } from './drawScene';
import { drawToken, type TokenStyle } from './drawTokens';
import { useCalmEffects, isCalmEffects, otterFrame, playChainPop, shakeOffset, shakeSpec } from './juice';
import { cellCenter, cellRect, fitBoard } from './layout';
import { packCells } from './pack';
import { PLANK_TONES, SEA_TOKEN_ORDER, tokenLabel, tokenSet } from './palette';
import { DRIFTWOOD_SHAPES, SHAPE_SETS, shapeCellsAt, shapeAt } from './shapes';
import { boardTheme, spriteCacheSize, spritesPainted } from './sprites';

const POSES: readonly OtterPose[] = ['float', 'sleep', 'bat', 'swim', 'dive', 'leap', 'aim', 'cheer', 'ouch'];
const STAND_INS: readonly OtterColors[] = [
  { body: '#8A5A3C', belly: '#F0D9B5', accent: '#E4573D' },
  { body: '#4B3A33', belly: '#CDB8A2', accent: '#2FA7A0' },
];

/**
 * A canvas that redraws when the theme or `version` changes, or every frame while it is on screen when `animate`
 * is set. `version` must name whatever else the picture depends on: the couple arrive after the first paint.
 */
function Sheet({ w, h, draw, animate = false, version = '', label, id }: {
  w: number; h: number; draw: (ctx: CanvasRenderingContext2D, timeMs: number) => void;
  animate?: boolean; version?: string; label: string; id?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  latest.current = draw;
  const wanted = useRef(version);
  wanted.current = version;
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    let raf = 0;
    let shown = '';
    let visible = true;
    const watcher = new IntersectionObserver((entries) => { visible = entries.at(-1)?.isIntersecting ?? true; });
    watcher.observe(canvas);
    const paint = (time: number) => {
      const key = `${boardTheme()}|${wanted.current}`;
      if ((animate && visible) || key !== shown) {
        shown = key;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        latest.current(ctx, time);
      }
      raf = requestAnimationFrame(paint);
    };
    raf = requestAnimationFrame(paint);
    return () => {
      cancelAnimationFrame(raf);
      watcher.disconnect();
    };
  }, [w, h, animate]);
  return <canvas ref={ref} id={id} role="img" aria-label={label} style={{ width: w, maxWidth: '100%', height: 'auto', display: 'block' }} />;
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-card bg-surface p-3 shadow-card">
      <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

const WELL = { cols: 8, rows: 14 };
const DECK = { cols: 7, rows: 9 };
const PLANK_PALETTE: readonly PreviewSwatch[] = [
  null, { plank: 'pale' }, { plank: 'honey' }, { plank: 'russet' }, { plank: 'drift' }, { plank: 'moss' }, { plank: 'tar' }, { plank: 'pearl' },
];

/** A fixed board that uses no randomness: rows 8 to 13 filled in a repeating pattern with a few gaps. */
function testWell(): number[] {
  return Array.from({ length: WELL.cols * WELL.rows }, (_, i) => {
    const row = Math.floor(i / WELL.cols);
    return row < 8 || (i * 7 + row) % 11 === 0 ? 0 : ((i * 5 + row * 3) % 7) + 1;
  });
}

function ShakeProbe() {
  const [text, setText] = useState('not tried yet');
  const box = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const run = () => {
    const spec = shakeSpec('medium');
    if (!spec) {
      setText('calm \u2014 no shake');
      return;
    }
    setText(`medium: ${spec.ms} ms / ${spec.px} px`);
    let start = -1;
    const tick = (time: number) => {
      if (start < 0) start = time;
      const { dx, dy } = shakeOffset(spec, time - start);
      if (box.current) box.current.style.transform = `translate(${dx}px, ${dy}px)`;
      if (time - start < spec.ms) raf.current = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(tick);
  };
  return (
    <div className="flex items-center gap-3">
      <button type="button" className="min-h-11 rounded-pill bg-primary px-4 font-bold text-primary-ink" onClick={run}>Shake</button>
      <div ref={box} data-testid="shake-probe" className="text-sm text-ink-2">{text}</div>
    </div>
  );
}

function PopProbe() {
  const { pop, layer } = useScorePops();
  const step = useRef(0);
  const run = () => {
    playChainPop(step.current);
    pop(60 + (step.current % 4) * 62, 62, 40 * (step.current + 1), step.current);
    step.current = (step.current + 1) % 12;
  };
  return (
    <div className="relative h-32 overflow-hidden rounded-card bg-surface-2" data-testid="pop-field">
      {layer}
      <button type="button" className="absolute bottom-2 left-2 min-h-11 rounded-pill bg-primary px-4 font-bold text-primary-ink" onClick={run}>Chain pop</button>
    </div>
  );
}

function CacheProbe() {
  const [{ count, painted }, setNumbers] = useState({ count: 0, painted: 0 });
  useEffect(() => {
    const timer = setInterval(() => setNumbers({ count: spriteCacheSize(), painted: spritesPainted() }), 500);
    return () => clearInterval(timer);
  }, []);
  return <p className="text-sm text-ink-2">Sprites cached: <span data-testid="sprite-count">{count}</span> of 200, painted so far: <span data-testid="sprites-painted">{painted}</span></p>;
}

export default function Gallery({ seed = '20261225', members }: BoardKitGalleryProps) {
  const calm = useCalmEffects();
  const crew = useMemo<OtterColors[]>(() => {
    const real = (members ?? []).map(otterColors);
    return real.length > 0 ? real : [...STAND_INS];
  }, [members]);
  const draws = useMemo(() => {
    const bag = makeBag(SHAPE_SETS.stacker, rng(seed).fork('pieces'));
    return Array.from({ length: 30 }, () => bag.next());
  }, [seed]);
  const well = useMemo(testWell, []);
  const packed = useMemo(() => packCells(well, 4), [well]);
  const pile = useMemo(() => {
    const bag = makeBag(SHAPE_SETS.stacker, rng(seed).fork('pieces'), { skip: 4 });
    const left = new Set(bag.remaining());
    return SHAPE_SETS.stacker.map((id) => ({ id, left: left.has(id) }));
  }, [seed]);
  const everyone = [...crew, BOT_OTTER_COLORS];
  const crewKey = crew.map((c) => `${c.body}/${c.belly ?? '-'}/${c.accent}`).join(' ');

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3 bg-bg p-3 text-ink" data-testid="board-kit-gallery" data-calm={calm ? 'yes' : 'no'}>
      <h1 className="font-display text-2xl font-bold">Board and Sea Art Kit</h1>

      <Block title="Sea tokens">
        {(['glass', 'bubble', 'flat'] as TokenStyle[]).map((style) => (
          <div key={style}>
            <p className="text-sm text-ink-2">{style}: 48, 32 and 20 px</p>
            <Sheet w={330} h={168} label={`Tokens, ${style}`} draw={(ctx) => {
              SEA_TOKEN_ORDER.forEach((id, i) => {
                drawToken(ctx, id, (i % 5) * 66 + 4, Math.floor(i / 5) * 52, 48, { style });
                drawToken(ctx, id, i * 33, 106, 32, { style });
                drawToken(ctx, id, i * 33 + 6, 144, 20, { style });
              });
            }} />
          </div>
        ))}
        <p className="text-sm text-ink-2">SVG icons with labels</p>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          {SEA_TOKEN_ORDER.map((id, i) => (
            <span key={id} className="flex items-center gap-2 text-sm">
              <SeaTokenIcon id={id} size={28} style={(['glass', 'bubble', 'flat'] as const)[i % 3]} />
              {tokenLabel(id)}
            </span>
          ))}
        </div>
      </Block>

      <Block title="Planks">
        <Sheet w={330} h={196} label="Plank tones: dry, wet, ghost, wet ghost" draw={(ctx) => {
          PLANK_TONES.forEach((tone, i) => {
            const x = 4 + i * 46;
            drawPlankCell(ctx, x, 0, 44, tone);
            drawPlankCell(ctx, x, 48, 44, tone, { wet: true });
            drawPlankCell(ctx, x, 96, 44, tone, { ghost: true });
            drawPlankCell(ctx, x, 144, 24, tone);
            drawPlankCell(ctx, x + 24, 144, 16, tone);
            drawPlankCell(ctx, x, 170, 24, tone, { ghost: true, wet: true });
          });
        }} />
        <p className="text-sm text-ink-2">Landing ghosts on the sand, deck and water wells</p>
        <Sheet w={330} h={198} label="Ghost planks of every tone on every well" draw={(ctx) => {
          (['sand', 'deck', 'water'] as const).forEach((well, row) => {
            const layout = fitBoard({ cols: PLANK_TONES.length, rows: 1 }, { w: 330, h: 66 }, { pad: 11 });
            layout.y += row * 66;
            drawBoardFrame(ctx, layout, { well });
            PLANK_TONES.forEach((tone, col) => {
              const r = cellRect(layout, col, 0);
              drawPlankCell(ctx, r.x, r.y, r.w, tone, { ghost: true });
            });
          });
        }} />
      </Block>

      <Block title="Sand">
        <Sheet w={330} h={100} label="Sand cells" draw={(ctx) => {
          for (let v = 0; v < 4; v++) drawSandCell(ctx, v * 47, 0, 46, 'covered', { variant: v as 0 | 1 | 2 | 3 });
          drawSandCell(ctx, 188, 0, 46, 'open');
          drawSandCell(ctx, 235, 0, 46, 'marked', { mark: 'flag' });
          drawSandCell(ctx, 0, 52, 46, 'marked', { mark: 'cross' });
          drawSandCell(ctx, 47, 52, 46, 'marked', { mark: 'dot' });
          (['covered', 'open', 'marked'] as const).forEach((s, i) => drawSandCell(ctx, 120 + i * 27, 62, 26, s));
          (['cross', 'dot'] as const).forEach((mark, i) => drawSandCell(ctx, 201 + i * 27, 62, 26, 'marked', { mark }));
        }} />
      </Block>

      <Block title="Otters">
        <Sheet w={330} h={everyone.length * 74 * 3 + 6} version={crewKey} label="Otter poses at 72 px" draw={(ctx) => {
          everyone.forEach((colors, m) => POSES.forEach((pose, i) => {
            const y = m * 222 + Math.floor(i / 3) * 74;
            const x = (i % 3) * 110;
            ctx.fillStyle = boardTheme() === 'day' ? '#6FC3CF' : '#1E5C6B';
            ctx.beginPath();
            ctx.roundRect(x, y, 106, 70, 10);
            ctx.fill();
            drawArcadeOtter(ctx, x + 36, y + 35, 68, pose, colors);
            drawArcadeOtter(ctx, x + 86, y + 20, 32, pose, colors, { frame: 1 });
            drawArcadeOtter(ctx, x + 86, y + 52, 32, pose, colors, { flip: true });
          }));
        }} />
        <p className="text-sm text-ink-2">In motion, 48 px and up</p>
        <Sheet w={330} h={150} animate id="water-band" label="Otters in moving water" draw={(ctx, time) => {
          drawWater(ctx, { x: 0, y: 30, w: 330, h: 120 }, time);
          const breath = (1 - Math.cos((time / 8000) * Math.PI * 2)) / 2;
          drawArcadeOtter(ctx, 50, 78, 72, 'float', everyone[0]!, { breath: isCalmEffects() ? 0 : breath });
          drawArcadeOtter(ctx, 120, 82, 48, 'swim', everyone[1] ?? everyone[0]!, { frame: otterFrame(time) });
          drawArcadeOtter(ctx, 180, 80, 48, 'leap', everyone[0]!, { rotation: 0.2 });
          drawArcadeOtter(ctx, 235, 82, 64, 'cheer', everyone[1] ?? everyone[0]!, { frame: otterFrame(time) });
          drawArcadeOtter(ctx, 295, 82, 48, 'swim', everyone[0]!, { flip: true, frame: otterFrame(time) });
        }} />
      </Block>

      <Block title="A well in play">
        <Sheet w={330} h={470} animate id="play-well" label="An 8 by 14 well with a ghost and a tide" draw={(ctx, time) => {
          const layout = fitBoard(WELL, { w: 330, h: 470 }, { pad: 12 });
          drawBoardFrame(ctx, layout, { well: 'sand' });
          const tide = 11;
          const top = cellRect(layout, 0, tide);
          drawWater(ctx, { x: top.x, y: top.y, w: layout.w, h: layout.cell * (WELL.rows - tide) }, time, { alpha: 0.85 });
          well.forEach((v, i) => {
            if (v === 0) return;
            const r = cellRect(layout, i % WELL.cols, Math.floor(i / WELL.cols));
            drawPlankCell(ctx, r.x, r.y, r.w, PLANK_TONES[v - 1]!, { wet: Math.floor(i / WELL.cols) >= tide });
          });
          for (const [row, ghost] of [[1, false], [6, true]] as const) {
            for (const i of shapeCellsAt(WELL, shapeAt('tee'), 3, row)) {
              const r = cellRect(layout, i % WELL.cols, Math.floor(i / WELL.cols));
              drawPlankCell(ctx, r.x, r.y, r.w, 'honey', { ghost });
            }
          }
        }} />
        <Sheet w={330} h={330} animate id="glass-board" label="A 7 by 8 glass board" draw={(ctx) => {
          const layout = fitBoard({ cols: 7, rows: 8 }, { w: 330, h: 330 }, { pad: 12 });
          drawBoardFrame(ctx, layout, { well: 'water' });
          const glasses = tokenSet(6);
          for (let i = 0; i < 56; i++) {
            const r = cellRect(layout, i % 7, Math.floor(i / 7));
            drawToken(ctx, glasses[(i * 5 + Math.floor(i / 7) * 3) % 6]!, r.x, r.y, r.w);
          }
        }} />
        <Sheet w={330} h={220} label="A hex reef" draw={(ctx) => {
          const layout = fitBoard({ cols: 9, rows: 6 }, { w: 330, h: 220 }, { hex: true, pad: 12 });
          drawBoardFrame(ctx, layout, { well: 'deck' });
          for (let i = 0; i < 54; i++) {
            const row = Math.floor(i / 9);
            if ((i * 5) % 9 === 0 && row > 3) continue;
            const c = cellCenter(layout, i % 9, row);
            drawToken(ctx, SEA_TOKEN_ORDER[(i * 3 + row * 4) % 10]!, c.x - layout.cell / 2, c.y - layout.cell / 2, layout.cell, { style: 'bubble' });
          }
        }} />
      </Block>

      <Block title="Driftwood shapes">
        <div className="flex flex-wrap items-end gap-3">
          {SHAPE_SETS.all.map((id) => (
            <span key={id} className="flex flex-col items-center gap-1 text-xs text-ink-2">
              <ShapeIcon shape={DRIFTWOOD_SHAPES[id]} />
              {DRIFTWOOD_SHAPES[id].name}
            </span>
          ))}
        </div>
        <p className="text-sm text-ink-2">The visible pile after four draws</p>
        <div className="flex flex-wrap items-center gap-3">
          {pile.map(({ id, left }) => <ShapeIcon key={id} shape={DRIFTWOOD_SHAPES[id]} dim={!left} />)}
        </div>
      </Block>

      <Block title="Packed previews">
        <div className="flex flex-wrap items-start gap-3">
          <PackedBoardPreview packed={packed} bits={4} size={WELL} palette={PLANK_PALETTE} label="The test well" />
          <PackedBoardPreview packed={packCells(Array.from({ length: 63 }, (_, i) => (i * 5) % 8), 3)} bits={3} size={DECK} palette={PLANK_PALETTE} width={70} label="A 7 by 9 deck" />
          <PackedBoardPreview packed="not a board" bits={3} size={DECK} palette={PLANK_PALETTE} width={70} label="A board that cannot be read" />
        </div>
      </Block>

      <Block title="Probes">
        <CalmEffectsRow />
        <ShakeProbe />
        <PopProbe />
        <CacheProbe />
        <p className="text-xs text-ink-2">Seed <span data-testid="seed">{String(seed)}</span></p>
        <p className="break-words text-xs text-ink-2" data-testid="bag-probe">{draws.join(' ')}</p>
        <p className="break-all text-xs text-ink-2" data-testid="pack-probe">{packed}</p>
        <Sheet w={330} h={80} id="crew" version={crewKey} label="This raft's otters" draw={(ctx) => {
          crew.forEach((colors, i) => drawArcadeOtter(ctx, 50 + i * 90, 40, 76, 'cheer', colors));
        }} />
        <p className="break-words text-xs text-ink-2" data-testid="crew-probe">{crewKey}</p>
      </Block>
    </div>
  );
}
