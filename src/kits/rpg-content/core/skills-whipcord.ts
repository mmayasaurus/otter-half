import { fx } from '../define';
import { skillsOf } from './_skill';

const { hit, mark, cash, status, focus, tether, untie } = fx;

export const whipcordSkills = skillsOf('whipcord', [
  ['wc-crack-the-line', 'Crack the Line', 1, 1, 'swift', 'foe', 'rope-crack', 'A loud noise in an interesting direction.', [hit(60), mark('dizzy')]],
  ['wc-a-quiet-word', 'A Quiet Word', 1, 1, 'steady', 'foe', 'listen', 'Four syllables, well chosen. Then a pause.', [hit(90), mark('listening')]],
  ['wc-wring-out', 'Wring Out', 1, 1, 'steady', 'foe', 'loop', 'Twist, squeeze, hang up to dry.', [cash('soaked'), cash('lit'), hit(100)]],
  ['wc-sidestep', 'Sidestep', 3, 1, 'swift', 'self', 'sidestep', 'Was there. Is now slightly to the left.', [status('sidestep', 1), focus(2)]],
  ['wc-trim-the-wick', 'Trim the Wick', 5, 2, 'steady', 'foe', 'flick', 'One snip and the whole thing burns straighter.', [cash('lit', [focus(1, 'self')]), cash('soaked', [focus(1, 'self')]), hit(170)]],
  ['wc-figure-eight', 'Figure Eight', 7, 2, 'swift', 'allFoes', 'loop', 'Round, across, round again. Nobody can follow it, including the rope.', [hit(50), mark('dizzy')]],
  ['wc-quick-hitch', 'Quick Hitch', 9, 1, 'swift', 'foe', 'hitch', 'Undone in one pull. That is what makes it a good knot.', [untie(1), hit(50)]],
  ['wc-whip-finish', 'Whip Finish', 11, 3, 'steady', 'foe', 'whip', 'The end of the rope, tidied so it stays the end.', [cash('soaked', [tether(1)]), cash('lit', [tether(1)]), hit(230)]],
  ['wc-thread-the-needle', 'Thread the Needle', 10, 2, 'swift', 'foe', 'flick', 'Through on the second try, which was the plan.', [hit(80, 2)], 'fine-work'],
  ['wc-small-tugs', 'A Thousand Small Tugs', 20, 3, 'steady', 'foe', 'tug', 'Closer to five. The name was already on the form.', [hit(55, 5)], 'fine-work'],
  ['wc-clear-the-throat', 'Clear the Throat', 10, 1, 'swift', 'allFoes', 'listen', 'Ahem. The whole beach turns round.', [mark('listening')], 'loud-and-clear'],
  ['wc-round-of-applause', 'Round of Applause', 20, 3, 'swift', 'allFoes', 'rope-crack', 'Loud, sincere, and coming from every side at once.', [hit(90), mark('dizzy'), mark('listening')], 'loud-and-clear'],
]);
