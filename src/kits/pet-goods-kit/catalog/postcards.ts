// Postcards: the 8 places of spec 6.3 plus Cove's Edge, 3 views each. The place's scene is data; art/special.tsx draws it.
import type { ItemDef } from '../types';

export type PostcardMotif = 'fronds' | 'urchins' | 'eelgrass' | 'clams' | 'cairn' | 'pilings' | 'arch' | 'sparkles' | 'shore';
export interface PostcardScene { place: string; sky: string; water: string; accent: string; motif: PostcardMotif }

export const POSTCARD_SCENES: Readonly<Record<string, PostcardScene>> = {
  'postcard-cove-edge': { place: "Cove's Edge", sky: '#F8E3C4', water: '#5FA8A6', accent: '#E9896F', motif: 'shore' },
  'postcard-tall-green': { place: 'The Tall Green', sky: '#BFE3C0', water: '#2F6F5E', accent: '#F2D06B', motif: 'fronds' },
  'postcard-bristle-flats': { place: 'Bristle Flats', sky: '#D9D3E8', water: '#5C6E91', accent: '#B56BA8', motif: 'urchins' },
  'postcard-slowwater-slough': { place: 'Slowwater Slough', sky: '#E6E0CF', water: '#7FA39A', accent: '#F0B78A', motif: 'eelgrass' },
  'postcard-clam-shallows': { place: 'Clam Shallows', sky: '#FBE3B5', water: '#6DB7C4', accent: '#E98F6F', motif: 'clams' },
  'postcard-mussel-steps': { place: 'Mussel Steps', sky: '#CFE4F2', water: '#3E6C8F', accent: '#F4F1E6', motif: 'cairn' },
  'postcard-old-pilings': { place: 'The Old Pilings', sky: '#F3D2B3', water: '#4F7D86', accent: '#C6533F', motif: 'pilings' },
  'postcard-hush-grotto': { place: 'Hush Grotto', sky: '#2B2F4A', water: '#1F4B57', accent: '#9FE8D2', motif: 'arch' },
  'postcard-glimmer-bight': { place: 'Glimmer Bight', sky: '#1C2440', water: '#16324A', accent: '#7FF0E0', motif: 'sparkles' },
};

const BLURBS: Record<string, string> = {
  'postcard-cove-edge': 'Home is that bump behind us. Wave.',
  'postcard-tall-green': 'The light comes down in ribbons here.',
  'postcard-bristle-flats': 'Bare for now. We left it a bit greener.',
  'postcard-slowwater-slough': 'Everything here takes its time. So did we.',
  'postcard-clam-shallows': 'Dug by feel. Found by luck.',
  'postcard-mussel-steps': 'Loud water. Brave little dives.',
  'postcard-old-pilings': 'Somebody built this, then left us the buttons.',
  'postcard-hush-grotto': 'We whispered. It whispered back.',
  'postcard-glimmer-bight': 'Stir the water and it answers in light.',
};

export const POSTCARDS: ItemDef[] = Object.entries(POSTCARD_SCENES).map(([id, s]) => ({
  id, kind: 'postcard', name: s.place, blurb: BLURBS[id] ?? '', rarity: 'uncommon', set: 'postcards', sources: ['voyage'],
  variants: [{ id: 'dusk', name: 'at dusk', tint: 'sunwarm' }, { id: 'night', name: 'by night', tint: 'midnight' }],
}));
