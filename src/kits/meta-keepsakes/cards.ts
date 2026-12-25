// Keepsake cards: ids, limits, saving, the cover, and the cards the Logbook keeps by itself (spec 4.13).
import { BOND_CARD_ABOVE, CARD_LIMITS, COLL, KIT, PIN_MAX, TOGETHER_MILESTONES } from './config';
import type { Core } from './core';
import { slug } from './hash';
import { t } from './strings';
import type { World } from './world';
import { CardTooBigError } from './types';
import type { CardDoc, CardPalette, KeepsakeCard, SetDef, StoredCard } from './types';

const KIND = /^[a-z0-9-]+(\.[a-z0-9-]+)?$/;
const len = (text: string): number => Array.from(text).length;

export type CardGroup = 'recaps' | 'milestones' | 'more';
const RECAPS = new Set(['tide-report', 'raft-day', 'recap.week', 'recap.raft-day']);
const MILESTONES = new Set(['together-days', 'bond-level', 'first-season', 'recap.first-season', 'set-complete', 'season-path']);
export const groupOf = (kind: string): CardGroup =>
  RECAPS.has(kind) ? 'recaps' : MILESTONES.has(kind) ? 'milestones' : 'more';

const PALETTES: Readonly<Record<string, CardPalette>> = {
  'tide-report': 'kelp', 'recap.week': 'kelp', 'raft-day': 'coral', 'recap.raft-day': 'coral', 'together-days': 'sand',
  'bond-level': 'night', 'first-season': 'gold', 'recap.first-season': 'gold', 'set-complete': 'pearl', 'season-path': 'coral',
};
export const paletteOf = (card: Pick<KeepsakeCard, 'kind' | 'palette'>): CardPalette =>
  card.palette ?? PALETTES[card.kind] ?? 'sand';

export const cardDocId = (card: Pick<KeepsakeCard, 'kind' | 'id' | 'day'>): string =>
  slug(`${card.kind}.${card.id ?? card.day}`, CARD_LIMITS.docId);

