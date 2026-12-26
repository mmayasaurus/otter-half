import { half, itemsOf, storied } from './_item';

/** Origin starters: kept for good, and never found lying about (weight 0). */
const starter = { keep: true, weight: 0 } as const;

export const mementos = itemsOf('memento', [
  ['ticket-punch', 'Ticket Punch', 'poise', 1, 'ticket-plain', 'strong-back early-riser', 'Makes a hole shaped like a small boat. It was a good job.', starter],
  ['pocket-tide-table', 'Pocket Tide Table', 'poise', 1, 'letter-faded', 'level-head patient', 'Three years out of date, and still right about most Thursdays.', starter],
  ['chipped-tea-tin', 'Chipped Tea Tin', 'poise', 1, 'jar-faded', 'warm-manner toasty', 'Smells of forty kinds of tea and one very long winter.', starter],
  ['rubber-stamp', 'Worn Rubber Stamp', 'poise', 1, 'letter-plain', 'light-touch quick-hands', 'It used to say RETURN TO SENDER. Now it just says RETURN.', starter],
  ['good-pebble', 'Good Pebble', 'poise', 1, 'pebble-plain', 'light-touch patient', 'You walked past eleven thousand others.', starter],
  ['old-work-badge', 'Old Work Badge', 'poise', 1, 'ticket-faded', 'level-head early-riser', 'The photograph has more fur. The smile is the same.', starter],
  ['kindness-receipt', 'Receipt for a Kindness', 'poise', 1, 'letter-bright', 'warm-manner good-company early-riser', 'Itemized. Marked "no charge".'],
  ['jar-of-evening', 'Jar of a Nice Evening', 'poise', 4, 'jar-bright', 'good-company warm-manner second-wind', 'Mostly warm air and part of a song. Do not open it indoors.'],
  ['mostly-ticked-list', 'List, Mostly Ticked', 'power', 11, 'letter-faded', 'level-head knot-sense patient', 'The last thing on it is underlined, and is also "biscuits".'],
  ['ticket-for-later', 'Ticket for Later', 'ward', 15, 'ticket-bright', 'lends-a-paw good-company level-head', 'Valid on any boat, on any day you are both free.'],
  ['festival-jar', 'Jar From Four Festivals', 'poise', 12, 'jar-plain', 'lends-a-paw', 'One paper star from each island. They have started to get along.', storied('lends-a-paw')],
  ['outbound-half', 'Outbound Half', 'poise', 3, 'ticket-plain', 'early-riser strong-back', 'Good for one crossing, away.', half('ferry-ticket', 'a')],
  ['return-half', 'Return Half', 'poise', 3, 'ticket-bright', 'good-company warm-manner', 'Good for one crossing, home. Never used without the other.', half('ferry-ticket', 'b')],
  ['pencil-stub', 'Pencil Stub', 'poise', 14, 'letter-plain', 'level-head light-touch', 'Two inches left, and it is saving them for something good.', half('pencil-sharpener', 'a')],
  ['clapper', 'Clapper', 'poise', 16, 'pebble-bright', 'good-company strong-back', 'Swings in your pocket and hits nothing at all. Yet.', half('bell-clapper', 'b')],
]);
