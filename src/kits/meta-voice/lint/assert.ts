// The last look at a finished string, on the phone that composes it (spec 3.2, 7). Dev and test only.
import { isDev } from '../env';
import { CopyError } from '../text';
import type { ShapeRule } from '../types';
import { replaceNames } from './keys';
import { lintCopy } from './lintCopy';
import { lintShape } from './lintShape';
import { RULE_HINT } from './rules';

// Placeholders are filled by now, and casing may come from the couple's own words (a list called "sea shells").
const CHECKED: readonly ShapeRule[] = ['too-long', 'stored-pov'];

/**
 * Throws a CopyError when a composed notice, feed line or toast breaks the voice. Pass both display
 * names so they are recognised. Does nothing in a production build. Never pass text a member wrote.
 */
export function assertCopy(kind: 'notice' | 'feed' | 'toast', text: string, names?: string[]): void {
  if (import.meta.env.PROD || !isDev()) return; // the first half lets the build drop the lint entirely
  const key = `${kind}.text`;
  const issues = [
    ...lintCopy({ [key]: text }, { names, nudge: kind === 'notice' }),
    ...lintShape({ [key]: replaceNames(text, names, '{name}') }).filter((issue) => CHECKED.includes(issue.rule)),
  ];
  const first = issues[0];
  if (first) throw new CopyError(`${kind} "${text}" \u203A ${first.rule} \u203A ${first.excerpt} \u203A ${RULE_HINT[first.rule]}`);
}
