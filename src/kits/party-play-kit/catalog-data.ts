// The Sandbar's menu (spec 6.1), aligned with each feature spec: the feature spec wins for modes, paces and solo.
import { UNKNOWN_GAME_TITLE } from './strings';
import type { ModuleId, PartyGame } from './types';

export const PARTY_CATALOG: readonly PartyGame[] = [
  {
    id: 'party-rather', title: 'Rather Otter', pitch: 'Pick one, then guess what they picked.', glyph: '\u{1FAE7}',
    family: 'talk', minutes: [1, 10], paces: ['async', 'live', 'one-phone'], best: 'both',
    quick: { label: 'Just one', mode: 'dilemmas', rounds: 1 },
    embed: { modes: ['dilemmas', 'split-second'], defaultRounds: 3 }, solo: false, priority: 1,
  },
  {
    id: 'party-know-you', title: 'Know Your Otter', pitch: 'Answer for you, guess for them, collect discoveries.',
    glyph: '\u{1FAB8}', family: 'quiz', minutes: [1, 6], paces: ['async', 'live', 'one-phone'], best: 'both',
    quick: { label: 'Quick dip', mode: 'both-ways', rounds: 2 },
    embed: { modes: ['both-ways', 'about-us'], defaultRounds: 3 }, solo: false, priority: 1,
  },
  {
    id: 'party-deep-dive', title: 'Deep Dive', pitch: 'Conversation cards that go deeper only together.',
    glyph: '\u{1F93F}', family: 'talk', minutes: [10, 35], paces: ['async', 'live'], best: 'both',
    quick: { label: 'Three cards', mode: 'dive', rounds: 3 },
    embed: { modes: ['connect'], defaultRounds: 2 }, solo: true, priority: 1,
  },
  {
    id: 'party-dare-share', title: 'Dare or Share', pitch: 'A share or a dare, with free passes.', glyph: '\u{1F3B2}',
    family: 'talk', minutes: [3, 30], paces: ['async', 'live', 'one-phone'], best: 'both',
    quick: { label: 'One round', mode: 'classic', rounds: 1 },
    embed: { modes: ['classic'], defaultRounds: 6 }, solo: false, priority: 1,
  },
  {
    id: 'party-trivia', title: 'Trivia Tides', pitch: 'Duel, climb together, or try the daily six.', glyph: '\u{1F9E0}',
    family: 'quiz', minutes: [2, 15], paces: ['async', 'live'], best: 'both',
    quick: { label: 'Daily Six', mode: 'daily', rounds: 6 },
    embed: { modes: ['climb'], defaultRounds: 5 }, solo: true, priority: 1,
  },
  {
    id: 'party-doodle', title: 'Doodle Drift', pitch: 'Draw it badly. Guess it anyway.', glyph: '\u{1F58D}\uFE0F',
    family: 'create', minutes: [1, 15], paces: ['async', 'live'], best: 'both',
    quick: { label: 'One doodle', mode: 'classic', rounds: 1 },
    embed: { modes: ['live'], defaultRounds: 4 }, solo: false, priority: 1,
  },
  {
    id: 'party-confessions', title: 'Otter Confessions', pitch: 'Which of you would? Which of you has?', glyph: '\u{1F92B}',
    family: 'talk', minutes: [1, 8], paces: ['async', 'live', 'one-phone'], best: 'both',
    quick: { label: 'Quick three', mode: 'which', rounds: 3 },
    embed: { modes: ['which', 'never'], defaultRounds: 5 }, solo: false, priority: 2,
  },
  {
    id: 'party-same-wave', title: 'Same Wave', pitch: 'One clue, one buoy, one shared brain.', glyph: '\u{1F30A}',
    family: 'coop', minutes: [1, 10], paces: ['async', 'live'], best: 'both',
    quick: { label: 'One line each', mode: 'buoy', rounds: 1 },
    embed: { modes: ['buoy', 'echo'], defaultRounds: 3 }, solo: true, priority: 2,
  },
  {
    id: 'party-fishy', title: 'Something Fishy', pitch: "Hide your fib among Barnacle's.", glyph: '\u{1F41F}',
    family: 'bluff', minutes: [3, 15], paces: ['async', 'live'], best: 'both',
    quick: { label: 'One fishy fact', mode: 'facts', rounds: 1 },
    embed: { modes: ['facts'], defaultRounds: 3 }, solo: true, priority: 2,
  },
  {
    id: 'party-emoji', title: 'Otterglyphs', pitch: 'Say it in emoji. Three guesses.', glyph: '\u{1F5FF}',
    family: 'create', minutes: [1, 10], paces: ['async', 'live'], best: 'both',
    quick: { label: 'One glyph', mode: 'classic', rounds: 1 },
    embed: { modes: ['classic'], defaultRounds: 3 }, solo: false, priority: 2,
  },
  {
    id: 'party-yarn', title: 'Sea Yarn', pitch: 'A story, one line each.', glyph: '\u{1F9F6}',
    family: 'story', minutes: [1, 20], paces: ['async', 'live'], best: 'both',
    quick: { label: 'Add a line', mode: 'classic', rounds: 1 },
    embed: { modes: ['classic'], defaultRounds: 6 }, solo: false, priority: 2,
  },
  {
    id: 'party-how-we-float', title: 'How We Float', pitch: 'Little quizzes about how you two tick.', glyph: '\u{1F6DF}',
    family: 'quiz', minutes: [3, 10], paces: ['async', 'live'], best: 'both',
    quick: { label: 'One quiz', mode: 'quiz', rounds: 1 },
    embed: { modes: ['quiz'], defaultRounds: 1 }, solo: false, priority: 2,
  },
  {
    id: 'party-tales', title: 'Driftwood Tales', pitch: 'Short stories you steer by secret vote.', glyph: '\u{1F4D6}',
    family: 'story', minutes: [2, 15], paces: ['async', 'live'], best: 'together',
    quick: { label: 'One scene', mode: 'scene', rounds: 1 },
    embed: { modes: ['read'], defaultRounds: 1 }, solo: true, priority: 2,
  },
  {
    id: 'party-date-night', title: 'Moonpath', pitch: 'A whole evening, planned for you.', glyph: '\u{1F319}',
    family: 'out-and-about', minutes: [20, 90], paces: ['live'], best: 'together',
    quick: { label: 'A twenty-minute path', mode: 'path', rounds: 1 }, solo: false, priority: 2,
  },
  {
    id: 'party-twenty', title: 'Twenty Bubbles', pitch: 'Twenty questions, all day if you like.', glyph: '\u{1FAE7}',
    family: 'quiz', minutes: [2, 15], paces: ['async', 'live'], best: 'both',
    quick: { label: 'Start a round', mode: 'classic', rounds: 1 },
    embed: { modes: ['classic'], defaultRounds: 1 }, solo: false, priority: 3,
  },
  {
    id: 'party-silly-shells', title: 'Silly Shells', pitch: 'Blind word swaps, read aloud.', glyph: '\u{1F41A}',
    family: 'create', minutes: [2, 8], paces: ['async', 'live'], best: 'both',
    quick: { label: 'One story', mode: 'classic', rounds: 1 },
    embed: { modes: ['classic'], defaultRounds: 1 }, solo: true, priority: 3,
  },
  {
    id: 'party-shore-snaps', title: 'Shore Snaps', pitch: 'Nine photo prompts, one collage.', glyph: '\u{1F4F8}',
    family: 'out-and-about', minutes: [5, 60], paces: ['async'], best: 'both',
    quick: { label: 'Snap one tile', mode: 'tile', rounds: 1 },
    embed: { modes: ['hunt'], defaultRounds: 3 }, solo: true, priority: 3,
  },
];

const TITLES = new Map(PARTY_CATALOG.map((g) => [g.id, g.title]));

/** Catalog title, or 'the Sandbar' when unknown. */
export function gameTitle(moduleId: ModuleId): string {
  return TITLES.get(moduleId) ?? UNKNOWN_GAME_TITLE;
}
