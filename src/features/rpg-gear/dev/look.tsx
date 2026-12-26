// Temporary: a filled bag for screenshots. ?at=/path&click=Name|Name&set=full
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { db, useSession } from '@/core/sdk';
import { UiRoot } from '@/core/ui';
import { defaultLoadout, knownSkillsAt, loadIndex } from '@/kits/rpg-content';
import { rpg } from '@/kits/rpg-save';
import { theKit } from '@/kits/rpg-save/instance';
import type { CallingId, Id, ItemSeed } from '@/kits/rpg-engine';
import App from '../App';

const q = new URLSearchParams(location.search);
const at = q.get('at') ?? '/';
const clicks = (q.get('click') ?? '').split('|').filter(Boolean);
const set = q.get('set') ?? 'some';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const item = (baseId: string, stat: 'poise' | 'power' | 'ward', value: number, more: Partial<ItemSeed> = {}): ItemSeed => ({ baseId, ilvl: 3, rarity: 0, plus: 0, stat: { id: stat, value }, ...more });

async function seed(me: string, partner: string | null): Promise<string> {
  const c = await loadIndex([]);
  const [t1, t2] = (c.all('temperament') as { id: Id }[]).map((t) => t.id);
  const build = (name: string, calling: CallingId, palette: { main: string; accent: string; trim: string }, fur: string) => ({
    name, calling, origin: 'deckhand', temperaments: [t1!, t2!] as [Id, Id],
    look: { kin: 'otter' as const, fur, face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder', palette },
    traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 }, skillIds: defaultLoadout(c, calling, 1), knownSkillIds: knownSkillsAt(c, calling, 1),
  });
  if (set === 'none') return '/';
  await rpg.createHero(build('Pebble', 'breakwater', { main: '#777C8E', accent: '#E3A857', trim: '#D98A2B' }, 'driftwood-gray'));
  const { store } = theKit();
  if (partner && set !== 'alone') {
    const mine = db.get<Record<string, unknown>>('rpg-save.heroes', me)!.data;
    await db.set('rpg-save.heroes', partner, { ...mine, ...build('Moss', 'whipcord', { main: '#5E7F63', accent: '#C76B5A', trim: '#E3E3E6' }, 'driftwood-gray'), memberId: partner, seat: 'b' });
    await db.merge('rpg-save.campaign', 'main', { seats: { b: partner } });
  }
  void store;
  if (set === 'empty') return '/';
  await rpg.grant({ mats: { 'spare-line': 24, 'tumbled-glass': 7, 'weathered-plank': 2, 'claim-ticket': 1, 'spare-part': 1, 'true-word': 2, 'sturdy-patch': 1 } }, 'look.mats', { to: me });
  const got = await rpg.grant({ items: [
    item('it-second-best-oar', 'power', 4, { rarity: 1, traitId: 'tr-patient', plus: 2 }), item('it-lucky-bailer', 'power', 6, { rarity: 2, traitId: 'tr-early-riser' }),
    item('it-sensible-vest', 'poise', 5, { rarity: 1 }), item('it-working-whistle', 'ward', 4), item('it-good-pebble', 'ward', 3, { rarity: 1 }), item('it-needle', 'power', 5, { rarity: 1 }),
    item('it-bent-boat-hook', 'power', 3), item('it-sensible-vest', 'poise', 2), item('it-from-another-build', 'poise', 4), item('it-oar-for-two', 'power', 9, { rarity: 3, traitId: 'tr-good-company' }),
  ] }, 'look.items', { to: me });
  const uids = got.items[me]!;
  await rpg.equip('tool', uids[0]!); await rpg.equip('garb', uids[2]!); await rpg.equip('memento', uids[4]!);
  if (set === 'full') await rpg.grant({ items: Array.from({ length: 28 }, (_, i) => item(['it-sensible-vest', 'it-second-best-oar', 'it-working-whistle', 'it-lucky-bailer'][i % 4]!, (['poise', 'power', 'ward', 'power'] as const)[i % 4]!, 2 + (i % 5))) }, 'look.many', { to: me });
  if (set === 'full') await rpg.grant({ items: Array.from({ length: 28 }, (_, i) => item(['it-bent-boat-hook', 'it-second-best-oar', 'it-nice-door-bell', 'it-chipped-tea-tin'][i % 4]!, (['power', 'power', 'poise', 'ward'] as const)[i % 4]!, 2 + (i % 5), { rarity: (i % 7 === 0 ? 1 : 0) })) }, 'look.more', { to: me });
  if (partner && set !== 'alone') {
    await rpg.grant({ mats: { 'spare-line': 5, 'ember-salt': 1 } }, 'look.theirs', { to: partner });
    const their = (await rpg.grant({ items: [item('it-thread', 'power', 5, { rarity: 1 }), item('it-eleven-pocket-apron', 'poise', 4)] }, 'look.b', { to: partner })).items[partner]!;
    await db.merge('rpg-save.heroes', partner, { equip: { tool: their[0], garb: their[1] } });
    const back = async (uid: string, note?: string) => db.merge('rpg-save.items', uid, { giftedBy: partner, foundBy: partner, ...(note ? { note } : {}) });
    await back(uids[1]!, 'I tested it. Results were encouraging, and slightly damp.');
    await db.merge('rpg-save.items', uids[3]!, { foundBy: partner });
    await db.set('rpg-gear.deliveries', 'look1', { v: 1, id: 'look1', from: partner, to: me, materialId: 'spare-line', n: 4, state: 'sent', at: Date.now() });
  }
  return at.replace(/:(\d+)/, (_, n: string) => uids[Number(n)]!);
}

function find(name: string): HTMLElement | undefined {
  const all = [...document.querySelectorAll<HTMLElement>('button,[role=radio],[role=checkbox]')].reverse();
  const label = (e: HTMLElement) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim();
  return all.find((e) => label(e) === name) ?? all.find((e) => label(e).includes(name));
}
function Shell() {
  const { me, partner } = useSession();
  return me ? <Go me={me.id} partner={partner?.id ?? null} /> : <p>Signed out</p>;
}
let started = false;
function Go({ me, partner }: { me: string; partner: string | null }) {
  if (!started) {
    started = true;
    void (async () => {
      await Promise.all(['campaign', 'heroes', 'items', 'mats'].map((k) => db.load(`rpg-save.${k}`)));
      const path = await seed(me, partner).catch((e: unknown) => { document.body.prepend(String(e)); return '/'; });
      history.replaceState(null, '', `/f/rpg-gear${path === '/' ? '' : path}`);
      root.render(<StrictMode><UiRoot /><App /></StrictMode>);
      await wait(500);
      for (const name of clicks) {
        if (/^\d+$/.test(name)) { await wait(Number(name)); continue; }
        const el = find(name);
        if (el) el.click(); else document.body.append(`no button "${name}"`);
        await wait(650);
      }
      document.title = 'ready';
    })();
  }
  return <p>Filling the bag</p>;
}
const root = createRoot(document.getElementById('root')!);
root.render(<Shell />);
