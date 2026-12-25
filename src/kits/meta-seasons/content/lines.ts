// Lines of the day (6.5) and season-turn lines (6.7).
import type { SeasonId } from '../types';

export interface DayLine { when: SeasonId | 'moon.new' | 'moon.full'; text: string }

const by: Record<DayLine['when'], readonly string[]> = {
  spring: [
    'Something green is poking up by the dock. Nobody planted it.',
    'Soft rain since breakfast. The puddles are being inspected in order of size.',
    'The birds have started early and seem to have a lot of news.',
    'A duckling asked for directions, then ignored them completely.',
    'The kelp has new tips on it, pale as lettuce.',
    'Every window is open and the whole place smells of wet earth.',
  ],
  summer: [
    'The water is warm enough to float in until the stars come out.',
    'The dock is too hot for bare paws. Hopping is recommended.',
    'A dragonfly has claimed the end of the oar. It may keep it.',
    'The sun is still up and nobody has any intention of going in.',
    'Everything smells of salt, warm wood and somebody else\'s lunch.',
    'The tide pools are bath-warm and extremely popular.',
  ],
  autumn: [
    'The wind is practising for later. A good day for something warm in a mug.',
    'The first copper leaf landed on the Raft and has been given a seat.',
    'Mist on the water until ten. The gulls kept walking into each other.',
    'Someone has left a very neat pile of acorns by the door. No note.',
    'The light has gone long and yellow, like the inside of a jam jar.',
    'A good rattling breeze today. Hats are a team effort.',
  ],
  winter: [
    'Frost on the kelp this morning. Both otters voted for blankets.',
    'The sea is steaming a little, like soup with somewhere to be.',
    'Icicles on the dock rail, in order of height, looking pleased with themselves.',
    'Early dark. The lamp in the window can be seen from quite far out.',
    'The snow is keeping very quiet about who made those footprints.',
    'A day for socks, and then a second pair of socks.',
  ],
  'moon.new': [
    'Dark water tonight. The stars get the whole sky to themselves.',
    'No moon to speak of. The lighthouse is enjoying the attention.',
    'The tide is a long way out and the beach has gone velvet.',
    'It is the kind of dark where you notice how many stars were there all along.',
    'The night is as black as a mussel shell, and about as shiny.',
    'The moon is having a night in. Entirely reasonable.',
  ],
  'moon.full': [
    'The moon has laid a path across the water, roughly Raft-wide.',
    'Bright enough to read by, if the book is mostly pictures.',
    'Everything has a second shadow tonight, a blue one.',
    'The moon came up enormous and has been showing off ever since.',
    'The tide is running high and silver. Even the buoys look elegant.',
    'Nobody needs a lantern tonight. One was lit anyway, for company.',
  ],
};

export const DAY_LINES: readonly DayLine[] = (Object.keys(by) as DayLine['when'][]).flatMap((when) =>
  by[when].map((text) => ({ when, text })),
);
export const LINES_BY: Readonly<Record<DayLine['when'], readonly string[]>> = by;

/** Two lines per season for its first day; {season} is the display name under the Raft's naming choice. */
export const SEASON_TURNS: Readonly<Record<SeasonId, readonly [string, string]>> = {
  spring: ['The first warm morning. {season} is here.', '{season} came in overnight and left the door open behind it.'],
  summer: ['{season} is here, and it has brought its own towel.', 'The water turned blue this morning. That will be {season}.'],
  autumn: ['The first gold on the kelp. {season} has begun.', '{season} blew in with the tide and rearranged all the hats.'],
  winter: ['First frost reached the Cove.', '{season} has arrived, quietly, overnight.'],
};
