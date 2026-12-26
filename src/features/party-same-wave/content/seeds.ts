// Echo seeds: one common word each, with room for two people to think of different things (spec 6.2).
import type { Card, Topic } from '@/kits/party-deck-kit';
import type { SeedWord } from '../logic/types';

/** Order is part of the ids: only ever add at the end of the last list, and never move a word. */
const WORDS = {
  nature: 'meadow river moss fern pebble feather forest mountain cave island root acorn seaweed owl fox hedgehog spider moth beetle nest '
    + 'shell glacier volcano swamp cliff clover mushroom dolphin waterfall coral',
  home: 'attic blanket curtain doorbell staircase cupboard pillow carpet chimney bathtub laundry balcony cellar armchair fridge drawer '
    + 'mirror garage kettle cushion shelf doormat lamp wallpaper keyhole porch hallway wardrobe plughole windowsill',
  food: 'pancake honey lemon soup picnic cinnamon popcorn garlic biscuit mango noodle chocolate pickle sandwich jam strawberry toast chilli '
    + 'breakfast dumpling coconut ginger pumpkin cheese marmalade omelette waffle avocado crumb barbecue',
  weather: 'thunder drizzle raincoat fog breeze snowflake puddle heatwave frost rainbow hurricane icicle sunshine cloud umbrella blizzard '
    + 'lightning dew hail gale shade mist forecast monsoon shiver slush sunburn igloo storm draught',
  travel: 'suitcase passport compass ticket tent ferry hotel map backpack detour tunnel postcard souvenir motorway bicycle canoe train '
    + 'runway hammock bridge lighthouse caravan airport platform jetlag anchor scooter signpost guidebook voyage',
  time: 'midnight dawn weekend birthday autumn yesterday alarm countdown history nap sunset tomorrow holiday clock winter bedtime memory '
    + 'queue hourglass minute calendar tradition pause lunchtime eternity season beginning delay afternoon century',
  objects: 'lantern button candle hammer envelope magnet camera ladder basket ribbon key coin mug needle bell telescope zip bucket parcel '
    + 'notebook torch glue scarf balloon whistle battery pencil jar rope spoon',
  places: 'harbour library museum castle market garden theatre bakery desert village farm stadium beach jungle cinema orchard aquarium palace '
    + 'playground corridor rooftop cottage factory circus courtyard pier zoo workshop greenhouse campsite',
  play: 'puzzle kite dice marble trampoline juggler swing puppet costume treasure riddle snowball hopscotch skateboard karaoke trophy yoyo '
    + 'piano drum sandcastle dance team joke ghost robot dragon pirate wizard disguise carousel',
  senses: 'whisper velvet perfume itch giggle silence crackle glow tickle sparkle lullaby shadow blush hiccup yawn goosebump sneeze hug hum '
    + 'courage nostalgia surprise secret daydream patience curiosity mischief relief luck envy',
} as const;

export type SeedCategory = keyof typeof WORDS;
export const SEED_CATEGORIES = Object.keys(WORDS) as SeedCategory[];

/** The few words that lean on a topic somebody may have fenced off. */
const TOPICS: Record<string, Topic[]> = { coin: ['money'], ghost: ['loss'] };

export const cards: Card<SeedWord>[] = SEED_CATEGORIES
  .flatMap((category) => WORDS[category].split(' ').map((word) => ({ category, word })))
  .map(({ category, word }, i) => ({
    id: `sws-${String(i + 1).padStart(4, '0')}`, category, word, depth: 1, heat: 0, mood: ['playful'], minutes: 1, ...(TOPICS[word] ? { topics: TOPICS[word] } : {}),
  }));
