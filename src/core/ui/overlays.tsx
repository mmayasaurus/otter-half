// Overlays: Sheet, Dialog, Menu. All three close on Escape, on the phone's back gesture and on a tap outside,
// keep the focus inside while open and give it back afterwards.
import { useContext, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { EllipsisVertical, X, Check } from 'lucide-react';
import { canUseDOM, cx, ensureKeyboardTracking, overlaysSettled, trapTab, useExitPresence, useOverlayLayer, type Tone } from './internal';
import { IconButton, rovingIndex, useSafeId } from './controls';
import { noIcon, renderIcon, type IconLike } from './icon';
import { ScreenNightContext, ScreenToneContext } from './layout';

/* ------------------------------------------------ Sheet ------------------------------------------------ */

export interface SheetProps {
  open: boolean;
  /** Asked to close: ✕, tap outside, drag down, Escape, back gesture. Set `open` to false here. */
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  /** Name for screen readers when there is no `title`. */
  label?: string;
  /** Sticky action area; rises above the keyboard. */
  footer?: ReactNode;
  /** 'auto' (default) fits the content up to nearly full height · 'half' at least half · 'full' nearly full. */
  size?: 'auto' | 'half' | 'full';
  /** Default true. `false`: only your own buttons close it. */
  dismissible?: boolean;
  /** Default true: padding around the content. */
  padded?: boolean;
  /** Default: the tone of the Screen it was opened from. */
  tone?: Tone;
  /** Focus this when it opens (or put `autoFocus` on a field). Default: the sheet itself, so no keyboard pops up. */
  initialFocus?: RefObject<HTMLElement | null>;
  bodyRef?: Ref<HTMLDivElement>;
  className?: string;
  children?: ReactNode;
}

/** Bottom sheet: quick forms, pickers, details. Its content unmounts when closed. */
export function Sheet(props: SheetProps) {
  const { mounted, state } = useExitPresence(props.open, 210);
  const screenTone = useContext(ScreenToneContext);
  const night = useContext(ScreenNightContext);
  if (!mounted || !canUseDOM) return null;
  return createPortal(<SheetPanel {...props} state={state} tone={props.tone ?? screenTone} night={night} />, document.body);
}

const DRAG_CLOSE_PX = 110;
const DRAG_CLOSE_SPEED = 0.55; // px per ms

function SheetPanel({
  open,
  onClose,
  title,
  description,
  label,
  footer,
  size = 'auto',
  dismissible = true,
  padded = true,
  tone,
  initialFocus,
  bodyRef,
  className,
  children,
  state,
  night,
}: SheetProps & { state: 'open' | 'closing'; night: boolean }) {
  const id = useSafeId('sheet');
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; y: number; t: number; dy: number; speed: number } | null>(null);
  useOverlayLayer({ active: open, onClose, dismissible, panel, initialFocus });
  useLayoutEffect(ensureKeyboardTracking, []);

  const down = (event: PointerEvent<HTMLElement>) => {
    if (!dismissible || state !== 'open' || event.button !== 0) return;
    if ((event.target as Element).closest('button,a,input,textarea,select')) return;
    drag.current = { id: event.pointerId, y: event.clientY, t: event.timeStamp, dy: 0, speed: 0 };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* the pointer is already gone */
    }
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    const el = panel.current;
    if (!d || !el || event.pointerId !== d.id) return;
    const raw = event.clientY - d.y;
    const dy = raw > 0 ? raw : raw / 8; // a little give upwards
    const dt = event.timeStamp - d.t;
    if (dt > 0) d.speed = (dy - d.dy) / dt;
    d.t = event.timeStamp;
    d.dy = dy;
    el.dataset.dragging = 'true';
    el.style.transform = `translateY(${dy}px)`;
  };
  const up = (event: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    const el = panel.current;
    if (!d || !el || event.pointerId !== d.id) return;
    drag.current = null;
    if (el.dataset.dragging !== 'true') return;
    delete el.dataset.dragging;
    el.dataset.settling = 'true';
    const paused = event.timeStamp - d.t > 80;
    const close = event.type !== 'pointercancel' && (d.dy > DRAG_CLOSE_PX || (d.dy > 24 && !paused && d.speed > DRAG_CLOSE_SPEED));
    if (!close) {
      el.style.transform = 'translateY(0)';
      return;
    }
    el.style.setProperty('--sheet-from', `${d.dy}px`);
    onClose();
    // If the owner kept it open, spring back.
    setTimeout(() => {
      if (el.isConnected && el.parentElement?.dataset.state === 'open') el.style.transform = 'translateY(0)';
    }, 60);
  };
  const dragProps = { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up };

  const hasTitle = title != null && title !== false;
  const hasDesc = description != null && description !== false;
  const hasFooter = footer != null && footer !== false;
  return (
    <div className={cx('oh-overlay', night && 'oh-night')} data-state={state} data-tone={tone}>
      <div className="oh-scrim" onClick={() => dismissible && open && onClose()} />
      <div
        ref={panel}
        className={cx('oh-sheet', className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={hasTitle ? `${id}-title` : undefined}
        aria-label={hasTitle ? undefined : label}
        aria-describedby={hasDesc ? `${id}-desc` : undefined}
        tabIndex={-1}
        data-size={size}
        data-footer={hasFooter ? 'true' : undefined}
        onKeyDown={(event) => trapTab(event, panel.current)}
      >
        {dismissible && <div className="oh-sheet__grab" {...dragProps} />}
        {(hasTitle || hasDesc || dismissible) && (
          <div className="oh-sheet__head" data-bare={hasTitle || hasDesc ? undefined : 'true'} {...dragProps}>
            <div className="oh-sheet__titles">
              {hasTitle && (
                <h2 id={`${id}-title`} className="oh-sheet__title">
                  {title}
                </h2>
              )}
              {hasDesc && (
                <p id={`${id}-desc`} className="oh-sheet__desc">
                  {description}
                </p>
              )}
            </div>
            {dismissible && <IconButton label="Close" icon={X} onClick={onClose} />}
          </div>
        )}
        <div ref={bodyRef} className="oh-sheet__body" data-padded={padded ? 'true' : 'false'}>
          {children}
        </div>
        {hasFooter && <div className="oh-sheet__foot">{footer}</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------ Dialog ------------------------------------------------ */

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Plain explanatory text. */
  body?: ReactNode;
  /** Buttons, main action last. They share the width. */
  actions?: ReactNode;
  icon?: IconLike;
  tone?: Tone;
  /** Default true. */
  dismissible?: boolean;
  /** 'alertdialog' for warnings that need an answer. */
  role?: 'dialog' | 'alertdialog';
  initialFocus?: RefObject<HTMLElement | null>;
  className?: string;
  /** Extra content between the text and the actions. */
  children?: ReactNode;
}

/** A small centred question or moment. For yes/no use confirmDialog(); for forms use Sheet. */
export function Dialog(props: DialogProps) {
  const { mounted, state } = useExitPresence(props.open, 150);
  const screenTone = useContext(ScreenToneContext);
  const night = useContext(ScreenNightContext);
  if (!mounted || !canUseDOM) return null;
  return createPortal(<DialogPanel {...props} state={state} tone={props.tone ?? screenTone} night={night} />, document.body);
}

function DialogPanel({
  open,
  onClose,
  title,
  body,
  actions,
  icon,
  tone,
  dismissible = true,
  role = 'dialog',
  initialFocus,
  className,
  children,
  state,
  night,
}: DialogProps & { state: 'open' | 'closing'; night: boolean }) {
  const id = useSafeId('dialog');
  const panel = useRef<HTMLDivElement>(null);
  useOverlayLayer({ active: open, onClose, dismissible, panel, initialFocus });
  useLayoutEffect(ensureKeyboardTracking, []);
  const hasBody = body != null && body !== false && body !== '';
  return (
    <div className={cx('oh-overlay', night && 'oh-night')} data-kind="dialog" data-state={state} data-tone={tone}>
      <div className="oh-scrim" onClick={() => dismissible && open && onClose()} />
      <div
        ref={panel}
        className={cx('oh-dialog', className)}
        role={role}
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={hasBody ? `${id}-body` : undefined}
        tabIndex={-1}
        onKeyDown={(event) => trapTab(event, panel.current)}
      >
        <div className="oh-dialog__body">
          {!noIcon(icon) && (
            <div className="oh-dialog__icon" aria-hidden="true">
              {renderIcon(icon)}
            </div>
          )}
          <h2 id={`${id}-title`} className="oh-dialog__title">
            {title}
          </h2>
          {hasBody && (
            <div id={`${id}-body`} className="oh-dialog__text">
              {body}
            </div>
          )}
          {children != null && children !== false && <div className="oh-dialog__content">{children}</div>}
        </div>
        {actions != null && actions !== false && <div className="oh-dialog__actions">{actions}</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------ Menu ------------------------------------------------ */

export interface MenuItem {
  label: string;
  onSelect: () => void;
  icon?: IconLike;
  /** Destructive: shown in the "bad" colour. Follow it with confirmDialog(). */
  danger?: boolean;
  disabled?: boolean;
  /** Short text on the right ('On', '3'). */
  hint?: ReactNode;
  /** Shows a tick: the current choice. */
  checked?: boolean;
}

export interface MenuTriggerProps {
  ref: RefObject<HTMLButtonElement | null>;
  onClick: () => void;
  'aria-haspopup': 'menu';
  'aria-expanded': boolean;
}

export interface MenuProps {
  /** Names the menu and its default ⋮ button. */
  label: string;
  /** Items; 'divider' draws a line. Falsy entries are skipped, so `isMine && {…}` works. */
  items: readonly (MenuItem | 'divider' | null | undefined | false)[];
  /** Icon of the default button. */
  icon?: IconLike;
  /** Your own button instead: (props) => <Button {...props}>Sort</Button>. */
  trigger?: (props: MenuTriggerProps) => ReactNode;
  disabled?: boolean;
}

/** The ⋮ menu for secondary actions. */
export function Menu({ label, items, icon, trigger, disabled }: MenuProps) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const night = useContext(ScreenNightContext);
  const props: MenuTriggerProps = { ref: button, onClick: () => setOpen((v) => !v), 'aria-haspopup': 'menu', 'aria-expanded': open };
  return (
    <>
      {trigger ? trigger(props) : <IconButton {...props} label={label} icon={icon ?? EllipsisVertical} disabled={disabled} />}
      {open && canUseDOM && createPortal(<MenuPanel label={label} items={items} anchor={button} night={night} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

const MARGIN = 12;
const GAP = 6;

interface MenuPanelProps {
  label: string;
  items: MenuProps['items'];
  anchor: RefObject<HTMLButtonElement | null>;
  night: boolean;
  onClose: () => void;
}

function MenuPanel({ label, items, anchor, night, onClose }: MenuPanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  useOverlayLayer({ active: true, onClose, panel });

  useLayoutEffect(() => {
    const el = panel.current;
    const from = anchor.current?.getBoundingClientRect();
    if (!el || !from) return;
    const vw = document.documentElement.clientWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const below = from.bottom + GAP + h <= vh - MARGIN || from.top < vh / 2;
    const top = below ? Math.min(from.bottom + GAP, vh - MARGIN - h) : from.top - GAP - h;
    const alignRight = from.left + from.width / 2 > vw / 2;
    const left = alignRight ? from.right - w : from.left;
    el.style.top = `${Math.max(MARGIN, top)}px`;
    el.style.left = `${Math.min(Math.max(MARGIN, left), Math.max(MARGIN, vw - MARGIN - w))}px`;
    el.style.setProperty('--menu-origin', `${below ? 'top' : 'bottom'} ${alignRight ? 'right' : 'left'}`);
  }, [anchor]);

  const list = items.filter((i): i is MenuItem | 'divider' => Boolean(i));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Tab') {
      event.preventDefault();
      onClose();
      return;
    }
    const all = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('.oh-menu__item') ?? []);
    const next = rovingIndex(event.key, all.indexOf(document.activeElement as HTMLButtonElement), all.map((b) => b.disabled));
    if (next === null) return;
    event.preventDefault();
    all[next]?.focus();
  };

  return (
    <>
      <div className="oh-menu-layer" onClick={onClose} />
      <div ref={panel} className={cx('oh-menu', night && 'oh-night')} role="menu" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown}>
        {list.map((item, i) =>
          item === 'divider' ? (
            <div key={`d${i}`} className="oh-menu__sep" role="separator" />
          ) : (
            <button
              key={`${i}-${item.label}`}
              type="button"
              role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
              aria-checked={item.checked}
              tabIndex={-1}
              className="oh-menu__item"
              data-danger={item.danger ? 'true' : undefined}
              disabled={item.disabled}
              onClick={() => {
                onClose();
                void overlaysSettled().then(() => item.onSelect());
              }}
            >
              {!noIcon(item.icon) && (
                <span className="oh-menu__icon" aria-hidden="true">
                  {renderIcon(item.icon)}
                </span>
              )}
              <span className="min-w-0 flex-1">{item.label}</span>
              {item.hint != null && <span className="oh-menu__hint">{item.hint}</span>}
              {item.checked && <Check className="oh-menu__tick" strokeWidth={3} aria-hidden="true" />}
            </button>
          ),
        )}
      </div>
    </>
  );
}
