// The words and sums of a finished match (spec 4.12 and 6.2). Pure; both phones get the same text from the same match.
import type { HeadToHead, ResultRecord, Seat } from '@/kits/table-core-kit';
import { CLOSE_SUB, RESULT_COPY, RESULT_SHORT, TIDE_LEVELS, clip, fill, pick } from './copy';
import type { ResultWordsSet } from './copy';
import type { ResultCopyInput, ResultTone, ResultWords } from './types';

const DUETS: readonly ResultWordsSet[] = [RESULT_COPY.together0, RESULT_COPY.together1, RESULT_COPY.together2, RESULT_COPY.together3];

export function resultHeadline(i: ResultCopyInput): ResultWords {
  const make = (tone: ResultTone, set: ResultWordsSet, short: string, words: Record<string, string | number> = {}, extra: string[] = []): ResultWords => {
    const all = { level: i.botLevel ? TIDE_LEVELS[i.botLevel].name : '', ...words };
    // a line that names the level is left out when nobody told us the level
    const subs = [...set.subs, ...extra].filter((s) => i.botLevel !== undefined || !s.includes('{level}'));
    return {
      tone, short: fill(short, all), headline: fill(pick(set.headlines, `${i.matchId}h`), all), sub: fill(pick(subs, `${i.matchId}s`), all),
    };
  };
  const { outcome } = i;
  if (!outcome || i.calledOff) return make('off', RESULT_COPY.off, RESULT_SHORT.off);
  if (outcome.kind === 'draw') return make('draw', outcome.reason === 'agreed' ? RESULT_COPY.agreed : RESULT_COPY.draw, RESULT_SHORT.draw);
  if (outcome.kind === 'together') {
    const score = outcome.score ?? (i.scores ? i.scores[0] + i.scores[1] : 0);
    return make('together', DUETS[outcome.tier]!, RESULT_SHORT.together, { score });
  }
  const { winner } = outcome;
  if (i.mode === 'team' || i.mode === 'solo') {
    if (winner === i.tideSeat) return make('tide', RESULT_COPY.tide, RESULT_SHORT.tide);
    return i.mode === 'team' ? make('win', RESULT_COPY.teamWin, RESULT_SHORT.team) : make('win', RESULT_COPY.soloWin, RESULT_SHORT.solo);
  }
  const names = { a: i.names[winner], b: i.names[winner === 0 ? 1 : 0] };
  if (outcome.reason === 'called') return make('called', RESULT_COPY.called, RESULT_SHORT.went, names);
  const top = i.scores ? Math.max(...i.scores) : 0;
  const close = outcome.margin !== undefined && top > 0 && outcome.margin <= top / 10;
  return make('win', RESULT_COPY.partnerWin, RESULT_SHORT.went, names, close ? [CLOSE_SUB] : []);
}

/** Who begins the rematch, by core's own rule: whoever did not take the last one; after a level game the other starter. */
export function nextStarter(r: Pick<ResultRecord, 'outcome' | 'firstSeat'>): Seat {
  const starter = r.outcome.kind === 'win' ? r.outcome.winner : r.firstSeat;
  return starter === 0 ? 1 : 0;
}

/** "Played 41 · Sam 22 · Robin 17 · 2 drawn (+3 with a Head Start)"; '' when nothing has been played. */
export function recordLine(h: HeadToHead, names: Record<string, string>): string {
  if (!h.played && !h.headStart.played) return '';
  const parts = [`Played ${h.played}`, ...Object.keys(names).map((id) => `${names[id]} ${h.wins[id] ?? 0}`)];
  if (h.draws) parts.push(`${h.draws} drawn`);
  return `${parts.join(' · ')}${h.headStart.played ? ` (+${h.headStart.played} with a Head Start)` : ''}`;
}

/** "won 5 of 8" for the couple's team matches, or '' without any. */
export function teamLine(results: readonly ResultRecord[]): string {
  const team = results.filter((r) => r.mode === 'team');
  if (!team.length) return '';
  const won = team.filter((r) => r.outcome.kind === 'win' && r.seats[r.outcome.winner] !== 'tide').length;
  return `Us vs the Tide · won ${won} of ${team.length}`;
}

