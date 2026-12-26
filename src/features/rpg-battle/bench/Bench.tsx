// Development only: two people, one fight. Both phones press the same button and land in the same run.
import { lazy, Suspense, useState, type JSX } from 'react';
import { link, useNav } from '@/core/nav';
import { Button, Card, Screen, Section, Stack, TextField, toast } from '@/core/ui';
import { defaultLoadout, knownSkillsAt, useContent } from '@/kits/rpg-content';
import type { CallingId, HeroBuild, Id, NodeKind } from '@/kits/rpg-engine';
import { RpgScreen, RpgUiProvider } from '@/kits/rpg-ui';
import { rpg, RpgError, RpgGate, useExpedition, useParty, useReachable } from '@/kits/rpg-save';
import { FooterSlot } from '../phases/frame';
import { pickLine, HINTS, REGROUPS, say } from '../strings';

const Regroup = lazy(() => import('../phases/Regroup'));

const FIGHTS: readonly { label: string; kind: NodeKind; defId: Id; together?: true }[] = [
  { label: 'Loose threads', kind: 'untangle', defId: 'ch0-enc-loose-threads' },
  { label: 'Sock drawer', kind: 'untangle', defId: 'ch0-enc-sock-drawer' },
  { label: 'Harbor Knot', kind: 'snarl', defId: 'ch0-enc-harbor-knot' },
  { label: 'Harbor Knot for two', kind: 'snarl', defId: 'ch0-enc-harbor-knot', together: true },
];
const LOOKS: Partial<Record<CallingId, HeroBuild['look']>> = {
  breakwater: { kin: 'otter', fur: 'driftwood-gray', face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder', palette: { main: '#777C8E', accent: '#E3E3E6', trim: '#D98A2B' } },
  whipcord: { kin: 'otter', fur: 'river-brown', face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder', palette: { main: '#8A5A3B', accent: '#F1DFC4', trim: '#2F7F86' } },
};
const isFight = (kind: NodeKind): boolean => kind === 'untangle' || kind === 'knotty' || kind === 'snarl';
const trouble = (err: unknown): void => { toast(err instanceof RpgError ? err.reason : String(err), { tone: 'warn' }); };

function HeroMaker(): JSX.Element {
  const { index } = useContent();
  const [name, setName] = useState('');
  const make = (calling: CallingId): void => {
    if (!index) return;
    const idsOf = (kind: string): Id[] => (index.all(kind) as { id: Id }[]).map((x) => x.id);
    const temps = idsOf('temperament');
    const at = calling === 'breakwater' ? 0 : 2;
    rpg.createHero({
      name, calling, origin: idsOf('origin')[at]!, temperaments: [temps[at]!, temps[at + 1]!], look: LOOKS[calling]!, traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 },
      skillIds: defaultLoadout(index, calling, 1), knownSkillIds: knownSkillsAt(index, calling, 1),
    }).catch(trouble);
  };
  return (
    <Card>
      <Stack gap={3}>
        <TextField label="Tender name" value={name} onChange={setName} />
        <Button disabled={!index || !name} onClick={() => make('breakwater')}>Sign as Breakwater</Button>
        <Button disabled={!index || !name} onClick={() => make('whipcord')}>Sign as Whipcord</Button>
      </Stack>
    </Card>
  );
}

function Launcher(): JSX.Element {
  const nav = useNav();
  const party = useParty();
  const expedition = useExpedition();
  const reach = useReachable();
  const [key, setKey] = useState('1');
  const go = (id: string): void => nav.go(`/r/${encodeURIComponent(id)}`);
  const returnTo = link('rpg-battle', '/bench');
  if (!party.me) return <HeroMaker />;
  const pip = async (): Promise<void> => {
    const id = expedition?.id ?? await rpg.startExpedition({ chapterId: 'ch0', index: 0, kind: 'short' });
    await rpg.patchExpedition(id, () => ({ tether: 3 }));
  };
  /** A fight opens here; any other stop is walked past, because its screens belong to somebody else. */
  const walk = async (nodeId: Id, fight: boolean): Promise<void> => {
    const r = await rpg.openNode(expedition!.id, nodeId);
    if (!('runId' in r)) return;
    if (fight) go(r.runId);
    else await rpg.finishRun(r.runId, { result: 'done', bundle: {} });
  };
  return (
    <Stack gap={4}>
      <Button variant="ghost" onClick={() => nav.go('/bench/regroup')}>Look at a regroup</Button>
      <Card><p data-testid="party">{[party.me, party.partner].map((h) => h?.name ?? 'Fray').join(' and ')}</p></Card>
      <TextField label="Key" value={key} onChange={setKey} />
      <Section title="A fight">
        <Stack gap={2}>
          {FIGHTS.map((f) => (
            <Button key={f.label} variant="secondary" onClick={() => { rpg.openRun({ kind: f.kind, defId: f.defId, origin: { free: true }, returnTo, key: `bench.${f.defId}.${f.together ? 'two.' : ''}${key}`, ...(f.together && { together: true }) }).then(go, trouble); }}>{f.label}</Button>
          ))}
        </Stack>
      </Section>
      <Section title="On the way, with three pips on the line">
        <Stack gap={2}>
          <Button variant="secondary" onClick={() => { pip().catch(trouble); }}>{expedition ? `Third pip (${expedition.tether})` : 'Set out with a third pip'}</Button>
          {reach.openRunId ? <Button onClick={() => go(reach.openRunId!)}>Go to the open one</Button> : reach.nodes.map((n, i) => (
            <Button key={n.id} variant="secondary" onClick={() => { walk(n.id, isFight(n.kind)).catch(trouble); }}>{`${isFight(n.kind) ? 'Fight' : 'Pass'} ${i + 1}: ${n.kind}`}</Button>
          ))}
        </Stack>
      </Section>
    </Stack>
  );
}

/** Losing takes twenty rounds of trying; the scene for it can be looked at here. */
function RegroupLook(): JSX.Element {
  const nav = useNav();
  const party = useParty();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const back = (): void => nav.go('/bench');
  return (
    <RpgScreen title="The Harbor Knot" subtitle="Round 9" scroll={false} padded={false} onBack={back}>
      <FooterSlot value={slot}>
        <div className="rpgb-fight">
          <div className="rpgb-area">
            <Suspense fallback={null}>
              <Regroup
                regionId="pebble-harbor" looks={{ ...(party.me && { a: party.me.look }), ...(party.partner && { b: party.partner.look }) }} names={{ a: party.me?.name ?? '', b: party.partner?.name ?? '' }} me="a" held={null}
                lines={[say(pickLine(REGROUPS, 1))]} banter={[{ who: 'a', text: 'You went in before I said ready.' }, { who: 'b', text: 'You had the look of someone about to say ready.' }]} hint={say(Object.values(HINTS)[0]!)}
                nearly gentler instant joining={false} partnerName="Blake" busy={false} onAgain={back} onLater={back} onGentler={back}
              />
            </Suspense>
          </div>
          <div className="rpgb-footer px-4 pb-4" ref={setSlot} />
        </div>
      </FooterSlot>
    </RpgScreen>
  );
}

export default function Bench(): JSX.Element {
  const nav = useNav();
  if (nav.match('/bench/regroup')) return <RpgUiProvider><RpgGate whenNone={<HeroMaker />}><RegroupLook /></RpgGate></RpgUiProvider>;
  return <Screen title="Untangling bench"><RpgGate whenNone={<HeroMaker />}><Launcher /></RpgGate></Screen>;
}
