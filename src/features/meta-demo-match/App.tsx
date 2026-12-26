// The whole feature: the kit brings the lobby, the frame, turns, the AI seat, stats and rewards.
// Three in a Row lives at '/', the simultaneous-turn example Tide Toss at '/toss' (its id ends in '.toss').
import { createMatchFeature } from '@/core/match';
import { useNav } from '@/core/nav';
import Board from './Board';
import TossBoard from './TossBoard';
import { game } from './rules';
import { tossGame } from './toss';

const Rules = (
  <ul className="flex list-disc flex-col gap-2 pl-5">
    <li>Take turns placing one mark on an empty square.</li>
    <li>Whoever starts plays Shells, the other plays Stars.</li>
    <li>Three of yours in a row — across, down or corner to corner — wins.</li>
    <li>If the board fills up first, it is a tie.</li>
  </ul>
);

const TossRules = (
  <p>You both choose in secret. Shell scoops kelp, kelp calms the wave, the wave washes shells away. First to two points wins.</p>
);

const ThreeInARow = createMatchFeature(game, Board, { tagline: 'Shells against Stars', rules: Rules });
const TideToss = createMatchFeature(tossGame, TossBoard, {
  tagline: 'Choose together, reveal together',
  rules: TossRules,
  lobby: { chooseFirst: false },
});

export default function App() {
  const { path } = useNav();
  return path === '/toss' || path.startsWith('/toss/') ? <TideToss /> : <ThreeInARow />;
}
