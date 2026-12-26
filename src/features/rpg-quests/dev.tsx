// Development builds only: a slate to walk into without playing the harbor first, runs that finish at a tap, and other days.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { go, useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Screen } from '@/core/ui';
import { defaultLoadout, knownSkillsAt, useContent } from '@/kits/rpg-content';
import type { ContentIndex, Id } from '@/kits/rpg-engine';
import { rpg, rpgMoments, useCampaign, useParty, useRun } from '@/kits/rpg-save';
import { setDevState } from './devday';

const SEATS = [
  { name: 'Fern', calling: 'breakwater', fur: 'driftwood-gray', palette: { main: '#777C8E', accent: '#E3E3E6', trim: '#D98A2B' } },
  { name: 'Moss', calling: 'whipcord', fur: 'sandbar', palette: { main: '#CDAE8C', accent: '#F8EBD3', trim: '#A8472F' } },
] as const;

/** A morning of everything: whatever the slate asks for, most of it has been done. Written down as a finished run would. */
async function morning(me: string, defId: Id): Promise<void> {
  const data = { result: 'cleared', tally: 'c6u4', splice: 'dev', band: 'clean', defId };
  const kinds = ['run.untangle', 'run.untangle', 'run.untangle', 'run.knotty', 'run.snarl', 'run.camp', 'run.camp', 'run.scene', 'run.scene', 'run.scene', 'run.cache', 'run.trader',
    'gift.given', 'gift.given', 'errand.back', 'errand.back', 'waymark.left', 'waymark.left'];
  for (const kind of kinds) await rpg.say({ by: me, kind, chapterId: 'ch0', data });
  rpgMoments.bump('rpg.fish', 2);
  rpgMoments.bump('rpg.insync', 2);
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
      // `?tie=0`: before the harbor is untied
      if (nav.query.get('tie') !== '0' && !latest.current.campaign?.linesTied.includes('ch0')) await rpg.tieLine('ch0');
      setDevState({ shift: 0, practice: nav.query.get('fx') === '1' });
      // more to look at for a single screenshot: a morning of odd jobs, and an errand that is under way
      if (nav.query.get('with') === 'busy') {
        await morning(me.id, 'ch0-enc-sock-drawer');
        await rpg.questStep('ch0-q-sole-mates', 'start');
      }
      nav.go(nav.query.get('to') ?? '/', { replace: true });
    };
    seed(index).catch((err: unknown) => setNote(`Seeding stopped: ${String(err)}`));
  }, [index, status, me, nav]);
  return <p role="status">{note}</p>;
}

/** `/dev/finish/:runId`: the run is over and went well. */
function Finish({ id }: { id: string }): ReactNode {
  const me = useMe();
  const run = useRun(id);
  const [note, setNote] = useState('Finishing');
  const once = useRef(false);
  useEffect(() => {
    if (!run || once.current) return;
    once.current = true;
    if (run.status !== 'open') { go(run.returnTo, { replace: true }); return; }
    rpg.finishRun(id, { result: 'cleared', bundle: {}, took: [me.id] }).then(() => go(run.returnTo, { replace: true }), (err: unknown) => setNote(`Stopped: ${String(err)}`));
  }, [run, id, me.id]);
  return <p role="status">{note}</p>;
}

/** `/dev/morning`: the same morning, on a slate that exists already. */
function Morning(): ReactNode {
  const nav = useNav();
  const me = useMe();
  const [note, setNote] = useState('A busy morning');
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    morning(me.id, 'dev').then(() => nav.go('/', { replace: true }), (err: unknown) => setNote(`Stopped: ${String(err)}`));
  }, [nav, me.id]);
  return <p role="status">{note}</p>;
}

/** `/dev/day/:n`: this tab lives n days from now. */
function Shift({ n }: { n: number }): ReactNode {
  const nav = useNav();
  useEffect(() => { setDevState({ shift: n }); nav.go('/', { replace: true }); }, [n, nav]);
  return null;
}

export default function Dev(): ReactNode {
  const nav = useNav();
  const finish = nav.match('/dev/finish/:runId')?.runId;
  const shift = nav.match('/dev/day/:n')?.n;
  return (
    <Screen title="Slate bench">
      {finish ? <Finish id={finish} /> : nav.path === '/dev/morning' ? <Morning /> : shift ? <Shift n={Number(shift)} /> : <Seed />}
    </Screen>
  );
}
