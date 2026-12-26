import type { ItemBaseDef, TwinDef } from '@/kits/rpg-engine';
import { art } from '../shared/art';
import { lootTables } from '../shared/build';

const base = { minIlvl: 17, weight: 10, tags: ['ch6'] };
export const items: ItemBaseDef[] = [
  { ...base, id: 'ch6-it-oar', name: 'Oar, Sold as Seen', slot: 'tool', stat: 'power', traits: ['tr-strong-back', 'tr-steadying-hand'],
    art: art('gear-oar-seaworn', 'gear-oar-plain'), text: 'It has been seen. It is an oar.' },
  { ...base, id: 'ch6-it-slippers', name: 'Slippers of Staying', slot: 'garb', stat: 'ward', traits: ['tr-sturdy-sitter', 'tr-well-padded'],
    art: art('gear-slipper-coral', 'gear-gansey-coral'), text: 'Point them at the door and they turn round.' },
  { ...base, id: 'ch6-it-hat', name: 'Hat for No Weather', slot: 'garb', stat: 'poise', traits: ['tr-level-head', 'tr-slow-to-dry'],
    art: art('gear-brim-hat-ink', 'gear-brim-hat-oat'), text: 'Rated for conditions that have not occurred.' },
  { ...base, id: 'ch6-it-windsock', name: 'Pocket Windsock', slot: 'charm', stat: 'power', traits: ['tr-quick-hands', 'tr-still-spinning'],
    art: art('gear-pendant-copper', 'gear-pendant-brass'), text: 'Hopeful. Limp, but hopeful.' },
  { ...base, id: 'ch6-it-timetable', name: 'Thumbed Timetable', slot: 'memento', stat: 'ward', traits: ['tr-knot-sense', 'tr-point-taken'],
    art: art('gear-ticket-bright', 'gear-ticket-plain'), text: 'One departure listed. It is in pencil.' },
  { ...base, id: 'ch6-it-metronome', name: 'Unhurried Metronome', slot: 'charm', stat: 'poise', traits: ['tr-patient', 'tr-good-company'],
    art: art('gear-compass-brass', 'gear-compass-pewter'), text: 'Keeps time. Is in no hurry to give it back.' },
  { ...base, id: 'ch6-it-lantern-port', name: 'Port Lantern', slot: 'charm', stat: 'power', traits: [], keep: true,
    twin: { id: 'ch6-tw-lanterns', half: 'a' }, art: art('gear-lamp-red', 'gear-bell-copper'), text: 'Red. Says you are going the right way.' },
  { ...base, id: 'ch6-it-lantern-starboard', name: 'Starboard Lantern', slot: 'charm', stat: 'ward', traits: [], keep: true,
    twin: { id: 'ch6-tw-lanterns', half: 'b' }, art: art('gear-lamp-green', 'gear-bell-pewter'), text: 'Green. Agrees.' },
];
export const twins: TwinDef[] = [{ id: 'ch6-tw-lanterns', name: 'The Lanterns', halves: ['ch6-it-lantern-port', 'ch6-it-lantern-starboard'],
  mods: [{ k: 'startFocus', n: 1 }], line: 'Passing lights. You both start with 1 more Focus.' }];

export const tables = lootTables('ch6', 'spare-line', 'weathered-plank');
