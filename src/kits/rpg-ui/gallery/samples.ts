// Made-up people, moves and finds for the gallery and the tests. Nothing here is content of the game.
import type { GrantReceiptLike, ItemBaseLike, RpgNames, RpgPartyView } from '../types';
import type { Bundle, HeroBuild, HeroLook, HeroStats, ItemInstance, SkillDef } from '@/kits/rpg-engine';

export const LOOK_A: HeroLook = {
  kin: 'otter', fur: 'river-brown', face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder', markings: 'bib', palette: { main: '#7A5236', accent: '#E9D3B4', trim: '#2F7F86' },
};
export const LOOK_B: HeroLook = {
  kin: 'hare', fur: 'rose-shell', face: 'hare-bright', ears: 'hare-lop', tail: 'hare-tuft', markings: 'blaze', palette: { main: '#DB7A8E', accent: '#F8E6E0', trim: '#3D6A8A' },
};

const build = (memberId: string, name: string, calling: HeroBuild['calling'], l: HeroLook): HeroBuild => ({
  memberId, name, calling, origin: 'harbor-born', temperaments: ['tidy', 'brave'], look: l, traits: { brawn: 1, finesse: 3, wits: 2, heart: 0 },
  skillIds: ['cold-shoulder', 'hear-me-out'], knownSkillIds: ['cold-shoulder', 'hear-me-out'], equip: {},
});
export const MO = build('m-mo', 'Mo', 'weatherhand', LOOK_A);
export const JUNIPER = build('m-ju', 'Juniper', 'breakwater', LOOK_B);
export const LONG = build('m-long', 'Bartholomew Quillfeather of the Outer Reef', 'lightkeeper', LOOK_B);
/** 24 letters and nowhere to break. */
export const UNBROKEN = 'Willowwhistlewaterwagons';
export const STATS_A: HeroStats = { maxPoise: 88, power: 41, ward: 27, traits: { brawn: 1, finesse: 3, wits: 2, heart: 0 } };
export const STATS_B: HeroStats = { maxPoise: 124, power: 33, ward: 46, traits: { brawn: 4, finesse: 0, wits: 1, heart: 3 } };

const skill = (s: Partial<SkillDef> & Pick<SkillDef, 'id' | 'name' | 'desc'>): SkillDef => ({
  icon: 'sk-basic', calling: 'weatherhand', unlock: 1, cost: 0, speed: 'steady', target: 'foe', effects: [], ...s,
});
export const SKILLS: SkillDef[] = [
  skill({ id: 'cold-shoulder', name: 'Cold Shoulder', icon: 'sk-drizzle-weatherhand', speed: 'swift', cost: 1, desc: 'A brisk little rain cloud, delivered in person.', effects: [{ op: 'hit', power: 60 }, { op: 'mark', mark: 'soaked', turns: 2 }] }),
  skill({ id: 'fair-warning', name: 'Fair Warning', icon: 'sk-gust-weatherhand', speed: 'slow', cost: 2, target: 'allFoes', desc: 'A gust from every side at once. Hats are held.', effects: [{ op: 'hit', power: 80 }, { op: 'cash', mark: 'snagged', bonusPct: 50, then: [{ op: 'mark', mark: 'dizzy', turns: 1 }] }] }),
  skill({ id: 'hear-me-out', name: 'Hear Me Out', icon: 'sk-song-weatherhand', target: 'partner', desc: 'Steadies your partner with a very reasonable tone.', effects: [{ op: 'steady', power: 70 }] }),
  skill({ id: 'long-forecast', name: 'The Extremely Long Forecast', icon: 'sk-sunbreak-weatherhand', speed: 'slow', cost: 3, desc: 'It clears up by Thursday, and so does everybody else.', effects: [{ op: 'if', cond: { k: 'tetherAtLeast', n: 2 }, then: [{ op: 'cash', mark: 'warmed', bonusPct: 50 }], else: [{ op: 'mark', mark: 'warmed', turns: 2 }] }] }),
];

export const BASES: Record<string, ItemBaseLike & { art: string }> = {
  'second-best-oar': { id: 'second-best-oar', name: 'Second-Best Oar', slot: 'tool', art: 'gear-oar-plain', text: 'The best one is on loan. Nobody recalls to whom.' },
  'sunday-gansey': { id: 'sunday-gansey', name: 'Sunday Gansey', slot: 'garb', art: 'gear-gansey-kelp', text: 'Knitted slightly too long, on purpose.' },
  'argument-bell': { id: 'argument-bell', name: 'Bell for Ending Arguments', slot: 'charm', art: 'gear-bell-brass' },
};
export const TRAITS: Record<string, { name: string; desc: string }> = {
  'dry-socks': { name: 'Dry Socks', desc: 'The first Soaked mark on you fades at once.' },
  'good-grip': { name: 'Good Grip', desc: 'Untying a Knot gives 1 Focus.' },
};
const item = (uid: string, baseId: string, over: Partial<ItemInstance> = {}): ItemInstance => ({
  v: 1, uid, baseId, ilvl: 6, rarity: 1, plus: 0, stat: { id: 'power', value: 8 }, ownerId: 'm-mo', foundBy: 'm-mo', foundAt: 0, ...over,
});
export const OAR = item('i-oar', 'second-best-oar', { rarity: 2, plus: 2, traitId: 'good-grip', twinOf: 'tw-1', note: 'Saw this and thought of your terrible steering.' });
export const OLD_OAR = item('i-old', 'second-best-oar', { rarity: 0, ilvl: 3, stat: { id: 'power', value: 5 }, traitId: 'dry-socks' });
export const GANSEY = item('i-gan', 'sunday-gansey', { ownerId: 'm-ju', rarity: 1, stat: { id: 'ward', value: 9 }, traitId: 'dry-socks' });
export const BELL = item('i-bell', 'argument-bell', { rarity: 3, stat: { id: 'poise', value: 12 } });
export const ITEMS: Record<string, ItemInstance> = Object.fromEntries([OAR, OLD_OAR, GANSEY, BELL].map((i) => [i.uid, i]));

const MATS: Record<string, string> = { 'spare-line': 'spare line', 'tumbled-glass': 'tumbled glass', 'ember-salt': 'ember salt' };
export const NAMES: RpgNames = {
  item: (id) => BASES[id]?.name, itemArt: (id) => BASES[id]?.art, trait: (id) => TRAITS[id], material: (id) => MATS[id],
  skill: (id) => SKILLS.find((s) => s.id === id)?.name,
};
export const PARTY: RpgPartyView = { meId: 'm-mo', heroes: [{ memberId: 'm-ju', name: 'Juniper', look: LOOK_B }, { memberId: 'm-mo', name: 'Mo', look: LOOK_A }] };

export const RECEIPT: GrantReceiptLike = {
  xp: 180, level: { from: 4, to: 5 }, unlocks: [{ level: 5, kind: 'skill' }, { level: 5, kind: 'trait' }], joint: true,
  items: { 'm-mo': ['i-oar', 'i-bell'], 'm-ju': ['i-gan'] }, mats: { 'm-mo': { 'spare-line': 4 }, 'm-ju': { 'spare-line': 4, 'tumbled-glass': 2 } },
};
export const BUNDLE: Bundle = { xp: 40, mats: { 'ember-salt': 1 }, loot: [{ tableId: 'any', level: 3 }] };
