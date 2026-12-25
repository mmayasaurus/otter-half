// The otter bank: what my own otter says when I reach into the jar (spec 6.5), and prompts for writers (6.6).
// No advice, no instructions, nothing about the partner.
export interface OtterLine { id: string; text: string }

const LINES: readonly string[] = [
  "You don't have to earn a rest. It's already yours.",
  "I kept your spot on the water. It's still warm.",
  'Whatever today was, you got through the whole of it.',
  'Small paddles count. I checked.',
  'Nothing to fix right now. Float a minute.',
  'The tide goes out and the tide returns. Good days work the same way.',
  "I'd share my best rock with you. I don't say that to everyone.",
  "You are somebody's favourite person. I have it on good authority.",
  'You have been carrying a lot in a very small pocket. Impressive, honestly.',
  'Some days are all fog. The coast is still there.',
  "I've seen you handle worse with less sleep.",
  'You are allowed to be both tired and wonderful. Most otters are.',
  "Half a day done kindly beats a perfect one. That's my whole philosophy.",
  'Your worth is not on the to-do list. I looked.',
  "The water doesn't mind how you float in it.",
  'You make rooms nicer by being in them. I notice these things.',
  'Even the kelp leans sometimes. It holds on just fine.',
  "It's all right for this to be hard. Hard is not the same as wrong.",
  'You are doing a thing nobody handed you a map for.',
  'I like you on ordinary days. They are my favourite kind.',
  'That worry looks smaller from out here. So do most things, to be fair.',
  'Somewhere there is a version of today where you were gentler with yourself. This could be it.',
  "You came up for air. That's the clever part.",
  "I'm a small animal with strong opinions, and I think you're brilliant.",
];
export const OTTER_LINES: readonly OtterLine[] = LINES.map((text, i) => ({ id: `o${String(i + 1).padStart(2, '0')}`, text }));
export const OTTER_IDS: readonly string[] = OTTER_LINES.map((l) => l.id);

export const JAR_PROMPTS: readonly string[] = [
  'A time they made your day easier',
  'Something they do that nobody else notices',
  "What you'd say on a wobbly afternoon",
  'A thing they are quietly good at',
  'A memory that still makes you grin',
  "What you'd whisper before a hard meeting",
  'Something true they tend to doubt',
  'The moment you thought: oh, this one',
  'What their laugh does to a room',
  'Something brave you watched them do',
  'A small habit of theirs you would never trade',
  "What you'd put on their medal",
];
