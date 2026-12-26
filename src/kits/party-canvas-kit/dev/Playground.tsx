// Canvas Kit playground: every surface of the kit on one page. Works without a session, except "Live" and "Saved",
// which need two signed-in phones (e2e.play.mjs opens them that way).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { now, useSession } from '@/core/sdk';
import { Button, Screen, SegmentedControl, Select } from '@/core/ui';
import {
  CONSTRAINT_PRESETS, defaultAlt, deleteDrawing, DrawingReplay, DrawingThumb, drawingToPng, DrawPad, DrawSettings, emptyDrawing,
  encodeDrawing, inkShard, isBlank, LiveCanvas, previewOf, renderDrawing, saveDrawing, useLiveInk, useStoredDrawingState,
} from '../index';
import type { DrawConstraints, Drawing } from '../index';
import { fixtureHeavy, fixtureLine, fixtureMinuteDoodle, fixtureOtter, fixtureScribble, fixtureSpiral } from '../fixtures';

let params = new URLSearchParams(location.search);
const VIEWS = ['pad', 'rules', 'replay', 'thumbs', 'live', 'saved', 'probe'] as const;
type View = (typeof VIEWS)[number];

/** Results the scenario reads back. */
interface Bench {
  drawing?: Drawing;
  limits: string[];
  ends: number[];
  mountedAt?: number;
  saves: { chunks: number; chars: number; ms: number }[];
  png?: { type: string; width: number; height: number; erased: number[]; inked: number[] };
  /** redraw: median and best of 15; loopMs: a fixed 20-million-step loop, to judge how busy the machine is */
  probe?: { sampleMs: number; redrawMs: number; bestMs: number; loopMs: number };
}
declare global {
  interface Window {
    __canvasKit: Bench;
    /** show another view, e.g. __canvasKitGo('view=replay&speed=4'), without loading the page again */
    __canvasKitGo: (query: string) => void;
  }
}
const bench: Bench = { limits: [], ends: [], saves: [] };
window.__canvasKit = bench;

export function Playground() {
  const [visit, setVisit] = useState(0);
  useEffect(() => {
    window.__canvasKitGo = (query) => {
      history.replaceState(null, '', `?${query}`);
      params = new URLSearchParams(query);
      Object.assign(bench, { limits: [], ends: [], saves: [], drawing: undefined, png: undefined, probe: undefined });
      setVisit((n) => n + 1);
    };
  }, []);
  return <Views key={visit} />;
}

