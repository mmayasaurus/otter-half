// Chapters 7 to 9 on a phone, for the people who write them: read any scene, meet the cast, look at the foes and the gear.
// For developers and e2e.play.mjs only; no feature uses it. It is not the story screen: no dice, no seals, no Fray, one reader a phone.
// What a scene remembers is shared by both phones, as the real save shares it, so an errand in two halves can be done by two people.
//   ?ch=ch7|ch8|ch9 &view=scene|cast|gear &scene=<scene id> &theme=light|dark &apart=1 (as if the partner were not in the app)
import { StrictMode, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { db, useDoc, usePresence, useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, Screen, Section, SegmentedControl, Select, Skeleton, Stack, UiRoot } from '@/core/ui';
import { altText, useContent } from '@/kits/rpg-content';
import type { BanterSetDef, Beat, ContentIndex, FlagCond, Id, ItemBaseDef, LooseEndDef, NpcDef, SceneDef, SnarlDef } from '@/kits/rpg-engine';
import { ItemIcon, lookFromIdentity } from '@/kits/rpg-art';
import { FrayMascot, LooseEnd, NpcPortrait, RegionBackdrop, SnarlFigure } from '@/kits/rpg-art-world';
import { fmt, SceneFrame, TRAIT_LABEL } from '@/kits/rpg-ui';
import type { SceneChoice, SceneFrameProps } from '@/kits/rpg-ui';

const COLL = 'rpg-pack-deeps.bench', DOC = 'flags';
const CHAPTERS = [{ value: 'ch7', label: 'Ch. 7' }, { value: 'ch8', label: 'Ch. 8' }, { value: 'ch9', label: 'Ch. 9' }];
const VIEWS = [{ value: 'scene', label: 'Scenes' }, { value: 'cast', label: 'Cast' }, { value: 'gear', label: 'Gear' }];
const asked = new URLSearchParams(location.search);
const theme = asked.get('theme');
if (theme) document.documentElement.dataset.theme = theme;

/** By full name: `ch7:way`. A `sys-` flag has no chapter. */
type Flags = Record<string, number>;
const nameOf = (flag: Id, ch: Id): string => (flag.startsWith('sys-') ? flag : `${ch}:${flag}`);
const holds = (conds: FlagCond[] | undefined, flags: Flags, ch: Id): boolean => (conds ?? []).every((c) => {
  const v = flags[nameOf(c.flag, c.chapterId ?? ch)] ?? 0, n = c.n ?? 0;
  return { set: v > 0, unset: v === 0, eq: v === n, gte: v >= n, lt: v < n }[c.op];
});

/** `facts` decide what is said, and only a picked option changes them; `left` is what the scene leaves behind. As in `rpg-story`. */
interface Place { section: Id; i: number; facts: Flags; left: Flags }
/** On to the next beat somebody can see. No beat: the scene is over. */
function seek(scene: SceneDef, from: Place): { beat?: Beat; at: Place } {
  const at = { ...from }, ch = scene.id.slice(0, 3);
  for (;;) {
    const beat = scene.sections.find((x) => x.id === at.section)?.beats[at.i];
    if (!beat) return { at };
    if (holds(beat.if, at.facts, ch)) {
      if (beat.k === 'goto') { at.section = beat.to; at.i = 0; continue; }
      if (beat.k !== 'give') return { beat, at };
      at.left = { ...at.left, ...Object.fromEntries(Object.entries(beat.bundle.flags ?? {}).map(([f, n]) => [nameOf(f, ch), n])) };
    }
    at.i++;
  }
}

interface Shown { who?: Id; text: string; choices?: (SceneChoice & { to?: Id; set?: Flags })[] }
function show(c: ContentIndex, beat: Beat, ch: Id): Shown {
  switch (beat.k) {
    case 'line': return { who: beat.who, text: beat.text };
    case 'spotlight': return { text: beat.text.replaceAll('{hero}', '{a}') };
    case 'choice': case 'crossroads': return {
      text: beat.k === 'choice' ? 'What do you do?' : 'What do the two of you say?',
      choices: beat.options.map((o) => ({
        id: o.id, label: o.label, to: o.to, set: Object.fromEntries((o.set ?? []).map((x) => [nameOf(x.flag, ch), x.n ?? 1])),
        ...(o.needs?.trait ? { tag: `${TRAIT_LABEL[o.needs.trait]} ${o.needs.atLeast ?? ''}`.trim() } : {}),
      })),
    };
    case 'check': return {
      text: `A check of ${TRAIT_LABEL[beat.trait]}, difficulty ${beat.difficulty}. How does it go?`,
      choices: (['setback', 'mixed', 'clean', ...(beat.flourish ? ['flourish' as const] : [])] as const).map((band) => ({ id: band, label: band[0]!.toUpperCase() + band.slice(1), to: beat[band] })),
    };
    case 'banter': {
      const talk = c.get<BanterSetDef>('banter', beat.setId)?.exchanges.find((x) => !x.a && !x.b);
      return { text: (talk?.lines ?? []).map(([seat, text]) => `{${seat}}: ${text}`).join(' ') };
    }
    case 'pull': return { text: c.pull(beat.pullId).intro ?? '' };
    default: return { text: `(Here the real screen asks for the ${{ unsaid: 'two pages', name: 'name of a star' }[beat.k as string] ?? beat.k}.)` };
  }
}

function Reader({ c, scene, before, members }: { c: ContentIndex; scene: SceneDef; before: Flags; members: Member[] }): ReactNode {
  const ch = scene.id.slice(0, 3);
  // Read once, when the page is opened, as `rpg-story` reads them.
  const [place, setPlace] = useState<Place>({ section: scene.sections[0]!.id, i: 0, facts: before, left: {} });
  const [n, setN] = useState(0);
  const names = { a: members[0]?.name ?? 'Juniper', b: members[1]?.name ?? 'Bartholomew' };
  const { beat, at } = seek(scene, place);
  const go = (next: Place): void => {
    setPlace(next);
    setN(n + 1);
    const end = seek(scene, next);
    if (!end.beat) void db.update<Flags>(COLL, DOC, (cur) => ({ ...cur, ...end.at.left }));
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
  const now = show(c, beat, ch);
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
          ? { choices: now.choices.map(({ to: _to, set: _set, ...choice }) => choice), onChoice: (id: Id) => {
            const o = now.choices!.find((x) => x.id === id)!;
            go({ section: o.to ?? at.section, i: o.to ? 0 : at.i + 1, facts: { ...at.facts, ...o.set }, left: { ...at.left, ...o.set } });
          } }
          : { onNext: () => go({ ...at, i: at.i + 1 }) })}
      />
    </div>
  );
}

