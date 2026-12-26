// What the couple can change: three presets and three settings.
import type { RulePreset, RuleSpec } from '@/kits/table-core-kit';
import { PRESETS, RULES } from './content';
import { CLASSIC, type GomokuRules } from './rules';

export const PRESET_LIST: RulePreset<GomokuRules>[] = [
  { id: 'classic', kind: 'classic', rules: CLASSIC, ...PRESETS.classic },
  { id: 'quick', kind: 'quick', rules: { ...CLASSIC, size: 9 }, ...PRESETS.quick },
  { id: 'exactly-five', kind: 'twist', rules: { ...CLASSIC, exact: true }, ...PRESETS.exactlyFive },
];

export const RULE_SPECS: RuleSpec<GomokuRules>[] = [
  {
    key: 'size', kind: 'choice', label: RULES.size.label, help: RULES.size.help, default: 13,
    options: [{ value: 13, label: RULES.size.big }, { value: 9, label: RULES.size.small }],
  },
  { key: 'exact', kind: 'toggle', ...RULES.exact, default: false },
  { key: 'swap', kind: 'toggle', ...RULES.swap, default: true },
];
