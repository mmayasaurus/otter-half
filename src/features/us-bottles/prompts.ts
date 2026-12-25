// Year Capsule prompts. Keys and the set number are permanent: new wording ships as set 2 beside this one.
import type { PromptKey } from './model';

export interface CapsulePrompt { key: PromptKey; prompt: string; help: string; emoji: string }
export const PROMPT_SET_1: readonly CapsulePrompt[] = [
  { key: 'highlights', prompt: 'Three moments from this year I want us to remember', help: "Big or tiny. The ones you'd replay.", emoji: '🎞️' },
  { key: 'hardest', prompt: 'The hardest thing we got through', help: 'And what helped us through it.', emoji: '⚓' },
  { key: 'learned', prompt: 'Something I learned about you this year', help: 'A habit, a strength, a surprise.', emoji: '🔎' },
  { key: 'hope', prompt: 'One hope for the year ahead', help: 'For you, for me, or for us.', emoji: '🌤️' },
  { key: 'prediction', prompt: 'A prediction for this time next year', help: "Bold, silly or both. We'll check.", emoji: '🔮' },
  { key: 'future-us', prompt: 'A note to future us', help: "Whatever you'd want to hear in a year.", emoji: '💌' },
];
