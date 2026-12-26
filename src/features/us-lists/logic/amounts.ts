// Quantities with units. Two amounts add up when they measure the same thing (2 + 3, 500 g + 1 kg) and stand next
// to each other when they do not (2 + 1 bag). Pure.
import type { AddStamp, Amount } from '../types';

interface Measure { family: 'g' | 'ml' | 'oz'; factor: number }
const MEASURES: Readonly<Record<string, Measure>> = {
  g: { family: 'g', factor: 1 }, gram: { family: 'g', factor: 1 }, kg: { family: 'g', factor: 1000 }, kilo: { family: 'g', factor: 1000 },
  ml: { family: 'ml', factor: 1 }, l: { family: 'ml', factor: 1000 }, litre: { family: 'ml', factor: 1000 }, liter: { family: 'ml', factor: 1000 },
  oz: { family: 'oz', factor: 1 }, lb: { family: 'oz', factor: 16 }, pound: { family: 'oz', factor: 16 },
};
/** Units that are things themselves, as the add bar writes them, and how two of them read. */
const PLURALS: Readonly<Record<string, string>> = {
  cup: 'cups', pint: 'pints', pack: 'packs', can: 'cans', tin: 'tins', jar: 'jars', bottle: 'bottles', bag: 'bags', box: 'boxes', bunch: 'bunches',
  loaf: 'loaves', slice: 'slices', piece: 'pieces', carton: 'cartons', tub: 'tubs', roll: 'rolls',
};
const SINGULARS = new Map([...Object.entries(PLURALS).map(([one, many]) => [many, one] as const), ['kgs', 'kg'], ['lbs', 'lb']]);
const LARGE: Record<Measure['family'], { unit: string; from: number }> = {
  g: { unit: 'kg', from: 1000 }, ml: { unit: 'l', from: 1000 }, oz: { unit: 'lb', from: 16 },
};

const tidy = (n: number): number => Math.round(n * 1000) / 1000;

/** 'Bags' and 'bag' are one unit; '' is a plain count. */
function unitKey(unit: string | null | undefined): string {
  const u = (unit ?? '').trim().toLowerCase();
  return SINGULARS.get(u) ?? (u.length > 3 && u.endsWith('s') && !u.endsWith('ss') ? u.slice(0, -1) : u);
}
const measureOf = (unit: string | null | undefined): Measure | undefined => {
  const key = unitKey(unit);
  return Object.hasOwn(MEASURES, key) ? MEASURES[key] : undefined;
};
/** What an amount measures: amounts of one kind add up. */
export const kindOf = (unit: string | null | undefined): string => measureOf(unit)?.family ?? `#${unitKey(unit)}`;
/** An amount in the smallest unit of its kind (g, ml, oz, or the thing itself). The stepper delta counts these. */
export const baseOf = (a: Amount): number => a.qty * (measureOf(a.unit)?.factor ?? 1);
export const fromBase = (base: number, unit: string | undefined): number => tidy(base / (measureOf(unit)?.factor ?? 1));

const validQty = (q: unknown): q is number => typeof q === 'number' && Number.isFinite(q);

/** What one member asked for. A unit on its own means one of it. */
export function stampAmounts(s: Pick<AddStamp, 'qty' | 'unit' | 'more'>): Amount[] {
  const out: Amount[] = [];
  const unit = s.unit || undefined;
  if (validQty(s.qty)) out.push({ qty: s.qty, unit });
  else if (unit) out.push({ qty: 1, unit });
  if (Array.isArray(s.more)) for (const m of s.more) if (m && validQty(m.qty)) out.push({ qty: m.qty, unit: m.unit || undefined });
  return out;
}

/** Add up amounts of the same kind, in order of first mention. Mixed sizes read in whichever unit suits the total. */
export function sumAmounts(amounts: readonly Amount[]): Amount[] {
  const groups = new Map<string, { base: number; unit?: string; mixed: boolean }>();
  for (const a of amounts) {
    const kind = kindOf(a.unit);
    const g = groups.get(kind);
    if (!g) groups.set(kind, { base: baseOf(a), unit: a.unit, mixed: false });
    else {
      g.base += baseOf(a);
      if (measureOf(a.unit)?.factor !== measureOf(g.unit)?.factor) g.mixed = true;
    }
  }
  return [...groups.values()].map(({ base, unit, mixed }) => {
    const m = measureOf(unit);
    const shown = m && mixed ? (base >= LARGE[m.family].from ? LARGE[m.family].unit : m.family) : unit;
    return shown ? { qty: fromBase(base, shown), unit: shown } : { qty: tidy(base) };
  });
}

/** Amounts as the fields of an add stamp (null clears what was there). */
export function toStamp(amounts: readonly Amount[]): { qty: number | null; unit: string | null; more: Amount[] | null } {
  const [first, ...more] = amounts;
  return { qty: first?.qty ?? null, unit: first?.unit ?? null, more: more.length ? more : null };
}

/** The smallest total a stepper can leave: one thing, or a pinch of something weighed. */
const leastOf = (unit: string | undefined): number => (kindOf(unit) === 'g' || kindOf(unit) === 'ml' ? 10 : 1);

/** The first amount after the stepper delta. It never drops below one step, but keeps a smaller typed number. */
export function withDelta(a: Amount, delta: number): Amount {
  const base = baseOf(a);
  const floor = base > 0 ? Math.min(base, leastOf(a.unit)) : leastOf(a.unit);
  const next = Math.max(floor, base + delta);
  return a.unit ? { qty: fromBase(next, a.unit), unit: a.unit } : { qty: tidy(next) };
}

/** How far one tap on the stepper moves a total: ones for things, sensible jumps for weights and volumes. 0 = stop. */
export function stepOf(a: Amount, by: 1 | -1): number {
  const base = baseOf(a);
  const kind = kindOf(a.unit);
  const from = by > 0 ? base : base - 0.001;
  let step = 1;
  if (kind === 'g' || kind === 'ml') step = from < 100 ? 10 : from < 500 ? 50 : from < 1000 ? 100 : 500;
  else if (kind === 'oz') step = from < 16 ? 1 : 8;
  return by < 0 && tidy(base - step) < leastOf(a.unit) ? 0 : by * step;
}

const number = (n: number): string => String(Math.round(n * 100) / 100);
const unitText = ({ qty, unit = '' }: Amount): string => (qty > 1 && Object.hasOwn(PLURALS, unit) ? PLURALS[unit] : unit);
/** "×2", "0.5 kg", "2 + 1 bag"; '' when there is nothing to show. */
export function amountsLabel(amounts: readonly Amount[]): string {
  if (amounts.length === 1 && !amounts[0].unit) return `×${number(amounts[0].qty)}`;
  return amounts.map((a) => (a.unit ? `${number(a.qty)} ${unitText(a)}` : number(a.qty))).join(' + ');
}
