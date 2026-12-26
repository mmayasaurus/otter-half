// What is better with two (spec 4.6): a moment that keeps, and a Pair Knack to pick. Never what somebody has not done.
import type { Ref } from 'react';
import { useMe, usePartner, now } from '@/core/sdk';
import { Button, Card, ListRow } from '@/core/ui';
import { FrayMascot } from '@/kits/rpg-art-world';
import { rpgLinks, rpgMoments } from '@/kits/rpg-save';
import { TogetherCard } from '@/kits/rpg-ui';
import { toastError, useGoTo } from './actions';
import type { Hub } from './input';
import type { Thing } from './resolve';
import type { SeenApi } from './seen';
import { S } from './strings';

const INVITED_MAX = 8;
export function ForTwoCard({ hub, seen, run, ref }: { hub: Hub; seen: SeenApi; run(thing: Thing): void; ref: Ref<HTMLDivElement> }) {
  const goTo = useGoTo();
  const meId = useMe().id;
  const partner = usePartner();
  const { forTwo, knack, party, resolved, openRunIds } = hub;
  if (!forTwo && !knack) return null;

  const link = forTwo ? rpgLinks.run(forTwo.run) : '';
  const invited = forTwo !== null && (forTwo.run.openedBy === meId || seen.seen.invited.includes(forTwo.run.id));
  const invite = (runId: string): void => {
    void rpgMoments.waiting('together', runId, link).then(() => {
      seen.patch((s) => ({ invited: [...s.invited.filter((id) => id !== runId && openRunIds.includes(id)), runId].slice(-INVITED_MAX) }));
    }).catch(toastError);
  };
  return (
    <div ref={ref} className="flex flex-col gap-2.5" data-testid="hub-for-two">
      {forTwo && (
        <>
          <TogetherCard
            what={forTwo.title} mascot={<FrayMascot mood="holding" size={72} decorative />}
            {...(forTwo.gate.state === 'waiting' && forTwo.gate.until !== undefined ? { waitUntil: forTwo.gate.until, nowMs: now() } : {})}
            // the button itself appears once the wait is over; until then this is what makes the card say how long Fray holds on
            onContinueWithFray={() => goTo(link)}
            onElsewhere={() => run(resolved.primary)}
            partnerName={partner?.name ?? ''} invited={invited}
            {...(!invited && !party.partnerHere ? { onInvite: () => invite(forTwo.run.id) } : {})}
            meanwhile={[resolved.primary, ...resolved.also].map((t) => ({ id: t.key, label: t.label, onPress: () => run(t) }))}
          />
          {forTwo.gate.state === 'waiting' && <Button block variant="ghost" onClick={() => goTo(link)}>{S['two.half']}</Button>}
        </>
      )}
      {knack && (
        <Card padded={false}>
          <ListRow leading="🪢" title={S['two.knack']} subtitle={S['two.knack.sub']} chevron onClick={() => goTo(rpgLinks.hero(meId, 'knacks'))} />
        </Card>
      )}
    </div>
  );
}