function Views() {
  const [view, setView] = useState<View>(() => (VIEWS.find((v) => v === params.get('view')) ?? 'pad'));
  return (
    <Screen title="Canvas Kit" subtitle="Playground">
      <div className="flex flex-col gap-5 pb-24">
        <Select label="Show" value={view} onChange={(v) => setView(v as View)} options={VIEWS.map((v) => ({ value: v, label: v }))} />
        {view === 'pad' && <PadView />}
        {view === 'rules' && <RulesView />}
        {view === 'replay' && <ReplayView />}
        {view === 'thumbs' && <ThumbsView />}
        {view === 'live' && <LiveView />}
        {view === 'saved' && <SavedView />}
        {view === 'probe' && <ProbeView />}
        <div className="h-[60dvh]" aria-hidden="true" />
      </div>
    </Screen>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p className="text-sm text-ink-2">{children}</p>;

function PadView() {
  const aspect = params.get('aspect') === '0.8' ? 0.8 : 1;
  const [d, setD] = useState<Drawing>(() => (params.has('sample') ? fixtureOtter(aspect) : emptyDrawing(aspect)));
  const [kind, setKind] = useState<'full' | 'minimal' | 'none'>(params.get('toolbar') === 'minimal' ? 'minimal' : 'full');
  const [readOnly, setReadOnly] = useState(false);
  bench.drawing = d;
  return (
    <>
      <DrawPad value={d} onChange={setD} toolbar={kind} aspect={aspect} readOnly={readOnly} />
      <Note>{defaultAlt(d)} {encodeDrawing(d).length} characters.</Note>
      <SegmentedControl label="Toolbar" value={kind} onChange={setKind} options={['full', 'minimal', 'none'] as const} />
      <DrawSettings />
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => setD(emptyDrawing(aspect))}>New page</Button>
        <Button variant="secondary" onClick={() => setD(fixtureOtter(aspect))}>Sample</Button>
        <Button variant="secondary" onClick={() => setReadOnly(!readOnly)}>{readOnly ? 'Unlock' : 'Lock'}</Button>
      </div>
    </>
  );
}

function RulesView() {
  const [id, setId] = useState(params.get('rule') ?? 'eight-lines');
  const preset = CONSTRAINT_PRESETS.find((p) => p.id === id);
  const constraints: DrawConstraints = preset?.constraints ?? { maxStrokes: 5, maxMs: 40_000, inkBudget: 4000 };
  const [d, setD] = useState<Drawing>(() => emptyDrawing());
  bench.drawing = d;
  return (
    <>
      <Select
        label="Rule" value={id} onChange={(v) => { setId(v); setD(emptyDrawing()); }}
        options={[...CONSTRAINT_PRESETS.map((p) => ({ value: p.id, label: p.title })), { value: 'everything', label: 'Lines, time and ink' }]}
      />
      <DrawPad key={id} value={d} onChange={setD} constraints={constraints} onLimit={(l) => bench.limits.push(l)} />
      <Note>{preset?.blurb}</Note>
    </>
  );
}

/** Two strokes on a timeline of exactly 3,000 ms: the first runs 0..1000, the second 1500..3000. */
const THREE_SECONDS: Drawing = {
  v: 1, aspect: 1, ms: 3000,
  strokes: [
    { color: 1, width: 2, t: 0, pts: [120, 250, 0, 500, 250, 500, 900, 250, 500] },
    { color: 4, width: 2, t: 1500, pts: [120, 750, 0, 500, 750, 750, 900, 750, 750] },
  ],
};

function ReplayView() {
  const which = params.get('d') ?? 'otter';
  const speed = Number(params.get('speed') ?? 1) as 1 | 2 | 4;
  const drawing = useMemo(
    () => (which === 'three' ? THREE_SECONDS : which === 'blank' ? emptyDrawing() : which === 'minute' ? fixtureMinuteDoodle() : fixtureOtter()),
    [which],
  );
  const mounted = useRef(0);
  // the replay starts its clock in the same commit; a passive effect would run some frames later on a busy machine
  useLayoutEffect(() => {
    mounted.current = performance.now();
    bench.mountedAt = mounted.current;
  }, []);
  return (
    <>
      <DrawingReplay
        drawing={drawing} alt={defaultAlt(drawing, 'Sam')} speed={speed} scrub={params.get('scrub') !== '0'}
        skippable={params.has('skip')} onEnd={() => bench.ends.push(performance.now() - mounted.current)}
      />
      <Note>{defaultAlt(drawing, 'Sam')}</Note>
    </>
  );
}

function ThumbsView() {
  const [png, setPng] = useState('');
  const collage = useRef<HTMLCanvasElement>(null);
  const all = useMemo(() => [fixtureOtter(), fixtureMinuteDoodle(), fixtureSpiral(), fixtureLine(), fixtureScribble(3, 14, 60, 0.8)], []);
  useEffect(() => {
    let url = '';
    void (async () => {
      const wide: Drawing = {
        v: 1, aspect: 0.8, ms: 0,
        strokes: [
          { color: 1, width: 2, t: 0, pts: [100, 500, 0, 900, 500, 0] },
          { color: 0, width: 2, erase: true, t: 1, pts: [500, 300, 0, 500, 700, 0] },
        ],
      };
      const blob = await drawingToPng(wide, 512);
      const bitmap = await createImageBitmap(blob);
      const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
      c.drawImage(bitmap, 0, 0);
      const at = (x: number, y: number): number[] => [...c.getImageData(x, y, 1, 1).data];
      bench.png = { type: blob.type, width: bitmap.width, height: bitmap.height, erased: at(250, 312), inked: at(128, 312) };
      url = URL.createObjectURL(await drawingToPng(all[0], 512));
      setPng(url);
    })();
    const ctx = collage.current?.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#d3e9de';
      ctx.fillRect(0, 0, 640, 240);
      renderDrawing(ctx, all[0], { x: 20, y: 20, width: 200 });
      renderDrawing(ctx, all[1], { x: 230, y: 20, width: 200 }, { paper: 'dark' });
      renderDrawing(ctx, all[2], { x: 440, y: 20, width: 180 }, { paper: 'transparent' });
    }
    return () => URL.revokeObjectURL(url);
  }, [all]);
  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        {all.map((d, i) => <DrawingThumb key={i} drawing={d} size={96} alt={defaultAlt(d)} />)}
        {all.map((d, i) => <DrawingThumb key={`p${i}`} drawing={previewOf(d)} size={64} />)}
        <DrawingThumb drawing="not-a-drawing" size={96} alt="A drawing that cannot be read" />
        <DrawingThumb drawing={emptyDrawing()} size={48} />
      </div>
      <Note>A collage of three, and a PNG:</Note>
      <canvas ref={collage} width={640} height={240} className="w-full rounded-card" />
      {png && <img src={png} alt="The otter as a PNG" className="w-40 rounded-card" />}
    </>
  );
}

function LiveView() {
  const role = params.get('role') === 'watch' ? 'watch' : 'draw';
  const [channel, setChannel] = useState(params.get('ch') ?? 'party-canvas-kit.demo');
  const ink = useLiveInk(channel, role);
  const [d, setD] = useState<Drawing>(() => emptyDrawing());
  bench.drawing = role === 'draw' ? d : ink.snapshot();
  return (
    <>
      {role === 'draw' ? <DrawPad value={d} onChange={setD} ink={ink} /> : <LiveCanvas ink={ink} />}
      <p className="text-sm text-ink-2" data-testid="ink" data-connected={ink.connected} data-active={ink.active} data-count={ink.strokeCount}>
        {role}: {ink.strokeCount} strokes{ink.active ? ', one in progress' : ''}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => ink.clear()}>Clear ink</Button>
        <Button variant="secondary" onClick={() => setChannel(`party-canvas-kit.demo-${channel.length}`)}>Next channel</Button>
      </div>
    </>
  );
}

