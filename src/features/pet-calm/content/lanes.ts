// What a Sense Sweep tray can ask for. Any sense can be swapped for one that suits the person and the room.
import type { LaneId } from '../types';

export interface Lane {
  glyph: string;
  /** One word for the tray row and for screen readers. */
  short: string;
  many: string;
  one: string;
  hints: [string, string, string];
}

export const LANES: Record<LaneId, Lane> = {
  see: {
    glyph: '👁️',
    short: 'see',
    many: 'things you can see',
    one: 'thing you can see',
    hints: ['Anything with a corner counts.', 'Try the ceiling. It rarely gets a look.', 'Shadows count. So does the dust.'],
  },
  touch: {
    glyph: '✋',
    short: 'touch',
    many: 'things you can feel against you',
    one: 'thing you can feel against you',
    hints: ['Fabric, floor, the phone in your hand.', 'A sleeve, a seat, a bit of moving air.', 'Warm, cool, soft, scratchy: any of them.'],
  },
  hear: {
    glyph: '👂',
    short: 'hear',
    many: 'sounds you can hear',
    one: 'sound you can hear',
    hints: ['Far ones count. So does a hum.', 'Pipes, traffic, somebody else’s kettle.', 'Your own breath is allowed.'],
  },
  smell: {
    glyph: '👃',
    short: 'smell',
    many: 'things you can smell',
    one: 'thing you can smell',
    hints: ['Faint is fine. Your sleeve will do.', 'Soap, paper, the last thing anyone cooked.', 'Plain air has a smell. Have a sniff.'],
  },
  taste: {
    glyph: '👅',
    short: 'taste',
    many: 'things you can taste',
    one: 'thing you can taste',
    hints: ["Even just 'mouth'. That counts.", 'Toothpaste, tea, a ghost of lunch.', 'A sip of something is fair play.'],
  },
  inside: {
    glyph: '🫀',
    short: 'inside',
    many: 'things you can feel inside your body',
    one: 'thing you can feel inside your body',
    hints: ['A heartbeat, a full belly, warm hands.', 'A yawn on its way. An itch. A flutter.', 'Heavy, light, fizzy, still: name whatever is there.'],
  },
  move: {
    glyph: '🤸',
    short: 'move',
    many: 'small movements you can make',
    one: 'small movement you can make',
    hints: ['A toe, an eyebrow, one finger.', 'Nobody will notice. That’s half the fun.', 'A blink is a perfectly good movement.'],
  },
  still: {
    glyph: '🪨',
    short: 'still',
    many: 'things that are holding still',
    one: 'thing that is holding still',
    hints: ['Walls are very good at this.', 'Door handles. Spoons. The far corner.', 'Whatever is holding you up, for a start.'],
  },
  near: {
    glyph: '🫳',
    short: 'near',
    many: 'things within reach',
    one: 'thing within reach',
    hints: ['No need to pick them up.', 'Your own knee is a fine answer.', 'Left side, right side, just behind you.'],
  },
  kind: {
    glyph: '🌱',
    short: 'kind',
    many: 'true, kind things about you',
    one: 'true, kind thing about you',
    hints: ["'I got through this morning' counts.", 'Something a friend would say, and mean.', 'Tiny ones are welcome. So are odd ones.'],
  },
};

export const COUNT_WORDS: Record<number, string> = { 5: 'Five', 4: 'Four', 3: 'Three', 2: 'Two', 1: 'One' };

export const SWEEP_COPY = {
  introTitle: 'Three slow ones first',
  introBody: 'In and out at your own pace. Then we look around.',
  outroTitle: 'Five trays, one room',
  found: 'Found one',
  swap: 'Swap',
  skip: 'Skip',
  back: 'Back',
  next: 'Next',
  full: 'Tray full.',
  finish: 'Finish here',
  done: 'Done',
} as const;

export const SWEEP_OUTRO_LINES: string[] = [
  "You're here. So is everything you just counted.",
  "That's the room, noticed.",
  'Feet, floor, here.',
  'Good sweeping. The room held still for you.',
];

/** When every tray was left empty: no praise for what did not happen, and no comment on it either. */
export const SWEEP_EMPTY_LINES: string[] = [
  'The trays will keep. So will the room.',
  'Some rooms keep to themselves. Fair enough.',
  'A look around is a look around.',
  'Nothing had to land today.',
];
