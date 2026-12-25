// Bristle Flats, written ahead for the day pet-world-kit opens the place. Nothing here is in the catalog: every item
// a couple can see must be one they can get. To ship it, spread these into the catalog, the sets, the postcard scenes
// and the recipes. tests/catalog.test.ts keeps the rows drawable until then.
import { art, l } from '../art/recipes';
import { group, k } from '../catalog/keepsakes';
import type { PostcardScene } from '../catalog/postcards';
import type { ArtRecipe, ItemDef } from '../types';

export const BRISTLE_KEEPSAKES: ItemDef[] = [
  ...group('bristle-flats', ['voyage'], [
    k('empty-urchin', 'Empty Urchin Shell', 'common', 'Round, purple and finished with. Rings when flicked.', 'shellpink'),
    k('blunt-spine', 'Blunt Spine', 'common', 'Used to be sharp. Has mellowed with age.'),
    k('bare-rock-chip', 'Chip of Bare Rock', 'common', 'Plain. Somebody has to be.', 'ember'),
    k('pink-crust', 'Pink-Crusted Pebble', 'uncommon', 'The rock grew a blush and kept it.'),
    k('planters-twine', "Planter's Twine", 'uncommon', 'It tied young kelp to old rock. The knot held.'),
    k('first-green-sprig', 'First Green Sprig', 'rare', 'The first new kelp on the flats. You were there.'),
  ]),
];
export const BRISTLE_SET = { id: 'bristle-flats', name: 'Finds from Bristle Flats', blurb: 'Bare rock, good company, one green sprig.' };
export const BRISTLE_POSTCARD: PostcardScene & { blurb: string } = {
  place: 'Bristle Flats', sky: '#D9D3E8', water: '#5C6E91', accent: '#B56BA8', motif: 'urchins', blurb: 'Bare for now. We left it a bit greener.',
};
export const BRISTLE_ART: Record<string, ArtRecipe> = {
  'keep-empty-urchin': art('pearl', [l('shell', 5, 50, 50, 1.55, { c: 'c', c2: 'e' })]),
  'keep-blunt-spine': art('pearl', [l('plank', 2, 38, 52, 0.95, { r: 22, c: 'a' }), l('plank', 2, 60, 50, 1.35, { r: 34, c: 'c' })]),
  'keep-bare-rock-chip': art('slate', [l('stone', 2, 50, 50, 1.5)]),
  'keep-pink-crust': art('shellpink', [l('stone', 0, 50, 54, 1.5, { c: 'c' }), l('plant', 5, 46, 38, 0.85)]),
  'keep-planters-twine': art('reed', [l('rope', 2, 50, 48, 1.4, { c: 'b', c2: 'a' }), l('plant', 4, 66, 34, 0.5, { c: 'c' })]),
  'keep-first-green-sprig': art('moss', [l('stone', 0, 50, 76, 1.05, { c: 'e' }), l('plant', 0, 50, 42, 1.15, { c: 'b' })]),
};
