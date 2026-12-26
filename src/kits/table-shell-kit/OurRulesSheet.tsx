// The couple's house rules (spec 4.13): save them, pick them for one game, or read those of a running match.
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { day } from '@/core/services';
import { Badge, Button, Checkbox, Chip, SegmentedControl, Select, Switch, TextField } from '@/core/ui';
import { RULE_NAME_IDEAS, applyPreset, canonicalJson, defaultRules, matchPreset } from '@/kits/table-core-kit';
import type { RulePreset, RuleSpec } from '@/kits/table-core-kit';
import { hash } from './copy';
import { SheetOrInline } from './small/SheetOrInline';

const NAME_MAX = 24;

export interface OurRulesSheetProps<O> {
  specs: RuleSpec<O>[];
  presets: RulePreset<O>[];
  value: O;
  onChange(r: O, name?: string): void;
  open?: boolean;
  onClose?(): void;
  name?: string;
  mode?: 'save' | 'pick' | 'view';
  /** Who may have changed the saved rules underneath an open sheet. */
  partnerName?: string;
  /** A quiet line under the presets: "Robin saved these yesterday". */
  savedLine?: string;
  /** Read-only: what else was agreed for this match (its stake). */
  children?: ReactNode;
}

export function OurRulesSheet<O>(p: OurRulesSheetProps<O>): ReactElement {
  const mode = p.mode ?? 'save';
  const title = mode === 'view' ? 'Rules for this game' : 'Our Rules';
  // a fresh form each time the sheet opens: the sheet unmounts its content when closed
  const [visit, setVisit] = useState(0);
  const was = useRef(p.open);
  useEffect(() => {
    if (p.open && !was.current) setVisit((v) => v + 1);
    was.current = p.open;
  }, [p.open]);
  return <Form key={visit} {...p} mode={mode} title={title} />;
}

function Form<O>({ specs, presets, value, onChange, open, onClose, name = '', mode, title, partnerName, savedLine, children }: OurRulesSheetProps<O> & { mode: 'save' | 'pick' | 'view'; title: string }): ReactElement {
  const [draft, setDraft] = useState<O>(value);
  const [label, setLabel] = useState(name);
  const [also, setAlso] = useState(false);
  const [base, setBase] = useState(value);
  const readOnly = mode === 'view';
  const shown = (readOnly ? value : draft) as Record<string, string | number | boolean>;
  const changedUnderneath = mode === 'save' && canonicalJson(base) !== canonicalJson(value) && canonicalJson(draft) !== canonicalJson(value);
  const preset = matchPreset(specs, presets, draft);
  const set = (key: string, v: string | number | boolean): void => setDraft((d) => ({ ...d, [key]: v }));
  const named = label.trim().slice(0, NAME_MAX);

  const submit = (): void => {
    if (mode === 'pick' && !also) onChange(draft);
    else onChange(draft, named || name);
    onClose?.();
  };
  const footer = readOnly ? undefined : (
    <Button block onClick={submit}>{mode === 'pick' ? 'Use for this game' : 'Save as Our Rules'}</Button>
  );

  return (
    <SheetOrInline open={open} onClose={onClose} title={title} footer={footer}>
      {readOnly ? (
        <p className="text-ink-2">Set when this game began.</p>
      ) : (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Start from">
          {presets.map((x) => (
            <Chip key={x.id} selected={preset === x.id} onClick={() => setDraft(applyPreset(specs, x))}>{x.title}</Chip>
          ))}
        </div>
      )}
      {readOnly && children}
      {savedLine && !changedUnderneath && <p className="text-sm text-ink-2" data-saved-by>{savedLine}</p>}
      {changedUnderneath && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-control bg-warn-soft px-3 py-2 text-sm">
          <span>{partnerName ?? 'Your other half'} just changed these.</span>
          <Button
            size="sm" variant="secondary"
            onClick={() => {
              setDraft(value);
              setBase(value);
              setLabel(name);
            }}
          >
            Load theirs
          </Button>
        </div>
      )}
      <ul className="flex flex-col divide-y divide-line">
        {specs.map((spec) => {
          const v = shown[spec.key];
          const ours = v !== spec.default && <Badge tone="accent">ours</Badge>;
          if (readOnly) {
            const text = spec.kind === 'toggle' ? (v ? 'On' : 'Off') : (spec.options.find((o) => o.value === v)?.label ?? String(v));
            return (
              <li key={spec.key} className="flex items-start justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="font-semibold">{spec.label}</span>
                  <span className="block text-sm text-ink-2">{spec.help}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2 font-semibold">{ours}{text}</span>
              </li>
            );
          }
          if (spec.kind === 'toggle') {
            return (
              <li key={spec.key} className="flex items-center gap-2 py-3">
                <Switch className="flex-1" label={spec.label} description={spec.help} value={v === true} onChange={(on) => set(spec.key, on)} />
                {ours}
              </li>
            );
          }
          // form controls speak in strings; the rules may hold numbers
          const options = spec.options.map((o) => ({ value: String(o.value), label: o.label }));
          const choose = (text: string): void => {
            const found = spec.options.find((o) => String(o.value) === text);
            if (found) set(spec.key, found.value);
          };
          return (
            <li key={spec.key} className="flex flex-col gap-2 py-3">
              <span className="flex items-center justify-between gap-2"><span className="font-semibold">{spec.label}</span>{ours}</span>
              <span className="text-sm text-ink-2">{spec.help}</span>
              {options.length <= 4
                ? <SegmentedControl label={spec.label} options={options} value={String(v)} onChange={choose} />
                : <Select label={spec.label} hideLabel options={options} value={String(v)} onChange={choose} />}
            </li>
          );
        })}
      </ul>
      {!readOnly && (
        <>
          {mode === 'pick' && <Checkbox label="Also save as Our Rules" value={also} onChange={setAlso} />}
          {(mode === 'save' || also) && (
            <TextField
              label="Name your rules" optional maxLength={NAME_MAX} value={label} onChange={setLabel}
              placeholder={RULE_NAME_IDEAS[hash(day.today()) % RULE_NAME_IDEAS.length]}
            />
          )}
          <Button variant="ghost" className="-ml-3 self-start px-3" onClick={() => setDraft(defaultRules(specs))}>Reset to classic</Button>
        </>
      )}
    </SheetOrInline>
  );
}
