// Sample content for the gallery and the tests. Never exported from the kit's index.
import type { BookPage, DepthLevel, Verdict, Who } from '../types';

export const ALEX: Who = { id: 'fixture-alex', name: 'Alex', color: '#0f7f7a' };
export const SAM: Who = { id: 'fixture-sam', name: 'Sam', color: '#ff7d61' };
export const BARNACLE: Who = { id: 'fixture-barnacle', name: 'Barnacle', color: '#b98a1d' };

export interface PromptFixture { eyebrow: string; text: string; depth: DepthLevel; note?: string; bottle?: boolean; options?: string[] }

export const PROMPTS: PromptFixture[] = [
  { eyebrow: 'Would you rather', depth: 1, text: 'Would you rather have a kitchen that cleans itself or a wardrobe that picks your outfit?',
    options: ['Self-cleaning kitchen', 'Wardrobe with opinions'] },
  { eyebrow: 'Which of you', depth: 1, text: 'Which of you would befriend a seagull within the hour?', options: ['Me', 'You', 'Both', 'Neither'] },
  { eyebrow: 'Open water', depth: 2, text: 'What small sound makes a place feel like home to you?' },
  { eyebrow: 'Washed ashore', depth: 2, bottle: true, text: 'Tell me about the first meal you remember cooking for someone.' },
  { eyebrow: 'Deep end', depth: 4, text: 'What did you need to hear last year that nobody quite said?' },
  { eyebrow: 'Keep it', depth: 3, note: 'Any Tuesday counts. Even a rainy one.',
    text: 'If we could keep one ordinary Tuesday exactly as it was, start to finish, which one would you put in the jar and why?' },
  { eyebrow: 'Would you rather', depth: 1, text: 'A picnic in fog or a museum with the lights off?', options: ['Fog picnic', 'Dark museum'] },
  { eyebrow: 'Which of you', depth: 1, text: 'Who packs snacks for a ten-minute walk?', options: ['Me', 'You', 'Both', 'Neither'] },
  { eyebrow: 'Open water', depth: 2, text: 'Which song do you skip in public and play at home?' },
  { eyebrow: 'Small plans', depth: 1, text: 'What would you name a boat that only goes in circles?' },
  { eyebrow: 'Open water', depth: 3, text: 'When did a stranger last make your day a little better?' },
  { eyebrow: 'Would you rather', depth: 2, text: 'Relive one afternoon, or skip ahead to one?', options: ['Relive one', 'Skip ahead'] },
];

export interface PairFixture { me: string | null; partner: string | null; because?: [string, string]; verdict: Verdict; caption: string }

export const PAIRS: PairFixture[] = [
  { me: 'Window seat', partner: 'Window seat', verdict: 'twin', caption: 'One window. Good luck to you both.' },
  { me: 'The aisle, obviously', partner: 'Window seat', verdict: 'discovery', caption: 'That one goes on the reef.' },
  { me: null, partner: 'Mountains', verdict: 'none', caption: 'Plenty more in the sea.' },
  { me: 'Self-cleaning kitchen', partner: 'Wardrobe with opinions', because: ['because crumbs are my sworn enemy', 'because mornings are a negotiation'],
    verdict: 'split', caption: 'Called it. You knew that about each other.' },
  { me: 'Fog picnic', partner: 'Dark museum', verdict: 'split', caption: 'Bring a blanket and a torch.' },
  { me: 'A kettle starting to hum', partner: 'Keys landing in the bowl', verdict: 'none', caption: 'Two sounds, one hallway.' },
  { me: 'Skip ahead', partner: 'Skip ahead', verdict: 'twin', caption: 'Same tide, same time.' },
  { me: 'You, every single time', partner: 'Both, in fairness', verdict: 'discovery', caption: 'New to one of you.' },
];

/** What a couple can really type: one word with no break in it, and names that do not fit a header. */
export const LONG_WORD = 'Lighthousekeeperskettlewarmingsocks';
export const LONG_TEXT = `${LONG_WORD} and then a second thought about the harbour, the fog and the kettle`;
export const LONG_ME: Who = { id: 'fixture-long-me', name: 'Alexandrina-Wilhelmina', color: '#0f7f7a' };
export const LONG_PARTNER: Who = { id: 'fixture-long-partner', name: 'Bartholomewthethirdofthenorthpier', color: '#ff7d61' };

export const HOST_LINES = [
  'Two bubbles, one tide. Go on, pop it.',
  'New discovery. That one goes on the reef.',
  'Skip. Plenty more in the sea.',
  'I would have picked the seagull. Nobody asked.',
  'Staying in the Wade tonight. The water is lovely.',
  'You finished the deck. Second tide is in.',
];

export const FOLLOW_UPS = ["Ask them: what's the story there?", 'Ask them: what tipped it?'];

export const BOOK: { title: string; pages: BookPage[] } = {
  title: 'The Kettle That Wanted a Holiday',
  pages: [
    { by: ALEX, text: 'The kettle had boiled every morning for nine years and had never once seen the sea.' },
    { by: SAM, text: 'So on Thursday it packed a single teabag, left a note on the hob and caught the early bus.',
      highlights: [{ word: 'teabag', by: ALEX }] },
    { by: ALEX, text: 'At the harbour a suspicious gull asked for its ticket, and the kettle whistled the only tune it knew.',
      highlights: [{ word: 'suspicious', by: SAM }] },
    { by: SAM, text: 'It came home on Sunday, a little salty, and the tea has tasted like adventure ever since.' },
  ],
};

export interface KeepsakeFixture { kind: string; title: string; subtitle?: string; isNew?: boolean }

export const KEEPSAKES: KeepsakeFixture[] = [
  { kind: 'book', title: 'The Kettle That Wanted a Holiday', subtitle: '4 pages', isNew: true },
  { kind: 'doodle', title: 'Lighthouse, probably', subtitle: 'by Sam' },
  { kind: 'discovery', title: 'Aisle seat, obviously', subtitle: 'Rather Otter' },
  { kind: 'title', title: 'Keeper of the Good Blanket', subtitle: 'by Alex' },
  { kind: 'night', title: 'The long way round', subtitle: 'An evening' },
  { kind: 'collage', title: 'Four blue things', subtitle: 'Shore Snaps' },
];

/** The kinds not already shown by KEEPSAKES, plus one the kit does not know (it gets the shell). */
export const MORE_KINDS: KeepsakeFixture[] = [
  { kind: 'reading', title: 'Two lines a day' },
  { kind: 'ending', title: 'The ferry left early' },
  { kind: 'glyph', title: 'Moon, boot, soup' },
  { kind: 'card', title: 'One for later' },
  { kind: 'driftwood', title: 'Something else entirely' },
];

export const SUMMARIES = [
  {
    title: 'Five rounds, all in',
    lines: ['You matched on 3 of 5.', 'Two new discoveries for the reef.'],
    splits: [
      { label: 'At home', a: 'Self-cleaning kitchen', b: 'Wardrobe with opinions' },
      { label: 'On the train', a: 'The aisle, obviously', b: 'Window seat' },
    ],
    rewards: { shells: 4, pearls: 1 },
  },
  { title: 'That deck is resting', lines: ['You played every card in it.', 'It comes back with the second tide.'], splits: undefined, rewards: undefined },
];
