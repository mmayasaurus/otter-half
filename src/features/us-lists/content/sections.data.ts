// The bundled grocery vocabulary: lower-case display terms per section (spec 6.1). Freshly written, no brand or
// shop names. Regional synonyms are separate entries that point at the same section. `other` has no terms.
import type { SectionId } from '../types';

export const SECTION_TERMS: Record<SectionId, string[]> = {
  produce: [
    'apples', 'bananas', 'pears', 'oranges', 'clementines', 'satsumas', 'lemons', 'limes', 'grapefruit', 'grapes',
    'strawberries', 'blueberries', 'raspberries', 'blackberries', 'cherries', 'peaches', 'nectarines', 'plums',
    'apricots', 'mango', 'pineapple', 'melon', 'watermelon', 'kiwi', 'papaya', 'pomegranate', 'figs', 'dates',
    'avocados', 'tomatoes', 'cucumber', 'lettuce', 'salad leaves', 'salad', 'spinach', 'kale', 'rocket', 'arugula',
    'cabbage', 'red cabbage', 'pak choi', 'bok choy', 'broccoli', 'cauliflower', 'carrots', 'parsnips', 'beetroot',
    'beets', 'radishes', 'celery', 'fennel', 'leeks', 'onions', 'red onions', 'shallots', 'spring onions',
    'scallions', 'garlic', 'ginger', 'chillies', 'chilies', 'peppers', 'bell peppers', 'courgette', 'zucchini',
    'aubergine', 'eggplant', 'butternut squash', 'pumpkin', 'sweetcorn', 'corn on the cob', 'green beans',
    'mangetout', 'snow peas', 'asparagus', 'mushrooms', 'potatoes', 'new potatoes', 'sweet potatoes', 'yams',
    'plantain', 'okra', 'coriander', 'cilantro', 'parsley', 'basil', 'mint', 'dill', 'chives', 'rosemary', 'thyme',
    'lemongrass', 'coconut', 'bean sprouts', 'fruit', 'veg', 'vegetables', 'herbs', 'something green',
  ],
  bakery: [
    'bread', 'sourdough', 'wholemeal bread', 'seeded loaf', 'rye bread', 'baguette', 'ciabatta', 'focaccia',
    'bread rolls', 'rolls', 'burger buns', 'hot dog buns', 'bagels', 'wraps', 'tortillas', 'pitta', 'pita',
    'naan', 'flatbreads', 'crumpets', 'english muffins', 'croissants', 'pastries', 'brioche', 'garlic bread',
    'cake', 'muffins', 'doughnuts', 'donuts', 'scones', 'cheesecake', 'apple pie', 'brownies', 'pancakes', 'crepes',
  ],
  dairy: [
    'milk', 'whole milk', 'skimmed milk', 'oat milk', 'soy milk', 'soya milk', 'almond milk', 'milk of choice',
    'butter', 'spread', 'margarine', 'eggs', 'yoghurt', 'yogurt', 'greek yoghurt', 'greek yogurt', 'kefir', 'cream',
    'double cream', 'heavy cream', 'single cream', 'sour cream', 'creme fraiche', 'cheese', 'cheddar',
    'mozzarella', 'parmesan', 'feta', 'halloumi', 'paneer', 'goat cheese', 'brie', 'cream cheese',
    'cottage cheese', 'ricotta', 'mascarpone', 'custard', 'plant butter', 'vegan cheese',
  ],
  protein: [
    'chicken', 'chicken breasts', 'chicken thighs', 'chicken wings', 'whole chicken', 'turkey', 'mince',
    'ground beef', 'beef', 'steak', 'stewing beef', 'pork', 'pork chops', 'lamb', 'lamb chops', 'bacon', 'sausages',
    'chorizo', 'burgers', 'meatballs', 'duck', 'fish', 'salmon', 'cod', 'haddock', 'sea bass', 'trout', 'mackerel',
    'prawns', 'shrimp', 'mussels', 'squid', 'crab', 'tofu', 'tempeh', 'seitan', 'lentil burgers',
    'fish cakes', 'veggie sausages', 'veggie mince', 'falafel', 'plant protein',
  ],
  chilled: [
    'hummus', 'houmous', 'fresh pasta', 'gnocchi', 'olives', 'coleslaw', 'pesto', 'gyoza', 'ham', 'salami',
    'sliced turkey', 'smoked salmon', 'tzatziki', 'guacamole', 'salsa', 'dips', 'something to dip',
    'fresh soup', 'pizza dough', 'shortcrust pastry', 'puff pastry', 'filo pastry', 'kimchi', 'sauerkraut', 'quiche',
    'ready meal', 'sushi', 'stuffed vine leaves', 'fresh noodles', 'potato salad', 'pasta salad',
  ],
  frozen: [
    'peas', 'frozen peas', 'frozen spinach', 'frozen sweetcorn', 'frozen veg', 'frozen vegetables',
    'frozen berries', 'frozen fruit', 'ice cream', 'sorbet', 'ice lollies', 'popsicles', 'ice', 'ice cubes',
    'fish fingers', 'fish sticks', 'oven chips', 'frozen fries', 'hash browns', 'waffles', 'frozen pizza', 'pizza',
    'dumplings', 'edamame', 'frozen prawns', 'frozen pastry', 'veggie nuggets', 'chicken nuggets', 'sweet potato fries',
  ],
  pantry: [
    'pasta', 'spaghetti', 'penne', 'macaroni', 'lasagne sheets', 'rice', 'basmati rice', 'brown rice',
    'risotto rice', 'sushi rice', 'noodles', 'rice noodles', 'egg noodles', 'couscous', 'bulgur', 'quinoa',
    'polenta', 'masa', 'oats', 'porridge oats', 'cereal', 'granola', 'muesli', 'chopped tomatoes',
    'tinned tomatoes', 'canned tomatoes', 'passata', 'tomato puree', 'tomato paste', 'chickpeas',
    'garbanzo beans', 'lentils', 'red lentils', 'beans', 'baked beans', 'black beans', 'kidney beans',
    'butter beans', 'cannellini beans', 'tuna', 'sardines', 'anchovies', 'coconut milk', 'stock', 'stock cubes',
    'bouillon', 'soup', 'olive oil', 'oil', 'vegetable oil', 'sunflower oil', 'sesame oil', 'vinegar',
    'balsamic vinegar', 'soy sauce', 'tamari', 'fish sauce', 'oyster sauce', 'hot sauce', 'sauce', 'curry paste',
    'miso', 'tahini', 'gochujang', 'harissa', 'mustard', 'ketchup', 'mayonnaise', 'mayo', 'peanut butter',
    'almond butter', 'jam', 'marmalade', 'honey', 'maple syrup', 'golden syrup', 'chocolate spread', 'pickles',
    'gherkins', 'capers', 'sun-dried tomatoes', 'nori', 'taco shells', 'breadcrumbs', 'panko', 'gravy',
    'tinned fruit', 'canned fruit', 'instant noodles', 'ramen', 'salt', 'sea salt', 'cornflakes', 'linguine', 'fusilli',
    'tagliatelle', 'orzo', 'farfalle', 'rigatoni', 'lemon curd', 'chutney', 'chilli sauce', 'cider vinegar',
    'coconut oil', 'cous cous', 'rice pudding', 'tinned soup',
  ],
  baking: [
    'flour', 'plain flour', 'self-raising flour', 'bread flour', 'cornflour', 'cornstarch', 'sugar', 'caster sugar',
    'icing sugar', 'powdered sugar', 'brown sugar', 'baking powder', 'bicarbonate of soda', 'baking soda', 'yeast',
    'vanilla', 'vanilla extract', 'cocoa', 'cocoa powder', 'chocolate chips', 'cooking chocolate',
    'ground almonds', 'desiccated coconut', 'raisins', 'sultanas', 'dried fruit', 'sprinkles', 'food colouring',
    'food coloring', 'gelatine', 'cumin', 'paprika', 'smoked paprika', 'turmeric', 'ground coriander',
    'cinnamon', 'nutmeg', 'cardamom', 'cloves', 'chilli flakes', 'chili flakes', 'chilli powder',
    'curry powder', 'garam masala', 'oregano', 'mixed herbs', 'bay leaves', 'black pepper', 'peppercorns',
    'garlic powder', 'ground ginger', 'star anise', 'sesame seeds', 'pumpkin seeds', 'sunflower seeds', 'chia seeds',
    'garlic salt', 'spices',
  ],
  snacks: [
    'crisps', 'chips', 'tortilla chips', 'crackers', 'rice cakes', 'oatcakes', 'breadsticks', 'pretzels',
    'popcorn', 'biscuits', 'cookies', 'chocolate', 'dark chocolate', 'milk chocolate', 'a good chocolate',
    'sweets', 'candy', 'chewing gum', 'nuts', 'mixed nuts', 'almonds', 'cashews', 'peanuts', 'walnuts',
    'pistachios', 'trail mix', 'cereal bars', 'granola bars', 'flapjacks', 'dried mango', 'seaweed snacks',
    'jelly', 'marshmallows', 'something sweet', 'snacks', 'ice cream cones', 'peanut butter cups', 'protein bars', 'jerky',
  ],
  drinks: [
    'coffee', 'ground coffee', 'coffee beans', 'instant coffee', 'decaf', 'tea', 'tea bags', 'green tea',
    'herbal tea', 'tea for later', 'hot chocolate', 'water', 'sparkling water', 'fizzy water', 'tonic water',
    'juice', 'orange juice', 'apple juice', 'squash', 'cordial', 'lemonade', 'cola', 'ginger beer', 'kombucha',
    'something fizzy', 'beer', 'alcohol-free beer', 'cider', 'wine', 'red wine', 'white wine', 'sparkling wine',
    'gin', 'rum', 'vodka', 'whisky', 'oat drink', 'ginger ale', 'ale', 'soda', 'soda water', 'seltzer', 'smoothie', 'milkshake',
    'coconut water', 'iced tea', 'orange squash',
  ],
  household: [
    'washing-up liquid', 'dish soap', 'dishwasher tablets', 'sponges', 'scourers', 'cloths', 'kitchen roll',
    'paper towels', 'bin bags', 'trash bags', 'food bags', 'cling film', 'plastic wrap', 'tin foil',
    'aluminium foil', 'aluminum foil', 'baking paper', 'parchment paper', 'laundry detergent', 'washing powder',
    'fabric softener', 'stain remover', 'bleach', 'surface spray', 'all-purpose cleaner', 'toilet cleaner',
    'glass cleaner', 'rubber gloves', 'matches', 'candles', 'light bulbs', 'batteries', 'tea towels', 'cat litter',
    'cat food', 'dog food', 'dog biscuits', 'pet food', 'bird seed', 'air freshener', 'napkins', 'freezer bags',
    'fish food', 'dog treats', 'cat treats', 'foil', 'tea lights', 'coffee filters', 'oven cleaner', 'paper plates',
    'clothes pegs', 'potting soil', 'dog shampoo', 'flowers', 'greeting card', 'stamps',
  ],
  care: [
    'toothpaste', 'toothbrush', 'mouthwash', 'dental floss', 'shampoo', 'conditioner', 'shower gel', 'body wash',
    'soap', 'hand soap', 'hand cream', 'moisturiser', 'moisturizer', 'deodorant', 'razors', 'shaving foam',
    'loo roll', 'toilet roll', 'toilet paper', 'tissues', 'cotton pads', 'cotton buds', 'plasters', 'bandages',
    'painkillers', 'vitamins', 'sunscreen', 'sun cream', 'lip balm', 'tampons', 'pads', 'period pads', 'nappies',
    'diapers', 'baby wipes', 'wet wipes', 'contact lens solution', 'lens solution', 'hair ties', 'nail polish remover', 'baby food',
    'baby formula', 'eye drops', 'hair dye', 'fish oil', 'condoms',
  ],
  other: [],
};

