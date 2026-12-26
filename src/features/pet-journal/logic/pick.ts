// Which questions to offer (spec 4.2) and which to ask back (4.7). Pure and seeded.
import { rng } from '@/core/gamekit';
import type { LocalDay, Prompt, ShelfId } from '../types';
import { diffDays } from './weeks';

export type Part = 'morning' | 'afternoon' | 'evening';
export const partOf = (hour: number): Part => (hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'evening');

export const REST_DAYS = 60;
const SLOTS: Record<Part, [ShelfId, ShelfId, ShelfId]> = {
  morning: ['morning', 'lift', 'big'],
  afternoon: ['lift', 'inward', 'us'],
  evening: ['night', 'settle', 'us'],
};
const QUIET: [ShelfId, ShelfId, ShelfId] = ['settle', 'settle', 'night'];

export type Answered = Record<string, LocalDay>;

export function todaysThree(i: {
  prompts: readonly Prompt[]; seed: string; part: Part; quiet: boolean;
  answered: Answered; today: LocalDay; reroll: number; paired: boolean;
}): [Prompt, Prompt, Prompt] {
  const r = rng(`${i.seed}:${i.reroll}`);
  const slots = (i.quiet ? QUIET : SLOTS[i.part]).map((s) => (s === 'us' && !i.paired ? 'inward' : s));
  // Everything on the "us" shelf speaks about a partner, wherever else it is filed.
  const usable = i.prompts.filter((p) => (i.paired || p.shelf !== 'us') && (!i.quiet || p.lines === 1));
  const picked: Prompt[] = [];
  for (const slot of slots) {
    const pool = usable.filter((p) => (p.shelf === slot || p.also?.includes(slot)) && !picked.includes(p));
    const rested = pool.filter((p) => !i.answered[p.id] || diffDays(i.answered[p.id], i.today) >= REST_DAYS);
    const longestAgo = [...pool].sort((a, b) => (i.answered[a.id] < i.answered[b.id] ? -1 : i.answered[a.id] > i.answered[b.id] ? 1 : a.id < b.id ? -1 : 1));
    picked.push(rested.length ? r.pick(rested) : longestAgo[0]);
  }
  return picked as [Prompt, Prompt, Prompt];
}

/** A shelf's questions: unanswered first in an order that stays put for a month, then the answered ones, newest first. */
export function shelfOrder(prompts: readonly Prompt[], shelf: ShelfId, answered: Answered, seed: string): { fresh: Prompt[]; done: Prompt[] } {
  const mine = prompts.filter((p) => p.shelf === shelf);
  // Shuffle the whole shelf, then split: answering one question must not move the others.
  const order = rng(`${seed}:${shelf}`).shuffle([...mine]);
  return {
    fresh: order.filter((p) => !answered[p.id]),
    done: order.filter((p) => answered[p.id]).sort((a, b) => (answered[a.id] < answered[b.id] ? 1 : answered[a.id] > answered[b.id] ? -1 : 0)),
  };
}

/** Another question from the same shelf, never the same one; unanswered ones first. `roll` is any number 0..1. */
export function another(prompts: readonly Prompt[], current: Prompt, answered: Answered, roll: number): Prompt {
  const rest = prompts.filter((p) => p.shelf === current.shelf && p.id !== current.id);
  const open = rest.filter((p) => !answered[p.id]);
  const pool = open.length ? open : rest;
  return pool[Math.min(pool.length - 1, Math.floor(roll * pool.length))] ?? current;
}

const SHELVES: readonly ShelfId[] = ['morning', 'night', 'settle', 'lift', 'inward', 'big', 'us'];
export const isShelf = (s: string | null | undefined): s is ShelfId => SHELVES.includes(s as ShelfId);
/** Prompt ids begin with their shelf, so a shown page never has to carry it. */
export function shelfOfPrompt(id: string | undefined): ShelfId | undefined {
  const head = id?.split('-')[0];
  return isShelf(head) ? head : undefined;
}

export type AskGroup = 'general' | 'lift' | 'deep' | 'us' | 'tides';
export interface Ask { id: string; group: AskGroup; text: string }
const GROUP: Record<Exclude<ShelfId, 'settle'>, AskGroup> = { lift: 'lift', us: 'us', morning: 'deep', night: 'deep', inward: 'deep', big: 'deep' };
/** Three questions I may send back about a target. None for the settle shelf: nobody has to explain a loud day. */
export function pickAsks(asks: readonly Ask[], target: string, about: ShelfId | 'tides' | undefined): Ask[] {
  if (about === 'settle') return [];
  const r = rng(target);
  const general = r.shuffle(asks.filter((a) => a.group === 'general'));
  if (!about) return general.slice(0, 3);
  const own = r.pick(asks.filter((a) => a.group === (about === 'tides' ? 'tides' : GROUP[about])));
  return [own, ...general.slice(0, 2)];
}

/** Moves what I typed under one question to another: line by line, and what does not fit goes to the free field. */
export function moveLines(lines: readonly string[], more: string, count: number): { lines: string[]; more: string } {
  const kept = Array.from({ length: count }, (_, i) => lines[i] ?? '');
  const extra = lines.slice(count).filter((l) => l.trim());
  return { lines: kept, more: [more.trim(), ...extra].filter(Boolean).join('\n') };
}
