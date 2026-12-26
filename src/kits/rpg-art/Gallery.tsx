// The contact sheet: every drawing of the kit on one scrolling page. For dev tools and screenshots, not for players.
import { useEffect, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { hash32 } from '@/kits/rpg-engine';
import type { HeroLook, Id, Rarity } from '@/kits/rpg-engine';
import { Fx } from './Fx';
import { GEAR_SHAPES, gearIds, gearInfo } from './gear-index';
import { HeroFigure, HeroPair, HeroPortrait, HeroSilhouette, HeroThumb } from './Hero';
import { CallingCrest, MarkIcon, MaterialIcon, NodeGlyph, SlotGlyph } from './icons/glyphs';
import { ItemIcon } from './icons/ItemIcon';
import { SkillIcon } from './icons/SkillIcon';
import { CALLINGS, FX_KINDS, GLYPHS, MARKS, MATERIALS, NODE_KINDS } from './ids';
import { autoTrimmed, describeLook, FUR_PALETTES, KIN, normalizeLook, withKin, withPalette } from './look';
import { heroBitmap } from './raster';
import { composeHero } from './rig/compose';
import { composePair } from './rig/pair';
import { toSvgString } from './rig/tree';
import { EXPRESSIONS, POSES } from './types';
import type { FxKind, KinId, NodeState, PairScene } from './types';

const make = (kin: KinId, palette: Id, more: Partial<HeroLook> = {}): HeroLook => ({ ...withPalette(withKin(normalizeLook(null), kin), palette), ...more });

/** The pair both phones draw in the two-phone check. */
const fixtureA = (): HeroLook => make('otter', 'river-brown', { markings: 'bib' });
const fixtureB = (): HeroLook => make('heron', 'sea-foam', { markings: 'cap' });
const GEAR_A = ['gear-oar-plain', 'gear-scarf-kelp', 'gear-bell-brass'];
const GEAR_B = ['gear-lantern-pole-brass', 'gear-cloak-coral'];
const figureHash = (look: HeroLook, gearArt: Id[]): number =>
  hash32(toSvgString(composeHero({ look, gearArt, uid: 'b', animate: false })));
const pullHash = (a: HeroLook, b: HeroLook): number => hash32(toSvgString(composePair({
  a, b, scene: 'pulling', gearA: GEAR_A, gearB: GEAR_B, tension: 60, lit: false, animate: false, uid: 'b' })));

const SCENES: PairScene[] = ['side-by-side', 'high-paw', 'pulling', 'one-holds'];
const STATES: NodeState[] = ['ahead', 'next', 'here', 'done'];
const TINT_WALK = (slot: string): Id[] => gearIds().filter((id) => gearInfo(id)!.slot === slot);

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }): JSX.Element {
  return (
    <section id={id} data-section={id} className="border-b border-line px-3 py-4">
      <h2 className="mb-2 text-base font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}
const Row = ({ children, className = '' }: { children: ReactNode; className?: string }): JSX.Element =>
  <div className={`flex flex-wrap items-end gap-1 ${className}`}>{children}</div>;

function BitmapCheck({ look }: { look: HeroLook }): JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState('waiting');
  useEffect(() => {
    let live = true;
    Promise.all([heroBitmap(look, GEAR_A, 80), heroBitmap(look, GEAR_A, 80)]).then(([one, two]) => {
      if (!live) return;
      const el = canvas.current!;
      [el.width, el.height] = [one.width, one.height];
      el.getContext('2d')?.drawImage(one, 0, 0);
      setState(`${one === two ? 'shared' : 'separate'} ${one.width}x${one.height}`);
    }, () => { if (live) setState('unavailable'); });
    return () => { live = false; };
  }, [look]);
  return <canvas ref={canvas} data-bitmap={state} aria-hidden style={{ width: 80, height: 80 }} />;
}

function FxBoard(): JSX.Element {
  const [runs, setRuns] = useState<Partial<Record<FxKind, number>>>({});
  const [done, setDone] = useState(0);
  return (
    <Row className="gap-2" >
      <p data-fx-done={done} className="w-full text-sm text-ink-2">Tap to play. Finished so far: {done}</p>
      {FX_KINDS.map((kind) => (
        <button key={kind} type="button" data-play={kind} onClick={() => setRuns((r) => ({ ...r, [kind]: (r[kind] ?? 0) + 1 }))}
          className="relative h-24 w-24 rounded-card bg-surface-2 text-xs text-ink-2">
          <span className="absolute inset-x-0 bottom-1">{kind}</span>
          {runs[kind] && <Fx key={runs[kind]} kind={kind} at={[50, 45]} size={84} onDone={() => setDone((n) => n + 1)} />}
        </button>
      ))}
    </Row>
  );
}

/** Built once per mount; all of it is pure data. */
function useSheet() {
  return useState(() => {
    const kins = KIN.filter((k) => k.available);
    const [a, b] = [fixtureA(), fixtureB()];
    return { kins, a, b, hashA: figureHash(a, GEAR_A), hashB: figureHash(b, GEAR_B), hashPull: pullHash(a, b) };
  })[0];
}

/** Every pose, expression, gear shape, icon and effect. `only` shows a single section. */
export function RpgArtGallery({ only }: { only?: string }): JSX.Element {
  const { kins, a, b, hashA, hashB, hashPull } = useSheet();
  const twin = make('hare', 'honey');
  const [twinA, twinB] = autoTrimmed(twin, twin, ['m1', 'm2']);
  const palette = (i: number): Id => FUR_PALETTES[i % FUR_PALETTES.length]!.id;
  const sections: [string, string, () => ReactNode][] = [
    ['pair', 'The fixture pair', () => (
      <Row>
        <span data-hero="a" data-art-hash={hashA}><HeroFigure look={a} gearArt={GEAR_A} size={128} title={describeLook(a, { name: 'Mo', gearArt: GEAR_A })} /></span>
        <span data-hero="b" data-art-hash={hashB}><HeroFigure look={b} gearArt={GEAR_B} size={128} facing="left" title={describeLook(b, { name: 'Juniper', gearArt: GEAR_B })} /></span>
        <span data-pair="pulling" data-art-hash={hashPull}><HeroPair a={a} b={b} scene="pulling" gearA={GEAR_A} gearB={GEAR_B} size={160} title="Mo and Juniper hauling the line" /></span>
      </Row>
    )],
    ['poses', 'Nine poses', () => kins.map((k, i) => (
      <Row key={k.id}>{POSES.map((pose) => <HeroFigure key={pose} look={make(k.id, palette(i * 5 + 1))} gearArt={['gear-oar-painted']} pose={pose} size={104} />)}</Row>
    ))],
    ['faces', 'Six expressions, three faces', () => kins.map((k, i) => (
      <Row key={k.id}>{k.faces.map((face, f) => EXPRESSIONS.map((e) => (
        <HeroPortrait key={face + e} look={make(k.id, palette(i * 4 + f), { face, ears: k.ears[f]! })} expression={e} size={54} />)))}</Row>
    ))],
    ['fur', 'Twelve palettes', () => (
      <Row>{FUR_PALETTES.map((f, i) => <HeroFigure key={f.id} look={make(kins[i % 3]!.id, f.id, { markings: kins[i % 3]!.markings[1 + (i % 3)]!, tail: kins[i % 3]!.tails[i % 2]! })} size={84} />)}</Row>
    )],
    ['small', 'At 48, 32 and 24 px', () => (
      <Row className="gap-3">
        {kins.map((k) => <HeroFigure key={k.id} look={make(k.id, 'driftwood-gray')} size={48} />)}
        {kins.map((k) => <HeroPortrait key={k.id} look={make(k.id, 'ember')} size={44} ring="var(--oh-primary)" />)}
        {kins.map((k) => <HeroThumb key={k.id} look={make(k.id, 'kelp')} gearArt={['gear-brim-hat-mustard']} title={`${k.name} thumbnail`} />)}
        {kins.map((k) => <HeroThumb key={k.id} look={make(k.id, 'tar-black')} size={24} />)}
        <BitmapCheck look={a} /><HeroSilhouette size={96} title="No Tender here yet" />
      </Row>
    )],
    ['worn', 'Worn gear', () => Object.keys(GEAR_SHAPES).filter((s) => GEAR_SHAPES[s]![0] === 'garb').map((shape, s) => (
      <Row key={shape}>{kins.map((k, i) => {
        const tints = TINT_WALK('garb').filter((id) => gearInfo(id)!.shape === shape);
        return <HeroFigure key={k.id} look={make(k.id, palette(s * 2 + i * 5))} gearArt={[tints[(s + i * 2 + 1) % tints.length]!]} pose={(['idle', 'guard', 'cheer'] as const)[i]!} size={108} />;
      })}</Row>
    ))],
    ['held', 'Carried gear, auras, charms', () => Object.keys(GEAR_SHAPES).filter((s) => GEAR_SHAPES[s]![0] === 'tool').map((shape, s) => (
      <Row key={shape}>{kins.map((k, i) => {
        const tints = TINT_WALK('tool').filter((id) => gearInfo(id)!.shape === shape);
        const charms = TINT_WALK('charm');
        const aura = ([...MARKS, 'tether'] as const)[(s * 3 + i) % 7]!;
        return <HeroFigure key={k.id} look={make(k.id, palette(s * 3 + i * 4 + 2))} gearArt={[tints[i % tints.length]!, charms[(s * 4 + i) % charms.length]!]} pose={(['ready', 'act', 'frazzled'] as const)[i]!} aura={aura} size={108} />;
      })}</Row>
    ))],
    ['pairs', 'Four pair scenes', () => (
      <Row>
        {kins.flatMap((k, i) => SCENES.map((scene, s) => (
          <HeroPair key={k.id + scene} a={make(k.id, palette(i))} b={make(kins[(i + s) % 3]!.id, palette(i + 5))} scene={scene} size={92} tension={s * 25} gearA={['gear-boathook-plain']} gearB={['gear-gansey-oat', 'gear-ladle-seaworn']} />)))}
        <HeroPair a={a} b={twin} scene="pulling" tension={100} lit size={150} title="The line, lit" />
        <span data-twins={`${twinA.palette.trim} ${twinB.palette.trim}`}><HeroPair a={twin} b={twin} scene="high-paw" ids={['m1', 'm2']} size={150} title="Two honey hares, one with swapped trim" /></span>
      </Row>
    )],
    ['items', 'Items', () => (
      <>
        <Row className="gap-2">{([0, 1, 2, 3] as Rarity[]).map((r) => <ItemIcon key={r} baseId="" art={['gear-oar-plain', 'gear-gansey-coral', 'gear-lantern-pole-brass', 'gear-compass-pewter'][r]!} rarity={r} plus={r + 2} twin={r === 3} size={72} />)}</Row>
        <Row className="mt-2 gap-1.5">{gearIds().map((id, i) => <ItemIcon key={id} baseId={id} rarity={(i % 4) as Rarity} plus={i % 6} twin={i % 9 === 0} size={48} title={gearInfo(id)!.label} />)}
          <ItemIcon baseId="a-newer-thing" title="A wrapped parcel" />{(['tool', 'garb', 'charm', 'memento'] as const).map((s) => <SlotGlyph key={s} slot={s} title={`Empty ${s} slot`} />)}</Row>
        <Row className="mt-2 gap-1.5">{[32, 44, 56].flatMap((size) => ['gear-oar-tarred', 'gear-barrel-lid-tarred', 'gear-scarf-ink'].map((id) => <ItemIcon key={id + size} baseId={id} size={size} />))}</Row>
      </>
    )],
    ['skills', 'Skills', () => (
      <Row className="gap-1.5">{GLYPHS.slice(0, 20).map((s) => <SkillIcon key={s} id={`sk-${s}`} title={s} />)}
        {GLYPHS.slice(0, 20).map((s, i) => <SkillIcon key={s} id={`sk-${s}-${CALLINGS[i % 6]!}`} size={52} dim={i === 19} />)}</Row>
    )],
    ['marks', 'Marks, crests, materials', () => (
      <>
        <Row className="gap-2">{MARKS.map((m) => <MarkIcon key={m} mark={m} size={40} title={m} />)}{MARKS.map((m) => <MarkIcon key={m} mark={m} />)}{MARKS.map((m) => <MarkIcon key={m} mark={m} hollow size={28} />)}</Row>
        <Row className="mt-3 gap-2" ><span className="flex gap-2 grayscale">{MARKS.map((m) => <MarkIcon key={m} mark={m} />)}</span></Row>
        <Row className="mt-3 gap-2">{CALLINGS.map((c) => <CallingCrest key={c} calling={c} size={52} title={c} />)}</Row>
        <Row className="mt-3 gap-2">{MATERIALS.map((m) => <MaterialIcon key={m} id={`mat-${m}`} size={48} title={m} />)}
          {['oat-flour', 'sun-plum', 'pin-minnow', 'kettle-tea', 'marsh-salt', 'dried-apple', 'glow-bait'].map((m) => <MaterialIcon key={m} id={m} size={40} />)}</Row>
      </>
    )],
    ['nodes', 'Map stops', () => (
      <>
        {STATES.map((state) => <Row key={state} className="mb-3 gap-1.5">{NODE_KINDS.map((k) => <NodeGlyph key={k} kind={k} state={state} size={40} title={`${k}, ${state}`} />)}</Row>)}
        <Row className="gap-2 grayscale">{STATES.map((state) => <NodeGlyph key={state} kind="camp" state={state} size={64} />)}</Row>
      </>
    )],
    ['fx', 'Effects', () => <FxBoard />],
  ];
  return (
    <div data-testid="rpg-art-gallery" className="h-dvh overflow-y-auto overflow-x-hidden text-ink">
      {sections.filter(([id]) => !only || only.split(',').includes(id)).map(([id, title, body]) => <Section key={id} id={id} title={title}>{body()}</Section>)}
    </div>
  );
}
