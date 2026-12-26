// What two people share, what is worth a chat, one thing to try, and "Then and now" (spec 4.5 and 4.6). Pure.
import { seeded } from '@/kits/party-play-kit';
import type { FloatAnswer, LineId, LineQuiz, Question, Reading, Said, Try } from '../types';
import { bandOf } from './score';
import type { PlacedLine, Places } from './score';
import { answerText, midSentence } from './words';

const SLIDE_SAME = 15;
export const CHAT_FLOOR = 0.3;
const TYPED_BONUS = 0.15;
const NOTE_BONUS = 0.15;
export const MAX_SHARES = 4;
export const MAX_CHATS = 3;
export const DRIFT = 15;

const tidy = (s: string): string => s.trim().toLowerCase().replace(/\s+/g, ' ');

export function isShared(a: FloatAnswer, b: FloatAnswer): boolean {
  if (a.k === 'pick' && b.k === 'pick') {
    if ('opt' in a && 'opt' in b) return a.opt === b.opt;
    return 'other' in a && 'other' in b && tidy(a.other) === tidy(b.other);
  }
  if (a.k === 'slide' && b.k === 'slide') return Math.abs(a.v - b.v) <= SLIDE_SAME;
  if (a.k === 'rank' && b.k === 'rank') return a.top[0] === b.top[0] || a.top.every((id) => b.top.includes(id));
  return a.k === 'toss' && b.k === 'toss' && a.opt === b.opt;
}

/** How far apart two answers are, 0..1. Only meaningful when they are not shared. */
export function strength(q: Question, a: FloatAnswer, b: FloatAnswer): number {
  if (q.form === 'pick' && a.k === 'pick' && b.k === 'pick' && 'opt' in a && 'opt' in b) {
    const x = q.options.find((o) => o.id === a.opt)?.at ?? {};
    const y = q.options.find((o) => o.id === b.opt)?.at ?? {};
    const gaps = Object.keys(x).filter((l) => y[l] !== undefined).map((l) => Math.abs(x[l]! - y[l]!));
    if (gaps.length) return gaps.reduce((s, g) => s + g, 0) / gaps.length / 100;
  }
  if (a.k === 'slide' && b.k === 'slide') return Math.abs(a.v - b.v) / 100;
  if (a.k === 'rank' && b.k === 'rank') return 1 - a.top.filter((id) => b.top.includes(id)).length / 3;
  return a.k === 'toss' ? 0.7 : 0.5;
}

export interface Pairing { step: number; q: Question; a: Said; b: Said }

/** The questions both answered and this app knows, in quiz order. */
export function pairings(quiz: LineQuiz, answers: Reading['answers'], a: string, b: string): Pairing[] {
  return quiz.questions.flatMap((q, step) => {
    const x = answers[q.id]?.[a];
    const y = answers[q.id]?.[b];
    if (!x || !y || answerText(q, x.a) === null || answerText(q, y.a) === null) return [];
    return [{ step, q, a: x, b: y }];
  });
}

function shareText(q: Question, a: FloatAnswer, b: FloatAnswer): string {
  if (q.form === 'slide' && a.k === 'slide' && b.k === 'slide') {
    if (a.v < 40 && b.v < 40) return `${q.label}: you both lean towards ${midSentence(q.low)}`;
    if (a.v > 60 && b.v > 60) return `${q.label}: you both lean towards ${midSentence(q.high)}`;
    return `${q.label}: both near the middle`;
  }
  if (q.form === 'rank' && a.k === 'rank' && b.k === 'rank') {
    if (a.top[0] !== b.top[0]) return `${q.label}: the same three, in your own order`;
    return `${q.label}: ${midSentence(q.items.find((o) => o.id === a.top[0])!.text)}, first for both`;
  }
  return `${q.label}: ${answerText(q, a)}`;
}

const FORM_ORDER: Record<Question['form'], number> = { rank: 0, pick: 1, toss: 2, slide: 3 };

export function sharesOf(pairs: readonly Pairing[]): { id: string; text: string }[] {
  return pairs.filter((p) => isShared(p.a.a, p.b.a))
    .sort((x, y) => FORM_ORDER[x.q.form] - FORM_ORDER[y.q.form] || x.step - y.step)
    .slice(0, MAX_SHARES)
    .map((p) => ({ id: p.q.id, text: shareText(p.q, p.a.a, p.b.a) }));
}

const typed = (a: FloatAnswer): boolean => a.k === 'pick' && 'other' in a;

export function chatsOf(pairs: readonly Pairing[]): Pairing[] {
  return pairs.filter((p) => !isShared(p.a.a, p.b.a))
    .map((p) => ({ p, s: strength(p.q, p.a.a, p.b.a) }))
    .filter(({ s }) => s >= CHAT_FLOOR)
    .map(({ p, s }) => ({ p, interest: s + (typed(p.a.a) || typed(p.b.a) ? TYPED_BONUS : 0) + (p.a.note || p.b.note ? NOTE_BONUS : 0) }))
    // Rounded, so that two sums that are equal on paper also tie here.
    .sort((x, y) => Math.round((y.interest - x.interest) * 1e6) || x.p.step - y.p.step)
    .slice(0, MAX_CHATS)
    .map(({ p }) => p);
}

/** One small idea from the line where the two sit furthest apart. */
export function chooseTry(quiz: LineQuiz, places: Places, seed: string): string | undefined {
  let widest: { line: LineId; d: number; a: number; b: number } | null = null;
  for (const line of quiz.lines) {
    const [a, b] = Object.values(places[line.id] ?? {});
    if (a === undefined || b === undefined) continue;
    const d = Math.abs(a - b);
    if (!widest || d > widest.d) widest = { line: line.id, d, a, b };
  }
  const fits = (t: Try): boolean => t.when !== 'any' && widest !== null && t.when.line === widest.line && t.when.bands.includes(bandOf(widest.a, widest.b));
  const tagged = quiz.tries.filter(fits);
  const list = tagged.length ? tagged : quiz.tries.filter((t) => t.when === 'any');
  return list.length ? list[seeded(seed).int(0, list.length - 1)]!.id : undefined;
}

// ---- Then and now --------------------------------------------------------------------------------------------

export function monthOf(at: number, reference: number): string {
  const d = new Date(at);
  const sameYear = d.getFullYear() === new Date(reference).getFullYear();
  return new Intl.DateTimeFormat('en', sameYear ? { month: 'long' } : { month: 'long', year: 'numeric' }).format(d);
}

/** One sentence per line that both cards placed. It never says whether two people came closer or moved apart. */
export function driftText(now: PlacedLine, before: Record<string, number> | null | undefined,
  a: { id: string; name: string }, b: { id: string; name: string }, month: string): string | null {
  if (!now.spots || !before || before[a.id] === undefined || before[b.id] === undefined) return null;
  const moved = [a, b].filter((m) => Math.abs(now.spots![m.id]! - before[m.id]!) >= DRIFT);
  if (!moved.length) return `Much the same spot as in ${month}.`;
  return moved.length === 1 ? `${moved[0]!.name} has drifted a little since ${month}.` : `You've both drifted since ${month}.`;
}
