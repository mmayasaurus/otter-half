// A look for a hero in the tests of this folder.
import type { HeroLook } from '@/kits/rpg-engine';

export const lookOf = (name: string): HeroLook => ({
  kin: 'otter', fur: 'plain', face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder',
  palette: name === 'Moss' ? { main: '#777C8E', accent: '#E3E3E6', trim: '#D98A2B' } : { main: '#CDAE8C', accent: '#F8EBD3', trim: '#A8472F' },
});
