// The small copy banks (spec 6.3). `{word}` is replaced by the word of the round, which is over by then.
export const SOLVED = [
  'Got it. The squiggle spoke.',
  'Of course it was. Look at it.',
  'Read like a book. A wobbly book.',
  'One shared brain, two pencils.',
  'The lines were trying to tell you. You listened.',
  'Clear as seawater. Eventually.',
  'That drawing has never looked more like itself.',
  'Straight from the page to the brain.',
  'Somewhere, an art teacher nods slowly.',
  'You two are getting suspiciously good at this.',
  'Solved. Frame it, or at least hum at it.',
  'The otters on the pier are applauding with fish.',
  'A drawing and a guess walk into a harbour.',
  'Nicely spotted. The clue was the drawing.',
] as const;

export const SHRUG = [
  'It was {word}. Art is subjective.',
  '{word}. The sea keeps its secrets sometimes.',
  'Nobody could have known. It was {word}.',
  'It was {word}, as seen from a moving boat.',
  '{word}. In a certain light. With one eye closed.',
  'The answer was {word}. The drawing had its own ideas.',
  'It was {word}. A bold interpretation.',
  '{word}. Critics are divided.',
  'So that was {word}. Now you cannot unsee it.',
  'It was {word}. Hang it in the gallery anyway.',
  '{word}, apparently. We learn something every tide.',
  'It was {word} all along, in spirit.',
  '{word}. Too clever for its own good.',
  'It was {word}. The page did its best.',
] as const;

export const STUMPED = [
  'Fair. It was {word}.',
  '{word}. Honestly, same.',
  'It was {word}. A sensible retreat.',
  '{word}. Now it seems obvious, which is rude of it.',
  'A graceful exit. It was {word}.',
  'It was {word}. No further questions.',
  '{word}. File it under modern art.',
  'It was {word}. The pencil apologises.',
] as const;

export const WARM = [
  'Warm. Very warm.',
  "You're circling it.",
  "So close the paper's blushing.",
  'Right harbour, wrong boat.',
  'The drawing just leaned forward.',
  'Nearly. Turn it over once more.',
  'You can smell it from there.',
  'Half a word away, maybe less.',
] as const;

export const PICKING = [
  'Choosing between three bad ideas.',
  'A word is being weighed.',
  'Sharpening something. Possibly a pencil.',
  'Looking at three words with great suspicion.',
  'The word jar is being shaken.',
  'Deciding what can be drawn with this hand.',
  'Consulting the inner artist. It is a short meeting.',
  'Three words go in, one comes out.',
] as const;

export const FLOATING = [
  'Floating. It lands in their stack.',
  'Out on the tide.',
  'Your masterpiece has left the harbour.',
  'Drifting, face up, ink dry.',
  'It knows the way.',
  'Folded into a boat and gone.',
  'Bobbing along nicely.',
  'Somewhere between your raft and theirs.',
] as const;

export const RUN_RESET = [
  'The run starts fresh. Plenty more in the sea.',
  'A new run begins with the next one.',
  'The tide took that run. The next is already coming in.',
  'Clean sand. Draw something on it.',
  'Back to a blank page, the best kind.',
  'New run, same two artists.',
] as const;

export const BANKS = { SOLVED, SHRUG, STUMPED, WARM, PICKING, FLOATING, RUN_RESET } as const;
export const BANK_SIZES: Record<keyof typeof BANKS, number> = {
  SOLVED: 14, SHRUG: 14, STUMPED: 8, WARM: 8, PICKING: 8, FLOATING: 8, RUN_RESET: 6,
};

/** Put the word into a line; a sentence never starts with a small letter. */
export function withWord(line: string, word: string): string {
  const text = line.replaceAll('{word}', word);
  return text.charAt(0).toUpperCase() + text.slice(1);
}
