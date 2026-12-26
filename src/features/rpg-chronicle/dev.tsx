// Development builds only (spec 11.5): writes the fixture book into the shared documents and turns its switches. The one
// place in this module that writes documents of other modules. It never ships.
import { useEffect, useRef, useState, type JSX } from 'react';
import { useNav } from '@/core/nav';
import { db, now, useMe } from '@/core/sdk';
import { Button, Card, Screen, Switch } from '@/core/ui';
import { defaultLoadout, knownSkillsAt, loadIndex } from '@/kits/rpg-content';
import type { Id } from '@/kits/rpg-engine';
import { COLLECTIONS, rpg, RpgGate, useCampaign, useParty, useStations } from '@/kits/rpg-save';
import { buildBook, FX } from './fixture';
import { bench, FESTIVALS, pagesOf } from './sources';

const SEATS = [
  { name: 'Moss', calling: 'breakwater', fur: 'driftwood-gray', palette: { main: '#777C8E', accent: '#E3E3E6', trim: '#D98A2B' } },
  { name: 'Pip', calling: 'whipcord', fur: 'sandbar', palette: { main: '#CDAE8C', accent: '#F8EBD3', trim: '#A8472F' } },
] as const;

async function join(second: boolean): Promise<void> {
  const c = await loadIndex([FX]);
  const s = SEATS[second ? 1 : 0];
  const ids = (kind: string): Id[] => (c.all(kind) as { id: Id }[]).map((x) => x.id);
  if (!second) await rpg.createCampaign();
  await rpg.createHero({
    name: s.name, calling: s.calling, origin: ids('origin')[0]!, temperaments: [ids('temperament')[0]!, ids('temperament')[1]!],
    look: { kin: 'otter', fur: s.fur, face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder', palette: s.palette },
    traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 }, skillIds: defaultLoadout(c, s.calling, 1), knownSkillIds: knownSkillsAt(c, s.calling, 1),
  });
  await db.merge(COLLECTIONS.campaign, 'main', { chapterId: FX });
}

/** Everything but the heroes: entries, scene pages, the festival, the codex and the knot in the campaign. */
async function write(a: string, b: string | null): Promise<void> {
  const book = buildBook({ a, b, aName: SEATS[0].name, bName: SEATS[1].name, now: now() - 60_000 });
  for (const e of await db.fetch(COLLECTIONS.yarn)) await db.del(COLLECTIONS.yarn, e.id);
  for (const e of book.yarn) await db.set(COLLECTIONS.yarn, e.id, { v: 1, ...e });
  for (const [id, page] of Object.entries(book.pages)) await db.set(pagesOf(FX), id, page);
  await db.set(FESTIVALS, FX, book.festival);
  for (const x of book.codex) await db.set(COLLECTIONS.codex, `looseEnd.${x.id}`, { v: 1, kind: 'looseEnd', id: x.id, firstAt: x.firstAt, by: 'both', count: x.count });
  await db.merge(COLLECTIONS.campaign, 'main', { linesTied: [FX], stars: [{ id: 'fx-star', name: 'Second Helping', chapterId: FX, by: a, at: now() }] });
}

/** `/dev/to?at=/c/fx0&hearth=5` fills the book of a new Raft and opens it there, so that one screenshot can show any page. */
function Straight(): JSX.Element {
  const nav = useNav();
  const me = useMe();
  const begun = useRef(false);
  const [note, setNote] = useState('Writing');
  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    const ask = new URLSearchParams(window.location.search);
    void (async () => {
      await join(false);
      if (!ask.has('empty')) await write(me.id, null);
      const level = Number(ask.get('hearth') ?? 1);
      await db.set(COLLECTIONS.stations, 'hearth', { v: 1, stationId: 'hearth', level, progress: {}, builtAt: [] });
      if (level > 1) await rpg.discover('splice', 'breakwater-whipcord', 'both');
      bench.offline = ask.has('offline');
      nav.go(ask.get('at') ?? '/', { replace: true });
    })().catch((err: unknown) => setNote(String(err)));
  }, [me.id, nav]);
  return <Screen title="Yarn bench"><p role="status">{note}</p></Screen>;
}

export default function Bench(): JSX.Element {
  const nav = useNav();
  if (nav.path === '/dev/to') return <Straight />;
  return <RpgGate whenNone={<Desk />}><Desk /></RpgGate>;
}

function Desk(): JSX.Element {
  const nav = useNav();
  const me = useMe();
  const { campaign } = useCampaign();
  const party = useParty();
  const hearth = useStations().hearth?.level ?? 1;
  const [note, setNote] = useState('Ready');
  const [offline, setOffline] = useState(bench.offline);
  const run = (what: string, work: () => Promise<unknown>): void => {
    setNote(`${what} ...`);
    work().then(() => setNote(`${what}: done`), (err: unknown) => setNote(`${what}: ${String(err)}`));
  };
  const other = party.partner?.memberId ?? null;
  const [a, b] = party.seat === 'b' ? [other ?? me.id, me.id] : [me.id, other];
  return (
    <Screen title="Yarn bench">
      <div className="flex flex-col gap-3 pb-6">
        <p role="status" data-testid="note">{note}</p>
        <p data-testid="facts">{`Tender: ${party.me?.name ?? 'none'} · With: ${party.partner?.name ?? 'nobody'} · Hearth: ${hearth}`}</p>
        <Card className="flex flex-col gap-2">
          <Button disabled={party.me !== undefined} onClick={() => run('Join', () => join(campaign !== null))}>Make my Tender</Button>
          <Button disabled={!party.me} onClick={() => run('Seed', () => write(a, b))}>Write the fixture book</Button>
          <Button variant="secondary" onClick={() => nav.go('/')}>Open the book</Button>
        </Card>
        <Card className="flex flex-col gap-2">
          {['breakwater-whipcord', 'whipcord-breakwater'].map((id) => <Button key={id} variant="secondary" disabled={!campaign} onClick={() => run(id, () => rpg.discover('splice', id, 'both'))}>{`Tie ${id}`}</Button>)}
          <Button variant="secondary" disabled={!campaign} onClick={() => run('Stranger', () => rpg.discover('looseEnd', 'le-from-tomorrow', 'both'))}>Settle a stranger</Button>
        </Card>
        <Card className="flex flex-col gap-2">
          {[1, 2, 3, 4, 5].map((level) => <Button key={level} size="sm" variant="secondary" disabled={!campaign} onClick={() => run(`Hearth ${level}`, () => db.set(COLLECTIONS.stations, 'hearth', { v: 1, stationId: 'hearth', level, progress: {}, builtAt: [] }))}>{`Hearth level ${level}`}</Button>)}
          <Switch label="Content offline" value={offline} onChange={(on) => { bench.offline = on; setOffline(on); }} />
        </Card>
      </div>
    </Screen>
  );
}
