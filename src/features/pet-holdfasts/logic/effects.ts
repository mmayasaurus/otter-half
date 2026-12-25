// What a successful checkpoint pass sets off, once per moment (spec 7). Every call carries its key.
import { link } from '@/core/nav';
import { activity, notify, rewards, stats } from '@/core/services';
import { COPY } from '../content/copy';
import { ID, REWARD } from './constants';
import { fill } from './text';
import type { GrowthEvent, StalkDoc } from './types';

const quiet = (task: Promise<unknown>): void => { task.catch((error: unknown) => console.warn(`[${ID}] a milestone will have to wait`, error)); };

export function runEffects(events: readonly GrowthEvent[], stalk: StalkDoc, title: string, paired: boolean): void {
  const id = stalk.itemId;
  const to = link(ID, `/stalk/${id}`);
  const grant = (reason: string, key: string, amount: { shells?: number; pearls?: number; xp?: number }): void =>
    quiet(rewards.grant({ feature: ID, reason: `pet.holdfast.${reason}`, key: `${ID}:${key}`, ...amount }));
  const together = Object.keys(stalk.took).length > 1;
  for (const e of events) {
    if (e.t === 'lantern') {
      grant('lantern', `lantern:${id}:${e.n}`, REWARD.lantern);
      if (e.n === 1) quiet(activity.post({ feature: ID, text: fill(COPY.feedLantern, { title }), icon: '🏮', link: to, together: true, key: `${ID}:lantern1:${id}` }));
    } else if (e.t === 'canopy') {
      grant('canopy', `canopy:${id}`, REWARD.canopy);
      quiet(activity.post({ feature: ID, text: fill(COPY.feedCanopy, { title }), icon: '🌿', link: to, together, key: `${ID}:canopy:${id}` }));
      quiet(stats.record(ID, { result: 'done', mode: 'canopy', vs: paired ? 'partner' : 'solo', key: `${ID}:canopy:${id}` }));
      if (paired) quiet(notify.partner({ feature: ID, kind: 'info', title: fill(COPY.canopyNote, { title }), link: to, key: `${ID}:canopy:${id}` }));
    } else if (e.t === 'frond') {
      grant('frond', `frond:${id}:${e.n}`, REWARD.frond);
    } else if (e.t === 'pearl') {
      grant('twin', `pearl:${id}`, REWARD.twin);
    }
  }
}
