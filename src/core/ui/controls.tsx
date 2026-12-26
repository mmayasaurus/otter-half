// Actions and choices: Button, IconButton, Fab, Chip, SegmentedControl, Tabs.
import { useContext, useId, useLayoutEffect, useRef, type ButtonHTMLAttributes, type KeyboardEvent, type MouseEventHandler, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import { canUseDOM, cx, type Tone } from './internal';
import { noIcon, renderIcon, type IconLike } from './icon';
import { FloatLayerContext } from './layout';
import { Badge, Spinner } from './feedback';

/* ---------------------------------------------------------------------------------------------------------
   Button
   --------------------------------------------------------------------------------------------------------- */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
export type ControlSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 'primary' (default) the one main action · 'secondary' the alternative · 'ghost' quiet · 'accent' a moment · 'danger' destructive. */
  variant?: ButtonVariant;
  /** 'sm' 36 px · 'md' 48 px (default) · 'lg' 56 px. Small ones still have a 44 px touch area. */
  size?: ControlSize;
  /** Full width. */
  block?: boolean;
  /** Shows a loader, keeps the width and ignores taps. */
  loading?: boolean;
  /** Before the label: a Lucide icon, an element or an emoji. */
  icon?: IconLike;
  /** After the label. */
  iconRight?: IconLike;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = 'primary',
  size = 'md',
  block,
  loading,
  icon,
  iconRight,
  type = 'button',
  className,
  children,
  onClick,
  ref,
  ...rest
}: ButtonProps) {
  return (
    <button
      ref={ref}
      type={loading ? 'button' : type}
      className={cx('oh-btn', className)}
      data-variant={variant}
      data-size={size}
      data-block={block ? 'true' : undefined}
      aria-busy={loading ? 'true' : undefined}
      aria-disabled={loading ? 'true' : undefined}
      onClick={loading ? undefined : onClick}
      {...rest}
    >
      <span className="oh-btn__content">
        {!noIcon(icon) && (
          <span className="oh-btn__icon" aria-hidden="true">
            {renderIcon(icon)}
          </span>
        )}
        {children}
        {!noIcon(iconRight) && (
          <span className="oh-btn__icon" aria-hidden="true">
            {renderIcon(iconRight)}
          </span>
        )}
      </span>
      {loading && (
        <span className="oh-btn__busy">
          <Spinner inherit size={22} label="Working" />
        </span>
      )}
    </button>
  );
}