export function checkCard(card: KeepsakeCard): void {
  const fail = (why: string): never => {
    throw new CardTooBigError(why);
  };
  if (!KIND.test(card.kind)) fail(`"${card.kind}" is not a kind`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(card.day)) fail(`"${card.day}" is not a day`);
  if (!card.title.trim() || len(card.title) > CARD_LIMITS.title) fail(`the title takes 1 to ${CARD_LIMITS.title} characters`);
  if (card.lines.length < 1 || card.lines.length > CARD_LIMITS.lines) fail(`a card has 1 to ${CARD_LIMITS.lines} lines`);
  if (card.lines.some((line) => len(line) > CARD_LIMITS.line)) fail(`a line takes at most ${CARD_LIMITS.line} characters`);
  const data = card.data === undefined ? '' : (JSON.stringify(card.data) ?? '');
  if (new TextEncoder().encode(data).length > CARD_LIMITS.dataBytes) fail('its data is over 4 KB');
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
/** The merge patch that turns `from` into `to` (keys that are gone become null). */
function patchTo(from: unknown, to: unknown): unknown {
  if (!isObj(from) || !isObj(to)) return to;
  const out: Obj = {};
  for (const key of Object.keys(from)) if (!(key in to)) out[key] = null;
  for (const [key, value] of Object.entries(to)) {
    if (JSON.stringify(from[key]) !== JSON.stringify(value)) out[key] = patchTo(from[key], value);
  }
  return out;
}

export function storedCard(docId: string, card: CardDoc): StoredCard {
  return { ...card, docId, pinned: card.pinned === true, tucked: card.tucked === true };
}

/** All cards to show, newest first. The recap kit's own first-season card replaces the plain one. */
export function listCards(world: World, f: { kind?: string; includeTucked?: boolean } = {}): StoredCard[] {
  const recap = world.cards.some((c) => c.card.kind === 'recap.first-season');
  return world.cards
    .filter(({ card }) => !(recap && card.kind === 'first-season'))
    .filter(({ card }) => (f.kind === undefined || card.kind === f.kind) && (f.includeTucked || !card.tucked))
    .map(({ docId, card }) => storedCard(docId, card))
    .sort((a, b) => (a.day === b.day ? b.at - a.at : a.day < b.day ? 1 : -1));
}

/** 10, 25, 50, 100, 200, 365 and then every further 365 days. */
export function togetherMilestones(days: number): number[] {
  const out = TOGETHER_MILESTONES.filter((n) => n <= days) as number[];
  for (let n = 730; n <= days; n += 365) out.push(n);
  return out;
}

export interface CardStore {
  save(card: KeepsakeCard): Promise<string>;
  pin(docId: string, on: boolean): Promise<boolean>;
  tuck(docId: string, away: boolean): Promise<void>;
  /** Milestones that are due and have no page yet. Returns the new ones. */
  keepDue(world: World): Promise<KeepsakeCard[]>;
  keepSet(world: World, def: SetDef): Promise<void>;
}

export function createCards(core: Core): CardStore {
  const { db, ports } = core;
  const read = (docId: string): CardDoc | undefined => db.get(COLL.cards, docId)?.data as CardDoc | undefined;

  async function save(input: KeepsakeCard): Promise<string> {
    checkCard(input);
    const card = JSON.parse(JSON.stringify(input)) as KeepsakeCard;
    const docId = cardDocId(card);
    await core.load();
    const known = read(docId);
    if (known) {
      // A page is a snapshot. Only the hidden `data` of its own module may still change (a recap's reactions).
      if (card.data !== undefined && JSON.stringify(card.data) !== JSON.stringify(known.data)) {
        await db.merge(COLL.cards, docId, { data: patchTo(known.data, card.data) });
      }
      return docId;
    }
    const who = ports.who();
    if (!who) return docId;
    await db.merge(COLL.cards, docId, { moduleId: KIT, by: who.me, ...card, at: ports.now() });
    return docId;
  }

  const people = (world: World): string => {
    const [a, b] = world.who.members.map((id) => world.who.names[id] ?? '');
    return b ? t('card.days.names', { a, b }) : t('card.days.names.solo', { a });
  };

  return {
    save,
    async pin(docId, on) {
      await core.load();
      if (!read(docId)) return false;
      const pinned = db.list(COLL.cards).filter((doc) => doc.id !== docId && (doc.data as CardDoc | null)?.pinned);
      if (on && pinned.length >= PIN_MAX) return false;
      await db.merge(COLL.cards, docId, on ? { pinned: true, tucked: false } : { pinned: false });
      return true;
    },
    async tuck(docId, away) {
      await core.load();
      if (read(docId)) await db.merge(COLL.cards, docId, away ? { tucked: true, pinned: false } : { tucked: false });
    },
    async keepDue(world) {
      const day = ports.dayOf(world.now);
      const due: KeepsakeCard[] = [];
      for (const n of togetherMilestones(world.ambient.togetherDays)) {
        due.push({
          kind: 'together-days', id: String(n), day, art: '🐾', title: t('card.days.title', { n }),
          lines: [people(world), t.any('card.days', { n }, { seed: `days|${n}` })],
        });
      }
      for (let n = BOND_CARD_ABOVE + 1; n <= world.ambient.bondLevel; n++) {
        due.push({
          kind: 'bond-level', id: String(n), day, art: '🌊', title: t('card.bond.title', { n }),
          lines: [t.any('card.bond', { n }, { seed: `bond|${n}` })],
        });
      }
      const recap = world.cards.some((c) => c.card.kind === 'recap.first-season');
      if (world.ambient.open.firstSeason && !recap) {
        const count = (key: 'days' | 'stones' | 'sets' | 'tried', n: number): string[] =>
          n > 1 ? [t(`card.season.${key}`, { n })] : [];
        due.push({
          kind: 'first-season', id: 'raft', day, art: '⛵', title: t('card.season.title'),
          lines: [
            ...count('days', world.ambient.togetherDays), ...count('stones', world.read('meta.raft-tiers').r),
            ...count('sets', world.read('meta.sets-complete').r), ...count('tried', world.read('meta.tried').u ?? 0),
            t('card.season.end'),
          ],
        });
      }
      const fresh = due.filter((card) => !read(cardDocId(card)));
      for (const card of fresh) await save({ ...card, by: 'raft' });
      return fresh;
    },
    async keepSet(world, def) {
      const names = [...new Set(def.items.map((item) => item.name))];
      const lines: string[] = [];
      for (let i = 0; i < names.length; i += 2) lines.push(names.slice(i, i + 2).join(' · '));
      await save({
        kind: 'set-complete', id: def.id, day: ports.dayOf(world.now), title: def.title, by: 'raft', art: def.items[0]!.icon,
        lines: [...lines.slice(0, CARD_LIMITS.lines - 1), t('card.set.line')], link: `/logbook/sets/${def.id}`,
      });
    },
  };
}
