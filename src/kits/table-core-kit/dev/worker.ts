// Proves that a rules file may import the kit's index inside a module worker, as a game's bot worker does.
import { nextInts, replay } from '..';
import { pebbles } from '../fixtures/pebbles';

const state = replay(pebbles, { pile: 9 }, 'worker', 0, [{ take: 2 }, { take: 3 }]);
self.postMessage({ pile: state.pile, dice: nextInts({ seed: 'otter', n: 0 }, 10, 6)[0] });
