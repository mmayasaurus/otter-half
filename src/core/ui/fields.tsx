// Inputs. All controlled: `value` + `onChange(value)`, all take `label`.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Check, ChevronDown, CircleAlert, Minus, Plus, X } from 'lucide-react';
import { clamp, cx, type Tone } from './internal';
import { noIcon, renderIcon, type IconLike } from './icon';
import { toOption, useSafeId, type Choice } from './controls';

/** What every labelled field shares. */
export interface FieldBase {
  /** Always required. Use `hideLabel` when the design has no room for it. */
  label: string;
  /** Keep the label for screen readers only. */
  hideLabel?: boolean;
  /** Quiet help under the field. */
  hint?: ReactNode;
  /** What is wrong and how to fix it. Replaces the hint and marks the field invalid. */
  error?: ReactNode;
  /** Adds a quiet "optional" beside the label. */
  optional?: boolean;
  disabled?: boolean;
  className?: string;
}

interface FieldShellProps extends FieldBase {
  id: string;
  count?: { value: number; max: number };
  inline?: boolean;
  /** Use a plain element instead of <label> (groups). */
  group?: boolean;
  children: ReactNode;
}

const hasText = (v: ReactNode): boolean => v !== undefined && v !== null && v !== false && v !== '';

function describedBy(id: string, hint: ReactNode, error: ReactNode, extra?: string): string | undefined {
  const ids = [extra, hasText(error) || hasText(hint) ? `${id}-msg` : undefined].filter(Boolean);
  return ids.length ? ids.join(' ') : undefined;
}

function FieldShell({ id, label, hideLabel, hint, error, optional, count, inline, group, className, children }: FieldShellProps) {
  const LabelTag = group ? 'span' : 'label';
  const showMsg = hasText(error) || hasText(hint) || count !== undefined;
  const name = (
    <LabelTag id={`${id}-label`} htmlFor={group ? undefined : id} className={hideLabel ? 'oh-sr' : 'oh-field__label'}>
      <span>{label}</span>
      {optional && <span className="oh-field__opt">optional</span>}
    </LabelTag>
  );
  const message = showMsg && (
    <div className="oh-field__msg">
      <span id={`${id}-msg`} aria-live="polite">
        {hasText(error) ? (
          <span className="oh-field__error">
            <CircleAlert strokeWidth={2.6} aria-hidden="true" />
            <span>{error}</span>
          </span>
        ) : (
          hint
        )}
      </span>
      {count && (
        <span className="oh-field__count" data-over={count.value > count.max ? 'true' : undefined} aria-hidden="true">
          {count.value}/{count.max}
        </span>
      )}
    </div>
  );
  if (inline) {
    // Label and hint share one column beside the control; the control moves below them when the row is too narrow.
    return (
      <div className={cx('oh-field', className)} data-inline="true">
        {hideLabel && !showMsg ? (
          name
        ) : (
          <div className="oh-field__text">
            {name}
            {message}
          </div>
        )}
        {children}
      </div>
    );
  }
  return (
    <div className={cx('oh-field', className)}>
      {name}
      {children}
      {message}
    </div>
  );
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === 'function') ref(value);
  else if (ref) (ref as RefObject<T | null>).current = value;
}

/* ------------------------------------------------ TextField ------------------------------------------------ */

