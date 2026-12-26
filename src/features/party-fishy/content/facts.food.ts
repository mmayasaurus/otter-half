// Fishy Facts: where food comes from (10). See card.ts for the row format.
import { toFacts } from './card';

export const cards = toFacts('food', [
  [191, 2, 'Saffron is picked by hand from a kind of ____.', 'crocus', ['tulip', 'poppy', 'marigold'], 'Each flower gives just three threads.'],
  [192, 3, 'Nachos are named after the man who came up with them: Nacho, short for ____.', 'Ignacio', ['Fernando', 'Horacio', 'Leonardo'], 'He threw them together in the 1940s for hungry guests in a Mexican border town.', { style: 'title', kind: 'name' }],
  [193, 1, 'The peanut is not a true nut; it is a ____.', 'legume', ['tuber', 'grain', 'fungus'], 'After flowering, the plant pushes its pods into the ground to ripen.', { alts: ['bean', 'pea', 'pulse', 'seed'] }],
  [194, 1, 'A thousand years ago, a farmed carrot was most likely ____.', 'purple', ['orange', 'green', 'pink'], 'The orange ones became common only a few centuries ago, in Europe.', { alts: ['violet', 'yellow', 'purple or yellow'] }],
  [195, 2, 'Long before tomatoes came into it, ketchup was an Asian sauce of fermented ____.', 'fish', ['plums', 'rice', 'onions'], 'British cooks then made it with mushrooms, oysters and even walnuts.', { alts: ['anchovies', 'fish guts', 'seafood'] }],
  [196, 1, 'Cinnamon is the dried ____ of a tree.', 'bark', ['root', 'fruit', 'leaves'], 'Peeled thin, it rolls itself into quills as it dries.', { alts: ['inner bark'] }],
  [197, 1, 'The burn of a chilli is not a taste; your nerves report it as ____.', 'heat', ['cold', 'light', 'noise'], 'Birds do not feel it at all, which suits the plant: they spread the seeds.', { alts: ['pain', 'fire', 'burning'] }],
  [198, 2, 'The ancestor of the fortune cookie comes from ____.', 'Japan', ['China', 'France', 'Mexico'], 'Bakers near Kyoto folded slips of paper into theirs in the 1800s.', { style: 'title', kind: 'name' }],
  [199, 1, 'What makes popcorn pop is a drop of ____ inside the kernel.', 'water', ['sugar', 'honey', 'oil'], 'Popped corn comes in two shapes, and the trade calls them butterfly and mushroom.', { alts: ['steam', 'moisture'] }],
  [200, 1, 'The colour of an eggshell depends mostly on the hen\'s ____.', 'breed', ['mood', 'age', 'diet'], 'Inside, they are the same. Some breeds lay blue ones.', { alts: ['genes', 'genetics', 'ancestry'] }],
]);