/* ---------------------------------------------------------------------------------------------------------
   IconButton
   --------------------------------------------------------------------------------------------------------- */

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  /** Required: what the button does, for screen readers and tests. */
  label: string;
  /** A Lucide icon, an element or an emoji. `children` works too. */
  icon?: IconLike;
  /** 'plain' (default) · 'soft' neutral fill · 'tone' tinted with the surrounding tone · 'solid' primary. */
  variant?: 'plain' | 'soft' | 'tone' | 'solid';
  /** 'sm' 36 px · 'md' 44 px (default) · 'lg' 52 px. */
  size?: ControlSize;
  /** A number (0 hides it, 99+ caps it) or `true` for a dot. */
  badge?: number | boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function IconButton({ label, icon, variant = 'plain', size = 'md', badge, type = 'button', className, children, ref, ...rest }: IconButtonProps) {
  const count = typeof badge === 'number' ? badge : 0;
  const name = count > 0 ? `${label}, ${count} new` : badge === true ? `${label}, new` : label;
  return (
    <button ref={ref} type={type} className={cx('oh-iconbtn', className)} data-variant={variant} data-size={size} aria-label={name} {...rest}>
      {noIcon(icon) ? children : renderIcon(icon)}
      {(count > 0 || badge === true) && (
        <span className="oh-iconbtn__badge" data-dot={badge === true ? 'true' : undefined} aria-hidden="true">
          {badge === true ? null : count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  );
}

/* ---------------------------------------------------------------------------------------------------------
   Fab
   --------------------------------------------------------------------------------------------------------- */

export interface FabProps {
  /** Required name; shown next to the icon when `extended`. */
  label: string;
  icon: IconLike;
  onClick: MouseEventHandler<HTMLButtonElement>;
  /** Show the label as text. */
  extended?: boolean;
  /** 'accent' (default) or 'primary'. */
  variant?: 'accent' | 'primary';
  position?: 'right' | 'left' | 'center';
  disabled?: boolean;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
}

/** Floating "add" button. Inside a Screen it floats over the body, clear of the footer, and the body gets room for it. */
export function Fab({ label, icon, onClick, extended, variant = 'accent', position = 'right', disabled, className, ref }: FabProps) {
  const layer = useContext(FloatLayerContext);
  const button = (fixed: boolean) => (
    <button
      ref={ref}
      type="button"
      className={cx('oh-fab', className)}
      data-variant={variant}
      data-position={position}
      data-fixed={fixed ? 'true' : undefined}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      <span className="oh-fab__icon" aria-hidden="true">
        {renderIcon(icon)}
      </span>
      {extended && <span>{label}</span>}
    </button>
  );
  if (layer === undefined) return button(true);
  return layer ? createPortal(button(false), layer) : null;
}

/* ---------------------------------------------------------------------------------------------------------
   Chip
   --------------------------------------------------------------------------------------------------------- */

export interface ChipProps {
  children: ReactNode;
  icon?: IconLike;
  /** On/off state for filters and multi-selects (shown with a tick, never colour alone). */
  selected?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  /** Adds a small ✕ button. */
  onRemove?: () => void;
  /** Name of the ✕ button. Default 'Remove'. */
  removeLabel?: string;
  size?: 'sm' | 'md';
  tone?: Tone;
  disabled?: boolean;
  className?: string;
}

export function Chip({ children, icon, selected, onClick, onRemove, removeLabel = 'Remove', size = 'md', tone, disabled, className }: ChipProps) {
  const inner = (
    <>
      {selected ? (
        <Check className="oh-chip__check" strokeWidth={3} aria-hidden="true" />
      ) : (
        !noIcon(icon) && (
          <span className="oh-chip__icon" aria-hidden="true">
            {renderIcon(icon)}
          </span>
        )
      )}
      <span className="oh-chip__label">{children}</span>
    </>
  );
  const shared = {
    className: cx('oh-chip', className),
    'data-selected': selected ? 'true' : undefined,
    'data-size': size,
    'data-tone': tone,
  };
  if (onRemove) {
    return (
      <span {...shared}>
        {onClick ? (
          <button type="button" className="oh-chip__inner" onClick={onClick} disabled={disabled} aria-pressed={selected}>
            {inner}
          </button>
        ) : (
          inner
        )}
        <button type="button" className="oh-chip__remove" aria-label={removeLabel} onClick={onRemove} disabled={disabled}>
          <X strokeWidth={3} aria-hidden="true" />
        </button>
      </span>
    );
  }
  if (onClick) {
    return (
      <button type="button" {...shared} onClick={onClick} disabled={disabled} aria-pressed={selected}>
        {inner}
      </button>
    );
  }
  return <span {...shared}>{inner}</span>;
}

/* ---------------------------------------------------------------------------------------------------------
   Options shared by SegmentedControl and Tabs
   --------------------------------------------------------------------------------------------------------- */

export interface ChoiceOption<T extends string | number = string> {
  value: T;
  label: ReactNode;
  icon?: IconLike;
  disabled?: boolean;
  /** Accessible name when `label` is not plain text or is hidden. */
  ariaLabel?: string;
}
export type Choice<T extends string | number = string> = ChoiceOption<T> | T;

export function toOption<T extends string | number>(o: Choice<T>): ChoiceOption<T> {
  return typeof o === 'object' ? o : { value: o, label: String(o) };
}

/** Arrow keys, Home and End over a set of options; returns the next enabled index or null. */
export function rovingIndex(key: string, current: number, disabled: readonly boolean[]): number | null {
  const n = disabled.length;
  if (n === 0) return null;
  let step: number;
  let start: number;
  if (key === 'ArrowRight' || key === 'ArrowDown') [start, step] = [current, 1];
  else if (key === 'ArrowLeft' || key === 'ArrowUp') [start, step] = [current < 0 ? 0 : current, -1];
  else if (key === 'Home') [start, step] = [-1, 1];
  else if (key === 'End') [start, step] = [n, -1];
  else return null;
  for (let i = 1; i <= n; i++) {
    const next = (((start + step * i) % n) + n) % n;
    if (!disabled[next]) return next;
  }
  return null;
}

/* ---------------------------------------------------------------------------------------------------------
   SegmentedControl
   --------------------------------------------------------------------------------------------------------- */

export interface SegmentedControlProps<T extends string | number> {
  /** Names the group for screen readers (not shown). */
  label: string;
  /** 2–4 short options: strings, or { value, label, icon?, disabled? }. */
  options: readonly Choice<T>[];
  value: T | null | undefined;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  /** Full width with equal parts. Default true. */
  block?: boolean;
  className?: string;
}

// The widths in rem below which a row of longer options is stacked; components.css has a container query for each.
const ROOMS = [10, 12, 14, 16, 17, 18, 19, 20, 21, 22, 23, 24, 26, 28] as const;

/** About how wide a label is in the bold body font, in em: within 7% for every option row the app had when it was measured. */
function wordWidth(label: ReactNode): number {
  let width = 0;
  for (const c of typeof label === 'string' ? label : '') {
    width += /[iljtfrI1.,'’:! ]/.test(c) ? 0.3 : /[mwMW]/.test(c) ? 0.88 : /\p{Lu}/u.test(c) ? 0.67 : 0.56;
  }
  return width;
}

/** The step for these words, or undefined when the short-word limits of the stylesheet are enough. */
export function roomFor(opts: readonly ChoiceOption<string | number>[], size: 'sm' | 'md' = 'md'): number | undefined {
  // All options are as wide as the widest one needs: its words, its padding, and an icon with the gap beside it.
  const [font, padding] = size === 'sm' ? [0.8125, 1] : [0.9375, 1.5];
  const need = opts.length * Math.max(0, ...opts.map((o) => wordWidth(o.label) * font + padding + (noIcon(o.icon) ? 0 : 1.5)));
  const short = opts.length === 2 ? 7.5 : opts.length === 3 ? 11 : 13;
  return need <= short ? undefined : (ROOMS.find((r) => r >= need) ?? ROOMS[ROOMS.length - 1]);
}

/** Pick one of a few short options; the change applies at once. */
export function SegmentedControl<T extends string | number>({ label, options, value, onChange, size = 'md', block = true, className }: SegmentedControlProps<T>) {
  const opts = options.map((o) => toOption<T>(o));
  const index = opts.findIndex((o) => o.value === value);
  const root = useRef<HTMLDivElement>(null);
  const tabStop = index >= 0 && !opts[index].disabled ? index : opts.findIndex((o) => !o.disabled);
  const room = roomFor(opts, size);
  const onKeyDown = (event: KeyboardEvent) => {
    const next = rovingIndex(event.key, index, opts.map((o) => o.disabled === true));
    if (next === null) return;
    event.preventDefault();
    if (next !== index) onChange(opts[next].value);
    root.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };
  return (
    <div
      ref={root}
      role="radiogroup"
      aria-label={label}
      className={cx('oh-seg', className)}
      data-size={size}
      data-block={block ? 'true' : undefined}
      style={{ ['--seg-count' as string]: opts.length, ['--seg-index' as string]: Math.max(0, index) }}
      onKeyDown={onKeyDown}
    >
      {/* Laid out in two columns by a container query when the text is large or the box narrow (components.css). */}
      <div className="oh-seg__row" data-count={Math.min(5, opts.length)} data-room={room} role="presentation">
        <span className="oh-seg__thumb" data-hidden={index < 0 ? 'true' : undefined} aria-hidden="true" />
        {opts.map((o, i) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={i === index}
            aria-label={o.ariaLabel}
            tabIndex={i === tabStop ? 0 : -1}
            disabled={o.disabled}
            className="oh-seg__opt"
            onClick={() => i !== index && onChange(o.value)}
          >
            {renderIcon(o.icon ?? null)}
            <span>{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------------------
   Tabs
   --------------------------------------------------------------------------------------------------------- */

export interface TabOption<T extends string | number = string> extends ChoiceOption<T> {
  /** A count beside the label (0 hides it). */
  badge?: number;
}

export interface TabsProps<T extends string | number> {
  /** Names the tab list for screen readers (not shown). */
  label: string;
  tabs: readonly (TabOption<T> | T)[];
  value: T;
  onChange: (value: T) => void;
  /** Share the width evenly (2–3 short tabs). Otherwise they scroll sideways. */
  fit?: boolean;
  /** Connects the tabs to <TabPanel idPrefix value>. */
  idPrefix?: string;
  className?: string;
}

/** Switch between views of one screen. Put it in a Screen's `headerExtra`. */
export function Tabs<T extends string | number>({ label, tabs, value, onChange, fit, idPrefix, className }: TabsProps<T>) {
  const opts = tabs.map((t) => (typeof t === 'object' ? t : ({ value: t, label: String(t) } as TabOption<T>)));
  const index = opts.findIndex((o) => o.value === value);
  const root = useRef<HTMLDivElement>(null);
  const seen = useRef(false);

  useLayoutEffect(() => {
    const list = root.current;
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !tab || !canUseDOM) return;
    const left = tab.offsetLeft - list.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
    if (typeof list.scrollTo === 'function') list.scrollTo({ left, behavior: seen.current ? 'smooth' : 'auto' });
    seen.current = true;
  }, [value]);

  const onKeyDown = (event: KeyboardEvent) => {
    const next = rovingIndex(event.key, index, opts.map((o) => o.disabled === true));
    if (next === null) return;
    event.preventDefault();
    if (next !== index) onChange(opts[next].value);
    root.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div ref={root} role="tablist" aria-label={label} className={cx('oh-tabs', className)} data-fit={fit ? 'true' : undefined} onKeyDown={onKeyDown}>
      {opts.map((o, i) => (
        <button
          key={String(o.value)}
          type="button"
          role="tab"
          id={idPrefix ? `${idPrefix}-tab-${o.value}` : undefined}
          aria-controls={idPrefix && i === index ? `${idPrefix}-panel-${o.value}` : undefined}
          aria-selected={i === index}
          aria-label={o.ariaLabel}
          tabIndex={i === index || (index < 0 && i === 0) ? 0 : -1}
          disabled={o.disabled}
          className="oh-tab"
          onClick={() => i !== index && onChange(o.value)}
        >
          {renderIcon(o.icon ?? null)}
          <span>{o.label}</span>
          {o.badge ? <Badge count={o.badge} variant="solid" tone="accent" /> : null}
        </button>
      ))}
    </div>
  );
}

export interface TabPanelProps {
  idPrefix: string;
  value: string | number;
  className?: string;
  children?: ReactNode;
}

/** The content of the current tab; give it the same `idPrefix` as Tabs. */
export function TabPanel({ idPrefix, value, className, children }: TabPanelProps) {
  return (
    <div role="tabpanel" id={`${idPrefix}-panel-${value}`} aria-labelledby={`${idPrefix}-tab-${value}`} className={className}>
      {children}
    </div>
  );
}

/** A generated id that is safe in CSS selectors. */
export function useSafeId(prefix: string): string {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}
