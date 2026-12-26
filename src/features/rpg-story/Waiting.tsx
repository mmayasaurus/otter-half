// A moment for two while one of them is elsewhere: the kit's invitation, with this module's ways out.
import type { JSX } from 'react';
import { go } from '@/core/nav';
import { now } from '@/core/sdk';
import { getFeature } from '@/core/registry';
import { FrayMascot } from '@/kits/rpg-art-world';
import type { ChapterDef } from '@/kits/rpg-engine';
import { rpgLinks } from '@/kits/rpg-save';
import { TogetherCard } from '@/kits/rpg-ui';
import { otherSeat } from './types';
import { seatName, speak } from './rules/walk';
import type { Scene } from './useScene';

export const leaveTo = (scene: Scene): void => go(scene.run?.returnTo || rpgLinks.hub(), { replace: true });

export function Waiting({ scene, what, line, until, onFray }: {
  scene: Scene; what: string; /** The chapter's own invitation: 'crossroads' or 'tieup'. */ line: 'crossroads' | 'tieup'; until?: number; onFray(): void;
}): JSX.Element {
  const authored = scene.index.get<ChapterDef>('chapter', scene.page.chapterId)?.together?.[line];
  const seat = scene.seat ?? 'a';
  const said = authored && speak(authored, { a: seatName(scene.cast, 'a'), b: seatName(scene.cast, 'b'), hero: seatName(scene.cast, seat), other: seatName(scene.cast, otherSeat(seat)), partner: scene.partnerName });
  const elsewhere = [{ id: 'rpg-lodge', path: rpgLinks.lodge() }, { id: 'rpg-gear', path: rpgLinks.gear() }, { id: 'rpg-fishing', path: rpgLinks.fishing() }]
    .flatMap(({ id, path }) => { const f = getFeature(id); return f ? [{ id, label: f.title, onPress: () => go(path) }] : []; });
  return (
    <div className="flex flex-col gap-3">
      {said && <p className="px-2 text-center font-display text-lg leading-snug font-semibold">{said}</p>}
      <TogetherCard
        what={what} {...(until !== undefined ? { waitUntil: until, nowMs: now() } : {})} partnerName={scene.partnerName} invited
        onContinueWithFray={onFray} onElsewhere={() => leaveTo(scene)} meanwhile={elsewhere} mascot={<FrayMascot mood="holding" size={72} decorative />}
      />
    </div>
  );
}
