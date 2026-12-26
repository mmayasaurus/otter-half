// The kit's own gallery: every pose, face, stage, coat, scene and backdrop, drawn from plain data so it works
// without a signed-in session. Served by dev/demo.html (`?part=<name>`); not exported from index.ts.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, SegmentedControl } from '@/core/ui';
import { StageBadge, TraitBars } from './badges';
import { OTTER_CALLS, playOtterCall } from './calls';
import { FloatBackdrop } from './FloatBackdrop';
import { Otter } from './Otter';
import { OtterAvatar } from './OtterAvatar';
import { OtterCreator } from './OtterCreator';
import { OtterPairView } from './OtterPair';
import type { PairMember } from './OtterPair';
import { OtterReaction } from './OtterReaction';
import { COAT_ORDER } from './palette';
import { defaultDraft, provisionalProfile } from './profile.logic';
import { FACE_IDS } from './rig/faces';
import { CORE_POSES, LATER_POSES } from './rig/poses';
import { STAGES } from './stages';
import type { FloatBackdropProps, OtterCall, OtterLook, OtterStage, PairScene } from './types';
import { WEARABLES } from './wearables';

const LOOK: OtterLook = { coat: 'ember', muzzle: 'cream', eyes: 'round', whiskers: 'long', cheeks: 'blush', bibSeed: 'gallery-a', worn: {} };
const member = (id: string, name: string, color: string, look: Partial<OtterLook>, stage: OtterStage): PairMember => {
  const p = provisionalProfile(id, 0);
  return { color, profile: { ...p, name, stage, look: { ...p.look, ...look }, provisional: false } };
};
const A = member('gallery-a', 'Kombu', '#E7775F', { coat: 'ember', cheeks: 'blush', whiskers: 'long' }, 'raftmate');
const B = member('gallery-b', 'Pebble', '#3E8E9A', { coat: 'storm', eyes: 'sleepy', muzzle: 'pale', worn: { neck: 'scarf-kelp-frond' } }, 'forager');
const TINY = member('gallery-c', 'Miso', '#8D6BB0', { coat: 'sand', eyes: 'bright' }, 'fluff');
const OLD = member('gallery-d', 'Fathom', '#C08A2E', { coat: 'cocoa' }, 'keystone');

const Grid = ({ title, children }: { title: string; children: ReactNode }): ReactNode => (
  <section className="grid gap-2"><h2 className="font-display text-xl">{title}</h2><div className="flex flex-wrap gap-x-2">{children}</div></section>
);
const Cell = ({ name, children }: { name: string; children: ReactNode }): ReactNode => (
  <figure className="m-0 grid justify-items-center"><div>{children}</div><figcaption className="text-xs text-ink-2">{name}</figcaption></figure>
);

