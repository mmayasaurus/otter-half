// Fixed states of the table for scripts/shot.mjs. Loaded by the development server only.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Button } from '@/core/ui';
import { DEFAULT_COMFORT } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { def } from './def';
import { GOLDEN_SEED, D1, alternate } from './golden';
import { game } from './rules';
import type { Hand, YachtEvent, YachtMove, YachtState } from './rules';
import { View } from './View';

type Props = ViewProps<YachtState, YachtMove, YachtEvent>;
const START = game.setup({ card: 'full', play: 'duel' }, { seed: GOLDEN_SEED, n: 0 }, { firstSeat: 0 });
const NAMES: [string, string] = ['Sam', 'Robin'];
/** The golden game after so many moves. */
const after = (moves: number): YachtState => alternate(D1).slice(0, moves).reduce((s, { seat, move }) => game.apply(s, move, seat).state, START);
const throwOf = (dice: string, rolls: Hand['rolls'], kept = '00000'): Hand => ({ dice: [...dice].map(Number), rolls, kept });
const mid = after(48);
const card = [3, 8, 12, 16, 20, 18, 22, 0, 25, null, null, 50, 21];
const rich: YachtState = { ...mid, cards: [card, mid.cards[1]!] };

const SCENES: Record<string, () => Partial<Props> & { solo?: boolean }> = {
  start: () => ({ view: START }),
  held: () => ({ view: { ...mid, hands: [throwOf('62636', 1), throwOf('55123', 2, '11000')] } }),
  chosen: () => ({ view: { ...mid, hands: [throwOf('33366', 2, '11100'), mid.hands[1]] }, proposed: { t: 'score', box: 8 } }),
  five: () => ({ view: { ...mid, cards: [mid.cards[0]!.map((v, i) => (i === 11 ? null : v)), mid.cards[1]!], hands: [throwOf('66666', 3, '11110'), mid.hands[1]] } }),
  bonus: () => ({ view: { ...rich, hands: [throwOf('23456', 2, '11110'), throwOf('41123', 1)] } }),
  hint: () => ({ view: { ...mid, hands: [throwOf('62636', 1), mid.hands[1]] }, hint: { t: 'roll', keep: '10101' }, solo: true }),
  tide: () => ({ view: { ...mid, pace: 'turns', hands: [mid.hands[0], throwOf('55123', 2, '11000')] }, interactive: false, solo: true }),
  waiting: () => ({ view: { ...after(200), cards: [after(200).cards[0]!, mid.cards[1]!] }, interactive: false }),
  over: () => ({ view: after(200), phase: 'over', interactive: false }),
  rules: () => ({ view: START }),
};

export default function Dev({ scene }: { scene: string }): ReactElement {
  const at = SCENES[scene]?.() ?? SCENES.start!();
  const [proposed, propose] = useState<YachtMove | null>(at.proposed ?? null);
  if (scene === 'rules') {
    return <div className="flex h-full flex-col items-center gap-4 overflow-y-auto bg-bg p-4">{def.rulesPages.map(({ title, demo: Demo }) => <div key={title} className="shrink-0 rounded-card bg-surface p-3 shadow-card">{Demo && <Demo />}</div>)}</div>;
  }
  const { solo, ...rest } = at;
  const view = rest.view!;
  const session = {
    mode: solo ? 'solo' : 'partner', busy: false, online: true, matchId: 'dev', commitNo: 1, toMove: solo && rest.interactive === false ? 1 : 'both', history: () => Promise.resolve([]),
    seats: [{ who: 'dev-a', name: 'Sam', otter: { base: 'river' } }, solo ? { who: 'tide', name: 'The Tide', otter: { base: 'river' } } : { who: 'dev-b', name: 'Robin', otter: { base: 'river' } }],
  };
  const props = {
    ghost: null, hint: null, comfort: DEFAULT_COMFORT, hints: true, names: solo ? ['Sam', 'The Tide'] : NAMES, lastEvents: null, playing: null, phase: 'play', interactive: true,
    legal: game.legalMoves(view, 0), me: 0, onPlayed: () => undefined, propose, cancel: () => propose(null), why: () => undefined, say: () => undefined, ...rest, session, proposed,
  } as unknown as Props;
  return (
    <div className="flex h-dvh flex-col">
      <div className="h-14 shrink-0" />
      <div className="h-11 shrink-0" />
      <div className="flex min-h-0 flex-1 justify-center"><View {...props} /></div>
      <div className="flex h-[104px] shrink-0 items-start justify-center pt-7"><Button disabled={!proposed}>Score it</Button></div>
    </div>
  );
}
