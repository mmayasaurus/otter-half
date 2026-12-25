// Raft Day questions (6.4): about the month or year just gone, and kind to a hard one.
export interface RaftQuestion { id: string; text: string }

const monthly = [
  'Which day this month felt most like us?',
  'What is one small thing from this month you would like us to keep?',
  'What made you laugh hardest this month?',
  'What did I do this month that you noticed and never mentioned?',
  'If this month were a snack, which snack, and why?',
  'Which moment from this month would you put in a bottle?',
  'What was heavier than it looked this month, and what helped?',
  'What would you like a little more of next month: quiet, silly, or new?',
  'What song would play over the closing credits of this month?',
  'When this month did you feel most looked after?',
  'What is something you changed your mind about lately, large or tiny?',
  'Which ordinary evening this month was secretly a good one?',
  'What is one thing you would happily never do again after this month?',
  'What did you learn about yourself this month, even a small thing?',
  'What have we started saying to each other that nobody else would understand?',
  'What was the best thing either of us ate this month?',
  'What would you have liked an extra hour for this month?',
  'Which bit of this month would you tell a friend about first?',
  'What are you quietly proud of from the last few weeks?',
  'What felt hard this month that you would like me to know about?',
  'If we could spend one day of this month again, exactly as it was, which one?',
  'What is one thing we could make easier for each other next month?',
  'Where did you feel most at home this month?',
  'What are you looking forward to, however small?',
];

const yearly = [
  'What surprised you most about our year on the Raft?',
  'What do we do now, without thinking, that we did not do a year ago?',
  'Which day of this whole year would you frame and hang by the door?',
  'What did this year ask of us, and what did we find out?',
];

export const RAFT_DAY_QUESTIONS: readonly RaftQuestion[] = monthly.map((text, i) => ({
  id: `rd-${String(i + 1).padStart(2, '0')}`, text,
}));
export const RAFT_YEAR_QUESTIONS: readonly RaftQuestion[] = yearly.map((text, i) => ({ id: `ry-${i + 1}`, text }));
