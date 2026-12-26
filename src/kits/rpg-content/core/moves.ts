import type { Behavior, MoveDef } from '@/kits/rpg-engine';
import { fx, move } from '../define';

const { hit, cover, status, delay } = fx;
const driven = (m: MoveDef, drivenBy: Behavior): MoveDef => ({ ...m, drivenBy });
const costs = (m: MoveDef, cost: 1 | 2 | 3): MoveDef => ({ ...m, cost });

export const moves: MoveDef[] = [
  move('mv-fuss', 'Fuss', 'steady', 'hero', [hit(100)], 'Fusses at one of you.'),
  move('mv-flap', 'Flap About', 'swift', 'heroes', [hit(60)], 'Flaps about at both of you, early.'),
  // The two that hide cost Focus, so a Loose End can never hide two rounds running.
  costs(move('mv-curl-up', 'Curl Up', 'swift', 'self', [cover(80)], 'Curls up. Harder to loosen this round.'), 2),
  move('mv-tie-in-a-loop', 'Tie in a Loop', 'steady', 'hero', [hit(50), status('in-a-loop', 2)], 'Next round, that one repeats this move.'),
  move('mv-pull-tight', 'Pull Tight', 'slow', 'hero', [hit(150)], 'Pulls tight, late and hard.'),
  move('mv-underfoot', 'Underfoot', 'swift', 'hero', [hit(70), status('off-balance', 2)], 'Trips one of you. The next skill lands last.'),
  costs(move('mv-scurry', 'Scurry', 'swift', 'self', [cover(60)], 'Scurries under something for a round.'), 2),
  driven(move('mv-repeat-it-wrong', 'Repeat It Wrong', 'steady', 'hero', [], 'Says your last move back, at 60 percent.'), 'mimic'),
  move('mv-whisper', 'Whisper', 'swift', 'hero', [hit(40), status('second-guessing', 2)], 'Whispers. Power is down for a round.'),
  driven(move('mv-turn-the-weather', 'Turn the Weather', 'swift', 'self', [], 'Changes the weather until it is settled.'), 'weather'),
  move('mv-pelt', 'Pelt', 'steady', 'heroes', [hit(70)], 'Pelts both of you.'),
  move('mv-latch-on', 'Latch On', 'swift', 'hero', [hit(30), status('clung', 99)], 'Holds on until the other one coaxes it off.'),
  move('mv-squeeze', 'Squeeze', 'steady', 'hero', [hit(120)], 'Squeezes whoever it is holding.'),
  move('mv-put-it-off', 'Put It Off', 'swift', 'hero', [delay()], 'Pushes one move to the next round.'),
  move('mv-yawn', 'Catching Yawn', 'steady', 'heroes', [hit(40), status('drowsy', 1)], 'Yawns. No Focus next round.'),
  driven(move('mv-same-again', 'Same Again', 'steady', 'hero', [], 'Repeats its last move, a fifth harder.'), 'adapts'),
  move('mv-rehash', 'Rehash', 'steady', 'hero', [hit(90)], 'Goes over it all again with one of you.'),
  driven(move('mv-tick', 'Tick', 'steady', 'self', [], 'Ticks. One round closer to the commotion.'), 'fuse'),
  move('mv-commotion', 'Commotion', 'slow', 'heroes', [hit(160)], 'Goes off. Loud, harmless, very rattling.'),
];
