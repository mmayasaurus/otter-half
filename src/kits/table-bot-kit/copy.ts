// All player-facing words of this kit. The Tide is named, never taunts, and never pretends to be a person.
import type { BotLevel } from './types';

export const TIDE_LEVEL_COPY: Record<BotLevel, { name: string; blurb: string }> = {
  ripple: { name: 'Ripple', blurb: 'Gentle. Good for learning a game, and it makes honest mistakes.' },
  swell: { name: 'Swell', blurb: 'A fair match. Plays sensibly and slips now and then.' },
  surge: { name: 'Surge', blurb: 'The Tide at its best. Still beatable, and it never cheats to get there.' },
};

/** For every rules sheet that offers the Tide. */
export const TIDE_HONOUR_LINE =
  'The Tide plays from its own seat: it sees only what you would see there, uses the same dice and the same deck, and never peeks.';

/** Three lines each; the shell shows `lines[commitNo % 3]`. */
export const TIDE_LINES: { thinking: Record<BotLevel, string[]>; hint: string[] } = {
  thinking: {
    ripple: ['The Tide is having a think…', 'The Tide dips a toe in…', 'The Tide laps at a few ideas…'],
    swell: ['The Tide is weighing it up…', 'The Tide rolls it over…', 'The Tide is finding its line…'],
    surge: ['The Tide is reading the water…', 'The Tide is looking a long way out…', 'The Tide is drawing itself up…'],
  },
  hint: ['The Tide would play here.', 'If it were the Tide’s go: this one.', 'A nudge from the Tide.'],
};
