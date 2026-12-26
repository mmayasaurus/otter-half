// The Table Passport (spec 6.1): one invented harbour postmark for each game. Shape and ink vary so no page is one colour.
import type { ModuleId } from '@/kits/table-core-kit';

export type StampShape = 'round' | 'scallop' | 'shield' | 'hex' | 'oval' | 'ticket';
export type StampInk = 'primary' | 'accent' | 'shell' | 'pearl' | 'ink-2';

export interface StampArt {
  game: ModuleId;
  /** At most 20 characters. */
  port: string;
  /** One dry line, at most 48 characters, about how the game feels and never about winning. */
  caption: string;
  shape: StampShape;
  ink: StampInk;
}

export const STAMPS: readonly StampArt[] = [
  // boards
  { game: 'table-four-in-a-row', port: 'Sea-Glass Quay', caption: 'Four in a line, and the tide stood still.', shape: 'round', ink: 'primary' },
  { game: 'table-reversi', port: 'Turnabout Sands', caption: 'Every pebble here has two minds.', shape: 'hex', ink: 'ink-2' },
  { game: 'table-mancala', port: 'Sowing Shoals', caption: 'Counted, scattered, counted again.', shape: 'round', ink: 'shell' },
  { game: 'table-dots-boxes', port: 'Four Fences Pool', caption: 'It was only one little line.', shape: 'shield', ink: 'pearl' },
  { game: 'table-checkers', port: 'Leapfrog Landing', caption: 'Nobody meant to jump that far.', shape: 'round', ink: 'accent' },
  { game: 'table-chess', port: 'Castle Rock Light', caption: 'A long letter, one move at a time.', shape: 'shield', ink: 'primary' },
  { game: 'table-sea-battle', port: 'Foghorn Reach', caption: 'Somewhere out there: one dinghy.', shape: 'shield', ink: 'accent' },
  { game: 'table-code-breaker', port: 'Cipher Cove', caption: 'Cracked it. Eventually.', shape: 'hex', ink: 'pearl' },
  { game: 'table-backgammon', port: 'Twelve Points Pier', caption: 'Nearly home. Then, not nearly.', shape: 'round', ink: 'ink-2' },
  { game: 'table-gomoku', port: 'Five Stones Spit', caption: 'It looked like four for quite some time.', shape: 'hex', ink: 'primary' },
  { game: 'table-ultimate-ttt', port: 'Nine Coves', caption: 'A small game that brought its whole family.', shape: 'shield', ink: 'shell' },
  { game: 'table-morris', port: 'Millers Wharf', caption: 'Open the mill, close the mill, mind the mill.', shape: 'hex', ink: 'accent' },
  { game: 'table-go', port: 'Quiet Corners', caption: 'Mostly a game about empty space.', shape: 'round', ink: 'pearl' },
  { game: 'table-hex', port: 'Two Shores Causeway', caption: 'One of these bridges had to meet.', shape: 'hex', ink: 'shell' },
  { game: 'table-race', port: 'Lagoon Turnstile', caption: 'Bumped home twice and still waving.', shape: 'round', ink: 'primary' },
  // cards and tiles
  { game: 'table-gin-rummy', port: 'Knock Harbour', caption: 'Tidy hands, quiet smiles.', shape: 'oval', ink: 'primary' },
  { game: 'table-golf', port: 'Low Tide Links', caption: 'Fewest is finest.', shape: 'ticket', ink: 'pearl' },
  { game: 'table-cribbage', port: 'Pegboard Pier', caption: 'Fifteen two, and a biscuit makes four.', shape: 'oval', ink: 'shell' },
  { game: 'table-crazy-eights', port: 'Any Suit Slip', caption: 'The plan was hearts until it was spades.', shape: 'ticket', ink: 'accent' },
  { game: 'table-dominoes', port: 'Spinner Jetty', caption: 'The chain went round the teapot.', shape: 'ticket', ink: 'ink-2' },
  { game: 'table-go-fish', port: 'Got Any Threes', caption: 'You asked for that one a minute ago.', shape: 'oval', ink: 'accent' },
  { game: 'table-speed', port: 'Quickpaw Rapids', caption: 'Something blurry happened here.', shape: 'ticket', ink: 'primary' },
  { game: 'table-rummy', port: 'Lay-Off Lagoon', caption: 'Threes, runs and one stubborn queen.', shape: 'oval', ink: 'ink-2' },
  // dice
  { game: 'table-yacht', port: 'Five Dice Wharf', caption: 'Thirteen boxes and a few regrets.', shape: 'scallop', ink: 'accent' },
  { game: 'table-ten-thousand', port: 'One-More Point', caption: 'Just one more roll, said everyone.', shape: 'scallop', ink: 'shell' },
  { game: 'table-liars-dice', port: 'Tall Tale Bay', caption: 'Four fives? With that face?', shape: 'round', ink: 'pearl' },
  { game: 'table-shut-the-box', port: 'Clapper Dock', caption: 'Click, click, click, and one left standing.', shape: 'scallop', ink: 'primary' },
  { game: 'table-deciders', port: 'Coin-Toss Steps', caption: 'Dinner was settled in under a minute.', shape: 'round', ink: 'ink-2' },
];

const BY_GAME = new Map(STAMPS.map((s) => [s.game, s]));

export const stampArt = (game: ModuleId, title: string): StampArt =>
  BY_GAME.get(game) ?? { game, port: title, caption: '', shape: 'round', ink: 'primary' };