export interface TextFieldProps
  extends FieldBase,
    Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onSubmit' | 'className' | 'size' | 'disabled'> {
  value: string;
  onChange: (value: string) => void;
  /** Enter / the keyboard's action key. */
  onSubmit?: (value: string) => void;
  /** Icon or text before the text ('$', a search icon). */
  leading?: IconLike;
  /** After the text: a unit, an IconButton. */
  trailing?: ReactNode;
  /** A ✕ to empty the field while it has text. */
  clearable?: boolean;
  /** Show '12/40'. Needs maxLength. */
  showCount?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function TextField({
  label,
  hideLabel,
  hint,
  error,
  optional,
  disabled,
  className,
  value,
  onChange,
  onSubmit,
  leading,
  trailing,
  clearable,
  showCount,
  id: idProp,
  type = 'text',
  maxLength,
  onKeyDown,
  autoFocus,
  ref,
  ...rest
}: TextFieldProps) {
  const auto = useSafeId('field');
  const id = idProp ?? auto;
  const input = useRef<HTMLInputElement | null>(null);
  const invalid = hasText(error);
  return (
    <FieldShell
      {...{ id, label, hideLabel, hint, error, optional, className }}
      count={showCount && maxLength ? { value: value.length, max: maxLength } : undefined}
    >
      <div className="oh-input" data-invalid={invalid ? 'true' : undefined} data-disabled={disabled ? 'true' : undefined}>
        {!noIcon(leading) && (
          <span className="oh-input__adorn" aria-hidden="true">
            {renderIcon(leading)}
          </span>
        )}
        <input
          {...rest}
          ref={(el) => {
            input.current = el;
            assignRef(ref, el);
          }}
          id={id}
          type={type}
          className="oh-input__control"
          value={value}
          maxLength={maxLength}
          disabled={disabled}
          autoFocus={autoFocus}
          data-autofocus={autoFocus ? 'true' : undefined}
          aria-invalid={invalid ? 'true' : undefined}
          aria-describedby={describedBy(id, hint, error, rest['aria-describedby'])}
          enterKeyHint={rest.enterKeyHint ?? (onSubmit ? 'done' : undefined)}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing || !onSubmit) return;
            event.preventDefault();
            onSubmit(event.currentTarget.value);
          }}
        />
        {clearable && value !== '' && !disabled && (
          <button
            type="button"
            className="oh-input__clear"
            aria-label={`Clear ${label}`}
            onClick={() => {
              onChange('');
              input.current?.focus();
            }}
          >
            <X strokeWidth={3} aria-hidden="true" />
          </button>
        )}
        {trailing != null && trailing !== false && <span className="oh-input__adorn">{trailing}</span>}
      </div>
    </FieldShell>
  );
}

/* ------------------------------------------------ TextArea ------------------------------------------------ */

export interface TextAreaProps
  extends FieldBase,
    Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange' | 'onSubmit' | 'className' | 'rows' | 'disabled'> {
  value: string;
  onChange: (value: string) => void;
  /** Height at rest, in lines. Default 3. */
  minRows?: number;
  /** Grows with the text up to this many lines, then scrolls. Default 10. */
  maxRows?: number;
  showCount?: boolean;
  /** Ctrl/⌘+Enter, or plain Enter with `submitOnEnter`. */
  onSubmit?: (value: string) => void;
  submitOnEnter?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}

export function TextArea({
  label,
  hideLabel,
  hint,
  error,
  optional,
  disabled,
  className,
  value,
  onChange,
  minRows = 3,
  maxRows = 10,
  showCount,
  onSubmit,
  submitOnEnter,
  id: idProp,
  maxLength,
  onKeyDown,
  autoFocus,
  ref,
  ...rest
}: TextAreaProps) {
  const auto = useSafeId('field');
  const id = idProp ?? auto;
  const area = useRef<HTMLTextAreaElement | null>(null);
  const invalid = hasText(error);

  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    const fit = () => {
      const style = getComputedStyle(el);
      const line = parseFloat(style.lineHeight) || 22;
      const pad = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
      el.style.height = 'auto';
      const wanted = el.scrollHeight;
      const max = Math.ceil(line * maxRows + pad);
      el.style.height = `${Math.min(Math.max(wanted, Math.ceil(line * minRows + pad)), max)}px`;
      el.style.overflowY = wanted > max ? 'auto' : 'hidden';
    };
    fit();
    // Width changes (rotation, a sheet settling) re-wrap the text.
    if (typeof ResizeObserver === 'undefined') return;
    let width = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [value, minRows, maxRows]);

  return (
    <FieldShell
      {...{ id, label, hideLabel, hint, error, optional, className }}
      count={showCount && maxLength ? { value: value.length, max: maxLength } : undefined}
    >
      <div className="oh-input" data-multiline="true" data-invalid={invalid ? 'true' : undefined} data-disabled={disabled ? 'true' : undefined}>
        <textarea
          {...rest}
          ref={(el) => {
            area.current = el;
            assignRef(ref, el);
          }}
          id={id}
          rows={minRows}
          className="oh-input__control"
          value={value}
          maxLength={maxLength}
          disabled={disabled}
          autoFocus={autoFocus}
          data-autofocus={autoFocus ? 'true' : undefined}
          aria-invalid={invalid ? 'true' : undefined}
          aria-describedby={describedBy(id, hint, error, rest['aria-describedby'])}
          enterKeyHint={rest.enterKeyHint ?? (submitOnEnter ? 'send' : undefined)}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing || !onSubmit) return;
            if (!(event.ctrlKey || event.metaKey || (submitOnEnter && !event.shiftKey))) return;
            event.preventDefault();
            onSubmit(event.currentTarget.value);
          }}
        />
      </div>
    </FieldShell>
  );
}

