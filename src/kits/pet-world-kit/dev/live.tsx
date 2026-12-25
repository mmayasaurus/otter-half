// A signed-in bench for the two-phone scenario (e2e.play.mjs): the shared logs and the hidden coves as text, and
// the kit's public API on `window.worldKit`, so the scenario calls it the way a feature would. Development only.
import { StrictMode, useState } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { db, useConnection, useSession } from '@/core/sdk';
import { useActivity, useWallet } from '@/core/services';
import { Button, Card, Screen, Section, UiRoot } from '@/core/ui';
import { useInventory } from '@/kits/pet-goods-kit';
import { FINN, MAPLE, aboard } from '../fixtures';
import * as kit from '..';

declare global {
  interface Window { worldKit?: typeof kit & { db: typeof db; crew: (ids: string[]) => kit.CrewMember[] } }
}
/** Two sample otters, carrying the real member ids. */
const crew = (ids: string[]): kit.CrewMember[] => ids.map((memberId, i) => aboard({ ...(i ? FINN : MAPLE), memberId }));
window.worldKit = { ...kit, db, crew };

const PLACES = kit.DESTINATIONS.map((d) => d.id);

function Bench(): ReactElement {
  const { me, space } = useSession();
  const pack = kit.useWorldPack();
  const inputs = kit.useStoryInputs();
  const found = kit.useDiscoveries();
  const facts = kit.useFacts();
  const met = kit.useNeighboursMet();
  const coves = kit.useHiddenCoves();
  const goods = useInventory({ owner: 'raft' });
  const wallet = useWallet();
  const line = useConnection();
  const { items: feed } = useActivity(30);
  const [note, setNote] = useState('');
  if (!me || !space) return <p data-testid="signed-out">Signed out</p>;
  const cove = coves.find((c) => c.state === 'found');

  async function sail(): Promise<void> {
    if (!pack) return;
    const seed = `voyage-${found.length}-${inputs.seen.length}`;
    const place = PLACES[found.length % PLACES.length]!;
    const story = kit.composeVoyageStory({
      seed, destinationId: place, length: 'drift', crew: crew(space!.members.map((m) => m.id)), season: 'longlight', tide: 'mid', timeOfDay: 'day',
      seen: inputs.seen, usage: inputs.usage, owned: inputs.owned,
    }, pack);
    const result = await kit.commitStory(seed, story, space!.members.map((m) => m.id));
    setNote(`${result.newDiscovery ? 'New' : 'Seen before'}: ${kit.discovery(story.discoveryId, pack).title}`);
  }
  async function send(): Promise<void> {
    if (!cove) return;
    const result = await kit.reviveCove(cove.id, { feature: 'pet-cove' });
    setNote(result.ok ? `Word sent. ${result.items.length} gifts.` : 'The cove will hear you once you are back in signal.');
  }
  return (
    <Screen back={false} title="Two phones" subtitle={note || 'Nothing yet'} tone="cove">
      <div className="grid gap-4">
        <Card>
          <p data-testid="ready">{inputs.ready && pack ? 'ready' : 'loading'}</p>
          <p data-testid="line">{line.online ? 'online' : 'no signal'}</p>
          <p data-testid="counts">{found.length} found, {facts.length} facts, {met.length} met</p>
          <div className="mt-3 grid gap-2">
            <Button block disabled={!inputs.ready || !pack} onClick={() => void sail()}>Sail</Button>
            <Button block variant="secondary" disabled={!cove?.ready} onClick={() => void send()}>Send word to the cove</Button>
          </div>
        </Card>
        <Section title="Found">
          <ul data-testid="found" className="grid gap-2">
            {pack && found.map((f) => { const d = kit.discovery(f.id, pack); return (
              <li key={f.id} data-by={f.by.length} data-times={f.times} className="flex items-center gap-3"><kit.DiscoveryGlyph kind={d.kind} destinationId={d.destinationId} size={40} /> {d.title}</li>
            ); })}
          </ul>
        </Section>
        <Section title="Met"><div className="flex flex-wrap gap-2" data-testid="met">{met.map((m) => <kit.NeighbourArt key={m.id} id={m.id} size={64} />)}</div></Section>
        <Section title="Hidden coves">
          <ul data-testid="coves" className="grid gap-1">{coves.slice(0, 3).map((c) => <li key={c.id} data-state={c.state}>{kit.HIDDEN_COVES.find((h) => h.id === c.id)!.name}: {c.state}</li>)}</ul>
          <p data-testid="goods">{goods.filter((g) => g.via === 'keystone').map((g) => g.itemId).sort().join(' ')}</p>
          <p data-testid="pearls">{wallet.pearls}</p>
          <p data-testid="posts">{feed.filter((f) => f.text.startsWith('heard back')).length}</p>
        </Section>
      </div>
    </Screen>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(<StrictMode><Bench /><UiRoot /></StrictMode>);
