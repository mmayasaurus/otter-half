// The Thumb Type words: concrete, friendly, spelled the same on both sides of the Atlantic, no plurals or tenses.
// Changing, adding or reordering a word changes what a seed asks, so it needs a new RULES_VERSION.
const list = (text: string): readonly string[] => text.trim().split(/\s+/);

export const WORDS: Readonly<Record<3 | 4 | 5 | 6, readonly string[]>> = {
  3: list(`
    sea bay fin oar dew sun sky ice fog mud cup mug pie jam tea egg fig nut bun oat
    bee ant cat dog pup fox owl hen ray eel bat elf hat cap bow toy box map pen ink
    art hug fun joy yes hop jog dip nap sip tap zip row net log fir elm ivy pea kit
  `),
  4: list(`
    kelp tide reef foam gull wave sand surf crab clam boat sail deck mast rope knot hull raft
    dock pier cove cave lake pond pool rain snow wind mist star moon glow warm soft calm kind
    cake soup milk corn plum pear lime mint rice salt herb leaf tree moss fern rose lily seed
    root bird duck swan wren dove frog newt seal fish bear deer hare lamb goat pony kite ball
    drum song tune bell book page card dice lamp sofa door yard gate path hill silk wool sock
  `),
  5: list(`
    otter shell pearl coral shore float beach ocean water river canal ferry canoe kayak squid whale trout heron
    robin finch goose eagle panda koala zebra camel llama horse sheep snail mouse tiger apple lemon mango melon
    peach berry grape olive onion bread toast honey sugar cream cocoa juice salad pasta pizza bagel scone fudge
    daisy tulip poppy lilac maple birch cedar grass petal cloud light night dream smile laugh dance music piano
    flute cello paint brush chalk chair table quilt cabin tower train wagon wheel globe clock green hello happy
  `),
  6: list(`
    lagoon splash breeze pebble anchor puddle island bucket shovel castle marina urchin turtle walrus oyster
    salmon shrimp minnow puffin pigeon parrot rabbit kitten beaver badger donkey butter cheese muffin waffle
    pepper carrot potato tomato banana cherry walnut almond ginger garden flower meadow forest willow winter
    spring summer candle pillow basket teapot kettle window pocket button ribbon guitar melody puzzle rocket
  `),
};
