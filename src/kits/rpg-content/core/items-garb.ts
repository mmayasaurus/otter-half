import type { Id } from '@/kits/rpg-engine';
import { for_, half, itemsOf, storied } from './_item';

export const garb = itemsOf('garb', [
  ['reasonable-scarf', 'Scarf of Reasonable Warmth', 'poise', 1, 'scarf-mustard', 'well-padded warm-manner early-riser', 'Makes no promises it cannot keep.'],
  ['mostly-dry-oilskin', 'Oilskin, Mostly Dry', 'ward', 1, 'slicker-kelp', 'well-padded wrung-out shared-umbrella', 'The "mostly" is doing honest work.'],
  ['hat-with-opinions', 'Hat With Opinions', 'ward', 3, 'brim-hat-ink', 'level-head patient sturdy-sitter', 'It would have gone the other way.'],
  ['eleven-pocket-apron', 'Apron, Eleven Pockets', 'poise', 5, 'apron-oat', 'toasty early-riser strong-back', 'Ten hold biscuits. The eleventh is for emergencies, and is also biscuits.', for_('kelpwright', 'rigger')],
  ['sensible-vest', 'Vest of Sensible Cork', 'ward', 6, 'cork-vest-mustard', 'well-padded sturdy-sitter strong-back', 'Floats. Suits nobody. Has never once been regretted.', for_('breakwater')],
  ['gansey-one-mistake', 'Gansey With One Mistake', 'poise', 9, 'gansey-ink', 'second-wind well-padded light-touch', 'Left in on purpose, so the knitter could find it again.'],
  ['most-weathers-cloak', 'Cloak for Most Weathers', 'ward', 14, 'cloak-kelp', 'wrung-out shared-umbrella level-head', 'There is a list of the exceptions. It is a short list.', for_('weatherhand')],
  ['unreasonable-scarf', 'Scarf, Unreasonably Long', 'poise', 15, 'scarf-coral', 'shared-umbrella second-wind warm-manner', 'Fits two at a pinch. The pinch is rather nice.'],
  ['good-standing-slicker', 'Slicker of Good Standing', 'ward', 16, 'slicker-ink', 'well-padded sturdy-sitter shared-umbrella', 'Has a letter of reference in the inside pocket.'],
  ['second-row-cloak', 'Choir Cloak, Second Row', 'poise', 18, 'cloak-trim', 'steadying-hand second-wind warm-manner', 'The first row gets the light. The second row gets the harmonies.', for_('lightkeeper')],
  ['fine-work-gansey', 'Gansey for Fine Work', 'poise', 20, 'gansey-trim', 'quick-hands light-touch second-wind', 'Tight at the cuffs. Nothing left hanging where a rope could find it.', for_('whipcord')],
  ['brim-for-two', 'Brim Wide Enough for Two', 'ward', 23, 'brim-hat-mustard', 'shared-umbrella good-company sturdy-sitter', 'Rain comes off the edge in a neat circle around you both.'],
  ['mended-apron', 'Apron, Mended by Both', 'poise', 5, 'apron-coral', 'shared-umbrella', 'You can tell who did which side. You are both proud of your side.', storied('shared-umbrella')],
  ['left-glove', 'The Left Glove', 'ward', 5, 'gansey-kelp', 'light-touch well-padded', 'Warm, well made, and only ever half the job.', half('gloves', 'a')],
  ['right-glove', 'The Right Glove', 'ward', 5, 'gansey-coral', 'strong-back well-padded', 'It waves in case the other one is watching.', half('gloves', 'b')],
]);

/** `rpg-art` has no glove yet, so the picture is a gansey in the glove's color. The words already say glove. */
export const garbLooks: Record<Id, string> = {
  'it-left-glove': 'A green knitted left glove with a neatly mended thumb.',
  'it-right-glove': 'A coral knitted right glove, palm up, as if about to wave.',
};
