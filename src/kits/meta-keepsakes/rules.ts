// The rules a definition must pass (spec 4.1). Pure; used by the registry, by the kit's own tests and by every
// module's five-line test through checkKeepsakes().
import { lintCopy } from '@/core/copy';
import {
  CAP_WEEKS, CATALOG_COUNT, HIDDEN_SHARE, KIT, OWN_COUNT, RAFT_SHARE, REFERENCE_PACE,
} from './config';
import { isMirror } from './evaluate';
import { STAT_NAME, STAT_NAME_MAX } from './stats';
import type { KeepsakesManifest, KeystoneDef, NumberDef, RuleIssue, SetDef } from './types';

const ID = /^[a-z0-9-]+\.[a-z0-9-]+$/;
const MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december';
const TIMED_NAME = new RegExp(
  `(^|[^a-z])(${MONTHS}|spring|summer|autumn|winter|daily|weekly|today|week)([^a-z]|$)|(^|\\D)(19|20)\\d\\d(\\D|$)`,
  'i',
);
/** Anything that sounds as if it could be missed. */
const TIMED_COPY = /\b(before|until|by the end|this week|this month|limited|only today|expires?|last chance|deadline)\b/i;
const LONG_RUN = /streak|in a row|consecutive|back.to.back|every day|daily/i;
const VERSUS_NAME = /(^|\.)(wins?|won|victor|beat|defeat)/i;
const VERSUS_COPY = /\b(beat|defeat|outscore|out-?play|crush|more than)\b.{0,24}\b(partner|them|each other)\b/i;
const CORE_FIELDS = new Set(['plays', 'wins', 'best', 'vs.played', 'vs.eachWon', 'vs.draws']);

const len = (text: string): number => Array.from(text).length;
const camelSplit = (name: string): string => name.replace(/([a-z])([A-Z])/g, '$1-$2');

function copyProblems(text: string): string[] {
  return lintCopy({ text }).map((issue) => `${issue.rule}: ${issue.excerpt}`);
}

function sink(id: string): { issues: RuleIssue[]; bad: (rule: string, message: string, level?: 'error' | 'warn') => void } {
  const issues: RuleIssue[] = [];
  return { issues, bad: (rule, message, level = 'error') => void issues.push({ rule, id, message, level }) };
}

function lengthRule(
  bad: (rule: string, message: string) => void, rule: string, label: string, text: string | undefined, min: number, max: number,
): void {
  if (text === undefined) return;
  if (len(text) < min || len(text) > max) bad(rule, `${label} must be ${min} to ${max} characters, it has ${len(text)}`);
  for (const problem of copyProblems(text)) bad(rule, `${label} fails the copy lint (${problem})`);
}

/** Stat names a source reads. */
export function statsOf(def: KeystoneDef): string[] {
  return isMirror(def.source) ? [...def.source.mirror] : [def.source.stat];
}