const KIND: Record<string, string> = { beat: 'Story', tieup: 'Tie-up', node: 'Stop', errand: 'Errand', tending: 'Visit', festival: 'Festival' };
function Scenes({ c, ch, members }: { c: ContentIndex; ch: string; members: Member[] }): ReactNode {
  const all = useMemo(() => (c.all('scene') as SceneDef[]).filter((s) => s.id.startsWith(`${ch}-`)), [c, ch]);
  const [id, setId] = useState(all.find((s) => s.id === asked.get('scene'))?.id ?? all[0]!.id);
  const [reading, setReading] = useState(0);
  const { data, loading } = useDoc<Flags>(COLL, DOC);
  const together = usePresence().online && !asked.has('apart');
  const scene = all.find((s) => s.id === id) ?? all[0]!;
  if (loading) return <Skeleton variant="text" lines={4} />;
  const flags = data ?? {};
  return (
    <Stack gap={3}>
      <Select label="Scene" value={scene.id} onChange={(v) => { setId(v); setReading(0); }} options={all.map((s) => ({ value: s.id, label: `${KIND[s.kind]}: ${s.title}` }))} />
      {reading > 0
        ? <Reader key={`${scene.id}.${reading}`} c={c} scene={scene} before={{ ...flags, 'sys-both-here': together ? 1 : 0 }} members={members} />
        : <p className="text-ink-2">{scene.alt}</p>}
      <Button variant={reading ? 'secondary' : 'primary'} block onClick={() => setReading(reading + 1)}>{reading ? 'Open it again' : 'Open the scene'}</Button>
      <p className="text-sm text-ink-2" data-testid="flags" data-flags={JSON.stringify(flags)} data-together={together}>
        {together ? 'Both of you are here. ' : 'You are reading on your own. '}
        {Object.entries(flags).map(([k, v]) => `${k} ${v}`).join(', ') || 'Nothing decided yet.'}
      </p>
    </Stack>
  );
}

function Cast({ c, ch }: { c: ContentIndex; ch: string }): ReactNode {
  const own = <T extends { id: Id }>(kind: 'looseEnd' | 'snarl'): T[] => (c.all(kind) as T[]).filter((x) => x.id.startsWith(`${ch}-`));
  // Everybody who says something in this chapter. Chapter 9 brings no islanders of its own.
  const scenes = (c.all('scene') as SceneDef[]).filter((s) => s.id.startsWith(`${ch}-`));
  const voices = [...new Set(scenes.flatMap((s) => s.sections.flatMap((x) => x.beats.flatMap((b) => (b.k === 'line' ? [b.who] : [])))))];
  const foes = own<LooseEndDef>('looseEnd');
  return (
    <>
      <Section title="Who is about">
        <Stack gap={2}>
          {voices.flatMap((id) => c.get<NpcDef>('npc', id) ?? []).map((n) => (
            <Card key={n.id} padded="sm">
              <div className="flex items-center gap-3">
                <NpcPortrait npcId={n.art} size={64} decorative />
                <div className="min-w-0"><p className="font-bold">{n.name}</p><p className="text-sm text-ink-2">{n.role}</p></div>
              </div>
            </Card>
          ))}
        </Stack>
      </Section>
      {foes.length > 0 && (
        <Section title="In a tangle">
          <Stack gap={2}>
            {foes.map((e) => (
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
              <Card key={s.id} padded="sm" data-testid="snarl">
                <div className="mx-auto w-fit"><SnarlFigure snarlId={s.art} phase={0} knots={[]} size={220} name={s.name} /></div>
                <p className="text-center font-display text-xl">{s.name}</p>
                <p className="mt-1 text-center text-sm text-ink-2">{c.line(s.phases[0]!.sayLineId ?? '')}</p>
              </Card>
            ))}
          </Stack>
        </Section>
      )}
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
                <p className="flex flex-wrap items-center gap-x-2 font-bold">
                  {i.name}{i.twin && <Badge tone="accent">Twin</Badge>}{i.storied && <Badge tone="accent">Storied</Badge>}
                </p>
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
  const [ch, setCh] = useState(CHAPTERS.find((x) => x.value === asked.get('ch'))?.value ?? 'ch7');
  const [view, setView] = useState(VIEWS.find((x) => x.value === asked.get('view'))?.value ?? 'scene');
  const { index, status, retry } = useContent([ch]);
  const ready = status === 'ready' && index && me && space;
  return (
    <Screen title={ready ? index.chapter(ch).title : 'Deeps bench'} subtitle="Chapters 7 to 9, for reading" back={false} tone="adventure">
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