/** One line for a finished match in a list: "Went to Robin · 21–17". */
export function finishedLine(r: Pick<ResultRecord, 'outcome' | 'scores' | 'seats' | 'called' | 'mode'>, nameOf: (who: string) => string): string {
  const { outcome, scores } = r;
  if (outcome.kind === 'together') return `Together${outcome.score === undefined ? '' : ` · ${outcome.score}`}`;
  const tally = (a: number, b: number): string => ` · ${a}–${b}`;
  if (outcome.kind === 'draw') return `Drawn${scores ? tally(scores[0], scores[1]) : ''}`;
  const winner = r.seats[outcome.winner];
  const other = outcome.winner === 0 ? 1 : 0;
  if (r.mode === 'team') return winner === 'tide' ? 'The Tide took it' : 'You two won';
  if (r.called) return `${clip(nameOf(r.seats[other]), 14)} called it`;
  // the winner's number first, next to the name
  return `Went to ${clip(nameOf(winner), 14)}${scores ? tally(scores[outcome.winner], scores[other]) : ''}`;
}

/** Splits the body of a rules page: blank lines make paragraphs, "• " list items, **stars** bold. */
export function rulesBlocks(body: string): { kind: 'p' | 'li'; spans: { text: string; bold: boolean }[] }[] {
  const spans = (text: string): { text: string; bold: boolean }[] =>
    text.split(/(\*\*[^\s*](?:[^*]*[^\s*])?\*\*)/).filter(Boolean).map((part) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4 ? { text: part.slice(2, -2), bold: true } : { text: part, bold: false });
  const out: { kind: 'p' | 'li'; text: string }[] = [];
  for (const block of body.split(/\n\s*\n/)) {
    let open = false;
    for (const line of block.split('\n').map((l) => l.trim()).filter(Boolean)) {
      if (line.startsWith('• ')) {
        out.push({ kind: 'li', text: line.slice(2).trim() });
        open = false;
      } else if (open) out[out.length - 1]!.text += ` ${line}`;
      else {
        out.push({ kind: 'p', text: line });
        open = true;
      }
    }
  }
  return out.map((b) => ({ kind: b.kind, spans: spans(b.text) }));
}

export interface TrackLayout {
  lanes: [{ x: number; y: number }, { x: number; y: number }];
  ticks: { x: number; label: string }[];
}

export const TRACK_HEIGHT = 56;
const TRACK_PAD = 14;
/** Least room at the end of a lane: "121 / 121". */
const TRACK_NUMERALS = 70;

const digits = new Intl.NumberFormat('en-US');
/** "2,850" */
export const trackNumber = (n: number): string => digits.format(n);
/** Room for the text at the end of a lane, as wide as the longest number wants it: "2,850 / 2,500". */
export function trackRoom(target: number, scores: readonly number[]): number {
  const longest = Math.max(...[target, ...scores].map((n) => trackNumber(n).length));
  return Math.max(TRACK_NUMERALS, 8 * (2 * longest + 3) - 2);
}

/** Where the two markers and the ticks sit, in pixels. Scores are kept inside the track. */
export function trackLayout(
  target: number, scores: [number, number], marks: number[], widthPx: number, roomPx = trackRoom(target, scores),
): TrackLayout {
  const span = Math.max(0, widthPx - TRACK_PAD * 2 - roomPx);
  const goal = target > 0 ? target : 1;
  const at = (n: number): number => TRACK_PAD + (Math.min(goal, Math.max(0, Number.isFinite(n) ? n : 0)) / goal) * span;
  return {
    lanes: [{ x: at(scores[0]), y: 15 }, { x: at(scores[1]), y: 39 }],
    ticks: marks.filter((m) => m > 0 && m < goal).map((m) => ({ x: at(m), label: String(m) })),
  };
}
