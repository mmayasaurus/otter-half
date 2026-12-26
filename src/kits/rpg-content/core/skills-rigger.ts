import { fx } from '../define';
import { skillsOf } from './_skill';

const { hit, cover, mark, cash, status, untie, decoy, delay } = fx;

export const riggerSkills = skillsOf('rigger', [
  ['rg-tripline', 'Tripline', 1, 1, 'steady', 'foe', 'snare', 'Ankle height, clearly labeled, somehow still effective.', [hit(90), mark('snagged')]],
  ['rg-tin-lantern', 'Tin Lantern', 1, 1, 'swift', 'foe', 'flare', 'Clips on to anything. Squeaks a little.', [hit(60), mark('lit')]],
  ['rg-spring-the-trap', 'Spring the Trap', 1, 1, 'steady', 'foe', 'spring', 'It has been waiting all day for this and would like to be thanked.', [cash('listening'), cash('warmed'), hit(120)]],
  ['rg-decoy-duck', 'Decoy Duck', 3, 1, 'swift', 'self', 'decoy', 'Painted in a hurry. Convincing from most angles.', [decoy()]],
  ['rg-pressure-valve', 'Pressure Valve', 5, 2, 'steady', 'foe', 'steam', 'A quarter turn, a long hiss, a great deal of relief.', [cash('warmed', [cover(60, 1, 'self')]), cash('listening', [cover(60, 1, 'self')]), hit(170)]],
  ['rg-net-launcher', 'Net Launcher', 7, 2, 'slow', 'allFoes', 'snare', 'One lever, eleven nets. Ten was too few.', [hit(100), mark('snagged')]],
  ['rg-spare-pulley', 'Spare Pulley', 9, 1, 'swift', 'foe', 'pulley', 'Everyone laughed at the spare pulley. That was this morning.', [untie(2)]],
  ['rg-whole-contraption', 'The Whole Contraption', 11, 3, 'slow', 'foe', 'pulley', 'Every part of it is necessary. Please do not ask about the spoon.', [cash('listening', [delay()]), cash('warmed', [delay()]), hit(250)]],
  ['rg-wind-up-helper', 'Wind-Up Helper', 10, 2, 'swift', 'self', 'decoy', 'Small, tin, and extremely keen.', [decoy(), status('helper', 3)], 'tinkerer'],
  ['rg-chain-reaction', 'Chain Reaction', 20, 3, 'steady', 'allFoes', 'spring', 'The marble hits the spoon. The spoon has instructions.', [cash('listening'), cash('warmed'), hit(150), mark('lit')], 'tinkerer'],
  ['rg-bait-and-wait', 'Bait and Wait', 10, 1, 'slow', 'foe', 'snare', 'One biscuit, one string, one very quiet otter.', [mark('snagged', 3), mark('lit', 3)], 'trapper'],
  ['rg-counterweight', 'Counterweight', 20, 3, 'slow', 'foe', 'pulley', 'What goes up has been carefully calculated.', [hit(240), delay()], 'trapper'],
]);
