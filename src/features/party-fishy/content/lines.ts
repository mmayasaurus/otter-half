// What Barnacle says about this game in particular. Everything else he says comes from the play kit.
export type FishyLineKind = 'caughtBoth' | 'twinFake' | 'soloDraw' | 'catchStart';

export const FISHY_LINES: Record<FishyLineKind, readonly string[]> = {
  caughtBoth: [
    'Barnacle caught you both. Barnacle will be mentioning it.',
    'Two otters, one bucket. Barnacle is very pleased.',
    'Both of you, hook and line. The house thanks you.',
    'Barnacle wrote that one on a Tuesday. It shows, and it worked.',
    'You both swam straight in. Barnacle even left the door open.',
    'One for the house. Barnacle is having it framed.',
    'Barnacle would like to thank his typewriter.',
    'That was only a small net. It fitted you both.',
  ],
  twinFake: [
    'Same fake, twice. Barnacle threw it back.',
    'Two otters, one thought. Barnacle finds it unsettling.',
    'You wrote the same thing. Barnacle suspects a tunnel.',
    'Matching bait. Barnacle only had one hook for it.',
    'The same fake, from both ends of the raft. Lovely work.',
    'Barnacle checked for a string between you. There is none.',
    'One fake, two authors. Barnacle calls that a rock with two names.',
    'Barnacle has seen twins agree less than this.',
  ],
  soloDraw: [
    'Level pegging. Barnacle demands a recount.',
    'A draw. Barnacle blames the light.',
    'Even. Barnacle says he was going easy on you.',
    'Nobody wins, and Barnacle says he won that.',
    'All square. Barnacle is checking under the table.',
    'Same count. Barnacle would like it known he is a mollusc. Nearly.',
    'Tied. Barnacle suggests you both had a nap instead.',
    'A draw, then. Barnacle will put the kettle on.',
  ],
  catchStart: [
    'Three facts. Barnacle has already peeked at none of them.',
    'Three facts on the line. Barnacle has a feeling about the second.',
    'Barnacle is ready. Barnacle has been ready since low tide.',
    'Three lines in the water. After you.',
    'You find the truth, Barnacle finds a snack. Three facts.',
    'Barnacle promises not to look at the answers. Much.',
    'Three facts, four answers each. Barnacle brought a pencil.',
    'A quick catch before the tide turns. Three facts.',
  ],
};
