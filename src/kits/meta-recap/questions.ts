// The Raft Day question bank (spec 6): one sentence each, light enough for dinner, never a test. Ids are stored in
// Raft Day documents, so an id is never reused or renumbered.
export interface FreshQuestion {
  id: string;
  text: string;
}

const TEXTS = [
  "What's one small thing from this month you'd happily repeat?",
  'Which day this month felt most like us?',
  'What made you laugh hardest in the last few weeks?',
  'If this month had a title, what would it be?',
  "What's something I did this month that you noticed and never mentioned?",
  "What's one thing we should try before the next Raft Day?",
  'What was the cosiest moment of the month?',
  'What are you quietly looking forward to next month?',
  'Which song would you put over the end credits of this month?',
  'What did we get better at lately without really trying?',
  'What was the best thing we ate this month?',
  'If you could press replay on one hour of this month, which one?',
  'What tiny habit of ours should be made official?',
  'What surprised you about this month?',
  'What would you like a little more of in the next few weeks?',
  'Which of our plans turned out better than the plan?',
  "What's a small kindness from this month that stuck with you?",
  'If this month were weather, what was the forecast?',
  "What's something new you learned about me lately?",
  'Where would you teleport us for one afternoon next month?',
  'What was our best bit of teamwork this month?',
  "What's a photo we should have taken but only have in our heads?",
  'What do you want next month to smell like?',
  'Which ordinary moment lately was secretly great?',
  "What's one thing we can happily leave in this month?",
  'Who or what deserves a tiny trophy for this month?',
  'What was the silliest thing we talked about lately?',
  'If our otters kept a diary, what did they write about us?',
  'What would make a plain Tuesday next month feel special?',
  "What's something you'd like us to do slower?",
  'Which of our inside jokes had the best month?',
  'What turned out to be more fun this month than it sounded?',
  "What's one question you've been meaning to ask me?",
  'If we had a spare evening tomorrow, how would you spend it?',
  'What was the best sound of the month?',
  'What should we name our next small adventure?',
  "What's one thing about this season you want to soak up with me?",
  'When did you feel most at ease this month?',
  'What would you put in a time capsule from the last few weeks?',
  'Which small win of yours should we toast right now?',
  "What's a thing we do that you'd recommend to any two otters?",
  'What have you been curious about lately?',
  'If next month could only have three words, which three?',
  'What was the nicest message you read this month?',
  "What's something we could make together, badly and with joy?",
  'Which corner of the month went by too fast?',
  'What felt easy between us lately?',
  'What do you hope we are still doing a year from now?',
] as const;

export const FRESH_QUESTIONS: readonly FreshQuestion[] = TEXTS.map((text, i) => ({
  id: `fq${String(i + 1).padStart(2, '0')}`,
  text,
}));
