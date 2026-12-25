// Preparation ideas (6.6): small, free or nearly free, doable in a week. Seen only by the partner who is preparing.
import type { YourDay } from '../types';

export const PREP_IDEAS: Readonly<Record<YourDay['kind'], readonly string[]>> = {
  anniversary: [
    'A note tucked somewhere they will find it first thing.',
    'One photo from this year, sent with a line about why that one.',
    'Five songs that sound like this year, in an order that makes sense to you.',
    'Go back to a place from early on, even if only on a map.',
    'Write down the story of how you met, exactly as you remember it. Compare versions later.',
    'Pick one evening from the year and plan to have it again, nearly the same.',
    'Three things you have learned about them this year, on three slips of paper.',
    'Find the oldest message you still have from each other and read it out loud.',
    'Give the day a silly title and a short programme of events.',
    'A list of small thank-yous, the more specific the better.',
  ],
  birthday: [
    'An hour planned around something only they like.',
    'Ask someone who loves them for one kind sentence to pass on.',
    'Their favourite thing to eat, with no occasion announced.',
    'Something small from the Shell shop, wrapped.',
    'Be the first message of the day, and make it a good one.',
    'A tiny quiz about them, with you as the only contestant.',
    'Take one dull job off their list and say nothing until it is done.',
    'Draw them something. Bad drawings are encouraged and often preferred.',
    'Make a playlist of songs they have played you on purpose.',
    'Set aside a stretch of the day with no plans in it, and call that part of the present.',
  ],
  custom: [
    'Put the date somewhere you will both see it over breakfast.',
    'A photo from the first time, if there was a first time.',
    'Save one good story for the evening and tell it properly.',
    'Choose a small tradition for this day. It counts from the second time.',
    'Leave a clue in the morning about something nice in the evening.',
    'Say out loud why this day made the list.',
    'Make something with your paws: a card, a paper boat, a questionable cake.',
    'Take a new photo in the same spot, or the nearest thing to it.',
    'Swap one thing each that you would like to do together before the next one.',
    'Light something small and warm, and leave the big lights off for a while.',
  ],
};
