// Packing words and starters (spec 6.2). Data only: original, brand-free, nothing assumed about anyone.
import type { TemplateItem, TripTag } from '../types';

/** Things whose number follows the nights: 1 = one a night plus a spare, 0.5 = one every other night plus a spare. */
export const COUNTABLES: readonly (readonly [string, 1 | 0.5])[] = [
  ['socks', 1], ['pairs of socks', 1], ['underwear', 1], ['pants', 1], ['boxers', 1], ['briefs', 1], ['knickers', 1],
  ['undershirts', 1], ['vests', 1], ['daily contact lenses', 1],
  ['t-shirts', 0.5], ['tops', 0.5], ['shirts', 0.5], ['blouses', 0.5], ['sleepwear', 0.5], ['pyjamas', 0.5],
  ['pajamas', 0.5], ['trousers', 0.5], ['leggings', 0.5], ['bras', 0.5], ['tights', 0.5], ['gym kit', 0.5],
];

export const PACKING_WORDS: readonly string[] = [
  // washbag
  'toothbrush', 'toothpaste', 'dental floss', 'mouthwash', 'shampoo', 'conditioner', 'shower gel', 'soap bar',
  'deodorant', 'face wash', 'moisturiser', 'sunscreen', 'after-sun', 'lip balm', 'razor', 'hairbrush', 'comb',
  'hair ties', 'hair dryer', 'nail clippers', 'tweezers', 'make-up bag', 'perfume', 'contact lenses', 'lens solution',
  'glasses', 'spare glasses', 'period products', 'cotton buds', 'tissues', 'wet wipes', 'hand gel', 'laundry bag',
  // health
  'medication', 'painkillers', 'plasters', 'first-aid kit', 'allergy tablets', 'travel sickness tablets',
  'insect repellent', 'blister plasters', 'vitamins',
  // clothes
  'socks', 'thick socks', 'underwear', 'tops', 't-shirts', 'shirts', 'trousers', 'jeans', 'shorts', 'skirt', 'dress',
  'jumper', 'hoodie', 'cardigan', 'warm layer', 'thermal layer', 'sleepwear', 'belt', 'tie', 'swimsuit', 'sarong',
  'coat', 'raincoat', 'waterproof trousers', 'hat', 'sun hat', 'beanie', 'scarf', 'gloves', 'something smart',
  // feet
  'comfy shoes', 'trainers', 'walking boots', 'sandals', 'flip-flops', 'slippers', 'smart shoes', 'wellies',
  // tech
  'phone charger', 'power bank', 'charging cable', 'travel adapter', 'headphones', 'earplugs', 'laptop',
  'laptop charger', 'tablet', 'e-reader', 'camera', 'camera charger', 'memory card', 'torch', 'head torch',
  'portable speaker', 'watch charger',
  // papers
  'passport', 'visa papers', 'driving licence', 'travel insurance', 'tickets or bookings', 'local cash', 'bank card',
  'travel card', 'house keys', 'keys', 'emergency contacts', 'address of the place',
  // bits
  'water bottle', 'snacks for the road', 'book', 'notebook', 'pen', 'playing cards', 'travel game', 'eye mask',
  'neck pillow', 'day bag', 'tote bag', 'umbrella', 'sunglasses', 'beach towel', 'picnic blanket', 'snorkel',
  'pocket knife', 'corkscrew', 'reusable cutlery', 'food tubs', 'coffee flask', 'washing line', 'sewing kit',
  'safety pins', 'luggage lock', 'zip bags', 'a small gift', 'thank-you card', 'pillow', 'sleeping bag',
];

/** '@me' and '@them' are swapped for the two of you when the list is made; 'both' stays shared. */
const EACH: readonly TemplateItem[] = [
  { title: 'toothbrush' },
  { title: 'underwear', perNight: true },
  { title: 'socks', perNight: true },
  { title: 'tops', perNight: true },
  { title: 'sleepwear', perNight: true },
  { title: 'phone charger' },
];

export const BARE_ESSENTIALS: readonly TemplateItem[] = [
  ...EACH.map((it) => ({ ...it, col: '@me' })),
  ...EACH.map((it) => ({ ...it, col: '@them' })),
  { title: 'tickets or bookings', col: 'both' },
  { title: 'keys', col: 'both' },
  { title: 'snacks for the road', col: 'both' },
  { title: 'water bottle', col: 'both' },
];

const each = (title: string): TemplateItem[] => [{ title, col: '@me' }, { title, col: '@them' }];
const ours = (title: string): TemplateItem => ({ title, col: 'both' });

/** What a kind of trip adds on top of the essentials: five to eight rows each. */
export const TAG_PACKS: Record<TripTag, TemplateItem[]> = {
  beach: [...each('swimsuit'), ...each('beach towel'), ...each('sun hat'), ours('sunscreen'), ours('after-sun')],
  cold: [...each('warm layer'), ...each('gloves'), ...each('thick socks'), ours('lip balm')],
  city: [...each('comfy shoes'), ours('day bag'), ours('umbrella'), ours('list of places to eat')],
  wild: [...each('rain layer'), ours('torch'), ours('insect repellent'), ours('first-aid bits'), ours('power bank')],
  visit: [...each('slippers'), ours('a small gift'), ours('something for breakfast'), ours('thank-you card')],
  work: [
    { title: 'laptop', col: '@me' }, { title: 'laptop charger', col: '@me' }, { title: 'notebook', col: '@me' },
    { title: 'pen', col: '@me' }, { title: 'something smart', col: '@me' },
  ],
  abroad: [...each('passport'), ours('travel adapter'), ours('local cash'), ours('travel insurance')],
};

export const TRIP_TAGS: readonly { id: TripTag; label: string; emoji: string }[] = [
  { id: 'beach', label: 'Beach', emoji: '🏖️' },
  { id: 'cold', label: 'Cold', emoji: '❄️' },
  { id: 'city', label: 'City', emoji: '🏙️' },
  { id: 'wild', label: 'Wild', emoji: '🏕️' },
  { id: 'visit', label: 'Visit', emoji: '🛋️' },
  { id: 'work', label: 'Work', emoji: '💼' },
  { id: 'abroad', label: 'Abroad', emoji: '🌍' },
];
export const TAG_LABEL = Object.fromEntries(TRIP_TAGS.map((t) => [t.id, t.label])) as Record<TripTag, string>;
