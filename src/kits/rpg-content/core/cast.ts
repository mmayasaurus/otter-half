import type { Id, NpcDef } from '@/kits/rpg-engine';

const npc = (id: Id, name: string, species: string, role: string): NpcDef => ({ id, name, species, role, art: `npc-${id}` });

export const npcs: NpcDef[] = [
  npc('marigold-bilge', 'Marigold Bilge', 'heron', 'keeper of the Ropewalk'),
  npc('dabble', 'Dabble', 'duckling', 'apprentice, and writer of the Yarn'),
  npc('fray', 'Fray', 'rope end', 'holder of the other end'),
  npc('barnaby-crank', 'Barnaby Crank', 'hermit crab', 'trader in things you lost'),
  npc('oona-tack', 'Oona Tack', 'pelican', 'captain of the ferry'),
  npc('sorrel-quay', 'Captain Sorrel Quay', 'sea lion', 'harbor captain with a leaflet'),
  npc('postmaster-hawser', 'Postmaster Hawser', 'puffin', 'head of the post, and of its forms'),
  npc('bosun-thistle', 'Bosun Thistle', 'sandpiper', 'measurer of everything'),
  npc('hale-oarlock', 'Hale Oarlock', 'otter', 'one half of the old pair'),
  npc('hartley-splice', 'Hartley Splice', 'otter', 'the other half of the old pair'),
];

export const npcLooks: Record<Id, string> = {
  'marigold-bilge': 'A tall grey heron in an apron, holding a ladle like a pointer.',
  dabble: 'A yellow duckling with ink on one wing and a notebook too big to hold.',
  fray: 'The frayed end of a rope, standing upright and paying close attention.',
  'barnaby-crank': 'A hermit crab whose shell is hung all over with other things for sale.',
  'oona-tack': 'A pelican in a captain cap, mid-story, one wing out for effect.',
  'sorrel-quay': 'A sea lion in a very well pressed coat, offering a leaflet.',
  'postmaster-hawser': 'A small stern puffin at a tall counter, with a stamp in each wing.',
  'bosun-thistle': 'A thin sandpiper with a tape measure round the neck.',
  'hale-oarlock': 'An old otter with a wide grey muzzle and rope-worn paws.',
  'hartley-splice': 'An old otter in round glasses, smiling at something off to one side.',
};
export const materialLooks: Record<Id, string> = {
  'spare-line': 'A neat coil of pale rope.',
  'tumbled-glass': 'Three smooth pieces of green and blue sea glass.',
  'weathered-plank': 'A short grey plank with two old nail holes.',
  'ember-salt': 'A small heap of orange crystals, glowing faintly.',
};
