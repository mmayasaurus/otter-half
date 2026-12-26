// Solo lines: my own order, what comes next, and what is done (spec 4.8). Pure.
import { rng } from '@/core/gamekit';
import { hashSeed, sealPhrase } from '@/kits/word-kit';
import type { SealedPhrase } from '@/kits/word-kit';
import { forgeRng, makeCipherPuzzle } from '@/kits/word-puzzle-kit';
import type { CipherPuzzle } from '@/kits/word-puzzle-kit';
import { MODULE_ID } from './rules';
import type { Line, Pack, SealKind, SoloDoc } from './types';

/** Lines per pack, known without loading them: the lobby counts with it. A test keeps it honest. */
export const PACKS: readonly { id: Pack; count: number }[] = [{ id: 'dry', count: 50 }, { id: 'warm', count: 50 }, { id: 'otter', count: 50 }];
export const LINE_COUNT = PACKS.reduce((n, p) => n + p.count, 0);

export const doneKey = (seal: SealKind, lineId: string): string => `${seal === 'tide' ? 't' : 'c'}.${lineId}`;
export const soloRef = (seal: SealKind, lineId: string): string => `solo.${seal}.${lineId}`;

export const myOrder = (lineIds: readonly string[], memberId: string): string[] =>
  rng(hashSeed(MODULE_ID, 'order', memberId)).shuffle([...lineIds]);

/** Never tried first, then the ones that got away (oldest first), then the one solved longest ago. */
export function nextLine(order: readonly string[], seal: SealKind, doc: SoloDoc | undefined, except?: string): string | null {
  const ids = order.length > 1 ? order.filter((id) => id !== except) : order;
  const done = (id: string) => doc?.done?.[doneKey(seal, id)];
  const lost = (id: string) => doc?.lost?.[doneKey(seal, id)];
  const oldest = (list: string[], at: (id: string) => number) =>
    list.length === 0 ? null : list.reduce((best, id) => (at(id) < at(best) ? id : best));
  return ids.find((id) => !done(id) && lost(id) === undefined)
    ?? oldest(ids.filter((id) => !done(id)), (id) => lost(id) ?? 0)
    ?? oldest([...ids], (id) => done(id)?.at ?? Date.parse(done(id)?.d ?? '') ?? 0);
}

export const doneCount = (doc: SoloDoc | undefined, seal: SealKind): number =>
  Object.keys(doc?.done ?? {}).filter((key) => key.startsWith(seal === 'tide' ? 't.' : 'c.')).length;

/** Lines solved under either seal. */
export const linesDone = (doc: SoloDoc | undefined): number => new Set(Object.keys(doc?.done ?? {}).map((key) => key.slice(2))).size;

export const soloTide = (line: Line): SealedPhrase => sealPhrase(line.text, line.id);

/** The same line is always the same cipher, so a reload finds the board again. */
export const soloCipher = (line: Line): { puzzle: CipherPuzzle; key: string } =>
  makeCipherPuzzle(line.text, forgeRng(hashSeed(MODULE_ID, 'solo', line.id)));
