// Every sentence the kit can say. Luck is something the dice did, never a trait of a person; no line says
// who won. Headlines stay within 60 characters after a ten-character name.

export const DICE_COPY: {
  rollCaption: string;
  offline: string;
  held: string;
  kept: string;
  noRolls: string;
  historyTitle: string;
} = {
  rollCaption: "A roll can't be taken back.",
  offline: 'No signal just now. The dice will wait right here.',
  held: 'held',
  kept: 'kept',
  noRolls: 'No rolls yet. The dice are warming up.',
  historyTitle: 'Every roll so far',
};

/** Headline banks for `luckReport`. `{name}` is the seat the dice favoured. */
export const HEADLINES = {
  loved: [
    'The dice loved {name} tonight.',
    'The dice had a favourite, and it was {name}.',
    '{name} and the dice were thick as thieves.',
    'The dice saved their best tricks for {name}.',
    'Every other pebble seemed to roll for {name}.',
    '{name} asked, and the dice said yes.',
  ],
  leaned: [
    "The dice leaned {name}'s way, just a little.",
    'A small nod from the dice to {name}.',
    'The dice sat a shade closer to {name}.',
    'A gentle breeze at {name}\'s back tonight.',
    '{name} got the slightly friendlier pebbles.',
    'The tray tipped a hair towards {name}.',
  ],
  even: [
    'The dice were even-handed tonight.',
    'Level dice. Nobody can blame the pebbles.',
    'The dice kept their opinions to themselves.',
    'Fair winds for everyone. The dice played no favourites.',
    'The dice shared themselves out nicely.',
    'Calm water, steady dice.',
  ],
  thin: [
    'Too few rolls to gossip about the dice.',
    'The dice barely got their feet wet.',
    'A handful of rolls. The dice give no comment.',
  ],
  lovedNameless: [
    'The dice played favourites tonight.',
    'The dice clearly had a pet tonight.',
    'One side of the table had very friendly dice.',
  ],
  leanedNameless: [
    'The dice leaned one way, just a little.',
    'A slight tilt in the tray tonight.',
    'The dice had a soft spot, and only a small one.',
  ],
  /** The favoured seat's own average is not above normal, so these only compare the two. */
  higher: [
    '{name} had the higher dice of the two.',
    "The dice ran lower on one side, and it wasn't {name}'s.",
    'The bigger faces sat a little closer to {name}.',
    'One side of the table had the lower dice tonight.',
    'One side of the tray kept the smaller faces.',
  ],
  highNeutral: [
    "{name}'s dice ran high tonight.",
    'The big faces kept turning up for {name}.',
    'The dice ran high on one side tonight.',
    'Plenty of pips on one side of the table.',
  ],
  stingy: [
    'The dice were in a mood tonight. It happens.',
    'The dice kept their pips close to their chest.',
    'Small pips, big character. Quite a night for the dice.',
  ],
} as const satisfies Record<string, readonly string[]>;

export type HeadlineBank = keyof typeof HEADLINES;

export const PICKER_COPY = {
  heading: 'Dice style',
  numerals: 'Show numbers on dice',
  numeralsHelp: 'A small numeral on every face, next to the pips.',
};

export const HISTORY_COPY = {
  luckiest: 'luckiest',
  earlier: (n: number): string => `and ${n} earlier ${n === 1 ? 'roll' : 'rolls'}`,
  chip: (n: number): string => `Rolls · ${n}`,
};
