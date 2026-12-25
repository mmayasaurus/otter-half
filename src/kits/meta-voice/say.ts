// The shared line bank and the per-module string table (spec 4.14). Pure apart from reading the
// device's own day (default seed) and the "Plain words" preference.
import { getPref } from '@/core/prefs';
import { deviceDay } from './dates';
import { isDev } from './env';
import { BANK } from './lines';
import { CopyError, fill, hasVar, pick } from './text';
import type { Entry, Family, LineKey, SayOpts, StringsFn, Vars } from './types';

/** Device preference, boolean, default false: prefer a line's plain family. */
export const PLAIN_WORDS_PREF = 'voice.plainWords';

const NAMES_PARTNER = /\{[Pp]artner\}/;
const namesPartner = (family: Family): boolean =>
  typeof family === 'string' ? NAMES_PARTNER.test(family) : family.some((line) => NAMES_PARTNER.test(line));

const has = (record: object, key: string): boolean => Object.hasOwn(record, key);

/**
 * Solo when the line needs a partner and none was given, or when the caller says there is none
 * (`partner: null`, as useSay does): "Things you two do" is wrong for one even without a name in it.
 */
const isSolo = (text: Family, vars: Vars | undefined): boolean =>
  !hasVar(vars, 'partner') && (namesPartner(text) || (vars !== undefined && has(vars, 'partner')));

function choose(family: Family, name: string, opts: SayOpts | undefined): string {
  return typeof family === 'string' ? family : pick(family, opts?.seed ?? `${name}|${deviceDay()}`);
}

function unknown(what: string): string {
  if (isDev()) throw new CopyError(what);
  return '';
}

/**
 * One line from the shared bank. Picks the plain family on calm and plain screens (or with "Plain
 * words" on), the solo family when there is no partner to name, then a stable variant.
 */
export function say(key: LineKey, vars?: Vars, opts?: SayOpts): string {
  if (!has(BANK, key)) return unknown(`no line "${key}" in the bank`);
  const entry: Entry = BANK[key];
  let family: Family;
  if (typeof entry === 'string' || !('text' in entry)) {
    family = entry;
  } else {
    const plain = opts?.tone === 'calm' || opts?.tone === 'plain' || getPref(PLAIN_WORDS_PREF, false);
    if (plain && entry.calm !== undefined) family = entry.calm;
    else if (entry.solo !== undefined && isSolo(entry.text, vars)) family = entry.solo;
    else family = entry.text;
  }
  return fill(choose(family, key, opts), vars);
}

/**
 * Turns a module's flat `STRINGS` record into its `t`. `t(key)` uses the `.solo` sibling when the line
 * names a partner and there is none; `t.any(prefix)` picks a stable variant of prefix.1 … prefix.N.
 */
export function defineStrings<K extends string>(strings: Readonly<Record<K, string>>): StringsFn<K> {
  const table: Readonly<Record<string, string>> = strings;

  const group = (prefix: string): string[] => {
    const lines: string[] = [];
    for (let i = 1; has(table, `${prefix}.${i}`); i++) lines.push(table[`${prefix}.${i}`]!);
    return lines;
  };

  /** The no-partner lines for a prefix: prefix.solo.1 …, else prefix.solo, else nothing. */
  const soloGroup = (prefix: string): string[] => {
    const lines = group(`${prefix}.solo`);
    if (lines.length > 0) return lines;
    return has(table, `${prefix}.solo`) ? [table[`${prefix}.solo`]!] : [];
  };

  const exact = (key: K, vars?: Vars, opts?: SayOpts): string => {
    if (!has(table, key)) return unknown(`no string "${key}"`);
    const text = table[key]!;
    if (namesPartner(text) && !hasVar(vars, 'partner')) {
      const own = soloGroup(key);
      // A variant such as 'win.2' may share the group's solo line, 'win.solo'.
      const solo = own.length > 0 ? own : soloGroup(key.replace(/\.\d+$/, ''));
      if (solo.length > 0) return fill(choose(solo, key, opts), vars);
    }
    return fill(text, vars);
  };

  const any = (prefix: string, vars?: Vars, opts?: SayOpts): string => {
    let lines = group(prefix);
    if (namesPartner(lines) && !hasVar(vars, 'partner')) {
      const solo = soloGroup(prefix);
      if (solo.length > 0) lines = solo;
    }
    if (lines.length === 0) return unknown(`no variants "${prefix}.1", "${prefix}.2" …`);
    return fill(choose(lines, prefix, opts), vars);
  };

  return Object.assign(exact, { any });
}
