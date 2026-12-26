// The same seed must give the same puzzle for as long as GEN_VERSION stands still. If one of these fails, the
// generators changed: bump GEN_VERSION, set GOLDEN_FOR_GEN to match and record the new values.
import { expect, it } from 'vitest';
import {
  fillWordSearch, forgeRng, GEN_VERSION, generateGrid, generateLadder, generateRack, generateRing, makeCipherKey,
  makeCipherPuzzle, pickAnswer, pickAnswerAt, scramble,
} from './index';
import { countingRng, FIXTURE_GRID_BAND, FIXTURE_RACK_BAND, fixtureDictionary } from './testing/fixture';
import type { Rng } from './types';

const GOLDEN_FOR_GEN = 2;
const dict = fixtureDictionary();
const isDenied = (w: string) => dict.isDenied(w);
const SEED = 12345;

const flat = (value: unknown): string => JSON.stringify(value).replace(/["{}[\]]/g, '');

/** Every generator once. `hard` word search only: the easier levels fill from word-kit's letter weights. */
const GENERATORS: Record<string, (rng: Rng) => unknown> = {
  pickAnswer: (rng) => pickAnswer(dict, rng, { length: 5 }),
  pickAnswerAvoid: (rng) => pickAnswer(dict, rng, { length: 5, avoid: new Set([pickAnswer(dict, forgeRng(SEED), { length: 5 })]) }),
  grid4: (rng) => generateGrid(dict, rng, { size: 4, minLength: 3, band: FIXTURE_GRID_BAND }),
  grid5: (rng) => generateGrid(dict, rng, { size: 5, minLength: 4, band: FIXTURE_GRID_BAND }),
  grid4planted: (rng) => generateGrid(dict, rng, { size: 4, minLength: 3, band: FIXTURE_GRID_BAND, plantLongWord: true }),
  ring: (rng) => generateRing(dict, rng),
  rack6: (rng) => generateRack(dict, rng, { length: 6, band: FIXTURE_RACK_BAND }),
  rack7: (rng) => generateRack(dict, rng, { length: 7, band: FIXTURE_RACK_BAND }),
  scramble: (rng) => scramble(dict, 'blanket', rng),
  ladder4: (rng) => generateLadder(dict, rng, { length: 4, distance: 4 }),
  ladder5: (rng) => generateLadder(dict, rng, { length: 5, distance: 3 }),
  cipherKey: (rng) => makeCipherKey(rng),
  cipherPuzzle: (rng) => makeCipherPuzzle('Meet me by the tide pools at seven.', rng).puzzle,
  wordSearch: (rng) => fillWordSearch(['kayak', 'lantern', 'picnic', 'pebble'], rng, {
    size: 8, directions: 'hard', hiddenMessage: 'same time next year', isDenied,
  }),
};

const GOLDEN: Record<string, string> = {
  pickAnswer: 'towel',
  pickAnswerAvoid: 'creek',
  grid4: 'gen:2,size:4,cells:e,x,l,r,t,m,a,t,d,e,n,i,i,m,d,c,stats:common:20,all:78',
  grid5: 'gen:2,size:5,cells:h,e,p,l,b,o,t,l,n,a,d,m,s,r,e,a,e,k,e,u,s,t,o,l,i,stats:common:19,all:53',
  grid4planted: 'gen:2,size:4,cells:i,n,a,p,v,d,n,l,w,e,i,t,n,d,e,a,stats:common:12,all:63',
  ring: 'gen:2,heart:e,petals:a,c,i,l,p,r',
  rack6: 'gen:2,letters:r,c,e,t,a,p,stats:common:9,all:43',
  rack7: 'gen:2,letters:o,t,b,l,e,u,r,stats:common:4,all:36',
  scramble: 'nktaelb',
  ladder4: 'gen:2,start:ward,target:bake,par:3,commonPath:ward,card,care,cake,bake',
  ladder5: 'gen:2,start:store,target:shale,par:3,commonPath:store,shore,share,shale',
  cipherKey: 'brnetvximphzjakdusyclqgofw',
  cipherPuzzle: 'gen:2,cipherText:Jttc jt rf cit cmet dkkzy bc ytqta.,digest:1159073747,starters:t:e,c:t,j:m,k:o',
  wordSearch:
    'ok:true,grid:gen:2,size:8,cells:s,k,a,i,t,m,k,n,p,e,p,i,t,n,a,r,e,i,i,l,m,r,y,c,b,e,p,c,n,e,a,b,b,b,'
    + 'e,p,x,t,k,e,l,c,p,i,c,n,i,c,e,t,c,y,a,a,b,e,e,a,l,k,r,l,n,l,messageCells:0,2,5,9,12,17,20,25,28,34,3'
    + '6,49,51,55,57,60,placements:word:kayak,start:6,dir:1,word:lantern,start:61,dir:5,word:picnic,start:4'
    + '2,dir:0,word:pebble,start:8,dir:1',
};

it('golden values belong to this generator version', () => {
  expect(GOLDEN_FOR_GEN).toBe(GEN_VERSION);
});

it.each(Object.keys(GENERATORS))('%s: golden value, and one single draw from the caller', (name) => {
  const rng = countingRng(SEED);
  expect(flat(GENERATORS[name](rng))).toBe(GOLDEN[name]);
  expect(rng.draws).toBe(1);
});

it('pickAnswerAt needs no rng at all', () => {
  expect([0, 1, 2].map((position) => pickAnswerAt(dict, { length: 6, cycleSeed: SEED, position }))).toEqual(['butter', 'camera', 'candle']);
});
