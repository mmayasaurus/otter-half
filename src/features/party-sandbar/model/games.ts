// Which games to offer, in what order, and what to say about them (spec 4.3 to 4.5).
import { CONTEXT, FAMILIES, TAGS } from '../strings';
import type { Family, GameLike, ModuleId, RandLike, TonightSetting } from './types';

export const DIPS_MAX = 6;
const byId = (a: GameLike, b: GameLike) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export const suitsTonight = (g: Pick<GameLike, 'best'>, setting: TonightSetting) => g.best === setting || g.best === 'both';

/** Tonight's games first, each half shuffled by the day's seed. Input order does not matter. */
export function dipOrder<G extends GameLike>(games: readonly G[], setting: TonightSetting, rand: RandLike): G[] {
  const all = [...games].sort(byId);
  const suits = all.filter((g) => suitsTonight(g, setting));
  const rest = all.filter((g) => !suitsTonight(g, setting));
  return [...rand.fork('suits').shuffle(suits), ...rand.fork('rest').shuffle(rest)];
}

export type DipGame<G extends GameLike = GameLike> = G & { quick: NonNullable<GameLike['quick']> };

export function quickDips<G extends GameLike>(games: readonly G[], setting: TonightSetting, rand: RandLike): DipGame<G>[] {
  return dipOrder(games.filter((g): g is DipGame<G> => g.quick !== undefined), setting, rand).slice(0, DIPS_MAX);
}

export interface FamilyGroup<G extends GameLike> { id: Family; heading: string; blurb: string; games: G[] }

export function gamesByFamily<G extends GameLike>(games: readonly G[], setting: TonightSetting): FamilyGroup<G>[] {
  return FAMILIES.map((f) => ({
    ...f,
    games: games.filter((g) => g.family === f.id).sort((a, b) =>
      a.priority - b.priority
      || Number(suitsTonight(b, setting)) - Number(suitsTonight(a, setting))
      || a.title.localeCompare(b.title, 'en') || byId(a, b)),
  })).filter((f) => f.games.length > 0);
}

export const TAGS_MAX = 4;

/** Short facts for a game card. "needs two" is never the one that gets cut: it is the useful one to someone alone. */
export function tagsFor(g: GameLike, paired: boolean): string[] {
  const tags = [TAGS.time(g.minutes[0], g.minutes[1])];
  if (g.paces.includes('async')) tags.push(TAGS.async);
  if (g.paces.includes('live')) tags.push(TAGS.live);
  if (g.paces.includes('one-phone')) tags.push(TAGS.onePhone);
  if (g.best !== 'both') tags.push(g.best === 'together' ? TAGS.together : TAGS.apart);
  if (!g.solo && !paired) return [...tags.slice(0, TAGS_MAX - 1), TAGS.needsTwo];
  if (g.solo) tags.push(TAGS.solo);
  return tags.slice(0, TAGS_MAX);
}

export type AwayOption =
  | { kind: 'bubble' | 'solo'; moduleId: ModuleId; glyph: string; label: string; hint: string }
  | { kind: 'bottle' | 'shelf' | 'story'; glyph: string; label: string; hint: string };

export interface AwayInput {
  games: readonly GameLike[];
  setting: TonightSetting;
  rand: RandLike;
  paired: boolean;
  canBank: (moduleId: ModuleId) => boolean;
  hasSlots: boolean;
  hasKeepsakes: boolean;
}

export const AWAY_MIN = 2;
export const AWAY_MAX = 4;

/** Two to four things to do while the partner is somewhere else. */
export function awayOptions(ctx: AwayInput): AwayOption[] {
  const order = dipOrder(ctx.games, ctx.setting, ctx.rand);
  const out: AwayOption[] = [];
  const bank = ctx.paired
    ? order.find((g) => g.quick !== undefined && g.paces.includes('async') && ctx.canBank(g.id))
    : undefined;
  if (bank) out.push({ kind: 'bubble', moduleId: bank.id, glyph: bank.glyph, label: CONTEXT.leaveBubble(bank.title), hint: CONTEXT.leaveBubbleHint });
  if (ctx.hasSlots) out.push({ kind: 'bottle', glyph: '🍾', label: CONTEXT.writeBottle, hint: CONTEXT.writeBottleHint });
  const solo = order.find((g) => g.solo && g.id !== bank?.id);
  if (solo) out.push({ kind: 'solo', moduleId: solo.id, glyph: solo.glyph, label: CONTEXT.soloDip(solo.title), hint: CONTEXT.soloDipHint });
  if (ctx.hasKeepsakes) out.push({ kind: 'shelf', glyph: '🪵', label: CONTEXT.wander, hint: CONTEXT.wanderHint });
  if (out.length < AWAY_MIN) out.push({ kind: 'story', glyph: '📜', label: CONTEXT.jot, hint: CONTEXT.jotHint });
  // Nothing installed and nothing made yet: the shelf still opens, and says how to fill it.
  if (out.length < AWAY_MIN) out.push({ kind: 'shelf', glyph: '🪵', label: CONTEXT.wander, hint: CONTEXT.wanderHint });
  return out.slice(0, AWAY_MAX);
}
