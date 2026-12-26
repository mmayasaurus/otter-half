// One island (spec 3.4), opened from the chart and kept in the address.
import { Button, Sheet } from '@/core/ui';
import type { RegionDef } from '@/kits/rpg-engine';
import { RegionBackdrop } from '@/kits/rpg-art-world';
import type { IslandState, RegionId } from '@/kits/rpg-art-world';
import { manifest } from '@/kits/rpg-content';
import { rpgLinks } from '@/kits/rpg-save';
import { useGoTo } from './actions';
import { regionName } from './derive';
import type { Hub } from './input';
import { BEATS, S, say } from './strings';

export function IslandSheet({ regionId, state, hub, onClose }: { regionId: RegionId; state: IslandState; hub: Hub; onClose(): void }) {
  const goTo = useGoTo();
  const { campaign, content, progress } = hub;
  const entry = manifest.chapters.find((c) => c.regionId === regionId);
  const blurb = content.index?.get<RegionDef>('region', regionId)?.blurb;
  const star = campaign?.stars.find((s) => s.chapterId === entry?.id)?.name;
  const flagged = state === 'tied' && hub.has('rpg-quests') && hub.flags.includes(regionId);
  // the pack the couple stands before may be known to be missing only once it was asked for
  const available = entry?.id === hub.chapter.id ? hub.chapter.available : entry?.available === true;

  const lines: string[] = [];
  if (state === 'far') lines.push(S['island.far']);
  if (state === 'reachable' && available) lines.push(say('island.next', { title: entry?.title ?? '' }));
  if ((state === 'reachable' || state === 'current') && !available) lines.push(S['island.inking']);
  if (state === 'current' && available) lines.push(BEATS.map((beat, k) => `${beat}: ${S[`beat.${progress.beats[k]!}`]}.`).join(' '));
  if (state === 'tied') lines.push(star ? `${S['island.tied']} ${say('island.star', { star })}` : S['island.tied']);
  if ((state === 'current' || state === 'tied') && blurb) lines.push(blurb);

  const footer = state === 'current' && hub.onALeg ? <Button block size="lg" onClick={() => goTo(rpgLinks.expedition())}>{S['island.open']}</Button>
    : flagged ? <Button block size="lg" onClick={() => goTo(rpgLinks.slate())}>{S['island.flag']}</Button> : undefined;
  return (
    <Sheet
      open onClose={onClose} title={regionName(regionId)} tone="adventure" footer={footer}
      {...(state === 'current' && entry ? { description: entry.title } : {})}
    >
      <div className="flex flex-col gap-3 pb-2" data-testid="hub-island" data-state={state}>
        {state !== 'far' && <div className="relative h-28 overflow-hidden rounded-card"><RegionBackdrop regionId={regionId} variant="scene" decorative /></div>}
        {lines.map((line) => <p key={line} className="leading-relaxed">{line}</p>)}
      </div>
    </Sheet>
  );
}
