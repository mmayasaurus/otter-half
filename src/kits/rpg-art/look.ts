import { hash32, rollInt } from '@/kits/rpg-engine';
import type { HeroLook, Id, MemberId } from '@/kits/rpg-engine';
import { colorDistance, colorWord, fromOklch, isHex, oklch } from './color';
import { gearInfo, pickGear } from './gear-index';
import type { FurPalette, KinDef, KinId, PairContrast, Pose } from './types';

const faces = (kin: KinId): Id[] => [`${kin}-bright`, `${kin}-wry`, `${kin}-soft`];

/** All six Kin. `available` is false for the ones that are not drawn yet; do not offer those. */
export const KIN: readonly KinDef[] = [
  { id: 'otter', name: 'otter', available: true, blurb: 'Steady paws, never far from water.', faces: faces('otter'),
    ears: ['otter-round', 'otter-tufted', 'otter-notched'], tails: ['otter-rudder', 'otter-curl'],
    markings: ['none', 'bib', 'mask', 'socks'] },
  { id: 'hare', name: 'hare', available: true, blurb: 'Quick off the mark, quicker to listen.', faces: faces('hare'),
    ears: ['hare-tall', 'hare-lop', 'hare-swept'], tails: ['hare-scut', 'hare-tuft'],
    markings: ['none', 'blaze', 'eartips', 'socks'] },
  { id: 'stoat', name: 'stoat', available: false, blurb: 'Small, bendy, hard to argue with.', faces: faces('stoat'),
    ears: ['stoat-button', 'stoat-perked', 'stoat-nicked'], tails: ['stoat-brush', 'stoat-whip'],
    markings: ['none', 'bib', 'saddle', 'socks'] },
  { id: 'heron', name: 'heron', available: true, blurb: 'Patient. Sees the whole shoreline.', faces: faces('heron'),
    ears: ['heron-plume', 'heron-crest', 'heron-sleek'], tails: ['heron-fan', 'heron-train'],
    markings: ['none', 'cap', 'eyestripe', 'streaks'] },
  { id: 'seal', name: 'seal', available: false, blurb: 'Unbothered by weather of any kind.', faces: faces('seal'),
    ears: ['seal-smooth', 'seal-nubs', 'seal-brows'], tails: ['seal-flukes', 'seal-fan'],
    markings: ['none', 'spots', 'rings', 'bib'] },
  { id: 'newt', name: 'newt', available: false, blurb: 'Sunbathes professionally. Thinks in tides.', faces: faces('newt'),
    ears: ['newt-frill', 'newt-crest', 'newt-smooth'], tails: ['newt-paddle', 'newt-curl'],
    markings: ['none', 'belly-spots', 'back-stripe', 'freckles'] },
];

const pal = (id: Id, name: string, main: string, accent: string, trim: string): FurPalette => ({ id, name, main, accent, trim });

export const FUR_PALETTES: readonly FurPalette[] = [
  pal('river-brown', 'River brown', '#7A5236', '#E9D3B4', '#2F7F86'),
  pal('sandbar', 'Sandbar', '#CDAE8C', '#F8EBD3', '#A8472F'),
  pal('driftwood-gray', 'Driftwood gray', '#777C8E', '#E3E3E6', '#D98A2B'),
  pal('kelp', 'Kelp', '#557A45', '#DDE6C2', '#C9573F'),
  pal('ink-blue', 'Ink blue', '#34508A', '#D5E2F0', '#E2B13C'),
  pal('ember', 'Ember', '#C2532B', '#F3D9B8', '#2E5E6B'),
  pal('fog-lilac', 'Fog lilac', '#9B78C8', '#ECE4F2', '#3E7A5C'),
  pal('tar-black', 'Tar black', '#35343B', '#C9C3B8', '#D9A43A'),
  pal('sea-foam', 'Sea foam', '#58B8A0', '#F0F5E6', '#8A4A6B'),
  pal('rose-shell', 'Rose shell', '#DB7A8E', '#F8E6E0', '#3D6A8A'),
  pal('honey', 'Honey', '#DB9A12', '#FBEFC9', '#5A4A8A'),
  pal('chalk', 'Chalk', '#EFEADF', '#CDB99B', '#4F7A8C'),
];

