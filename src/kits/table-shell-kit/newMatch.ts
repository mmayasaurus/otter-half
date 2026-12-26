// Setting up a match (spec 4.4): what the sheet starts with and what it hands to core. Pure.
import { applyPreset, defaultRules, matchPreset } from '@/kits/table-core-kit';
import type { BotLevel, HeadStart, NewMatchOptions, RulePreset, RuleSpec, Seat, TableMode } from '@/kits/table-core-kit';
import { sanitizeStake } from './route';
import type { AnyTableDef, TableLink } from './types';
import { SHELL_MODES } from './types';

/** Open matches one game may have at a time. Practice is never counted. */
export const TABLE_FULL = 6;
const FALLBACK_ORDER: readonly TableMode[] = ['partner', 'team', 'solo', 'tabletop'];

/** SHELL_MODES ∩ core's modes for this game, without the bot modes when there is no bot. */
export function offeredModes(coreModes: readonly TableMode[], hasBot: boolean, paired: boolean): { mode: TableMode; locked?: 'unpaired' }[] {
  return FALLBACK_ORDER.filter(
    (mode) => SHELL_MODES.includes(mode) && coreModes.includes(mode) && (hasBot || (mode !== 'solo' && mode !== 'team')),
  ).map((mode) => (!paired && (mode === 'partner' || mode === 'team') ? { mode, locked: 'unpaired' as const } : { mode }));
}

/** Core's rule for who sits where: seat 0 joined first, then the smaller id. Without a partner I am seat 0. */
export function seatOfMember(me: { id: string; joinedAt: number }, partner: { id: string; joinedAt: number } | null): Seat {
  if (!partner) return 0;
  const first = me.joinedAt !== partner.joinedAt ? me.joinedAt < partner.joinedAt : me.id < partner.id;
  return first ? 0 : 1;
}

export type RulesChoice = { kind: 'ours' } | { kind: 'preset'; id: string } | { kind: 'custom'; rules: unknown; name?: string };
export type FirstChoice = 'auto' | 'me' | 'other' | 'random';

export interface Draft {
  mode: TableMode;
  rules: RulesChoice;
  level: BotLevel;
  first: FirstChoice;
  stake: string;
  headStart: HeadStart | null;
}

export interface OursLike {
  saved: boolean;
  rules: unknown;
  name?: string;
}

export function defaultLevel(levels: readonly BotLevel[], last?: BotLevel): BotLevel {
  if (last && levels.includes(last)) return last;
  if (!levels.length || levels.includes('swell')) return 'swell';
  return levels[Math.floor(levels.length / 2)]!;
}

export function defaultDraft(i: {
  def: Pick<AnyTableDef, 'presets' | 'defaultPresetId' | 'bot' | 'ruleSpecs'>;
  modes: { mode: TableMode; locked?: 'unpaired' }[];
  ours: OursLike;
  link?: Partial<TableLink>;
  last?: { mode?: TableMode; level?: BotLevel };
}): Draft {
  const { def, link, last } = i;
  const open = i.modes.filter((m) => !m.locked).map((m) => m.mode);
  const mode = [link?.mode, last?.mode].find((m) => m !== undefined && open.includes(m)) ?? open[0] ?? i.modes[0]?.mode ?? 'partner';
  const preset = (id: string | undefined): RulesChoice | null => (id && def.presets.some((p) => p.id === id) ? { kind: 'preset', id } : null);
  const rules: RulesChoice =
    (link?.presetId === 'ours' && i.ours.saved ? { kind: 'ours' as const } : null) ??
    preset(link?.presetId) ??
    (i.ours.saved ? { kind: 'ours' as const } : null) ??
    preset(def.defaultPresetId) ??
    preset(def.presets.find((p) => p.kind === 'classic')?.id) ??
    { kind: 'custom', rules: defaultRules(def.ruleSpecs) };
  return {
    mode, rules, level: defaultLevel(def.bot?.levels ?? [], last?.level), first: 'auto', stake: sanitizeStake(link?.stake), headStart: null,
  };
}

/** The rules a choice stands for. */
export function rulesOf<O>(choice: RulesChoice, specs: RuleSpec<O>[], presets: RulePreset<O>[], ours: OursLike): O {
  if (choice.kind === 'ours') return ours.rules as O;
  if (choice.kind === 'custom') return choice.rules as O;
  const preset = presets.find((p) => p.id === choice.id);
  return preset ? applyPreset(specs, preset) : defaultRules(specs);
}

export function toOptions(i: {
  draft: Draft;
  def: Pick<AnyTableDef, 'presets' | 'ruleSpecs' | 'headStarts' | 'layout'>;
  ours: OursLike;
  mySeat: Seat;
  link?: Partial<TableLink>;
}): NewMatchOptions<unknown> {
  const { draft, def, ours, link } = i;
  const { mode } = draft;
  let rules = rulesOf(draft.rules, def.ruleSpecs, def.presets, ours) as Record<string, unknown>;
  const presetId = draft.rules.kind === 'preset' ? draft.rules.id : matchPreset(def.ruleSpecs, def.presets, rules);
  const rulesName = draft.rules.kind === 'ours' ? ours.name : draft.rules.kind === 'custom' ? draft.rules.name : undefined;
  const headStart = mode === 'partner' ? draft.headStart : null;
  const option = headStart && def.headStarts?.find((h) => h.id === headStart.optionId);
  if (option) rules = { ...rules, ...option.apply(rules) }; // core keeps the head start; the merge is the caller's
  const other: Seat = i.mySeat === 0 ? 1 : 0;
  const first = def.layout?.hideWhoStarts || draft.first === 'auto' ? undefined : draft.first === 'random' ? 'random' : draft.first === 'me' ? i.mySeat : other;
  const stake = mode === 'partner' || mode === 'tabletop' ? sanitizeStake(draft.stake) : '';
  const tags = link?.tags ?? {};
  return {
    mode, rules,
    ...(rulesName ? { rulesName } : {}),
    ...(presetId ? { presetId } : {}),
    ...(first !== undefined ? { first } : {}),
    ...(mode === 'team' || mode === 'solo' ? { botLevel: draft.level } : {}),
    ...(option && headStart ? { headStart } : {}),
    ...(stake ? { stake } : {}),
    ...(link?.seriesId ? { seriesId: link.seriesId } : {}),
    ...(Object.keys(tags).length ? { tags } : {}),
  };
}

export type LastChoices = Record<string, { mode?: TableMode; level?: BotLevel }>;
export const LAST = 'table-shell-kit.last';
/** One object, so an unset setting keeps its identity. */
export const NO_CHOICES: LastChoices = {};

/** The remembered choices with this match added; the level only for modes that have one. */
export function rememberChoice(all: LastChoices, game: string, o: Pick<NewMatchOptions<unknown>, 'mode' | 'botLevel'>): LastChoices {
  return { ...all, [game]: { ...all[game], mode: o.mode, ...(o.botLevel ? { level: o.botLevel } : {}) } };
}
