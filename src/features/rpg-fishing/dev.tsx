// Development builds only: a campaign with two islands tied, so that nobody has to play to the jetty first; and every fish on one page.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Screen } from '@/core/ui';
import { defaultLoadout, knownSkillsAt, useContent } from '@/kits/rpg-content';
import type { ContentIndex, Id } from '@/kits/rpg-engine';
import { rpg, useCampaign, useParty } from '@/kits/rpg-save';
import { ODDITIES, SPECIES } from './content';
import { FishArt, Hooks } from './ui/FishArt';

const SEATS = [
  { name: 'Fern', calling: 'breakwater', fur: 'driftwood-gray', palette: { main: '#777C8E', accent: '#E3E3E6', trim: '#D98A2B' } },
  { name: 'Moss', calling: 'whipcord', fur: 'sandbar', palette: { main: '#CDAE8C', accent: '#F8EBD3', trim: '#A8472F' } },
] as const;

/** `/dev/seed?tie=ch0,ch1`: the campaign, my Tender, and those lines tied. */
function Seed(): ReactNode {
  const nav = useNav();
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
      for (const id of (nav.query.get('tie') ?? 'ch0,ch1').split(',').filter(Boolean)) {
        if (!latest.current.campaign?.linesTied.includes(id)) await rpg.tieLine(id);
      }
      nav.go(nav.query.get('to') ?? '/', { replace: true });
    };
    seed(index).catch((err: unknown) => setNote(`Seeding stopped: ${String(err)}`));
  }, [index, status, nav]);
  return <p role="status">{note}</p>;
}

function Gallery(): ReactNode {
  return (
    <div className="grid grid-cols-3 gap-3">
      {[...SPECIES, ...ODDITIES].map((e) => <figure key={e.id} className="flex flex-col items-center gap-1 text-center text-sm"><FishArt id={e.id} size={104} /><FishArt id={e.id} size={48} silhouette /><figcaption>{e.name}</figcaption></figure>)}
      <Hooks both={false} title="one" size={48} /><Hooks both title="both" size={48} />
    </div>
  );
}

export default function Dev(): ReactNode {
  const nav = useNav();
  return <Screen title="Fishing bench">{nav.path === '/dev/fish' ? <Gallery /> : <Seed />}</Screen>;
}
