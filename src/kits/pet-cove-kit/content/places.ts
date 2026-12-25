// The map of the Cove: one tile per place. `pet-cove` renders these and hides any place whose module is absent.
import type { CovePlace } from '../types';

export const COVE_PLACES: CovePlace[] = [
  { id: 'forage', module: 'pet-goals', name: 'Forage', blurb: 'Your goals, at whatever size fits today.', icon: '🐚' },
  { id: 'fluff-up', module: 'pet-checkin', name: 'Fluff-Up', blurb: 'Twenty seconds to name the weather inside.', icon: '🫧' },
  { id: 'voyages', module: 'pet-voyages', name: 'Voyages', blurb: 'Spend Warmth, get a story and a find.', icon: '🛶' },
  { id: 'still-water', module: 'pet-calm', name: 'Still Water', blurb: 'Breath, grounding and quiet sound.', icon: '💧' },
  { id: 'market', module: 'pet-market', name: 'Tideline Market', blurb: 'A small stall that changes with the day.', icon: '🧺' },
  { id: 'looking-pool', module: 'pet-wardrobe', name: 'Looking Pool', blurb: "Your otter, your otter's hat.", icon: '🪞' },
  { id: 'holt', module: 'pet-holt', name: 'The Holt', blurb: 'The den you are both furnishing.', icon: '🏡' },
  { id: 'holdfasts', module: 'pet-holdfasts', name: 'Holdfast Garden', blurb: 'Things you are growing together.', icon: '🌱' },
  { id: 'pockets', module: 'pet-pockets', name: 'Pockets and Chirps', blurb: 'Small things slipped to each other.', icon: '🎁' },
  { id: 'tandem', module: 'pet-rituals', name: 'Tandem', blurb: 'Rituals for two, live or in echo.', icon: '🤝' },
  { id: 'reed-notes', module: 'pet-journal', name: 'Reed Notes', blurb: 'A page that is only yours unless you say so.', icon: '📓' },
  { id: 'kelp-loom', module: 'pet-loom', name: 'Kelp Loom', blurb: 'Focus, and a blanket grows.', icon: '🧶' },
  { id: 'field-notes', module: 'pet-almanac', name: 'Field Notes', blurb: 'Everything the two of you have found.', icon: '🧭' },
];
