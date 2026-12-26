// The small banks (spec 6.4), and the one stand-in twist.
export const FALLBACK_TWIST = { id: 'fallback', text: 'Something changes that nobody saw coming.' } as const;

export const FOLDED_LINES = [
  'Folded over. Only the last line shows.',
  'Tucked. They get the tail end.',
  'Sent down the line.',
  'One more knot in the rope.',
  'Creased, pressed and passed along.',
  'That one is under the fold now.',
  'Off it goes, slightly damp.',
  'Your secret is safe with the paper.',
] as const;

export const FOLDED_LINES_OPEN = [
  'One more knot in the rope.',
  'Sent down the line.',
  'Written, blotted and passed along.',
  'Off it goes, slightly damp.',
] as const;

export const READ_ALOUD_LINES = [
  'Take a page each. Narrator voices encouraged.',
  'Read it like the shipping forecast.',
  'Whoever wrote the fewest vowels reads first. Nobody will check.',
  'Slowly, please. Some of this deserves a pause.',
  'One reads, one does the sound effects. Swap at the twist.',
  'Pretend it is a very old and very important book.',
  'Any line that makes you laugh has to be read twice.',
  'Every character gets a voice. Even the furniture.',
] as const;

export const LAST_LINE_NUDGES = [
  'Last line. Land it.',
  'Last line. Tie it off however you like.',
  'Last line. Loose ends are allowed.',
  'Last line. Make the kettle boil.',
] as const;

export const HOW_IT_WORKS = [
  'Take turns. One or two sentences each.',
  'You only see a sliver of what came before.',
  'Two dice each turn. Work one in, or use your one free pass.',
  "When it's told, name it blind, then read it together.",
] as const;
