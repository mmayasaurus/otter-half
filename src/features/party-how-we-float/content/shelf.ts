// What the shelf shows before a quiz is loaded. The order here is the order of a first visit.
import type { Topic } from '@/kits/party-deck-kit';
import type { QuizCard } from '../types';

type Rest = Pick<QuizCard, 'pitch' | 'glyph' | 'mins' | 'count' | 'lines' | 'mood'> & { depth?: 1 | 2; minutes?: 3 | 10; topics?: Topic[] };
const card = (n: number, slug: string, text: string, o: Rest): QuizCard => ({
  id: `float-${String(n).padStart(4, '0')}`, rev: 1, depth: 1, heat: 0, category: 'quiz', minutes: 3, topics: [], slug, text, ...o,
});

export const SHELF: QuizCard[] = [
  card(2, 'trips', 'Trip mode', { pitch: 'Maps, naps and detours', glyph: '🧭', mins: 4, count: 12, mood: ['adventurous', 'playful'],
    lines: ['Loose plan to full plan', 'Slow days to packed days', 'Rough and ready to comfy base'] }),
  card(1, 'recharge', 'How we recharge', { pitch: 'What fills you back up', glyph: '🛋️', mins: 3, count: 10, mood: ['cozy'],
    lines: ['Time alone to time with people', 'Staying put to moving about', 'Rest when it comes to rest in the diary'] }),
  card(3, 'clock', 'Mornings and nights', { pitch: 'Alarms, owls and first words', glyph: '🌅', mins: 3, count: 9, mood: ['playful', 'cozy'],
    lines: ['Best early to best late', 'Quiet starts to chatty starts', 'Slow wind-down to lights out and gone'] }),
  card(4, 'cheers', 'How we celebrate', { pitch: 'A quiet toast or a brass band', glyph: '🎈', mins: 3, count: 10, mood: ['playful'],
    lines: ['Just a few to everyone welcome', 'Tell me the plan to surprise me', 'Low-key to full fanfare'] }),
  card(5, 'nest', 'Mess and order', { pitch: 'The chair with clothes on it', glyph: '🧺', mins: 3, count: 10, mood: ['silly', 'cozy'],
    lines: ['Lived-in to everything has a home', 'Little and often to one big go', "Let it go to keep it, it's lovely"] }),
  card(6, 'battery', 'Social battery', { pitch: 'Coat on, or one more song', glyph: '🔋', mins: 3, count: 10, mood: ['playful', 'reflective'],
    lines: ['Slow to warm up to straight in', 'Early goodbye to last to leave', 'Quiet afterwards to talk it all over'] }),
  card(7, 'dares', 'Adventure appetite', { pitch: 'One toe in, or running', glyph: '🪂', mins: 3, count: 10, mood: ['adventurous', 'playful'],
    lines: ['Old favourites to something new', 'Ease in to jump in', 'Gentle thrills to big thrills'] }),
  card(8, 'forks', 'How we decide', { pitch: 'Twenty ice creams, one queue', glyph: '🍦', mins: 3, count: 10, mood: ['playful', 'reflective'],
    lines: ['Sleep on it to decide now', 'Gut feeling to lists and facts', 'Think it through alone to think out loud'] }),
  card(9, 'gifts', 'How we gift', { pitch: 'Good socks or a brass whale', glyph: '🎁', mins: 3, count: 9, mood: ['grateful', 'playful'],
    lines: ['Purely delightful to properly useful', 'On the big day to any old Tuesday', 'Total secret to shared wish list'] }),
  card(10, 'soothe', 'Comfort habits', { pitch: 'What helps on a grey day', glyph: '🫖', mins: 3, count: 9, mood: ['reflective', 'cozy'], depth: 2, topics: ['health'],
    lines: ['Space first to company first', 'Just listen to help me sort it', 'Soft and quiet to make me laugh'] }),
  card(11, 'coins', 'Money weather', { pitch: 'Sunshine, umbrellas, no sums', glyph: '🌦️', mins: 3, count: 8, mood: ['reflective'], depth: 2, topics: ['money'],
    lines: ['Tuck it away to enjoy it now', 'Big picture to every detail', 'Talk now and then to talk often'] }),
  card(12, 'fuzzies', 'Warm Fuzzies', { pitch: 'Small things that melt you', glyph: '🧣', mins: 3, count: 2, mood: ['grateful', 'cozy'], depth: 2, lines: [] }),
];