/* ------------------------------------------------ Select ------------------------------------------------ */

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SelectProps<T extends string>
  extends FieldBase,
    Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange' | 'className' | 'size' | 'multiple' | 'disabled'> {
  options: readonly (SelectOption<T> | T)[];
  /** null or '' shows the placeholder. */
  value: T | '' | null | undefined;
  onChange: (value: T) => void;
  /** Default 'Choose…'. */
  placeholder?: string;
  leading?: IconLike;
  ref?: Ref<HTMLSelectElement>;
}

/** The phone's own picker behind our field. For 2–4 short options prefer SegmentedControl. */
export function Select<T extends string>({
  label,
  hideLabel,
  hint,
  error,
  optional,
  disabled,
  className,
  options,
  value,
  onChange,
  placeholder = 'Choose…',
  leading,
  id: idProp,
  ref,
  ...rest
}: SelectProps<T>) {
  const auto = useSafeId('field');
  const id = idProp ?? auto;
  const empty = value === null || value === undefined || value === '';
  const invalid = hasText(error);
  const opts = options.map((o): SelectOption<T> => (typeof o === 'string' ? { value: o, label: o } : o));
  const hasEmptyOption = opts.some((o) => (o.value as string) === '');
  return (
    <FieldShell {...{ id, label, hideLabel, hint, error, optional, className }}>
      <div className="oh-input relative" data-invalid={invalid ? 'true' : undefined} data-disabled={disabled ? 'true' : undefined}>
        {!noIcon(leading) && (
          <span className="oh-input__adorn" aria-hidden="true">
            {renderIcon(leading)}
          </span>
        )}
        <select
          {...rest}
          ref={ref}
          id={id}
          className="oh-input__control"
          data-empty={empty ? 'true' : undefined}
          value={value ?? ''}
          disabled={disabled}
          aria-invalid={invalid ? 'true' : undefined}
          aria-describedby={describedBy(id, hint, error, rest['aria-describedby'])}
          onChange={(event) => onChange(event.target.value as T)}
        >
          {empty && !hasEmptyOption && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {opts.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="oh-input__caret" strokeWidth={2.4} aria-hidden="true" />
      </div>
    </FieldShell>
  );
}

/* ------------------------------------------------ Switch, Checkbox ------------------------------------------------ */

export interface SwitchProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  /** What it does, in one line. */
  description?: ReactNode;
  hideLabel?: boolean;
  /** Emoji, icon or avatar before the text. */
  leading?: IconLike;
  disabled?: boolean;
  id?: string;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
}

function ToggleText({ id, label, description, hideLabel }: { id: string; label: ReactNode; description?: ReactNode; hideLabel?: boolean }) {
  return (
    <span className={hideLabel ? 'oh-sr' : 'oh-toggle__text'}>
      <span id={`${id}-label`} className="oh-toggle__label">
        {label}
      </span>
      {hasText(description) && (
        <span id={`${id}-desc`} className="oh-toggle__desc">
          {description}
        </span>
      )}
    </span>
  );
}

/** A setting that takes effect at once. The whole row is the target. */
export function Switch({ label, value, onChange, description, hideLabel, leading, disabled, id: idProp, className, ref }: SwitchProps) {
  const auto = useSafeId('switch');
  const id = idProp ?? auto;
  return (
    <button
      ref={ref}
      id={id}
      type="button"
      role="switch"
      aria-checked={value}
      aria-labelledby={`${id}-label`}
      aria-describedby={hasText(description) ? `${id}-desc` : undefined}
      className={cx('oh-toggle', className)}
      data-bare={hideLabel ? 'true' : undefined}
      disabled={disabled}
      onClick={() => onChange(!value)}
    >
      {!noIcon(leading) && (
        <span className="oh-toggle__lead" aria-hidden="true">
          {renderIcon(leading)}
        </span>
      )}
      <ToggleText {...{ id, label, description, hideLabel }} />
      <span className="oh-switch" aria-hidden="true" />
    </button>
  );
}

export interface CheckboxProps extends Omit<SwitchProps, 'label' | 'leading'> {
  /** Text, or richer content (its text becomes the accessible name). */
  label: ReactNode;
  /** Some but not all of a group. */
  indeterminate?: boolean;
  /** Strike the label through while ticked (to-do items). */
  strike?: boolean;
}

export function Checkbox({ label, value, onChange, description, hideLabel, indeterminate, strike, disabled, id: idProp, className, ref }: CheckboxProps) {
  const auto = useSafeId('check');
  const id = idProp ?? auto;
  const mixed = indeterminate === true && !value;
  return (
    <button
      ref={ref}
      id={id}
      type="button"
      role="checkbox"
      aria-checked={mixed ? 'mixed' : value}
      aria-labelledby={`${id}-label`}
      aria-describedby={hasText(description) ? `${id}-desc` : undefined}
      className={cx('oh-toggle', className)}
      data-bare={hideLabel ? 'true' : undefined}
      data-strike={strike && value ? 'true' : undefined}
      disabled={disabled}
      onClick={() => onChange(!value)}
    >
      <span className="oh-check" aria-hidden="true">
        {mixed ? <Minus strokeWidth={3.6} /> : <Check strokeWidth={3.6} />}
      </span>
      <ToggleText {...{ id, label, description, hideLabel }} />
    </button>
  );
}

/* ------------------------------------------------ Slider ------------------------------------------------ */

export interface SliderProps extends FieldBase {
  value: number;
  onChange: (value: number) => void;
  /** When the finger lifts — save here instead of on every step. */
  onCommit?: (value: number) => void;
  /** Default 0. */
  min?: number;
  /** Default 100. */
  max?: number;
  /** Default 1. */
  step?: number;
  /** Show the value at the end. Default true. */
  showValue?: boolean;
  /** How the value reads: (n) => `${n} min`. */
  formatValue?: (value: number) => string;
  /** Words at the two ends: ['Calm', 'Wild']. */
  ends?: readonly [ReactNode, ReactNode];
  tone?: Tone;
  id?: string;
}

export function Slider({
  label,
  hideLabel,
  hint,
  error,
  optional,
  disabled,
  className,
  value,
  onChange,
  onCommit,
  min = 0,
  max = 100,
  step = 1,
  showValue = true,
  formatValue,
  ends,
  tone,
  id: idProp,
}: SliderProps) {
  const auto = useSafeId('slider');
  const id = idProp ?? auto;
  const input = useRef<HTMLInputElement>(null);
  const commit = useRef(onCommit);
  commit.current = onCommit;
  const safe = clamp(value, min, max);
  const fill = max > min ? ((safe - min) / (max - min)) * 100 : 0;
  const text = formatValue ? formatValue(value) : String(value);

  // The native `change` event fires once, when the thumb is let go (React's onChange is `input`).
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const onNativeChange = () => commit.current?.(Number(el.value));
    el.addEventListener('change', onNativeChange);
    return () => el.removeEventListener('change', onNativeChange);
  }, []);

  return (
    <FieldShell {...{ id, label, hideLabel, hint, error, optional, className }}>
      <div data-tone={tone}>
        <div className="oh-slider">
          <input
            ref={input}
            id={id}
            type="range"
            className="oh-slider__input"
            min={min}
            max={max}
            step={step}
            value={safe}
            disabled={disabled}
            aria-valuetext={formatValue ? text : undefined}
            aria-describedby={describedBy(id, hint, error)}
            // The thumb's centre travels between its own radii, so the fill is nudged to stay under it.
            style={{ ['--fill' as string]: `calc(${fill}% + ${((50 - fill) / 50) * 0.875}rem)` }}
            onChange={(event) => onChange(Number(event.target.value))}
          />
          {showValue && (
            <output className="oh-slider__value" htmlFor={id}>
              {text}
            </output>
          )}
        </div>
        {ends && (
          <div className="oh-slider__ends" aria-hidden="true">
            <span>{ends[0]}</span>
            <span>{ends[1]}</span>
          </div>
        )}
      </div>
    </FieldShell>
  );
}

