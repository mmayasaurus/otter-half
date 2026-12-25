// The whole feature: the kit brings the lobby, the frame, turns, the AI seat, stats and rewards.
import { createMatchFeature } from '@/core/match';
import Board from './Board';
import { game } from './rules';

const Rules = (
  <ul className="flex list-disc flex-col gap-2 pl-5">
    <li>Take turns placing one mark on an empty square.</li>
    <li>Whoever starts plays Shells, the other plays Stars.</li>
    <li>Three of yours in a row — across, down or corner to corner — wins.</li>
    <li>If the board fills up first, it is a tie.</li>
  </ul>
);

export default createMatchFeature(game, Board, { tagline: 'Shells against Stars', rules: Rules });
