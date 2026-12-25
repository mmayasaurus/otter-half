// Keepsakes: small finds for the shelf (spec 6.2). Never sold. A set named after a destination holds that
// place's six voyage finds: three common, two uncommon, one rare.
import type { ItemDef, ItemSource, PaletteId, Rarity } from '../types';
import { tints } from './decor';

function k(id: string, name: string, rarity: Rarity, blurb: string, tint?: PaletteId) {
  return { id, name, rarity, blurb, tint };
}
type Row = ReturnType<typeof k>;

function group(set: string, sources: ItemSource[], rows: Row[]): ItemDef[] {
  return rows.map((r) => {
    const def: ItemDef = { id: `keep-${r.id}`, kind: 'keepsake', name: r.name, blurb: r.blurb, rarity: r.rarity, set, sources };
    if (r.tint) def.variants = tints(r.tint);
    return def;
  });
}

export const KEEPSAKES: ItemDef[] = [
  ...group('tall-green', ['voyage'], [
    k('stipe-whistle', 'Stipe Whistle', 'common', 'A hollow kelp stem. One note, played with confidence.', 'ember'),
    k('bulb-rattle', 'Dry Bulb Rattle', 'common', 'Shake it. Something in there agrees with you.', 'sunwarm'),
    k('ribbon-of-kelp', 'Good Ribbon of Kelp', 'common', 'Dried flat, still green, smells like a nap.'),
    k('canopy-bead', 'Canopy Bead', 'uncommon', 'Glass the colour of light through leaves.'),
    k('climbers-shell', "Climber's Shell", 'uncommon', 'It went up a whole kelp to be here. Respect.'),
    k('topmost-blade', 'The Topmost Blade', 'rare', 'From the very top, where the light gets in first.'),
  ]),
  ...group('bristle-flats', ['voyage'], [
    k('empty-urchin', 'Empty Urchin Shell', 'common', 'Round, purple and finished with. Rings when flicked.', 'shellpink'),
    k('blunt-spine', 'Blunt Spine', 'common', 'Used to be sharp. Has mellowed with age.'),
    k('bare-rock-chip', 'Chip of Bare Rock', 'common', 'Plain. Somebody has to be.', 'ember'),
    k('pink-crust', 'Pink-Crusted Pebble', 'uncommon', 'The rock grew a blush and kept it.'),
    k('planters-twine', "Planter's Twine", 'uncommon', 'It tied young kelp to old rock. The knot held.'),
    k('first-green-sprig', 'First Green Sprig', 'rare', 'The first new kelp on the flats. You were there.'),
  ]),
  ...group('slowwater-slough', ['voyage'], [
    k('eelgrass-braid', 'Eelgrass Braid', 'common', 'Three blades, one afternoon, no hurry.'),
    k('mud-marble', 'Mud Marble', 'common', 'Rolled by the tide until it got the idea.', 'slate'),
    k('cattail-fluff', 'Cattail Fluff', 'common', 'Weighs nothing. Gets everywhere.'),
    k('herons-loan', "Heron's Loan", 'uncommon', 'A feather. On loan, the heron says.'),
    k('slipper-shells', 'Stack of Slipper Shells', 'uncommon', 'They pile up like friends on a sofa.'),
    k('still-water-bead', 'Bead of Still Water', 'rare', 'Look through it and everything slows down.'),
  ]),
  ...group('clam-shallows', ['voyage'], [
    k('half-a-clam', 'Half a Clamshell', 'common', 'The other half is out there, also being a dish.', 'coral'),
    k('ripple-stone', 'Ripple Stone', 'common', 'The tide signed it several hundred times.'),
    k('worn-ring', 'Perfect Little Ring', 'common', 'A shell worn down to its outline.', 'pearl'),
    k('whole-sand-dollar', 'Whole Sand Dollar', 'uncommon', 'All in one piece, which took some doing.'),
    k('moon-snail-house', 'Moon-Snail House', 'uncommon', 'The owner moved out. The spiral stays.'),
    k('painted-scallop', 'Painted Scallop', 'rare', 'Nobody painted it. It arrived like this.'),
  ]),
  ...group('mussel-steps', ['voyage'], [
    k('blue-mussel-chip', 'Chip of Blue Mussel', 'common', 'The inside is the good side.'),
    k('barnacle-crown', 'Barnacle Crown', 'common', 'Fits a very small monarch.', 'shellpink'),
    k('anvil-flake', 'Anvil Flake', 'common', "Chipped loose by somebody's lunch, long ago."),
    k('spray-glass', 'Spray-Smoothed Glass', 'uncommon', 'Loud water made this quiet thing.'),
    k('gull-feather', 'Gull Feather', 'uncommon', 'Dropped from a height, with confidence.'),
    k('lopsided-pearl', 'Lopsided Mussel Pearl', 'rare', 'Grey, crooked and completely magnificent.'),
  ]),
  ...group('old-pilings', ['voyage'], [
    k('four-hole-button', 'The Four-Hole Button', 'common', 'Fell off a coat long ago. Found by an expert.', 'seaglass'),
    k('cork-float', 'Cork Float', 'common', 'Out of work. Still buoyant.'),
    k('old-rope-knot', 'Knot of Old Rope', 'common', 'Whoever tied it meant it.'),
    k('net-toggle', "Net-Mender's Toggle", 'uncommon', 'Held something shut for forty years. Now off duty.'),
    k('green-bottle', 'Green Bottle, No Message', 'uncommon', 'Still a good listener.'),
    k('thumb-bell', 'Thumb-Sized Bell', 'rare', 'Rings once, when it feels like it.'),
  ]),
  ...group('hush-grotto', ['voyage'], [
    k('drip-stone', 'Drip Stone', 'common', 'A thousand years of one small habit.', 'pearl'),
    k('dark-pebble', 'Pebble That Likes the Dark', 'common', 'Keep it in a pocket. It prefers that.', 'slate'),
    k('cave-moss', 'Cushion of Cave Moss', 'common', 'Soft, green and extremely private.'),
    k('echo-shell', 'Echo Shell', 'uncommon', 'Says what you said, but softer.'),
    k('faint-bead', 'Faint Glow Bead', 'uncommon', 'Bright enough to find your own paw.'),
    k('banded-agate', 'Banded Agate', 'rare', 'Rings like a tree, only slower.'),
  ]),
  ...group('glimmer-bight', ['voyage'], [
    k('night-shell', 'Night-Blue Shell', 'common', 'The sky ran out of room and used this.', 'pearl'),
    k('glitter-pebble', 'Glitter Pebble', 'common', 'Ordinary by day. Ask again later.'),
    k('silver-weed', 'Silver Thread of Weed', 'common', 'Shines if you hold it just so. A bit more. There.'),
    k('moon-button', 'Moon Button', 'uncommon', 'Round, pale, and pretending not to be the moon.'),
    k('comet-feather', 'Comet Feather', 'uncommon', 'Falls slowly and leaves a wish behind it.'),
    k('star-in-glass', 'Star in Glass', 'rare', 'One small spark that decided to stay.'),
    k('jar-of-glimmer', 'Jar of Glimmer', 'treasure', 'Shake gently. Night water, kept for later.'),
  ]),
  ...group('cove-edge', ['voyage', 'wrack'], [
    k('sea-glass-bead', 'Sea-Glass Bead', 'common', 'The sea spent years on it. You found it before lunch.'),
    k('driftwood-spoon', 'Driftwood Spoon', 'common', 'Not carved. Just very nearly a spoon.'),
    k('morning-limpet', 'Morning Limpet', 'common', 'An empty one, still warm from the sun.'),
    k('two-tone-stone', 'Two-Tone Stone', 'uncommon', "Half dark, half pale. Couldn't decide, didn't need to."),
    k('good-stick', 'A Very Good Stick', 'common', 'Every outing has one. This was the one.'),
  ]),
  ...group('first-things', ['starter'], [
    k('smooth-pebble', 'Smooth Pebble', 'common', "Fits a paw exactly. That's the whole review."),
    k('cork-boat', 'Cork Boat', 'common', 'Seaworthy, for anyone the size of a bean.'),
  ]),
  ...group('first-things', ['starter', 'wrack'], [
    k('blue-string', 'Bit of Blue String', 'common', 'You never know. You really never know.'),
  ]),
  ...group('wrack', ['wrack'], [
    k('knot-of-nothing', 'A Knot of Nothing in Particular', 'common', 'Nobody tied it. It just happened.'),
    k('other-button', 'The Other Button', 'common', 'Matches nothing you own. Yet.'),
    k('note-folded-small', 'Note, Folded Small', 'uncommon', 'Blank, so far.'),
    k('bottle-with-a-view', 'Bottle With a View', 'rare', 'Hold it up. Everything out there turns blue.'),
    k('letter-from-the-tide', 'Letter From the Tide', 'treasure', 'It says shhh, over and over. You get the idea.'),
  ]),
  ...group('rock-pool', ['tide-pool'], [
    k('outgrown-house', 'Outgrown House', 'common', 'A small crab left it for somewhere with more hall.'),
    k('star-stone', 'Star-Shaped Stone', 'uncommon', 'Not a sea star. Has been asked before.'),
    k('slice-of-pool', 'Slice of Still Pool', 'rare', 'Flat, clear, and somehow a little deep.'),
    k('unbroken-spiral', 'The Unbroken Spiral', 'treasure', 'Not one chip, all the way round to the middle.'),
  ]),
  ...group('turning-year', ['season'], [
    k('wish-wick', 'Wick of a Wish Lantern', 'treasure', 'Burned all the way down. That means it went.'),
    k('first-bloom-cup', 'Cup of First Bloom', 'uncommon', 'Green water and a great many beginnings.'),
    k('long-light-disc', 'Long-Light Disc', 'uncommon', 'Warm in the paw, even after sundown.'),
    k('fair-token', 'Wrack Fair Token', 'uncommon', 'Good for one go on anything.'),
  ]),
  ...group('cousins', ['keystone'], [
    k('thimble-boat', 'Thimble Reed Boat', 'uncommon', 'It carried a very small letter a very long way.'),
    k('slide-stone', "Rill's Slide Stone", 'uncommon', 'Polished by one enthusiastic behind.'),
    k('notch-lantern', 'Notch Lantern', 'rare', 'Somebody left the light on for you.'),
    k('reed-couch-ring', "Sorrel's Reed Ring", 'uncommon', 'Tidy, round, and folded under at the ends.'),
    k('juggling-stones', "Tumble's Three Stones", 'uncommon', 'Best kept in the air. Fine on a shelf.'),
    k('kettle-cup', 'Kettle Bay Cup', 'rare', 'Holds exactly one opinion and some tea.'),
  ]),
];
