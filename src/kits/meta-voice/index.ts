// Public entry of the Otter Voice. Feature code imports it as `@/core/copy`.
// GUIDE.md is how to write; README.md is how to call.
export type {
  CopyAllow, CopyIssue, CopyRule, DayKey, DayPart, GlossaryEntry, LineKey, LintOpts, Names, SayOpts,
  ShapeIssue, ShapeRule, StringsFn, TermId, Tone, Vars,
} from './types';

// names
export { namesFrom, useNames } from './names';
export { possessive, shortName } from './text';

// text
export { cap, clip, CopyError, fill, joinList, num, pick, plural, pluralWord } from './text';

// lines
export { defineStrings, say } from './say';

// dates and time (never a countdown)
export { dateLabel, timeLabel, timeOfDay, whenLabel } from './dates';

// tone and the "Plain words" preference
export { PLAIN_WORDS_PREF, ToneScope, usePlainWords, useSay, useTerm, useTone } from './tone';

// constants
export { LABEL, LIMITS, SEALED } from './labels';
export { GLOSSARY, TERM } from './glossary';

// lint
export { assertCopy } from './lint/assert';
export { lintCopy } from './lint/lintCopy';
export { lintShape } from './lint/lintShape';
export { lintStrings } from './lint/lintStrings';
export { RULE_HINT } from './lint/rules';
