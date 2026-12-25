// Paying out what a stalk has earned (spec 4.4, 7). What is owed is read from the stored stalk, so an app closed at
// the wrong moment loses nothing; the keys make a second phone doing the same a no-op.
import { link } from '@/core/nav';
import { activity, notify, rewards } from '@/core/services';
import { COPY } from '../content/copy';
import { ID, REWARD } from './constants';
import { fill } from './text';
import type { Owed, StalkDoc } from './types';

const stalkLink = (itemId: string) => link(ID, `/stalk/${itemId}`);

/** Grants one milestone after the other. Rejects when one could not be handed over, so nothing is marked as paid. */
export async function payOut(owed: readonly Owed[], stalk: StalkDoc, title: string): Promise<void> {
  const id = stalk.itemId;
  const grant = (reason: string, key: string, amount: { shells?: number; pearls?: number; xp?: number }) =>
    rewards.grant({ feature: ID, reason: `pet.holdfast.${reason}`, key: `${ID}:${key}`, ...amount });
  for (const o of owed) {
    if (o.t === 'lantern') {
      await grant('lantern', `lantern:${id}:${o.n}`, REWARD.lantern);
      if (o.n === 1) await activity.post({ feature: ID, text: fill(COPY.feedLantern, { title }), icon: '🏮', link: stalkLink(id), together: true, key: `${ID}:lantern1:${id}` });
    } else if (o.t === 'canopy') {
      await grant('canopy', `canopy:${id}`, REWARD.canopy);
      await activity.post({ feature: ID, text: fill(COPY.feedCanopy, { title }), icon: '🌿', link: stalkLink(id), together: Object.keys(stalk.took).length > 1, key: `${ID}:canopy:${id}` });
    } else if (o.t === 'frond') {
      await grant('frond', `frond:${id}:${o.n}`, REWARD.frond);
    } else {
      await grant('twin', `pearl:${id}`, REWARD.twin);
    }
  }
}

/** Sent by the one phone whose pass reached the light. */
export function tellCanopy(itemId: string, title: string): void {
  void notify.partner({ feature: ID, kind: 'info', title: fill(COPY.canopyNote, { title }), link: stalkLink(itemId), key: `${ID}:canopy:${itemId}` })
    .catch((error: unknown) => console.warn(`[${ID}] the note stayed behind`, error));
}

export const plantedKey = (itemId: string): string => `${ID}:planted:${itemId}`;
export const joinedKey = (itemId: string, who: string): string => `${ID}:joined:${itemId}:${who}`;
/** Takes an answered note out of the inbox. */
export function clearNote(key: string): void {
  void notify.clear(key).catch((error: unknown) => console.warn(`[${ID}] a note could not be put away`, error));
}
