// Hot-ish Takes: opinions and taste. Reasonable people put the same thing in different places.
import { toPairs, type Row } from './card';

const ROWS: Row[] = [
  [1, 'people', 'Better done alone', 'Better with a crowd'],
  [2, 'people', 'Impresses absolutely nobody', 'Impresses the whole room'],
  [3, 'people', 'Forgivable in a friend', 'Forgivable in a stranger'],
  [4, 'people', 'Everybody pretends to like it', 'Everybody secretly likes it'],
  [5, 'people', 'Brag about it at dinner', 'Never mention it again'],
  [6, 'people', 'Kindness in disguise', 'Nosiness in disguise'],
  [7, 'people', 'Best taught by a grandparent', 'Best taught by a teenager', { topics: ['family'] }],

  [8, 'feelings', 'Gone by lunchtime', 'Stays around for years'],
  [9, 'feelings', 'Quietly wonderful', 'Loudly wonderful'],
  [10, 'feelings', 'Worth crying about', 'Worth a shrug'],
  [11, 'feelings', 'Braver than it looks', 'Easier than it looks'],
  [12, 'feelings', 'Nicer to look forward to', 'Nicer to look back on'],
  [13, 'feelings', 'Calms the whole room down', 'Winds the whole room up'],
  [14, 'feelings', 'Makes a bad day worse', 'Rescues a bad day'],
  [15, 'feelings', 'A harmless little fib', 'A proper betrayal', { topics: ['conflict'] }],
  [16, 'feelings', 'Romantic in theory', 'Romantic in practice'],

  [17, 'culture', 'Happy as background noise', 'Wants undivided attention'],
  [18, 'culture', 'Watch it once and never again', 'Watch it every winter'],
  [19, 'culture', 'Proudly stuck in the past', 'Never going out of style'],
  [20, 'culture', 'Improves with subtitles', 'Improves with the sound off'],
  [21, 'culture', 'Spoil the ending, please', 'Guard the ending with a sword'],
  [22, 'culture', 'Belongs in a museum', 'Belongs on a fridge door'],
  [23, 'culture', 'Deserves a standing ovation', 'Deserves a polite nod'],
  [24, 'culture', "Everyone's first guess", "A connoisseur's pick"],
  [25, 'culture', 'Best played very loud', 'Best played very softly'],
  [26, 'culture', 'Ahead of its time', 'Right on its last legs'],
  [27, 'culture', 'A guilty pleasure', 'A proud obsession'],
  [28, 'culture', 'Worth queueing for', 'Worth skipping entirely'],

  [29, 'objects', 'Keep it forever', 'Let it go without a pang'],
  [30, 'objects', 'Worth paying extra for', 'The cheap one is fine', { topics: ['money'] }],
  [31, 'objects', 'Buy it second-hand', 'Only ever brand new', { topics: ['money'] }],
  [32, 'objects', "Nicer when it's worn in", 'Nicer fresh from the box'],
  [33, 'objects', 'Borrow it when needed', 'Own several of them'],
  [34, 'objects', 'Charming when it squeaks', 'Unbearable when it squeaks'],

  [35, 'absurd', "Sounds fun, isn't", 'Sounds dull, is great'],
  [36, 'absurd', 'Fine for a royal banquet', 'Fine for a raccoon'],
  [37, 'absurd', 'Would make a terrible pet', 'Would make a loyal pet'],
  [38, 'absurd', 'Exciting enough to televise', 'Exciting as wet cardboard'],
  [39, 'absurd', "Suits a villain's lair", 'Suits a village tearoom'],

  [40, 'time', 'Gets better every year', 'Peaked years ago'],
  [41, 'time', 'Enjoyable in the moment', 'Enjoyable only afterwards'],
  [42, 'time', 'Worth staying up for', 'Worth waking up for'],

  [43, 'food', 'Gets better with cheese', 'Leave the cheese out of it'],
  [44, 'food', 'The fancy version wins', 'The plain version wins'],
  [45, 'food', 'A meal in itself', 'Barely a garnish'],

  [46, 'plans', 'Great idea at midnight', 'Great idea at breakfast'],
  [47, 'plans', 'Say yes before thinking', 'Sleep on it for a week'],
  [48, 'plans', 'Fun to plan, dull to do', 'Dull to plan, fun to do'],

  [49, 'outdoors', 'Nature showing off', 'Nature being lazy'],
  [50, 'outdoors', 'Nicer on a postcard', 'Nicer from up close'],
];

export const cards = toPairs('swt', ROWS, ['playful']);
