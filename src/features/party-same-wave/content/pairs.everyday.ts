// Everyday: food, chores, things, weather, small habits. Each end is a place an ordinary thing can land near.
import { toPairs, type Row } from './card';

const ROWS: Row[] = [
  [1, 'food', 'Smells better than it tastes', 'Tastes better than it smells'],
  [2, 'food', 'Eaten standing at the counter', 'Deserves the good plates'],
  [3, 'food', 'Better cold the next morning', 'Ruined if it waits a minute'],
  [4, 'food', 'Fuel for a long day', 'Reward for a long day'],
  [5, 'food', 'Nobody measures anything', 'Follow the recipe exactly'],
  [6, 'food', 'Best eaten with both hands', 'Best eaten with tiny forks'],
  [7, 'food', 'Fine with nothing on it', 'Hopeless without a sauce'],
  [8, 'food', 'Shared from one big bowl', 'Guarded with a fork'],
  [9, 'food', 'A snack that stays a snack', 'A snack that becomes dinner'],
  [10, 'food', 'Crumbs are part of the fun', 'Not a crumb allowed'],
  [11, 'food', 'Ask for the recipe', 'Ask for the takeaway menu'],

  [12, 'home', 'A two-minute fix', 'Eats the whole weekend'],
  [13, 'home', 'Fix it with tape', 'Call in someone serious'],
  [14, 'home', 'Can wait until spring', 'Has to happen tonight'],
  [15, 'home', 'Strangely satisfying', 'A chore through and through'],
  [16, 'home', 'Looks tidy from the doorway', 'Tidy even inside the drawers'],
  [17, 'home', 'Belongs on the front door', 'Belongs behind the sofa'],
  [18, 'home', 'Worth waking the house for', 'Let everybody sleep'],
  [19, 'home', 'Better with the lights low', 'Better with every light on'],
  [20, 'home', 'Cosy in small doses', 'Cosy all winter long'],
  [21, 'home', 'Gets done with music on', 'Needs total silence'],

  [22, 'objects', 'Lives in a coat pocket', 'Needs a shelf of its own'],
  [23, 'objects', 'Works after a good thump', 'Breaks if looked at'],
  [24, 'objects', 'Handed down for generations', 'Gone by the weekend', { topics: ['family'] }],
  [25, 'objects', 'Rattles around in a drawer', 'Kept in a velvet box'],
  [26, 'objects', 'Lend it to anyone', 'Never leaves the house'],
  [27, 'objects', 'Does one thing perfectly', 'Does ten things badly'],
  [28, 'objects', 'Prettier than it is useful', 'More useful than pretty'],
  [29, 'objects', 'Nobody knows where it is', 'Always on the same hook'],

  [30, 'outdoors', 'Wellies and a flask', 'Sandals and sunglasses'],
  [31, 'outdoors', 'Lovely through a window', 'Lovely in the thick of it'],
  [32, 'outdoors', 'Worth getting soaked for', 'Home at the first drop'],
  [33, 'outdoors', 'A stroll in nice shoes', 'An expedition with snacks'],
  [34, 'outdoors', 'Quiet enough to hear bees', 'Loud enough to scare gulls'],
  [35, 'outdoors', 'Smells like rain coming', 'Smells like hot pavement'],
  [36, 'outdoors', 'Best seen at dawn', 'Best seen after dark'],
  [37, 'outdoors', 'Grows if ignored', 'Sulks if ignored'],
  [38, 'outdoors', 'Stop and stare at it', 'Walk past it every day'],

  [39, 'time', 'Needs a nap afterwards', 'Brings on a second wind'],
  [40, 'time', 'Over before the tea cools', 'Still going at midnight'],
  [41, 'time', 'First thing in the morning', 'Last thing at night'],
  [42, 'time', 'Once in a blue moon', 'Every single day'],
  [43, 'time', 'Rushed is fine', 'Rushing ruins it'],
  [44, 'time', 'Put off until tomorrow', 'Done before breakfast'],
  [45, 'time', 'Flies by in a blink', 'Drags like a wet towel'],
  [46, 'time', 'Better left to the weekend', 'Perfect on a Tuesday night'],

  [47, 'plans', 'Fine in pyjamas', 'Worth dressing up for'],
  [48, 'plans', 'Decided on the doorstep', 'Booked months ahead'],
  [49, 'plans', 'Cancel it with relief', 'Protect it at all costs'],
  [50, 'plans', 'Works with no plan at all', 'Falls apart without a list'],
  [51, 'plans', 'A detour worth taking', 'Straight there, straight back'],

  [52, 'people', 'Chat to a stranger about it', 'Save it for best friends'],
  [53, 'people', 'Wave from across the road', 'Stop for a proper hug'],
  [54, 'people', 'Everybody has an opinion', 'Nobody gives it a thought'],
  [55, 'people', 'Polite small talk', 'A two-hour conversation'],

  [56, 'absurd', 'A goose could manage it', 'Needs a trained octopus'],
  [57, 'absurd', 'Survives a trip to the moon', 'Barely survives the bus'],
  [58, 'absurd', 'Would win a staring contest', 'Would blink straight away'],

  [59, 'culture', 'Hum it in the shower', 'Sing it on a rooftop'],
  [60, 'feelings', 'A small daily joy', 'A once-a-year thrill'],
];

export const cards = toPairs('swe', ROWS, ['playful']);