function SavedView() {
  const { me, partner } = useSession();
  const [d, setD] = useState<Drawing>(() => emptyDrawing());
  const coll = useMemo(() => inkShard('party-canvas-kit.demo', now()), []);
  const save = async (id: string, what: Drawing, sealed?: string): Promise<void> => {
    const t = performance.now();
    const info = await saveDrawing(coll, id, what, sealed ? { sealed } : undefined);
    bench.saves.push({ chunks: info.chunks, chars: info.chars, ms: performance.now() - t });
  };
  if (!me) return <Note>Sign in to see this one.</Note>;
  return (
    <>
      <DrawPad value={d} onChange={setD} toolbar="minimal" className="[--pad-max-h:220px]" />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={isBlank(d)} onClick={() => void save('one', d)}>Save one</Button>
        <Button variant="secondary" disabled={isBlank(d)} onClick={() => void save('two', d)}>Save two</Button>
        <Button variant="secondary" onClick={() => void save('big', fixtureHeavy())}>Save big</Button>
        <Button variant="secondary" onClick={() => void save('big', fixtureLine())}>Shrink big</Button>
        <Button variant="secondary" onClick={() => void deleteDrawing(coll, 'big')}>Delete big</Button>
        <Button variant="secondary" disabled={isBlank(d)} onClick={() => void save(`duo.${me.id}`, d, 'duo')}>Save sealed</Button>
      </div>
      {['one', 'two', 'big'].map((id) => <Stored key={id} name={id} coll={coll} id={id} />)}
      <Stored name="mine" coll={coll} id={`duo.${me.id}`} />
      <Stored name="theirs" coll={coll} id={partner ? `duo.${partner.id}` : null} />
    </>
  );
}

function Stored({ name, coll, id }: { name: string; coll: string; id: string | null }) {
  const { status, drawing } = useStoredDrawingState(coll, id);
  return (
    <div data-testid={`stored-${name}`} data-status={status} data-strokes={drawing?.strokes.length} data-ms={drawing?.ms} className="flex flex-col gap-1">
      <Note>{name}: {status}</Note>
      {drawing && <DrawingReplay drawing={drawing} alt={defaultAlt(drawing)} speed={4} className="[--pad-max-h:160px]" />}
    </div>
  );
}

/** Handler time per pointer sample, and the time of a full redraw. */
function ProbeView() {
  const [d, setD] = useState<Drawing>(() => emptyDrawing());
  const [result, setResult] = useState<Bench['probe']>();
  const box = useRef<HTMLDivElement>(null);
  const run = async (): Promise<void> => {
    const el = box.current?.querySelector<HTMLElement>('[data-canvas-kit="sheet"]');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const fire = (type: string, i: number): void => {
      const a = (i / 2000) * Math.PI * 22;
      const reach = (0.05 + 0.4 * (i / 2000)) * r.width;
      el.dispatchEvent(new PointerEvent(type, {
        pointerId: 77, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true,
        clientX: r.left + r.width / 2 + Math.cos(a) * reach, clientY: r.top + r.height / 2 + Math.sin(a) * reach,
      }));
    };
    fire('pointerdown', 0);
    const t = performance.now();
    for (let i = 1; i < 2000; i++) fire('pointermove', i);
    const sampleMs = (performance.now() - t) / 1999;
    fire('pointerup', 2000);
    const heavy = fixtureHeavy();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 716;
    const ctx = canvas.getContext('2d')!;
    renderDrawing(ctx, heavy, { x: 0, y: 0, width: 716 });
    ctx.getImageData(0, 0, 1, 1);
    const pause = (): Promise<void> => new Promise((done) => setTimeout(done, 30));
    const redraws: number[] = [];
    const loops: number[] = [];
    for (let k = 0; k < 15; k++) {
      await pause();
      const t0 = performance.now();
      renderDrawing(ctx, heavy, { x: 0, y: 0, width: 716 });
      redraws.push(performance.now() - t0);
      await pause();
      const t1 = performance.now();
      let x = 0;
      for (let i = 0; i < 2e7; i++) x = (x * 31 + i) | 0;
      loops.push(performance.now() - t1 + (x === 0.5 ? 1 : 0));
    }
    redraws.sort((m, n) => m - n);
    const probe = { sampleMs, redrawMs: redraws[7], bestMs: redraws[0], loopMs: Math.min(...loops) };
    bench.probe = probe;
    setResult(probe);
  };
  return (
    <div ref={box} className="flex flex-col gap-3">
      <DrawPad value={d} onChange={setD} />
      <Button onClick={() => void run()}>Run probe</Button>
      {result && <Note>{result.sampleMs.toFixed(3)} ms per sample, {result.redrawMs.toFixed(1)} ms per redraw (best {result.bestMs.toFixed(1)})</Note>}
    </div>
  );
}