function PosePart(): ReactNode {
  return (
    <>
      <Otter look={LOOK} size={320} />
      <Grid title="Core poses">{CORE_POSES.map((p) => <Cell key={p} name={p}><Otter look={LOOK} pose={p} size={118} /></Cell>)}</Grid>
      <Grid title="Later poses (fallbacks)">{LATER_POSES.map((p) => <Cell key={p} name={p}><Otter look={LOOK} pose={p} size={86} /></Cell>)}</Grid>
    </>
  );
}
function MatrixPart(): ReactNode {
  return <Grid title="Every core pose at every stage">{STAGES.flatMap((s) => CORE_POSES.map((p) => <Otter key={`${s.id}${p}`} look={{ ...LOOK, coat: 'driftwood' }} stage={s.id} pose={p} size={62} animate={false} />))}</Grid>;
}
function FacePart(): ReactNode {
  return <>{(['round', 'sleepy', 'bright'] as const).map((eyes) => (
    <Grid key={eyes} title={`Faces, ${eyes} eyes`}>{FACE_IDS.map((f) => <Cell key={f} name={f}><Otter look={{ ...LOOK, eyes, coat: 'kelp', cheeks: 'none' }} face={f} pose="sit" size={90} /></Cell>)}</Grid>
  ))}</>;
}
function StagePart(): ReactNode {
  return (
    <>
      <Grid title="Stages at 96 px">{STAGES.map((s) => <Cell key={s.id} name={s.name}><Otter look={{ ...LOOK, coat: 'kelp', keepstone: 'moon' }} stage={s.id} size={96} /></Cell>)}</Grid>
      <Grid title="Keeping the baby coat">{STAGES.map((s) => <Cell key={s.id} name={s.name}><Otter look={{ ...LOOK, coat: 'cocoa' }} stage={s.id} keepBabyCoat size={96} /></Cell>)}</Grid>
      <Grid title="Badges">{STAGES.map((s) => <span key={s.id} className="m-1"><StageBadge stage={s.id} size={40} showName /></span>)}</Grid>
      <Grid title="Loft 0, 0.5, 1">{[0, 0.5, 1].map((l) => <Cell key={l} name={String(l)}><Otter look={LOOK} loft={l} size={118} /></Cell>)}</Grid>
      <TraitBars traits={{ pluck: 84, wonder: 63, tenderness: 48, mischief: 12, stillness: 55 }} />
      <TraitBars compact traits={{ pluck: 84, wonder: 63, tenderness: 48, mischief: 12, stillness: 55 }} />
    </>
  );
}
function LookPart(): ReactNode {
  return (
    <>
      <Grid title="Coats">{COAT_ORDER.map((c) => <Cell key={c} name={c}><Otter look={{ ...LOOK, coat: c, cheeks: 'none' }} size={90} /></Cell>)}</Grid>
      <Grid title="Muzzles">{(['cream', 'pale', 'silver'] as const).map((muzzle) => <Cell key={muzzle} name={muzzle}><Otter look={{ ...LOOK, muzzle }} pose="sit" size={118} /></Cell>)}</Grid>
      <Grid title="Whiskers">{(['short', 'long', 'curly'] as const).map((whiskers) => <Cell key={whiskers} name={whiskers}><Otter look={{ ...LOOK, whiskers }} pose="sit" size={118} /></Cell>)}</Grid>
      <Grid title="Cheeks">{(['none', 'blush', 'freckles'] as const).map((cheeks) => <Cell key={cheeks} name={cheeks}><Otter look={{ ...LOOK, coat: 'sand', cheeks }} pose="sit" size={118} /></Cell>)}</Grid>
      <Grid title="Sky">{(['sparkling', 'still', 'choppy', 'foggy'] as const).map((sky) => <Cell key={sky} name={sky}><Otter look={LOOK} sky={sky} size={90} /></Cell>)}</Grid>
      <Grid title="Avatars">{[24, 32, 40, 56, 72].flatMap((s) => ['gallery-a', 'demo-7', 'demo-3'].map((id) => <span key={`${id}${s}`} className="m-1"><OtterAvatar memberId={id} size={s as 24} ring badge={s === 72 ? <StageBadge stage="fluff" size={28} /> : undefined} /></span>))}</Grid>
    </>
  );
}
function WearPart(): ReactNode {
  return (
    <>
      <Grid title="Sixteen wearables">{Object.values(WEARABLES).map((w) => <Cell key={w.id} name={w.name}><Otter look={{ ...LOOK, coat: 'driftwood', worn: { [w.slot]: w.id } }} pose={w.slot === 'paws' || w.slot === 'held' ? 'wave' : 'sit'} size={90} /></Cell>)}</Grid>
      <Grid title="Dressed, in every core pose">{[0, 1].flatMap((n) => CORE_POSES.map((p) => <Otter key={`${n}${p}`} look={{ ...LOOK, coat: n ? 'midnight' : 'sand', worn: Object.fromEntries(['head', 'face', 'neck', 'body', 'paws', 'tail', 'held', ...(n ? [] : ['back'])].map((slot) => [slot, Object.values(WEARABLES).filter((w) => w.slot === slot)[n]!.id])) }} pose={p} size={90} />))}</Grid>
    </>
  );
}
function PairPart(): ReactNode {
  const scenes: PairScene[] = ['float', 'raft-up', 'kelp-solo', 'side-by-side', 'cheer', 'hug', 'loom'];
  return (
    <>
      {scenes.map((s) => <Cell key={s} name={s}><OtterPairView scene={s} left={A} right={B} size={300} onTap={() => undefined} sky={s === 'float' ? { 'gallery-a': 'sparkling', 'gallery-b': 'choppy' } : undefined} /></Cell>)}
      {(['raft-up', 'hug', 'side-by-side'] as const).map((s) => <Cell key={s} name={`${s}, Fluff and Keystone`}><OtterPairView scene={s} left={TINY} right={OLD} size={300} /></Cell>)}
      {scenes.slice(0, 6).map((s) => <Cell key={s} name={`${s}, one away`}><OtterPairView scene={s} left={A} right={B} away={[s === 'kelp-solo' ? 'gallery-a' : 'gallery-b']} size={230} /></Cell>)}
      <Cell name="both away"><OtterPairView scene="float" left={A} right={B} away={['gallery-a', 'gallery-b']} size={230} /></Cell>
      <Cell name="not paired yet"><OtterPairView scene="float" left={A} size={230} /></Cell>
      <Cell name="not paired yet, kelp"><OtterPairView scene="kelp-solo" left={A} size={230} /></Cell>
    </>
  );
}
function BackdropPart(): ReactNode {
  const times: FloatBackdropProps['timeOfDay'][] = ['dawn', 'day', 'dusk', 'night'];
  const weathers: NonNullable<FloatBackdropProps['weather']>[] = ['clear', 'mist', 'drizzle', 'snow', 'glimmer'];
  const midnight = { ...B, profile: { ...B.profile, look: { ...B.profile.look, coat: 'midnight' as const } } };
  return (
    <>
      {times.map((t, i) => <FloatBackdrop key={t} timeOfDay={t} kelp={[0.5, 0, 1, 0.7][i]!} tide={(['mid', 'low', 'high', 'mid'] as const)[i]}><OtterPairView scene={i === 3 ? 'raft-up' : 'float'} left={A} right={midnight} size={300} /></FloatBackdrop>)}
      {weathers.map((w, i) => <FloatBackdrop key={w} timeOfDay={i === 4 ? 'night' : times[i]!} weather={w} kelp={0.5} aspect={1.7}><Otter look={{ ...LOOK, coat: 'midnight' }} size={130} /></FloatBackdrop>)}
    </>
  );
}
function CreatorPart(): ReactNode {
  const [draft, setDraft] = useState(() => defaultDraft('gallery-a'));
  const [compact, setCompact] = useState(new URLSearchParams(location.search).has('compact'));
  return (
    <>
      <SegmentedControl label="Layout" options={['full', 'compact']} value={compact ? 'compact' : 'full'} onChange={(v) => setCompact(v === 'compact')} />
      <OtterCreator value={draft} onChange={setDraft} compact={compact} memberId="gallery-a" mode={new URLSearchParams(location.search).has('edit') ? 'edit' : 'create'} />
    </>
  );
}
function CallPart(): ReactNode {
  const [now, setNow] = useState<{ call: OtterCall; n: number }>({ call: 'chirp', n: 0 });
  return (
    <>
      <OtterReaction key={now.n} memberId="gallery-a" call={now.call} size={180} silent={now.n === 0} />
      <Grid title="Calls">{OTTER_CALLS.map((c) => <span key={c.id} className="m-1"><Button size="sm" variant="secondary" onClick={() => setNow((v) => ({ call: c.id, n: v.n + 1 }))}>{c.id}: {c.label}</Button></span>)}</Grid>
      <Grid title="Two voices">{['gallery-a', 'gallery-b'].map((id) => <span key={id} className="m-1"><Button size="sm" onClick={() => playOtterCall('chirp', { memberId: id })}>{id}</Button></span>)}</Grid>
      <Grid title="Every reaction">{OTTER_CALLS.map((c) => <Cell key={c.id} name={c.id}><OtterReaction memberId="gallery-a" call={c.id} silent size={110} /></Cell>)}</Grid>
    </>
  );
}

