// Takeaway: kinds of food only, never a business.
// Ids are permanent: hidden cards and past picks point at them. Retire a card with `retired: true`, never renumber.
import type { DeckCard } from '../types';

export const TAKEAWAY: DeckCard[] = [
  { id: 'takeaway-001', title: "Noodle box", emoji: '🥡', hint: "Eaten from the box, as intended." },
  { id: 'takeaway-002', title: "Pizza, half and half", emoji: '🍕', hint: "The original peace treaty." },
  { id: 'takeaway-003', title: "Fried and crispy", emoji: '🍗', hint: "Napkins. More than that." },
  { id: 'takeaway-004', title: "Something we've never had", emoji: '🎲', hint: "Third page of the menu. Be brave." },
  { id: 'takeaway-005', title: "Soup delivery", emoji: '🥣', hint: "For the kind of day it's been." },
  { id: 'takeaway-006', title: "Flatbreads and dips", emoji: '🫓', hint: "Dinner you can tear." },
  { id: 'takeaway-007', title: "Curry, two kinds", emoji: '🍛', hint: "Swap halfway through. That's the system." },
  { id: 'takeaway-008', title: "Sushi to share", emoji: '🍣', hint: "Count the pieces. It has to be even." },
  { id: 'takeaway-009', title: "Burgers and too many chips", emoji: '🍔', hint: "There's no such number, but order it anyway." },
  { id: 'takeaway-010', title: "The one round the corner", emoji: '🚶', hint: "Walk there, eat it warm, walk back." },
  { id: 'takeaway-011', title: "Tacos by the half dozen", emoji: '🌮', hint: "Extra lime. Always ask for extra lime." },
  { id: 'takeaway-012', title: "Dumplings, all of them", emoji: '🥟', hint: "Steamed, fried and the ones you can't pronounce yet." },
  { id: 'takeaway-013', title: "Something grilled", emoji: '🍢', hint: "Smoky, on a stick, gone in minutes." },
  { id: 'takeaway-014', title: "Big salads, honestly", emoji: '🥗', hint: "The crunchy ones that beat what we'd make." },
  { id: 'takeaway-015', title: "Breakfast, at any hour", emoji: '🥯', hint: "Eggs taste better when somebody else made them." },
  { id: 'takeaway-016', title: "Rice bowls", emoji: '🍚', hint: "Everything good, stacked, with one spoon." },
  { id: 'takeaway-017', title: "Fish from the fryer", emoji: '🐟', hint: "Vinegar on the paper, salt on everything." },
  { id: 'takeaway-018', title: "Stuffed wraps", emoji: '🌯', hint: "Holds together until the last three bites." },
  { id: 'takeaway-019', title: "A spread of small plates", emoji: '🍽️', hint: "Order like there are five of you." },
  { id: 'takeaway-020', title: "Extra spicy, both of us", emoji: '🌶️', hint: "Milk on standby. Shake on it." },
  { id: 'takeaway-021', title: "Plant-based and proud", emoji: '🌱', hint: "Not one bite of it is a compromise." },
  { id: 'takeaway-022', title: "Just the sides", emoji: '🍟', hint: "Every starter, no mains, no shame." },
  { id: 'takeaway-023', title: "Baked and cheesy", emoji: '🧀', hint: "Bubbling lid, dangerous first bite." },
  { id: 'takeaway-024', title: "Dessert first, then see", emoji: '🍨', hint: "Bold order of events. Fully legal." },
];
