// Our Rules (spec 4.16), the pure part: defaults, repair, presets and the chips for a match header.
import type { RulePreset, RuleSpec } from './types';

export const RULES_NAME_MAX = 24;

/** The classic rules: every spec's default. */
export function defaultRules<O>(specs: RuleSpec<O>[]): O {
  const out: Record<string, unknown> = {};
  for (const spec of specs) out[spec.key] = spec.default;
  return out as O;
}

function isValid<O>(spec: RuleSpec<O>, value: unknown): boolean {
  return spec.kind === 'toggle' ? typeof value === 'boolean' : spec.options.some((o) => o.value === value);
}

/** Keeps known keys with allowed values; everything else becomes the default. */
export function normalizeRules<O>(specs: RuleSpec<O>[], raw: unknown): O {
  const source = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const spec of specs) out[spec.key] = isValid(spec, source[spec.key]) ? source[spec.key] : spec.default;
  return out as O;
}

/** The defaults with a preset's rules on top. */
export function applyPreset<O>(specs: RuleSpec<O>[], preset: RulePreset<O>): O {
  return normalizeRules(specs, { ...defaultRules(specs), ...preset.rules });
}

/** The id of the preset these rules equal, if any (the first one in list order). */
export function matchPreset<O>(specs: RuleSpec<O>[], presets: RulePreset<O>[], rules: O): string | undefined {
  const mine = normalizeRules(specs, rules) as Record<string, unknown>;
  return presets.find((preset) => {
    const theirs = applyPreset(specs, preset) as Record<string, unknown>;
    return specs.every((spec) => theirs[spec.key] === mine[spec.key]);
  })?.id;
}

/** Labels of the choices that differ from the defaults, in spec order. */
export function ruleChips<O>(specs: RuleSpec<O>[], rules: O): string[] {
  const values = rules as Record<string, unknown>;
  const chips: string[] = [];
  for (const spec of specs) {
    const value = values[spec.key];
    if (value === spec.default || !isValid(spec, value)) continue;
    if (spec.kind === 'toggle') chips.push(spec.label);
    else chips.push(`${spec.label}: ${spec.options.find((o) => o.value === value)!.label}`);
  }
  return chips;
}