export function validateKeystone(def: KeystoneDef): RuleIssue[] {
  const { issues, bad } = sink(def.id);
  const tiers: readonly number[] = def.tiers;
  const mirror = isMirror(def.source);
  const names = statsOf(def);
  const combine = isMirror(def.source) ? undefined : def.source.combine;
  const words = `${def.title} ${def.blurb}`;

  if (!ID.test(def.id) || !def.id.startsWith(`${def.moduleId}.`) || def.id.length > 48) {
    bad('K1', `id must look like "${def.moduleId}.some-slug" and have at most 48 characters`);
  }
  lengthRule(bad, 'K2', 'title', def.title, 3, 28);
  lengthRule(bad, 'K2', 'blurb', def.blurb, 10, 90);

  const count = tiers.length;
  if (count < 1 || count > 3 || tiers.some((t) => !Number.isInteger(t) || t < 1)) {
    bad('K3', 'tiers must be one to three positive whole numbers');
  } else if (!mirror && tiers.some((t, i) => i > 0 && t <= tiers[i - 1]!)) {
    bad('K3', 'tiers must rise');
  }

  if (!(def.pace > 0)) bad('K4', 'pace must be above 0');
  else {
    tiers.forEach((t, i) => {
      const units = mirror && i === 2 ? 2 * t : t;
      const cap = Math.ceil(def.pace * (CAP_WEEKS[i] ?? 0));
      if (units > cap) bad('K4', `tier ${i + 1} asks for ${units}; a typical couple reaches ${cap} in ${CAP_WEEKS[i]} weeks`);
    });
    for (const name of names) {
      const reference = REFERENCE_PACE[name];
      if (reference === undefined) continue;
      const limit = def.scope === 'member' || combine === 'each' ? reference / 2 : reference;
      if (def.pace > limit) bad('K4', `pace ${def.pace} is above the reference ${limit} a week for ${name}`);
    }
  }

  if (def.hidden && (count !== 1 || tiers[0]! > 3)) bad('K5', 'a hidden Keystone has one tier with a threshold of at most 3');

  if (names.some((name) => TIMED_NAME.test(camelSplit(name)))) bad('K6', 'the stat name is tied to a date, a season or a schedule');
  if (TIMED_COPY.test(words)) bad('K6', 'the words sound time-limited');

  const longest = Math.max(...tiers);
  if ((names.some((name) => LONG_RUN.test(name)) || LONG_RUN.test(def.blurb)) && longest > 7) {
    bad('K7', 'a run may ask for at most 7');
  }

  if (names.some((name) => VERSUS_NAME.test(name))) {
    const symmetric = def.scope === 'raft' && (combine === 'each' || names.every((name) => name.endsWith('.core.vs.eachWon')));
    if (!symmetric) bad('K8', "wins count only as a Raft Keystone with combine 'each'");
  }
  if (VERSUS_COPY.test(words)) bad('K8', 'the words set one partner against the other');

  if (mirror) {
    const [t1 = 0, t2 = 0, t3 = 0] = tiers;
    if (def.scope !== 'raft') bad('K9', 'a mirror Keystone belongs to the Raft');
    if (count !== 3 || !(t1 < t2) || t3 < 1 || 2 * t3 < t2) bad('K9', 'a mirror needs three tiers with t1 < t2 and 2 * t3 >= t2');
    if (names[0] === names[1]) bad('K9', 'the two roles need two different stats');
    if (!def.roles || def.roles.length !== 2 || def.roles.some((role) => !role.trim())) bad('K9', 'a mirror needs two role labels');
  }

  if (def.needsBoth !== undefined && def.scope !== 'raft') bad('K10', 'needsBoth is for Raft Keystones');
  if (combine !== undefined && def.scope !== 'raft') bad('K11', 'combine is for Raft Keystones');

  for (const name of names) {
    const at = name.indexOf('.core.');
    if (at >= 0) {
      const field = name.slice(at + 6);
      if (!CORE_FIELDS.has(field)) bad('K12', `"${field}" is not part of the platform record`);
      else if (field.startsWith('vs.') && def.scope !== 'raft') bad('K12', `"${field}" needs Raft scope`);
    }
    if (!STAT_NAME.test(name) || name.length > STAT_NAME_MAX) bad('K13', `"${name}" is not a stat name`);
  }
  if (def.link !== undefined && !def.link.startsWith('/')) bad('K13', 'link must start with "/"');
  return issues;
}

export function validateSet(def: SetDef): RuleIssue[] {
  const { issues, bad } = sink(def.id);
  if (!ID.test(def.id) || !def.id.startsWith(`${def.moduleId}.`)) bad('S1', `id must look like "${def.moduleId}.some-slug"`);
  if (def.items.length < 6 || def.items.length > 8) bad('S1', `a set has 6 to 8 items, this one has ${def.items.length}`);
  const seen = new Set<string>();
  for (const item of def.items) {
    if (!item.id.startsWith(`${def.id}.`) || item.id.length > 60 || !/^[a-z0-9.-]+$/.test(item.id)) {
      bad('S1', `item "${item.id}" must start with "${def.id}." and have at most 60 characters`);
    }
    if (seen.has(item.id)) bad('S1', `item "${item.id}" appears twice`);
    seen.add(item.id);
  }

  const halves = def.items.filter((item) => item.half !== undefined);
  if (halves.length > 0) {
    if (halves.length !== def.items.length) bad('S2', 'a set is all whole items or all halves');
    if (def.items.length % 2 !== 0) bad('S2', 'a halves set has 6 or 8 items');
    const pairs = new Map<string, typeof halves>();
    for (const item of halves) {
      if (!item.pair) bad('S2', `half "${item.id}" needs a pair`);
      else pairs.set(item.pair, [...(pairs.get(item.pair) ?? []), item]);
    }
    for (const [pair, both] of pairs) {
      const [a, b] = both;
      const ok = both.length === 2 && a && b && a.half !== b.half && a.name === b.name && a.icon === b.icon;
      if (!ok) bad('S2', `pair "${pair}" needs one left and one right half with the same name and icon`);
    }
  }

  lengthRule(bad, 'S3', 'title', def.title, 3, 28);
  lengthRule(bad, 'S3', 'blurb', def.blurb, 1, 90);
  lengthRule(bad, 'S3', 'hint', def.hint, 1, 90);
  if (def.hint !== undefined && TIMED_COPY.test(def.hint)) bad('S3', 'the hint sounds time-limited');
  for (const item of def.items) {
    lengthRule(bad, 'S3', `name of ${item.id}`, item.name, 3, 28);
    lengthRule(bad, 'S3', `note of ${item.id}`, item.note, 1, 90);
  }
  if (def.items.filter((item) => item.rarity === 'rare').length > 2) bad('S4', 'at most two rare items in a set');
  if (def.rewardRef !== undefined && (def.rewardRef.length > 80 || !def.rewardLabel?.trim())) {
    bad('S5', 'rewardRef has at most 80 characters and comes with a rewardLabel');
  }
  return issues;
}

