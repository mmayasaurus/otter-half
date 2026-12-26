// What is still open at the party, on any later day (spec 3.9).
import type { JSX } from 'react';
import { go } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { Button } from '@/core/ui';
import { RpgScreen } from '@/kits/rpg-ui';
import { againLink, useParty } from './rewards';
import { partyOver } from './rules/festival';
import { StarCard } from './StarCard';
import { STRINGS } from './strings';
import { t } from './parts';
import { ToastCard } from './ToastCard';
import { leaveTo } from './Waiting';
import type { Scene } from './useScene';

/** Optional, never announced, and still there on a later day. */
export function KettleRow({ runId }: { runId: string }): JSX.Element | null {
  if (!getFeature('rpg-campfire')) return null;
  return (
    <button type="button" className="flex min-h-14 w-full items-center gap-3 rounded-card bg-surface-2 px-4 py-2.5 text-left active:scale-[0.99]" onClick={() => go(`/f/rpg-campfire/evening/${encodeURIComponent(runId)}`)}>
      <span className="text-2xl" aria-hidden="true">🫖</span>
      <span><span className="block leading-tight font-bold">{STRINGS.kettleStay}</span><span className="block text-sm text-ink-2">{STRINGS.kettleSub}</span></span>
    </button>
  );
}

export function Festival({ scene }: { scene: Scene }): JSX.Element {
  const tied = scene.run ? scene.run.status === 'done' && scene.run.kind === 'tieup' : scene.page.doneAt !== undefined;
  const f = useParty(scene, tied);
  const over = partyOver(f, scene.cast, scene.star);
  return (
    <RpgScreen title={STRINGS.festival} subtitle={scene.regionName} regionId={scene.page.regionId} party={scene.party} onBack={() => leaveTo(scene)}>
      <div className="flex flex-col gap-4 pb-6" data-testid="festival">
        {!tied ? <p className="py-8 text-center text-ink-2">{STRINGS.noParty}</p> : (
          <>
            <p className="text-center leading-snug font-semibold text-ink-2">{over ? STRINGS.partyDone : t(STRINGS.festivalAt, { region: scene.regionName })}</p>
            <ToastCard scene={scene} f={f} />
            <StarCard scene={scene} f={f} />
            <KettleRow runId={scene.runId} />
            <Button block variant="ghost" onClick={() => go(againLink(scene.runId))}>{STRINGS.again}</Button>
          </>
        )}
      </div>
    </RpgScreen>
  );
}