/**
 * Last words that settle where a thing is kept, whatever stands in front of them: a cherry pie is not a fruit. Not
 * in the vocabulary above, because nobody wants "food" suggested.
 */
export const DECIDING_WORDS: Readonly<Record<string, SectionId>> = {
  pie: 'bakery', tart: 'bakery', crumble: 'bakery', curd: 'pantry', relish: 'pantry', flakes: 'pantry', dressing: 'pantry', powder: 'baking',
  seasoning: 'baking', extract: 'baking', seeds: 'baking', cups: 'household', bars: 'snacks', drink: 'drinks', liqueur: 'drinks',
  smoothies: 'drinks', food: 'household', treats: 'household', filters: 'household', lights: 'household', cleaner: 'household',
  spray: 'household', bags: 'household', bulbs: 'household', towels: 'household', plates: 'household', wipes: 'care', tablets: 'care',
};
/** First words that do the same: whatever is frozen lives in the freezer, whatever is tinned on the shelf. */
export const LEADING_WORDS: Readonly<Record<string, SectionId>> = { frozen: 'frozen', tinned: 'pantry', canned: 'pantry' };

/** Pairs that must land in the same section (regional synonyms and near-twins); pinned by a unit test. */
export const SYNONYM_PAIRS: [string, string][] = [
  ['rocket', 'arugula'], ['courgette', 'zucchini'], ['aubergine', 'eggplant'], ['coriander', 'cilantro'],
  ['spring onions', 'scallions'], ['beetroot', 'beets'], ['pak choi', 'bok choy'], ['mangetout', 'snow peas'],
  ['chillies', 'chilies'], ['pitta', 'pita'], ['doughnuts', 'donuts'], ['yoghurt', 'yogurt'],
  ['soy milk', 'soya milk'], ['double cream', 'heavy cream'], ['mince', 'ground beef'], ['prawns', 'shrimp'],
  ['hummus', 'houmous'], ['fish fingers', 'fish sticks'], ['ice lollies', 'popsicles'],
  ['chickpeas', 'garbanzo beans'], ['tinned tomatoes', 'canned tomatoes'], ['tomato puree', 'tomato paste'],
  ['mayonnaise', 'mayo'], ['cornflour', 'cornstarch'], ['icing sugar', 'powdered sugar'],
  ['bicarbonate of soda', 'baking soda'], ['crisps', 'chips'], ['biscuits', 'cookies'], ['sweets', 'candy'],
  ['sparkling water', 'fizzy water'], ['washing-up liquid', 'dish soap'], ['kitchen roll', 'paper towels'],
  ['bin bags', 'trash bags'], ['cling film', 'plastic wrap'], ['tin foil', 'aluminium foil'],
  ['baking paper', 'parchment paper'], ['loo roll', 'toilet paper'], ['plasters', 'bandages'],
  ['nappies', 'diapers'], ['moisturiser', 'moisturizer'], ['sunscreen', 'sun cream'],
  ['food colouring', 'food coloring'],
];