export function validateNumber(def: NumberDef): RuleIssue[] {
  const { issues, bad } = sink(def.id);
  if (!def.id.startsWith(`${def.moduleId}.`)) bad('C6', `id must start with "${def.moduleId}."`);
  lengthRule(bad, 'C6', 'label', def.label, 2, 40);
  if (/\{(me|partner|name|a|b)\}/i.test(def.label)) bad('C6', 'a number belongs to the Raft, never to one member');
  if ('stat' in def.source && !STAT_NAME.test(def.source.stat)) bad('C6', `"${def.source.stat}" is not a stat name`);
  return issues;
}

const sourceKey = (def: KeystoneDef): string => JSON.stringify([def.scope, def.source, def.tiers]);

/** Rules over everything that is defined, in the app or in a test. */
export function validateCatalog(all: KeepsakesManifest[]): RuleIssue[] {
  const { issues, bad } = sink('catalog');
  const keystones = all.flatMap((m) => m.keystones ?? []);
  const sets = all.flatMap((m) => m.sets ?? []);
  const numbers = all.flatMap((m) => m.numbers ?? []);
  const own = keystones.filter((def) => def.moduleId === KIT);
  const total = keystones.length;
  const raft = keystones.filter((def) => def.scope === 'raft');

  if (total > 0) {
    const share = raft.length / total;
    if (share < RAFT_SHARE[0] || share > RAFT_SHARE[1]) {
      // While modules are still arriving one of them can tip the balance; it counts from the launch size up.
      const level = total < CATALOG_COUNT[0] && total !== own.length ? 'warn' : 'error';
      bad('C1', `${Math.round(share * 100)}% of Keystones belong to the Raft; keep it between 60% and 80%`, level);
    }
    const hidden = keystones.filter((def) => def.hidden).length;
    if (hidden > Math.floor(HIDDEN_SHARE * total)) bad('C2', `${hidden} hidden Keystones out of ${total} is more than one in ten`);
  }
  if (own.length > 0 && (own.length < OWN_COUNT[0] || own.length > OWN_COUNT[1])) {
    bad('C3', `the kit's own catalog has ${own.length} Keystones; keep ${OWN_COUNT[0]} to ${OWN_COUNT[1]}`);
  }
  if (total < CATALOG_COUNT[0] || total > CATALOG_COUNT[1]) {
    bad('C3', `${total} Keystones in all; ${CATALOG_COUNT[0]} to ${CATALOG_COUNT[1]} is the aim`, 'warn');
  }

  const ids = new Set<string>();
  for (const id of [...keystones, ...sets, ...numbers].map((def) => def.id)) {
    if (ids.has(id)) bad('C4', `"${id}" is defined twice`);
    ids.add(id);
  }
  const sources = new Map<string, string>();
  for (const def of keystones) {
    const key = sourceKey(def);
    const other = sources.get(key);
    if (other !== undefined) bad('C4', `"${def.id}" is the same Keystone as "${other}"`);
    sources.set(key, def.id);
  }

  const items = sets.flatMap((set) => set.items);
  const supply: Record<string, number> = {
    'meta.items-found': items.length,
    'meta.sets-complete': sets.length,
    'meta.pairs-joined': new Set(items.filter((i) => i.pair).map((i) => `${i.id.split('.').slice(0, 2).join('.')}|${i.pair}`)).size,
    'meta.raft-tiers': raft.reduce((n, def) => n + def.tiers.length, 0) / 2,
  };
  for (const def of own) {
    if (isMirror(def.source)) continue;
    const exists = supply[def.source.stat];
    const top = Math.max(...def.tiers);
    if (exists !== undefined && top > exists) bad('C5', `"${def.id}" asks for ${top}, only ${exists} can be had`);
  }
  for (const def of numbers) issues.push(...validateNumber(def));
  return issues;
}

/** Everything one module can check about its own file. */
export function checkKeepsakes(m: KeepsakesManifest): RuleIssue[] {
  const keystones = m.keystones ?? [];
  const { issues, bad } = sink('manifest');
  const all = [
    ...keystones.flatMap(validateKeystone),
    ...(m.sets ?? []).flatMap(validateSet),
    ...(m.numbers ?? []).flatMap(validateNumber),
  ];
  if (keystones.length > 0) {
    const raft = keystones.filter((def) => def.scope === 'raft').length;
    if (raft / keystones.length < 0.5) bad('C1', 'fewer than half of these Keystones belong to the Raft', 'warn');
    const hidden = keystones.filter((def) => def.hidden).length;
    const allowed = Math.max(keystones.length >= 8 ? 1 : 0, Math.floor(keystones.length / 10));
    if (hidden > allowed) bad('C2', `${hidden} hidden Keystones out of ${keystones.length} is more than one in ten`, 'warn');
  }
  return [...all, ...issues];
}