/* ------------------------------------------------ Stepper ------------------------------------------------ */

export interface StepperProps extends FieldBase {
  value: number;
  onChange: (value: number) => void;
  /** Default 0. */
  min?: number;
  /** Default 99. */
  max?: number;
  step?: number;
  formatValue?: (value: number) => string;
  /** Label on the left, control on the right (default). `false` stacks them. */
  inline?: boolean;
}

const round = (n: number): number => Math.round(n * 1e6) / 1e6;

/** Small whole amounts. Hold a button to run. */
export function Stepper({
  label,
  hideLabel,
  hint,
  error,
  optional,
  disabled,
  className,
  value,
  onChange,
  min = 0,
  max = 99,
  step = 1,
  formatValue,
  inline = true,
}: StepperProps) {
  const id = useSafeId('stepper');
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);

  const bump = (dir: 1 | -1) => {
    const cur = latest.current.value;
    const next = round(clamp(cur + dir * step, min, max));
    if (next !== cur) latest.current.onChange(next);
  };
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const hold = (dir: 1 | -1) => {
    held.current = false;
    stop();
    const run = () => {
      held.current = true;
      bump(dir);
      timer.current = setTimeout(run, 90);
    };
    timer.current = setTimeout(run, 420);
  };
  const button = (dir: 1 | -1, off: boolean) => (
    <button
      type="button"
      className="oh-stepper__btn"
      aria-label={dir > 0 ? `More ${label}` : `Less ${label}`}
      disabled={disabled || off}
      onPointerDown={() => hold(dir)}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        if (held.current) held.current = false;
        else bump(dir);
      }}
    >
      {dir > 0 ? <Plus strokeWidth={3} aria-hidden="true" /> : <Minus strokeWidth={3} aria-hidden="true" />}
    </button>
  );
  const atMin = value <= min;
  const atMax = value >= max;
  // A disabled button never reports pointerup, so stop a held run at the ends ourselves.
  useEffect(() => {
    if (!atMin && !atMax) return;
    stop();
    held.current = false;
  }, [atMin, atMax]);

  return (
    <FieldShell {...{ id, label, hideLabel, hint, error, optional }} group inline={inline} className={className}>
      <div className="oh-stepper" role="group" aria-labelledby={`${id}-label`} aria-describedby={describedBy(id, hint, error)}>
        {button(-1, atMin)}
        <output className="oh-stepper__value" aria-live="polite">
          {formatValue ? formatValue(value) : value}
        </output>
        {button(1, atMax)}
      </div>
    </FieldShell>
  );
}

