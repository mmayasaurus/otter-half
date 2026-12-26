// Chore swaps: deals between two people, never one person's job.
// Ids are permanent: hidden cards and past picks point at them. Retire a card with `retired: true`, never renumber.
import type { DeckCard } from '../types';

export const CHORES: DeckCard[] = [
  { id: 'chores-001', title: "Dishes for bins", emoji: '🍽️', hint: "One week, then swap back.", apart: false },
  { id: 'chores-002', title: "Ten minutes, loud music", emoji: '⏲️', hint: "The two of us. Stop when the timer does.", apart: false },
  { id: 'chores-003', title: "Laundry relay", emoji: '🧺', hint: "One washes, one folds.", apart: false },
  { id: 'chores-004', title: "Close the kitchen together", emoji: '🧽', hint: "Two pairs of paws, half the time.", apart: false },
  { id: 'chores-005', title: "Leave it till tomorrow", emoji: '🌙', hint: "A real option. It'll keep.", apart: false },
  { id: 'chores-006', title: "One dreaded thing each", emoji: '😬', hint: "Swap dreads. Often easier.", apart: false },
  { id: 'chores-007', title: "Cook for clean-up", emoji: '🍳', hint: "Whoever stirs doesn't scrub.", apart: false },
  { id: 'chores-008', title: "Vacuum for bathroom", emoji: '🧹', hint: "Noise or bleach. Choose your weapon.", apart: false },
  { id: 'chores-009', title: "Shopping list, split down", emoji: '🛒', hint: "You take cold things. I'll take dry.", apart: false },
  { id: 'chores-010', title: "Bed change, both sides", emoji: '🛏️', hint: "The duvet cover needs a team anyway.", apart: false },
  { id: 'chores-011', title: "Calls for forms", emoji: '📞', hint: "One hates phoning, one hates paperwork.", apart: false },
  { id: 'chores-012', title: "Paperwork with biscuits", emoji: '🗂️', hint: "One pile, two pens, a full plate.", apart: false },
  { id: 'chores-013', title: "Morning shift, evening shift", emoji: '🌗', hint: "Split the day down the middle.", apart: false },
  { id: 'chores-014', title: "Just the floor", emoji: '👟', hint: "Pick things up. Stop there. Huge difference.", apart: false },
  { id: 'chores-015', title: "Trade for a back rub", emoji: '💆', hint: "Fair market value, agreed in advance.", apart: false },
  { id: 'chores-016', title: "Fridge clear-out duo", emoji: '🥬', hint: "One holds the bag, one reads the dates.", apart: false },
  { id: 'chores-017', title: "Plants for post", emoji: '🪴', hint: "One waters, one opens the envelopes.", apart: false },
  { id: 'chores-018', title: "Swap for a whole week", emoji: '📅', hint: "Everything of yours is mine, and back again.", apart: false },
  { id: 'chores-019', title: "Guests-are-coming mode", emoji: '🚪', hint: "Pretend they're at the door. Go.", apart: false },
  { id: 'chores-020', title: "Pay it with pudding", emoji: '🍮', hint: "I do the job, you do dessert.", apart: false },
  { id: 'chores-021', title: "Windows, inside and out", emoji: '🪟', hint: "Make faces at each other through the glass.", apart: false },
  { id: 'chores-022', title: "Fold and watch", emoji: '📺', hint: "One episode, one mountain of socks.", apart: false },
  { id: 'chores-023', title: "Ask for help with it", emoji: '🙋', hint: "A friend, a sibling, somebody with a van.", apart: false },
  { id: 'chores-024', title: "Retire a chore", emoji: '🎉', hint: "Pick one nobody would miss. Stop doing it.", apart: false },
];
