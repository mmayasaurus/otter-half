import { useWho } from '../hooks/people';
import { authorOf } from '../logic/rules';
import type { Yarn } from '../logic/types';
import { Rope } from './Rope';

export function YarnRope({ yarn }: { yarn: Yarn }) {
  const who = useWho();
  return (
    <Rope written={yarn.state.n} length={yarn.state.length} twistTurn={yarn.config.twist.turn}
      colorOf={(t) => who(authorOf(t, yarn.config.starter, yarn.players))?.color} />
  );
}
