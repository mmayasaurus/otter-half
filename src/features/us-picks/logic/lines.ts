// How a pick was decided, in words (spec 4.6, 4.9). Always a sentence, never only a glyph.
import type { MemberId, PickDoc } from '../types';

export interface Names { me: MemberId; myName: string; partnerName: string }
const nameOf = (id: MemberId | undefined, n: Names): string => (id === n.me ? 'You' : n.partnerName);
const possessive = (name: string): string => (/s$/i.test(name) ? `${name}'` : `${name}'s`);
export const whose = (id: MemberId | undefined, n: Names): string => (id === n.me ? 'Your' : possessive(n.partnerName));

export function howLine(p: PickDoc, n: Names): string {
  const r = p.result;
  if (!r) return '';
  switch (r.via) {
    case 'match': return 'You both said yes.';
    case 'overlap': return r.bothFirst ? 'You both put this first.' : 'The best overlap of your two lists.';
    case 'overlap-tide': return 'A dead heat, so the tide chose.';
    case 'near': return 'Nobody shouted for it, but you were both open to it.';
    case 'chosen': {
      const last = `${nameOf(p.strike?.lister, n)} had the last word.`;
      return p.strike?.struckBy === 'tide' ? `${last} The tide did ${whose(p.strike.striker, n).replace('Your', 'your')} striking.` : last;
    }
    case 'tide':
      if (p.tide?.best3) return 'Two out of three.';
      if (p.tide?.tool === 'clams') return `${whose(p.tide.spunBy, n)} clam knew.`;
      return p.tide?.tool === 'coin' ? 'The coin has spoken.' : 'The wheel has spoken.';
    case 'tide-choice':
      if (p.stage === 'runoff') return 'All good options, so the tide picked.';
      return p.stage === 'choose' ? 'The tide had the last word.' : 'Nothing crossed, so the tide stepped in.';
    case 'solo': return `${nameOf(r.by, n)} went ahead with this one.`;
    case 'turn': return `${nameOf(r.by, n)} had the paddle.`;
  }
}

export function runnerUpLine(p: PickDoc): string | null {
  const second = p.result?.runnerUp ? p.options[p.result.runnerUp]?.title : undefined;
  if (!second) return null;
  const by = (p.result?.margin ?? 0) <= 1 ? 'by a whisker' : p.result?.margin === 2 ? 'by a paw' : 'by a clear stretch';
  return `Runner-up, ${by}: ${second}`;
}

export type How = 'Match' | 'Strike-out' | 'Tide' | 'Went ahead';
/** The log's short label. */
export function howLabel(p: PickDoc): How {
  switch (p.result?.via) {
    case 'chosen': return 'Strike-out';
    case 'solo': case 'turn': return 'Went ahead';
    case 'tide': case 'tide-choice': return 'Tide';
    default: return 'Match';
  }
}
export const HOW_GLYPH: Record<How, string> = { Match: '💞', 'Strike-out': '🪢', Tide: '🌊', 'Went ahead': '🐾' };
export const HOW_WORDS: Record<How, string> = { Match: 'a match', 'Strike-out': 'a strike-out', Tide: 'the tide', 'Went ahead': 'one of you' };
