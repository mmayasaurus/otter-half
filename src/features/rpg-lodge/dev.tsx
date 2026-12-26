// Development builds only: a lodge to walk into without playing the harbor first, and an errand that takes seconds.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { now, useConnection, useMe } from '@/core/sdk';
import { rewards } from '@/core/services';
import { Button, Screen } from '@/core/ui';
import { defaultLoadout, knownSkillsAt, useContent } from '@/kits/rpg-content';
import type { ContentIndex, Id } from '@/kits/rpg-engine';
import { rpg, useCampaign, useParty, useStations, useTimers } from '@/kits/rpg-save';
import { errandsOn } from './adapters';
import { sendErrand } from './deeds';

const MATS = { 'spare-line': 30, 'tumbled-glass': 30, 'weathered-plank': 30, 'ember-salt': 30 };
const SEATS = [
  { name: 'Fern', calling: 'breakwater', fur: 'driftwood-gray', palette: { main: '#777C8E', accent: '#E3E3E6', trim: '#D98A2B' } },
  { name: 'Moss', calling: 'whipcord', fur: 'sandbar', palette: { main: '#CDAE8C', accent: '#F8EBD3', trim: '#A8472F' } },
] as const;

/** `?with=out,part&to=/s/hearth`: more to look at for a single screenshot. */
async function dress(extra: string, c: ContentIndex, me: string): Promise<string | undefined> {
  if (extra === 'part') await rpg.contribute('hearth', { shells: 20, mats: { 'spare-line': 6 } }, `dev-part-${me}`);
  const bench = (): Promise<unknown> => rpg.contribute('workbench', { shells: 60, mats: { 'spare-line': 8, 'weathered-plank': 3 } }, `dev-bench-${me}`);
  if (extra === 'bench') await bench();
  if (extra === 'later') setTimeout(() => { void bench(); }, 4000);
  if (extra === 'bunk') await rpg.setFlag('ch0', 'bunk', 3);
  if (extra === 'out' || extra === 'back') {
    const errand = errandsOn(c)[2]!;
    const id = await sendErrand(rpg, { me, slot: 1, errand, timers: [], level: 1, bunkroom: 1, at: now(), ...(extra === 'back' ? { durationMs: 500 } : {}) });
    return `/docket/${id}`;
  }
  return undefined;
}

function Seed(): ReactNode {
  const nav = useNav();
  const me = useMe();
  const { index } = useContent();
  const { campaign, status } = useCampaign();
  const { me: hero } = useParty();
  const [note, setNote] = useState('Seeding');
  const run = useRef(false);
  const latest = useRef({ campaign, hero });
  latest.current = { campaign, hero };

  useEffect(() => {
    if (!index || status === 'loading' || run.current) return;
    run.current = true;
    const seed = async (c: ContentIndex): Promise<void> => {
      const s = SEATS[latest.current.campaign ? 1 : 0];
      if (!latest.current.campaign) await rpg.createCampaign();
      if (!latest.current.hero) {
        const [t1, t2] = (c.all('temperament') as { id: Id }[]).map((x) => x.id);
        await rpg.createHero({
          name: s.name, calling: s.calling, origin: (c.all('origin') as { id: Id }[])[0]!.id, temperaments: [t1!, t2!],
          look: { kin: 'otter', fur: s.fur, face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder', palette: s.palette },
          traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 }, skillIds: defaultLoadout(c, s.calling, 1), knownSkillIds: knownSkillsAt(c, s.calling, 1),
        });
      }
      if (!latest.current.campaign?.linesTied.includes('ch0')) await rpg.tieLine('ch0');
      await rpg.grant({ mats: MATS }, `dev-lodge-${me.id}`, { to: me.id });
      await rewards.grant({ feature: 'rpg-lodge', reason: 'dev', shells: 60, key: `rpg-lodge.dev.${me.id}` });
      let docket: string | undefined;
      for (const extra of (nav.query.get('with') ?? '').split(',')) docket = (await dress(extra, c, me.id)) ?? docket;
      const to = nav.query.get('to') ?? '/';
      nav.go(to === 'docket' ? docket ?? '/' : to, { replace: true });
    };
    seed(index).catch((err: unknown) => setNote(`Seeding stopped: ${String(err)}`));
  }, [index, status, me, nav]);
  return <p role="status">{note}</p>;
}

function Quick(): ReactNode {
  const nav = useNav();
  const me = useMe();
  const { index } = useContent();
  const { me: hero, level } = useParty();
  const { online, syncing } = useConnection();
  const timers = useTimers('errand');
  const { bunkroom } = useStations();
  const seconds = Number(nav.query.get('s') ?? 6);
  const [note, setNote] = useState('Ready');
  const send = (): void => {
    const errand = index && errandsOn(index)[0];
    if (!errand || !hero) return;
    sendErrand(rpg, { me: me.id, slot: 1, errand, timers, level, bunkroom: bunkroom.level, at: now(), durationMs: seconds * 1000 })
      .then(() => nav.go('/', { replace: true }), (err: unknown) => setNote(`Sending stopped: ${String(err)}`));
  };
  return <><p role="status">{note}</p><Button disabled={!index || !hero || !online || syncing} onClick={send}>Send a quick errand</Button></>;
}

export default function Dev(): ReactNode {
  const nav = useNav();
  return <Screen title="Lodge bench">{nav.path === '/dev/quick' ? <Quick /> : <Seed />}</Screen>;
}
