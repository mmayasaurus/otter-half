import { for_, half, itemsOf, storied } from './_item';

export const charms = itemsOf('charm', [
  ['spare-button', 'Spare Button', 'ward', 1, 'pin-pewter', 'wrung-out toasty steadying-hand', 'Belongs to no coat you own. Reassuring anyway.'],
  ['nice-stone', 'Smooth Stone, Nice One', 'poise', 1, 'pendant-pewter', 'toasty clean-release point-taken', 'You were told to pick a nice one. You did.'],
  ['working-whistle', 'Whistle That Works', 'power', 3, 'pendant-brass', 'point-taken steadying-hand bright-idea', 'One of very few.'],
  ['nice-door-bell', 'Bell From a Nice Door', 'power', 6, 'bell-brass', 'bright-idea point-taken wrung-out', 'Rings as if somebody you like is on the step.', for_('lightkeeper', 'whipcord')],
  ['honest-compass', 'Compass, Fairly Honest', 'poise', 14, 'compass-brass', 'clean-release steadying-hand level-head', 'North, give or take how it is feeling.', for_('weatherhand')],
  ['stayed-on-peg', 'Peg That Stayed On', 'ward', 16, 'pin-copper', 'wrung-out toasty knot-sense', 'Every other peg went in the gale. This one has not mentioned it.', for_('kelpwright')],
  ['committee-pin', 'Pin From a Committee', 'power', 18, 'pin-brass', 'bright-idea point-taken steadying-hand', 'Nobody remembers what was decided. The pin is very good.'],
  ['indoor-compass', 'Compass for Indoors', 'poise', 21, 'compass-copper', 'clean-release early-riser bright-idea', 'Finds the kettle from any room in the house.', for_('rigger')],
  ['matched-pendant', 'Pendant, Twice Restrung', 'power', 9, 'pendant-copper', 'bright-idea', 'Strung once by each of you. The second knot is on top of the first.', storied('bright-idea')],
  ['flint', 'Flint, Looking for Work', 'power', 3, 'pendant-pewter', 'bright-idea toasty', 'Excellent references. No lantern of its own.', half('lantern-flint', 'b')],
  ['cup', 'Cup', 'poise', 14, 'bell-copper', 'toasty sturdy-sitter', 'Leaves a ring on every table, looking for something.', half('cup-saucer', 'a')],
  ['saucer', 'Saucer', 'poise', 14, 'pin-pewter', 'steadying-hand sturdy-sitter', 'Holds biscuits in the meantime. Not the same, it says.', half('cup-saucer', 'b')],
  ['hook', 'Hook', 'ward', 10, 'pin-copper', 'good-barbs clean-release', 'Will hold on to anything. Would prefer it was one thing in particular.', half('hook-eye', 'a')],
  ['eye', 'Eye', 'ward', 10, 'pin-brass', 'good-barbs patient', 'A small brass loop with a space in the middle, kept free.', half('hook-eye', 'b')],
  ['silent-bell', 'Bell, Silent', 'power', 16, 'bell-pewter', 'point-taken good-company', 'Lovely bell. Says nothing. Something is plainly absent.', half('bell-clapper', 'a')],
]);
