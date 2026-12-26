// Chapters 4 to 6 on a phone, for the people who write them: read any scene, meet the cast, look at the foes and the gear.
// For developers and e2e.play.mjs only; no feature uses it. It is not the story screen: no dice, no seals, no Fray, one reader a phone.
// The flags a scene sets are shared by both phones, as the real save shares them, so what one of you decides the other one meets.
//   ?ch=ch4|ch5|ch6 &view=scene|cast|gear &scene=<scene id> &theme=light|dark
import { StrictMode, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { db, useDoc, useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, Screen, Section, SegmentedControl, Select, Skeleton, Stack, UiRoot } from '@/core/ui';
import { altText, useContent } from '@/kits/rpg-content';
import type { BanterSetDef, Beat, ContentIndex, FlagCond, Id, ItemBaseDef, LooseEndDef, NpcDef, SceneDef, SnarlDef } from '@/kits/rpg-engine';
import { ItemIcon, lookFromIdentity } from '@/kits/rpg-art';
import { FrayMascot, LooseEnd, NpcPortrait, RegionBackdrop, SnarlFigure } from '@/kits/rpg-art-world';
import { fmt, SceneFrame, TRAIT_LABEL } from '@/kits/rpg-ui';
import type { SceneChoice, SceneFrameProps } from '@/kits/rpg-ui';

const COLL = 'rpg-pack-midwaters.bench';
const CHAPTERS = [{ value: 'ch4', label: 'Ch. 4' }, { value: 'ch5', label: 'Ch. 5' }, { value: 'ch6', label: 'Ch. 6' }];
const VIEWS = [{ value: 'scene', label: 'Scenes' }, { value: 'cast', label: 'Cast' }, { value: 'gear', label: 'Gear' }];
const asked = new URLSearchParams(location.search);
const theme = asked.get('theme');
if (theme) document.documentElement.dataset.theme = theme;

type Flags = Record<string, number>;
const holds = (cond: FlagCond[] | undefined, flags: Flags): boolean => (cond ?? []).every((c) => {
  const n = flags[c.flag] ?? 0;
  if (c.op === 'unset') return n === 0;
  if (c.op === 'eq') return n === c.n;
  return c.op === 'set' ? n > 0 : n >= (c.n ?? 0);
});
interface Place { section: Id; i: number; flags: Flags }

/** On to the next beat somebody can see. Undefined: the scene is over, and `flags` are what it leaves. */
function seek(scene: SceneDef, from: Place): { beat?: Beat; at: Place } {
  const at = { ...from };
  for (;;) {
    const beat = scene.sections.find((x) => x.id === at.section)?.beats[at.i];
    if (!beat) return { at };
    if (holds(beat.if, at.flags)) {
      if (beat.k === 'goto') {
        at.section = beat.to;
        at.i = 0;
        continue;
      }
      if (beat.k !== 'give') return { beat, at };
      at.flags = { ...at.flags, ...beat.bundle.flags };
    }
    at.i++;
  }
}

interface Shown { who?: Id; text: string; choices?: (SceneChoice & { to: Id | undefined; flags?: Flags })[] }
function show(c: ContentIndex, beat: Beat): Shown {
  switch (beat.k) {
    case 'line': return { who: beat.who, text: beat.text };
    case 'spotlight': return { text: beat.text.replaceAll('{hero}', '{a}') };
    case 'choice': case 'crossroads': return {
      text: beat.k === 'choice' ? 'What do you do?' : 'What do the two of you say?',
      choices: beat.options.map((o) => ({
        id: o.id, label: o.label, to: o.to, flags: Object.fromEntries((o.set ?? []).map((x) => [x.flag, x.n ?? 1])),
        ...(o.needs?.trait ? { tag: `${TRAIT_LABEL[o.needs.trait]} ${o.needs.atLeast ?? ''}`.trim() } : {}),
      })),
    };
    case 'check': return {
      text: `A check of ${TRAIT_LABEL[beat.trait]}, difficulty ${beat.difficulty}. How does it go?`,
      choices: (['setback', 'mixed', 'clean', 'flourish'] as const).map((band) => ({ id: band, label: band[0]!.toUpperCase() + band.slice(1), to: beat[band] })),
    };
    case 'banter': {
      const talk = c.get<BanterSetDef>('banter', beat.setId)?.exchanges.find((x) => !x.a && !x.b);
      return { text: (talk?.lines ?? []).map(([seat, text]) => `{${seat}}: ${text}`).join(' ') };
    }
    case 'pull': return { text: c.pull(beat.pullId).prompt ?? '' };
    default: return { text: `(Here the real screen asks for the ${beat.k === 'pick' ? 'new lodger' : beat.k === 'name' ? 'name of a star' : beat.k}.)` };
  }
}

function Reader({ c, scene, before, members }: { c: ContentIndex; scene: SceneDef; before: Flags; members: Member[] }): ReactNode {
  // The flags are read once, when the page is opened, as `rpg-story` reads them.
  const [place, setPlace] = useState<Place>({ section: scene.sections[0]!.id, i: 0, flags: before });
  const [n, setN] = useState(0);
  const names = { a: members[0]?.name ?? 'Juniper', b: members[1]?.name ?? 'Bartholomew' };
  const { beat, at } = seek(scene, place);
  const go = (next: Place): void => {
    setPlace(next);
    setN(n + 1);
    if (seek(scene, next).beat) return;
    // The larger value wins, whichever phone is first.
    const left = seek(scene, next).at.flags;
    void db.update<Flags>(COLL, scene.id.slice(0, 3), (cur) => {
      const out = { ...cur };
      for (const [k, v] of Object.entries(left)) out[k] = Math.max(out[k] ?? 0, v);
      return out;
    });
  };
  if (!beat) {
    return (
      <Card>
        <Stack gap={2}>
          <p className="font-display text-xl">Written in the Yarn</p>
          <p className="font-hand text-ink-2" data-testid="yarn">{scene.yarn}</p>
        </Stack>
      </Card>
    );
  }
  const now = show(c, beat);
  const seat = now.who === 'hero-a' ? 0 : now.who === 'hero-b' ? 1 : undefined;
  const npc = now.who ? c.get<NpcDef>('npc', now.who) : undefined;
  const speaker: Partial<SceneFrameProps> = seat !== undefined
    ? { side: seat ? 'right' : 'left', speaker: { name: names[seat ? 'b' : 'a'], hero: lookFromIdentity(members[seat] ?? { color: '#7a5c43' }, `seat-${seat}`) } }
    : now.who === 'fray' ? { speaker: { name: 'Fray' }, portrait: <FrayMascot mood="bouncy" size={56} decorative /> }
      : now.who === 'both' ? { speaker: { name: 'Both of you' } }
        : npc ? { speaker: { npcId: npc.id, name: npc.name }, portrait: <NpcPortrait npcId={npc.art} decorative /> } : {};
  return (
    <div data-testid="beat" data-section={at.section}>
      <SceneFrame
        regionId={scene.regionId} text={fmt(now.text, names)} textKey={`${scene.id}.${n}`} {...speaker}
        backdrop={<RegionBackdrop regionId={scene.regionId} variant="scene" decorative />}
        {...(now.choices
          ? { choices: now.choices.map(({ to: _to, flags: _flags, ...choice }) => choice), onChoice: (id: Id) => {
            const o = now.choices!.find((x) => x.id === id)!;
            go({ section: o.to ?? at.section, i: o.to ? 0 : at.i + 1, flags: { ...at.flags, ...o.flags } });
          } }
          : { onNext: () => go({ ...at, i: at.i + 1 }) })}
      />
    </div>
  );
}

const KIND: Record<string, string> = { beat: 'Story', tieup: 'Tie-up', vignette: 'On the way', node: 'Stop', errand: 'Errand', tending: 'Tending', festival: 'Festival' };
function Scenes({ c, ch, members }: { c: ContentIndex; ch: string; members: Member[] }): ReactNode {
  const all = useMemo(() => (c.all('scene') as SceneDef[]).filter((s) => s.id.startsWith(`${ch}-`)), [c, ch]);
  const [id, setId] = useState(all.find((s) => s.id === asked.get('scene'))?.id ?? all[0]!.id);
  const [reading, setReading] = useState(0);
  const { data: flags, loading } = useDoc<Flags>(COLL, ch);
  const scene = all.find((s) => s.id === id) ?? all[0]!;
  if (loading) return <Skeleton variant="text" lines={4} />;
  return (
    <Stack gap={3}>
      <Select label="Scene" value={scene.id} onChange={(v) => { setId(v); setReading(0); }} options={all.map((s) => ({ value: s.id, label: `${KIND[s.kind]}: ${s.title}` }))} />
      {reading > 0
        ? <Reader key={`${scene.id}.${reading}`} c={c} scene={scene} before={flags ?? {}} members={members} />
        : <p className="text-ink-2">{scene.alt}</p>}
      <Button variant={reading ? 'secondary' : 'primary'} block onClick={() => setReading(reading + 1)}>{reading ? 'Open it again' : 'Open the scene'}</Button>
      <p className="text-sm text-ink-2" data-testid="flags" data-flags={JSON.stringify(flags ?? {})}>
        {Object.entries(flags ?? {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'Nothing decided yet.'}
      </p>
    </Stack>
  );
}

function Cast({ c, ch }: { c: ContentIndex; ch: string }): ReactNode {
  const own = <T extends { id: Id }>(kind: 'npc' | 'looseEnd' | 'snarl'): T[] => (c.all(kind) as T[]).filter((x) => x.id.startsWith(`${ch}-`));
  return (
    <>
      <Section title="Who is about">
        <Stack gap={2}>
          {own<NpcDef>('npc').map((n) => (
            <Card key={n.id} padded="sm">
              <div className="flex items-center gap-3">
                <NpcPortrait npcId={n.art} size={64} decorative />
                <div className="min-w-0"><p className="font-bold">{n.name}</p><p className="text-sm text-ink-2">{n.role}</p></div>
              </div>
            </Card>
          ))}
        </Stack>
      </Section>
      <Section title="In a tangle">
        <Stack gap={2}>
          {own<LooseEndDef>('looseEnd').map((e) => (
            <Card key={e.id} padded="sm">
              <div className="flex items-start gap-3">
                <LooseEnd defId={e.id} family={e.family} tier={e.tier} art={e.art} name={e.name} mood="tangled" size={84} decorative />
                <div className="min-w-0">
                  <p className="font-bold">{e.name}</p>
                  <p className="text-sm text-ink-2">{altText(c, 'looseEnd', e.id)}</p>
                  <ol aria-label={`${e.name}, rule card`} className="mt-2 list-decimal space-y-1 pl-5 text-sm">{e.ai.map((_, i) => <li key={i}>{c.line(`card-${e.id}-${i}`)}</li>)}</ol>
                </div>
              </div>
            </Card>
          ))}
          {own<SnarlDef>('snarl').map((s) => (
            <Card key={s.id} padded="sm">
              <div className="mx-auto w-fit"><SnarlFigure snarlId={s.art} phase={0} knots={[]} size={220} name={s.name} /></div>
              <p className="text-center font-display text-xl">{s.name}</p>
              <p className="mt-1 text-center text-sm text-ink-2">{fmt(c.line(s.phases[0]!.sayLineId ?? '') ?? '', { a: 'Juniper', b: 'Bartholomew' })}</p>
            </Card>
          ))}
        </Stack>
      </Section>
    </>
  );
}

function Gear({ c, ch }: { c: ContentIndex; ch: string }): ReactNode {
  return (
    <Section title="Found here">
      <Stack gap={2}>
        {(c.all('item') as ItemBaseDef[]).filter((i) => i.id.startsWith(`${ch}-`)).map((i) => (
          <Card key={i.id} padded="sm">
            <div className="flex items-center gap-3">
              <ItemIcon baseId={i.id} art={i.art} twin={Boolean(i.twin)} size={56} />
              <div className="min-w-0">
                <p className="font-bold">{i.name}{i.twin && <Badge className="ml-2" tone="accent">Twin</Badge>}</p>
                <p className="text-sm text-ink-2">{i.text}</p>
              </div>
            </div>
          </Card>
        ))}
      </Stack>
    </Section>
  );
}

function App(): ReactNode {
  const { me, space } = useSession();
  const [ch, setCh] = useState(CHAPTERS.find((x) => x.value === asked.get('ch'))?.value ?? 'ch4');
  const [view, setView] = useState(VIEWS.find((x) => x.value === asked.get('view'))?.value ?? 'scene');
  const { index, status, retry } = useContent([ch]);
  const ready = status === 'ready' && index && me && space;
  return (
    <Screen title={ready ? index.chapter(ch).title : 'Midwaters bench'} subtitle="Chapters 4 to 6, for reading" back={false} tone="adventure">
      <Stack gap={3}>
        <SegmentedControl label="Chapter" options={CHAPTERS} value={ch} onChange={setCh} />
        <SegmentedControl label="Show" options={VIEWS} value={view} onChange={setView} />
        {status === 'missing' && <EmptyState icon="🧵" title="The words have not arrived" action={<Button onClick={retry}>Try again</Button>} />}
        {!ready && status !== 'missing' && <Skeleton variant="text" lines={4} />}
        {ready && (view === 'cast' ? <Cast c={index} ch={ch} /> : view === 'gear' ? <Gear c={index} ch={ch} /> : <Scenes key={ch} c={index} ch={ch} members={space.members} />)}
      </Stack>
    </Screen>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><UiRoot /><App /></StrictMode>);