export const TRIM_SWATCHES: readonly string[] =
  ['#2F7F86', '#A8472F', '#D98A2B', '#5A4A8A', '#3E7A5C', '#E2B13C', '#8A4A6B', '#F3EBDD'];

const kinDef = (id: unknown): KinDef | undefined => KIN.find((k) => k.id === id);

/** Fills every gap with a drawable default. Accepts anything and never throws. */
export function normalizeLook(raw: unknown): HeroLook {
  const r = (raw !== null && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const p = (r.palette !== null && typeof r.palette === 'object' ? r.palette : {}) as Record<string, unknown>;
  const found = kinDef(r.kin);
  const kin = found?.available ? found : KIN[0]!;
  const one = (list: Id[], v: unknown): Id => (typeof v === 'string' && list.includes(v) ? v : list[0]!);
  const first = FUR_PALETTES[0]!;
  const hex = (v: unknown, fallback: string) => (isHex(v) ? v.toUpperCase() : fallback);
  const palette = { main: hex(p.main, first.main), accent: hex(p.accent, first.accent), trim: hex(p.trim, first.trim) };
  return {
    kin: kin.id,
    fur: typeof r.fur === 'string' ? r.fur : (FUR_PALETTES.find((f) => f.main === palette.main)?.id ?? 'custom'),
    face: one(kin.faces, r.face), ears: one(kin.ears, r.ears), tail: one(kin.tails, r.tail),
    markings: one(kin.markings, r.markings), palette,
  };
}

/** Key for hashing and caching: fixed field order, nothing else. */
export function stableStringify(l: HeroLook): string {
  return JSON.stringify([l.kin, l.fur, l.face, l.ears, l.tail, l.markings ?? 'none', l.palette.main, l.palette.accent, l.palette.trim]);
}

function rollParts(kin: KinDef, seed: string) {
  const roll = (part: string, list: Id[]): Id => list[rollInt(seed, `look|${part}`, list.length)]!;
  return { ears: roll('ears', kin.ears), tail: roll('tail', kin.tails), face: roll('face', kin.faces), markings: roll('markings', kin.markings) };
}
const colors = ({ main, accent, trim }: FurPalette) => ({ main, accent, trim });

export function randomLook(seed: string): HeroLook {
  const open = KIN.filter((k) => k.available);
  const kin = open[rollInt(seed, 'look|kin', open.length)]!;
  const fur = FUR_PALETTES[rollInt(seed, 'look|fur', FUR_PALETTES.length)]!;
  return { kin: kin.id, fur: fur.id, ...rollParts(kin, seed), palette: colors(fur) };
}

/** "Start from my colours": an otter in shades taken from the member's identity colour. */
export function lookFromIdentity(member: { color: string }, seed: string): HeroLook {
  const kin = KIN[0]!;
  if (!isHex(member.color)) {
    const first = FUR_PALETTES[0]!;
    return { kin: kin.id, fur: first.id, ...rollParts(kin, seed), palette: colors(first) };
  }
  const [L, C, h] = oklch(member.color);
  const mainL = Math.min(0.8, Math.max(0.45, L));
  const mainC = Math.min(C, 0.11);
  return {
    kin: kin.id, fur: 'custom', ...rollParts(kin, seed),
    palette: {
      main: fromOklch(mainL, mainC, h),
      accent: fromOklch(0.93, Math.min(mainC, 0.04), h),
      trim: fromOklch(mainL >= 0.62 ? 0.45 : 0.74, 0.11, h + 165),
    },
  };
}

/** Changes the Kin and keeps the position of every choice: the 2nd ears stay the 2nd ears. */
export function withKin(look: HeroLook, kin: KinId): HeroLook {
  const from = kinDef(look.kin) ?? KIN[0]!;
  const to = kinDef(kin) ?? KIN[0]!;
  const move = (a: Id[], b: Id[], v: Id | undefined): Id => b[Math.min(b.length - 1, Math.max(0, a.indexOf(v ?? '')))]!;
  return {
    ...look, kin: to.id, ears: move(from.ears, to.ears, look.ears), tail: move(from.tails, to.tails, look.tail),
    face: move(from.faces, to.faces, look.face), markings: move(from.markings, to.markings, look.markings),
  };
}

/** Sets fur and colours from a FUR_PALETTES row. An unknown id returns the look unchanged. */
export function withPalette(look: HeroLook, paletteId: Id): HeroLook {
  const row = FUR_PALETTES.find((f) => f.id === paletteId);
  return row ? { ...look, fur: row.id, palette: colors(row) } : look;
}

// ---- two heroes ----------------------------------------------------------------------------------

export function pairContrast(a: HeroLook, b: HeroLook): PairContrast {
  const [x, y] = [normalizeLook(a).palette, normalizeLook(b).palette];
  const main = colorDistance(x.main, y.main);
  const trim = colorDistance(x.trim, y.trim);
  return { main, trim, ok: main >= 9 || trim >= 18 };
}

/** My look with a trim that tells the two apart, or null when they already read as two. */
export function suggestTrimSwap(mine: HeroLook, theirs: HeroLook): HeroLook | null {
  if (pairContrast(mine, theirs).ok) return null;
  const { main } = normalizeLook(mine).palette;
  const { trim } = normalizeLook(theirs).palette;
  const rows = TRIM_SWATCHES.map((t) => ({ t, far: colorDistance(t, trim), own: colorDistance(t, main) }));
  const good = rows.filter((r) => r.far >= 18 && r.own >= 12);
  const best = (good.length ? good : rows).reduce((x, y) => (Math.min(y.far, y.own) > Math.min(x.far, x.own) ? y : x));
  return { ...mine, palette: { ...mine.palette, trim: best.t } };
}

/** Which of the two draws with a swapped trim when they look alike; the same answer on both phones. */
export function autoTrimmed(a: HeroLook, b: HeroLook, ids?: [MemberId, MemberId]): [HeroLook, HeroLook] {
  if (pairContrast(a, b).ok) return [a, b];
  let swapA: boolean;
  if (ids && ids[0] !== ids[1]) swapA = ids[0] > ids[1];
  else swapA = hash32(stableStringify(a)) > hash32(stableStringify(b));
  return swapA ? [suggestTrimSwap(a, b) ?? a, b] : [a, suggestTrimSwap(b, a) ?? b];
}

/** Left to right order of a pair: the campaign's seats, else who joined first, else the lower id. */
export function pairOrder<T extends { id: MemberId; joinedAt: number }>(
  m1: T, m2: T, seats?: { a: MemberId; b: MemberId | null },
): [T, T] {
  if (seats) {
    if (seats.a === m1.id || seats.b === m2.id) return [m1, m2];
    if (seats.a === m2.id || seats.b === m1.id) return [m2, m1];
  }
  if (m1.joinedAt !== m2.joinedAt) return m1.joinedAt < m2.joinedAt ? [m1, m2] : [m2, m1];
  return m1.id <= m2.id ? [m1, m2] : [m2, m1];
}

// ---- words ---------------------------------------------------------------------------------------

const POSE_PHRASE: Record<Pose, string> = {
  idle: 'standing easy', ready: 'ready to go', act: 'mid-move', guard: 'braced', cheer: 'cheering',
  frazzled: 'sitting down with a biscuit', sit: 'sitting', pull: 'hauling on a line', wave: 'waving',
};
const an = (words: string) => `${/^[aeiou]/i.test(words) ? 'an' : 'a'} ${words}`;

/** One sentence of alternative text for a figure. */
export function describeLook(look: HeroLook, o: { name?: string; gearArt?: Id[]; pose?: Pose } = {}): string {
  const l = normalizeLook(look);
  const kin = kinDef(l.kin)!;
  const stock = FUR_PALETTES.find((f) => f.id === l.fur && f.main === l.palette.main);
  const coat = kin.id === 'heron' ? 'feathers' : kin.id === 'newt' ? 'skin' : 'fur';
  const worn = pickGear(o.gearArt ?? []);
  const say = (lead: string, id: Id | undefined) => (id ? `, ${lead} ${an(gearInfo(id)!.label)}` : '');
  const who = `${an(kin.name)} Tender`;
  return `${o.name ? `${o.name}, ${who}` : who[0]!.toUpperCase() + who.slice(1)} with ${
    stock ? stock.name.toLowerCase() : colorWord(l.palette.main)} ${coat} and ${colorWord(l.palette.trim)} trim${
    say('wearing', worn.garb)}${say('carrying', worn.tool)}${say('with', worn.charm)}; ${POSE_PHRASE[o.pose ?? 'idle'] ?? POSE_PHRASE.idle}.`;
}
