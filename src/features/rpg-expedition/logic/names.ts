// What each stop is called, given how near it is.
import type { ContentIndex, MapNode, NodeKind, SceneDef } from '@/kits/rpg-engine';
import type { ExpeditionDoc } from '@/kits/rpg-save';
import { KIND, say } from '../strings';
import { foesOf, snarlAt } from './adapt';
import type { ChapterView, Foe } from './adapt';
import { nodeOf } from './map';

export const andList = (words: readonly string[]): string =>
  (words.length < 2 ? words[0] ?? '' : `${words.slice(0, -1).join(', ')} and ${words.at(-1)!}`);
/** "Kink ×2 and Stray Thread". */
export function foeLine(foes: readonly Pick<Foe, 'name'>[]): string {
  const counts = new Map<string, number>();
  for (const f of foes) counts.set(f.name, (counts.get(f.name) ?? 0) + 1);
  return andList([...counts].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)));
}

/** One row away or nearer, already passed, or the top: these are called by their own names. */
export function isClose(n: Pick<MapNode, 'id' | 'row'>, e: Pick<ExpeditionDoc, 'map' | 'at' | 'path'>): boolean {
  const at = nodeOf(e.map, e.at);
  return n.id === e.map.finale || e.path.includes(n.id) || n.row <= (at ? at.row + 1 : 0);
}

const FIGHTS: ReadonlySet<NodeKind> = new Set<NodeKind>(['untangle', 'knotty']);
/** The pack's own name for what is at a stop; its kind when the pack has none, or is not here. */
export function nameOf(index: ContentIndex | null, ch: ChapterView | null, n: { kind: NodeKind; defId?: string }, close = true): string {
  const plain = KIND[n.kind].name;
  if (n.kind === 'tieup') return ch ? say('dock.tieup', { region: ch.regionName }) : plain;
  if (n.kind === 'snarl') return snarlAt(index, n.defId)?.name ?? ch?.snarlName ?? plain;
  if (!close || !index || !n.defId) return plain;
  if (FIGHTS.has(n.kind)) return foeLine(foesOf(index, n.defId, n.kind)) || plain;
  return n.kind === 'scene' ? index.get<SceneDef>('scene', n.defId)?.title ?? plain : plain;
}
