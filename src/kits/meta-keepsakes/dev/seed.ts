// A made-up year on a made-up Raft, played through the real engine. For the demo page only.
import own from '../keepsakes';
import { KIT } from '../config';
import type { Ambient, CoreRecord } from '../kitdb';
import type { KeepsakesManifest } from '../types';
import { FakeRaft, DAY, type Phone } from './fakeRaft';

/** What a game and a Cove module would ship, to show that items may simply be an emoji. */
export const neighbours: KeepsakesManifest = {
  keystones: [
    {
      id: 'word-dive.deep-divers', moduleId: 'word-dive', title: 'Deep Divers', icon: '🤿', scope: 'raft', pace: 3,
      blurb: 'Dives the two of you have finished.', source: { stat: 'word-dive.plays' }, tiers: [5, 30, 90], unit: ['dive', 'dives'],
    },
    {
      id: 'pet-garden.green-paws', moduleId: 'pet-garden', title: 'Green Paws', icon: '🌱', scope: 'raft', pace: 4,
      blurb: 'Anemones that opened in your garden.', source: { stat: 'pet-garden.blooms' }, tiers: [4, 25, 80], unit: ['bloom', 'blooms'],
    },
  ],
  sets: [
    {
      id: 'pet-garden.window-box', moduleId: 'pet-garden', title: 'Window Box', order: 10, blurb: 'Things that like a sunny sill.',
      hint: 'Seeds turn up when an anemone opens.', rewardRef: 'pet-garden:lamp', rewardLabel: 'a lamp for the sill', link: '/logbook',
      items: ([['basil', 'Beach Basil', '🌿'], ['tulip', 'Slow Tulip', '🌷'], ['cactus', 'Polite Cactus', '🌵'], ['clover', 'Odd Clover', '☘️'],
        ['daisy', 'Dune Daisy', '🌼'], ['moss', 'Pillow Moss', '🪴']] as const).map(([slug, name, icon]) => ({
        id: `pet-garden.window-box.${slug}`, name, icon, note: 'Leans toward whoever is talking.',
      })),
    },
    {
      id: 'word-dive.torn-maps', moduleId: 'word-dive', title: 'Torn Maps', order: 20, hint: 'A piece floats up after a long dive.', link: '/logbook',
      items: ([['cove', 'Map of the Cove', '🗺️'], ['reef', 'Map of the Reef', '🧭'], ['sky', 'Map of the Sky', '🌌']] as const).flatMap(
        ([pair, name, icon]) => (['left', 'right'] as const).map((half) => ({
          id: `word-dive.torn-maps.${pair}-${half[0]}`, name, icon, half, pair, note: 'X marks nothing in particular. Yet.',
        }))),
    },
  ],
  numbers: [
    { id: 'word-dive.n-words', moduleId: 'word-dive', label: 'Words brought up', icon: '🤿', source: { stat: 'word-dive.words' } },
    { id: 'word-dive.n-h2h', moduleId: 'word-dive', label: 'Word Dive', icon: '⚔️', source: { h2h: 'word-dive' } },
    { id: 'pet-garden.n-blooms', moduleId: 'pet-garden', label: 'Anemones opened', icon: '🌱', source: { stat: 'pet-garden.blooms' } },
  ],
};

export type Scene = 'full' | 'young' | 'empty' | 'solo';
const record = (plays: [number, number], wins: [number, number], draws: number, coop = 0): CoreRecord => ({
  plays: { ann: plays[0], bob: plays[1] }, wins: { ann: wins[0], bob: wins[1] }, best: { ann: 40, bob: 38 },
  vsWins: { ann: wins[0], bob: wins[1] }, draws, together: wins[0] + wins[1] + draws + coop, coop,
});
const open = (keystones: boolean, sets = keystones): Ambient['open'] => ({ keystones, sets, firstSeason: false });

export interface Demo {
  raft: FakeRaft;
  me: Phone;
  partner: Phone | null;
}