/* ------------------------------------------------ ChoiceGroup ------------------------------------------------ */

interface ChipGroupBase<T extends string | number> extends FieldBase {
  options: readonly Choice<T>[];
}
export type ChipGroupProps<T extends string | number> = ChipGroupBase<T> &
  ({ multiple?: false; value: T | null | undefined; onChange: (value: T) => void } | { multiple: true; value: readonly T[]; onChange: (value: T[]) => void });

/** Labelled chips that wrap: pick one, or several with `multiple`. For options too many or too long for a SegmentedControl. */
export function ChipGroup<T extends string | number>(props: ChipGroupProps<T>) {
  const { label, hideLabel, hint, error, optional, disabled, className, options } = props;
  const id = useSafeId('chips');
  const isOn = (v: T): boolean => (props.multiple ? props.value.includes(v) : props.value === v);
  const toggle = (v: T): void => {
    if (props.multiple) props.onChange(isOn(v) ? props.value.filter((x) => x !== v) : [...props.value, v]);
    else props.onChange(v);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!event.key.startsWith('Arrow')) return;
    const all = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
    all[(i + step + all.length) % all.length].focus();
  };
  return (
    <FieldShell {...{ id, label, hideLabel, hint, error, optional, className }} group>
      <div
        className="oh-chipgroup"
        role={props.multiple ? 'group' : 'radiogroup'}
        aria-labelledby={`${id}-label`}
        aria-describedby={describedBy(id, hint, error)}
        onKeyDown={onKeyDown}
      >
        {options.map((raw) => {
          const o = toOption<T>(raw);
          const on = isOn(o.value);
          return (
            <button
              key={String(o.value)}
              type="button"
              role={props.multiple ? 'checkbox' : 'radio'}
              aria-checked={on}
              aria-label={o.ariaLabel}
              disabled={disabled || o.disabled}
              className="oh-chip"
              data-selected={on ? 'true' : undefined}
              onClick={() => toggle(o.value)}
            >
              {on ? (
                <Check className="oh-chip__check" strokeWidth={3} aria-hidden="true" />
              ) : (
                !noIcon(o.icon) && (
                  <span className="oh-chip__icon" aria-hidden="true">
                    {renderIcon(o.icon)}
                  </span>
                )
              )}
              <span className="oh-chip__label">{o.label}</span>
            </button>
          );
        })}
      </div>
    </FieldShell>
  );
}
