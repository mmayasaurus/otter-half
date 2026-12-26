// What the Kettle says before it asks, and the lines at both ends of an evening.
import type { Camp, CampBanter } from '../types';

export const WHISTLES: readonly string[] = [
  'The Kettle clears its throat.',
  'The Kettle has been thinking. You can tell by the lid.',
  'A whistle, in the shape of a question.',
  'The Kettle would like a word. Two, ideally: one each.',
  'Steam. Then, unmistakably, curiosity.',
  'The lid lifts a finger\'s width and looks at you both.',
  'The Kettle has waited until your mouths were empty. It has manners.',
  'Something is simmering, and it is not the tea.',
  'The Kettle whistles once, politely, like somebody at a door.',
  'It boils. It considers. It turns its spout toward you.',
  'The Kettle has had this one in mind since the last bend.',
  'A small rattle. The Kettle is choosing its words.',
  'The fire leans in. The Kettle was about to speak.',
  'The Kettle hums the first half of a question and waits for the rest to arrive.',
  'The tea can wait a minute. The Kettle, it seems, cannot.',
  'The Kettle taps its own lid for attention.',
  'There is a pause of exactly the size of a question.',
  'The Kettle goes quiet, which is how you know.',
  'The steam makes a little hook over the fire. The Kettle calls that punctuation.',
  'The Kettle has asked harder boats than yours, it says, and had good answers.',
];

/** Used when a pack's camp cannot be read. */
export const FALLBACK_CAMP: Omit<Camp, 'banter'> = {
  id: 'plain', regionId: 'pebble-harbor',
  vignettes: [
    { id: 'dry-log', text: 'Somebody has found the only dry log. It is a very short log. You share it.' },
    { id: 'third-try', text: 'The fire catches on the third try and takes full credit.' },
    { id: 'wrong-way', text: 'The bedrolls are out. One is facing the wrong way, and is happy.' },
    { id: 'tide-out', text: 'The tide is out, the socks are up, and nothing needs doing.' },
    { id: 'moth', text: 'A moth inspects the camp and gives it a pass.' },
    { id: 'two-spoons', text: 'Two spoons, one pot, and a sky with plenty left in it.' },
  ],
};

export const BANKED: readonly string[] = [
  'Embers down. Boots by the door that isn\'t there.',
  'The fire says goodnight by falling over slightly.',
  'Kettle off. Stars on.',
  'You leave the good log for whoever comes next.',
  'Nothing left but warmth and one spoon.',
  'The last of the smoke goes up to see what the clouds are doing.',
  'The fire folds itself away, corner by corner.',
  'Somebody counts the mugs. Two. All present.',
  'The embers hold a short meeting and agree to glow a while.',
  'The Kettle ticks as it cools, like a clock with nothing to tell you.',
  'The blankets have kept your places.',
  'Quiet now, apart from the sea, which has never learned how.',
];

/** For one Tender and Fray, who has never said a word: hero a speaks, Fray does things. */
export const FRAY_BANTER: CampBanter[] = [
  { id: 'fray:bow', temps: {}, lines: [
    { who: 'a', text: 'Good day, on the whole.' }, { who: 'b', text: '(Fray ties itself into a small bow.)' }, { who: 'a', text: 'That is what I thought, too.' }] },
  { id: 'fray:marshmallow', temps: {}, lines: [
    { who: 'a', text: 'You are very close to that fire.' }, { who: 'b', text: '(Fray moves back by the width of one thread.)' }, { who: 'a', text: 'Thank you. That was for me.' }] },
  { id: 'fray:map', temps: {}, lines: [
    { who: 'a', text: 'Which way tomorrow, do you think?' }, { who: 'b', text: '(Fray points with both ends, in two directions.)' }, { who: 'a', text: 'We will sleep on it.' }] },
  { id: 'fray:spoon', temps: {}, lines: [
    { who: 'a', text: 'Have you seen the other spoon?' }, { who: 'b', text: '(Fray is wearing it.)' }, { who: 'a', text: 'It suits you. Never mind.' }] },
  { id: 'fray:watch', temps: {}, lines: [
    { who: 'a', text: 'I can take the first watch.' }, { who: 'b', text: '(Fray sits up very straight, which takes it three tries.)' }, { who: 'a', text: 'Both of us, then.' }] },
  { id: 'fray:song', temps: {}, lines: [
    { who: 'a', text: 'I only know the first verse.' }, { who: 'b', text: '(Fray sways along to the second one.)' }] },
];