/** Two animated otters on a drizzle backdrop with a pacer writing `breath` every frame, and the median frame time. */
function PerfPart(): ReactNode {
  const [breath, setBreath] = useState(0);
  const [out, setOut] = useState('measuring');
  const frames = useRef<number[]>([]);
  const pacing = !new URLSearchParams(location.search).has('idle');
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const start = performance.now();
    const tick = (t: number): void => {
      if (last) frames.current.push(t - last);
      last = t;
      if (pacing) setBreath((1 - Math.cos((t - start) / 1600)) / 2);
      if (t - start < 5000) raf = requestAnimationFrame(tick);
      else {
        const sorted = [...frames.current].sort((x, y) => x - y);
        const at = (q: number): string => sorted[Math.floor(sorted.length * q)]!.toFixed(1);
        setOut(`median ${at(0.5)} ms, p95 ${at(0.95)} ms, ${sorted.length} frames`);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pacing]);
  return (
    <>
      <FloatBackdrop timeOfDay="dusk" weather="drizzle" kelp={1}><OtterPairView scene="raft-up" left={A} right={B} size={320} breath={pacing ? breath : undefined} /></FloatBackdrop>
      <output data-perf="" className="font-bold">{out}</output>
    </>
  );
}

const PARTS: Record<string, () => ReactNode> = {
  poses: PosePart, matrix: MatrixPart, faces: FacePart, stages: StagePart, looks: LookPart, wear: WearPart,
  pairs: PairPart, backdrops: BackdropPart, creator: CreatorPart, calls: CallPart, perf: PerfPart,
};

export function OtterGallery(): ReactNode {
  const asked = new URLSearchParams(location.search).get('part') ?? 'poses';
  const Part = PARTS[asked] ?? PosePart;
  return (
    <main className="h-dvh overflow-y-auto overflow-x-hidden bg-bg p-3 text-ink">
      <nav className="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-sm font-bold text-primary" aria-label="Gallery parts">
        {Object.keys(PARTS).map((p) => <a key={p} href={`?part=${p}`} aria-current={p === asked ? 'page' : undefined} className="py-1 underline">{p}</a>)}
      </nav>
      <div className="grid gap-5"><Part /></div>
    </main>
  );
}
