import { for_, half, itemsOf, storied } from './_item';

export const tools = itemsOf('tool', [
  ['second-best-oar', 'Second-Best Oar', 'power', 1, 'oar-plain', 'slow-to-dry has-their-ear patient', 'The best one is on loan. Nobody will say to whom.', for_('breakwater')],
  ['lucky-bailer', 'Lucky Bailer', 'power', 1, 'ladle-seaworn', 'slow-to-dry holds-the-heat early-riser', 'Has bailed out three boats and one awkward conversation.'],
  ['bent-boat-hook', 'Bent Boat Hook', 'power', 3, 'boathook-seaworn', 'good-barbs clean-release knot-sense', 'Bent in exactly the right place, by accident.', for_('rigger', 'whipcord')],
  ['borrowed-line', 'Heaving Line, Borrowed', 'power', 5, 'heaving-line-hemp', 'still-spinning has-their-ear quick-hands', 'The owner knows. The owner has stopped asking.', for_('whipcord')],
  ['good-barrel-lid', 'Lid of a Good Barrel', 'ward', 7, 'barrel-lid-tarred', 'slow-to-dry shared-umbrella patient', 'The barrel was never found. The lid does not bring it up.', for_('breakwater')],
  ['retired-windsock', 'Windsock, Semi-Retired', 'power', 14, 'windsock-coral', 'slow-to-dry holds-the-heat quick-hands', 'Points at the wind on weekdays, and at lunch otherwise.', for_('weatherhand')],
  ['ladle-with-a-past', 'Ladle With a Past', 'power', 15, 'ladle-tarred', 'holds-the-heat good-barbs toasty', 'It has seen soups you would not believe.', for_('kelpwright')],
  ['tall-lantern-pole', 'Pole for a Taller Lamp', 'power', 17, 'lantern-pole-brass', 'long-wick still-spinning bright-idea', 'Adds two feet to any lamp, and a little to any speech.', for_('lightkeeper')],
  ['double-block', 'Block, Tackle, No Nonsense', 'power', 19, 'block-hook-painted', 'good-barbs long-wick knot-sense quick-hands', 'Lifts four times what you ask. Sighs once.', for_('rigger')],
  ['oar-for-best', 'Oar for Best', 'power', 22, 'oar-painted', 'early-riser patient knot-sense has-their-ear', 'Not for every day. Today seems about right, though.'],
  ['oar-for-two', 'The Oar for Two', 'power', 1, 'oar-seaworn', 'good-company', 'Worn smooth in two places, exactly the right distance apart.', storied('good-company')],
  ['lantern-unlit', 'Lantern, Unlit', 'power', 3, 'lantern-pole-pewter', 'long-wick early-riser', 'All it needs is a spark. It has been saying so for years.', half('lantern-flint', 'a')],
  ['needle', 'Needle', 'power', 5, 'boathook-plain', 'good-barbs quick-hands', 'Sail-sized. Knows where it is going, not what with.', half('needle-thread', 'a')],
  ['thread', 'Thread', 'power', 5, 'heaving-line-dyed', 'still-spinning has-their-ear', 'Forty feet of it, and no idea how to get through canvas.', half('needle-thread', 'b')],
  ['sharpener', 'Sharpener', 'power', 14, 'block-hook-plain', 'knot-sense light-touch', 'Brass, hand-cranked, and very alone on the desk.', half('pencil-sharpener', 'b')],
]);
