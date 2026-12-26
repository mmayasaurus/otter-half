import type { CallingId, ItemBaseDef, Slot, StatId } from '@/kits/rpg-engine';

type More = Partial<Pick<ItemBaseDef, 'callings' | 'fixedTrait' | 'twin' | 'keep' | 'storied' | 'weight'>>;
type Row = [slug: string, name: string, stat: StatId, minIlvl: number, art: string, traits: string, text: string, more?: More];

export const for_ = (...callings: CallingId[]): More => ({ callings });
export const half = (twin: string, which: 'a' | 'b'): More => ({ twin: { id: `tw-${twin}`, half: which }, keep: true });
export const storied = (fixedTrait: string): More => ({ storied: true, fixedTrait: `tr-${fixedTrait}` });

/** One slot's bases, a row each. `traits` is a space-separated pool without the `tr-`. */
export const itemsOf = (slot: Slot, rows: Row[]): ItemBaseDef[] =>
  rows.map(([slug, name, stat, minIlvl, art, traits, text, more]) => ({
    id: `it-${slug}`, name, text, slot, stat, minIlvl, weight: 10, traits: traits.split(' ').map((t) => `tr-${t}`), art: `gear-${art}`, ...more,
  }));
