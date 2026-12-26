// Something to do while the road rests: the first three doors that exist.
import type { JSX } from 'react';
import { go, link } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { Chip } from '@/core/ui';
import { rpgLinks } from '@/kits/rpg-save';
import { say } from '../strings';

export interface Door { id: string; label: string; onPress(): void }
export function doorsFor(onWaymark: () => void): Door[] {
  const doors: [string, string, () => string][] = [
    ['rpg-quests', say('chip.quests'), rpgLinks.slate], ['rpg-gear', say('chip.gear'), () => link('rpg-gear')], ['rpg-fishing', say('chip.fishing'), rpgLinks.fishing],
    ['rpg-galley', say('chip.galley'), rpgLinks.galley], ['rpg-hub', say('chip.hub'), rpgLinks.hub],
  ];
  return [
    { id: 'waymark', label: say('chip.waymark'), onPress: onWaymark },
    ...doors.filter(([id]) => getFeature(id)).map(([id, label, to]) => ({ id, label, onPress: () => go(to()) })),
  ].slice(0, 3);
}
export const Meanwhile = ({ onWaymark }: { onWaymark(): void }): JSX.Element => (
  <div className="flex flex-wrap gap-2">
    {doorsFor(onWaymark).map((d) => <Chip key={d.id} onClick={d.onPress}>{d.label}</Chip>)}
  </div>
);
