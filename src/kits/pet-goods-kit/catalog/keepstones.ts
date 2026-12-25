// Keepstones (spec 6.4): the one good rock an otter keeps. Never sold, never given away.
// The five an otter may choose from when it reaches Pocketer are also marked `starter`, which is how the
// Looking Pool finds the choosable ones.
import type { ItemDef, ItemSource } from '../types';

const s = (id: string, name: string, sources: ItemSource[], blurb: string): ItemDef =>
  ({ id: `stone-${id}`, kind: 'keepstone', name, blurb, rarity: 'treasure', set: 'keepstones', sources });

const CHOICE: ItemSource[] = ['keystone', 'starter'];

export const KEEPSTONES: ItemDef[] = [
  s('speckled-granite', 'Speckled Granite', CHOICE, 'Salt-and-pepper. Dependable.'),
  s('tumbled-smooth', 'Tumbled Smooth', CHOICE, 'The sea spent years on this one.'),
  s('heart-ish', 'Heart-ish', CHOICE, 'Not exactly a heart. Close enough to count.'),
  s('tide-striped', 'Tide-Striped', CHOICE, 'Every stripe was a different year.'),
  s('drum', 'Drum Stone', CHOICE, 'Flat, hollow-sounding, percussive.'),
  s('fossil-print', 'Fossil Print', ['voyage'], 'Someone very old left a signature.'),
  s('moon-quartz', 'Moon-Pale Quartz', ['wrack'], 'Glows a little, or seems to.'),
  s('ring-basalt', 'Ring Basalt', ['voyage'], 'One white line, all the way round.'),
];
