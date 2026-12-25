// First questions (bank of 12; the Raft's id picks three) and the greyed placeholders of an empty note (6).
import type { FirstQuestion } from '../types';

export const FIRST_QUESTIONS: readonly FirstQuestion[] = [
  { id: 'fq-smile', text: "What's a small thing that made you smile this week?" },
  { id: 'fq-snack', text: 'Which snack would you share with exactly one person?' },
  { id: 'fq-flag', text: "What should go on our Raft's flag?" },
  { id: 'fq-time', text: 'When did you last lose track of time, and what were you doing?' },
  { id: 'fq-quiet', text: "What's something you're quietly good at?" },
  { id: 'fq-flavour', text: 'If today had a flavour, what was it?' },
  { id: 'fq-luxury', text: 'Which tiny luxury would you keep above all others?' },
  { id: 'fq-nearby', text: 'Where nearby could you happily waste an afternoon?' },
  { id: 'fq-song', text: 'Which song gets you every single time?' },
  { id: 'fq-collect', text: 'As a kid, what did you collect, or wish you had?' },
  { id: 'fq-smell', text: 'Which smell takes you straight back somewhere?' },
  { id: 'fq-otter', text: 'What would your otter get told off for?' },
];
export const questionById = (id: string | undefined): FirstQuestion | null =>
  FIRST_QUESTIONS.find((q) => q.id === id) ?? null;

export const NOTE_PLACEHOLDERS: readonly string[] = [
  "Something you'd say if they'd just walked in.",
  "One thing you're looking forward to doing here together.",
  'A hello will do.',
  'The first thing you want to show them.',
  'A small promise about snacks.',
  'Why you picked that name for the Raft.',
];