export async function seed(scene: Scene): Promise<Demo> {
  const raft = new FakeRaft(scene === 'solo' ? ['ann'] : ['ann', 'bob']);
  const today = Date.now();
  const weeks = scene === 'full' ? 20 : scene === 'young' ? 4 : 0;
  raft.clock = today - weeks * 7 * DAY;
  raft.createdAt = raft.clock - (weeks ? 3 : 0) * DAY;
  const manifests = [own, neighbours];
  const me = raft.phone('ann', manifests, { open: open(scene === 'solo') });
  const partner = scene === 'solo' ? null : raft.phone('bob', manifests, { open: open(false) });
  const phones = partner ? [me, partner] : [me];
  const settle = async (): Promise<void> => {
    for (let i = 0; i < 2; i++) for (const p of phones) await p.book.engine.run();
  };
  await Promise.all(phones.map((p) => p.book.core.load()));
  for (let week = 1; week <= weeks && partner; week++) {
    raft.clock += 7 * DAY;
    me.book.bumpStat('word-dive.words', 41);
    me.book.bumpStat('pet-garden.blooms', 1);
    partner.book.bumpStat('pet-garden.blooms', 1);
    if (week % 2) {
      me.book.bumpStat('meta-rhythm.pawHolds', 3, { for: 'raft' });
      me.book.bumpStat('meta-home.touchSent', 2);
      partner.book.bumpStat('meta-home.touchAnswered', 1);
      partner.book.bumpStat('meta-home.touchSent', 1);
      me.book.bumpStat('meta-home.touchAnswered', 1);
    }
    me.book.bumpStat('meta-rhythm.daysStamped', 5);
    const modules = ['word-dive', 'arcade-hop', 'pet-garden', 'us-lists', 'table-shells', 'party-stack', 'word-chain'];
    const core = Object.fromEntries(modules.slice(0, 1 + Math.floor(week / 2)).map((m, i) => [
      m, record([week * 2 - i, week * 2 - i], [Math.floor(week / 2), Math.floor(week / 3)], i === 0 ? 2 : 0, i === 5 ? 3 : 0),
    ]));
    for (const p of phones) p.ambient({ core, togetherDays: week * 4, bondLevel: 1 + week, open: open(week >= 3, week >= 2) });
    if (week === 7) me.book.bumpStat('meta-rhythm.pawHoldLive', 1, { for: 'raft' });
    await settle();
    if (week % 3 === 0) await me.book.keepsakes.collect('pet-garden.window-box');
    if (week % 5 === 0) await partner.book.keepsakes.collect('word-dive.torn-maps');
    if (week < weeks - 2) {
      for (const def of own.sets) {
        for (const item of def.items.filter((i) => i.half === 'left')) await me.book.keepsakes.trade(item.id, item.id.replace(/-l$/, '-r'));
      }
    }
    if (week % 4 === 1) {
      await partner.book.keepsakes.saveCard({
        kind: 'tide-report', id: `w${week}`, day: new Date(raft.clock).toISOString().slice(0, 10), art: '📰', title: `Tide Report, week ${week}`,
        lines: ['Four Together Days, one of them very rainy', 'Most replayed: Word Dive', 'Quote of the week: "that was not a word"'], link: '/logbook',
        data: { reactions: { ann: 'laugh', bob: 'hug' } },
      });
    }
  }
  if (scene === 'full' && partner) {
    const day = new Date(today).toISOString().slice(0, 10);
    const one = await me.book.keepsakes.saveCard({
      kind: 'rpg.chapter', id: 'c1', day, art: '🏮', title: 'The Lighthouse That Blinked First', palette: 'night', link: '/logbook',
      lines: ['Chapter one, survived with both hats on.', 'The keeper was a crab all along.', 'You two chose the long way round.'],
    });
    await me.book.keepsakes.pinCard(one, true);
    await me.book.keepsakes.pinCard('together-days.50', true);
    await me.book.keepsakes.pinCard('tide-report.w9', true);
    await me.book.keepsakes.tuckCard('tide-report.w1', true);
  }
  await settle();
  // Everything so far has been seen; toasts in the demo are only the ones asked for.
  for (const p of phones) {
    const world = p.book.core.world()!;
    p.book.engine.markSeen(p.book.engine.waiting(world));
  }
  raft.clock = today;
  for (const p of phones) p.ambient({ open: open(scene !== 'empty') });
  return { raft, me, partner };
}
