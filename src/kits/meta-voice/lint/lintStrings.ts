// Both lints over one module's strings, with its written exceptions applied (spec 4.15, "Allow entries").
import type { CopyAllow, CopyIssue, LintOpts, ShapeIssue } from '../types';
import { isNudgeKey } from './keys';
import { lintCopy } from './lintCopy';
import { lintShape } from './lintShape';
import { HARD_RULES, RULE_HINT } from './rules';

const MIN_REASON = 10;

/** The exception for a key: its own entry, else the longest group entry, such as `got.*`. */
function allowFor(allow: CopyAllow, key: string): string | undefined {
  if (Object.hasOwn(allow, key)) return key;
  return Object.keys(allow)
    .filter((name) => name.endsWith('.*') && key.startsWith(name.slice(0, -1)))
    .sort((a, b) => b.length - a.length)[0];
}

/**
 * Lints a `STRINGS` record and returns one printable line per problem: `key › rule › excerpt › hint`.
 * An empty list means it is clean. An exception may cover a whole group (`'got.*'`). A `COPY_ALLOW` entry that is unused, has no reason, or waives a hard
 * rule on a notification is a problem too.
 */
export function lintStrings(strings: Readonly<Record<string, string>>, allow: CopyAllow = {}, opts?: LintOpts): string[] {
  const problems: string[] = [];
  const flat: Record<string, string> = {};
  for (const [key, value] of Object.entries(strings as Record<string, unknown>)) {
    if (typeof value === 'string') flat[key] = value;
    else problems.push(`${key} \u203A not a string \u203A STRINGS is a flat record of strings`);
  }

  const used = new Set<string>();
  const issues: (CopyIssue | ShapeIssue)[] = [...lintCopy(flat, opts), ...lintShape(flat)];
  for (const issue of issues) {
    const name = allowFor(allow, issue.key);
    const waivable = !(HARD_RULES.includes(issue.rule) && (opts?.nudge === true || isNudgeKey(issue.key)));
    if (name !== undefined && allow[name]!.rules.includes(issue.rule)) {
      used.add(`${name} ${issue.rule}`);
      if (waivable) continue;
    }
    const detail = 'detail' in issue && issue.detail ? ` (${issue.detail})` : '';
    problems.push(`${issue.key} \u203A ${issue.rule} \u203A ${issue.excerpt}${detail} \u203A ${RULE_HINT[issue.rule]}`);
  }

  for (const [key, entry] of Object.entries(allow)) {
    if (entry.why.trim().length < MIN_REASON) problems.push(`${key} \u203A COPY_ALLOW \u203A say why, in ${MIN_REASON} characters or more`);
    for (const rule of entry.rules) {
      if (HARD_RULES.includes(rule) && isNudgeKey(key)) {
        problems.push(`${key} \u203A COPY_ALLOW \u203A "${rule}" can never be waived in a notification`);
      } else if (!used.has(`${key} ${rule}`)) {
        problems.push(`${key} \u203A COPY_ALLOW \u203A "${rule}" no longer matches anything; remove it`);
      }
    }
  }
  return problems;
}
