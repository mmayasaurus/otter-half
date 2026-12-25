// The imperative side: confirmDialog(), promptDialog(), toast(), and <UiRoot/>, which draws them.
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { PREF, usePref } from '@/core/prefs';
import { canUseDOM, cx, ensureKeyboardTracking, ensureOverlayHistory, overlaysSettled, prefersReducedMotion, type Tone } from './internal';
import { Button } from './controls';
import { TextArea, TextField } from './fields';
import { Dialog } from './overlays';
import { noIcon, renderIcon, type IconLike } from './icon';

/** A tiny external store for useSyncExternalStore. */
function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next: T) {
      value = next;
      listeners.forEach((fn) => fn());
    },
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
}

/* ------------------------------------------------ Dialogs ------------------------------------------------ */

export interface ConfirmOptions {
  /** The question, as a sentence: 'Delete this list?' */
  title: string;
  /** What happens, in plain words. */
  body?: ReactNode;
  /** Say what it does: 'Delete list'. Default 'OK'. */
  confirmLabel?: string;
  /** Default 'Cancel'. */
  cancelLabel?: string;
  /** Destructive: red button, and the focus starts on Cancel. */
  danger?: boolean;
  icon?: IconLike;
  tone?: Tone;
}

export interface PromptOptions {
  title: string;
  body?: ReactNode;
  /** Field label. Default: the title (hidden, since it is already on screen). */
  label?: string;
  placeholder?: string;
  initialValue?: string;
  /** Default 'Save'. */
  confirmLabel?: string;
  /** Default 'Cancel'. */
  cancelLabel?: string;
  maxLength?: number;
  /** A text area instead of one line. */
  multiline?: boolean;
  /** Default true: the button waits for some text. `false` allows ''. */
  required?: boolean;
  /** Return a message to refuse the value. */
  validate?: (value: string) => string | null | undefined;
  inputMode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'url' | 'email';
  icon?: IconLike;
  tone?: Tone;
}

type DialogRequest =
  | { id: number; kind: 'confirm'; opts: ConfirmOptions; resolve: (v: boolean) => void }
  | { id: number; kind: 'prompt'; opts: PromptOptions; resolve: (v: string | null) => void };

const dialogs = createStore<readonly DialogRequest[]>([]);
let seq = 0;

/** Ask yes or no. Resolves true for the confirm button, false for everything else. Several calls queue up. */
export function confirmDialog(opts: ConfirmOptions | string): Promise<boolean> {
  return new Promise((resolve) => {
    dialogs.set([...dialogs.get(), { id: ++seq, kind: 'confirm', opts: typeof opts === 'string' ? { title: opts } : opts, resolve }]);
  });
}

/** Ask for a short text. Resolves the trimmed text, or null when cancelled. */
export function promptDialog(opts: PromptOptions | string): Promise<string | null> {
  return new Promise((resolve) => {
    dialogs.set([...dialogs.get(), { id: ++seq, kind: 'prompt', opts: typeof opts === 'string' ? { title: opts } : opts, resolve }]);
  });
}

function DialogHost() {
  const queue = useSyncExternalStore(dialogs.subscribe, dialogs.get, dialogs.get);
  const current = queue[0];
  return current ? <HostedDialog key={current.id} request={current} /> : null;
}

function HostedDialog({ request }: { request: DialogRequest }) {
  const [open, setOpen] = useState(true);
  const [value, setValue] = useState(request.kind === 'prompt' ? (request.opts.initialValue ?? '') : '');
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const settled = useRef(false);

  const finish = (answer: () => void) => {
    if (settled.current) return;
    settled.current = true;
    setOpen(false);
    // Answer once the dialog's history entry is gone, so the caller can navigate straight away.
    setTimeout(() => void overlaysSettled().then(answer), 0);
    setTimeout(() => dialogs.set(dialogs.get().filter((d) => d.id !== request.id)), prefersReducedMotion() ? 20 : 180);
  };
  const cancel = () =>
    finish(() => {
      if (request.kind === 'confirm') request.resolve(false);
      else request.resolve(null);
    });

  if (request.kind === 'confirm') {
    const o = request.opts;
    return (
      <Dialog
        open={open}
        onClose={cancel}
        role={o.danger ? 'alertdialog' : 'dialog'}
        title={o.title}
        body={o.body}
        icon={o.icon}
        tone={o.tone ?? (o.danger ? 'bad' : 'primary')}
        initialFocus={o.danger ? cancelRef : undefined}
        actions={
          <>
            <Button ref={cancelRef} variant="secondary" onClick={cancel}>
              {o.cancelLabel ?? 'Cancel'}
            </Button>
            <Button variant={o.danger ? 'danger' : 'primary'} onClick={() => finish(() => request.resolve(true))}>
              {o.confirmLabel ?? 'OK'}
            </Button>
          </>
        }
      />
    );
  }

  const o = request.opts;
  const blank = o.required !== false && value.trim() === '';
  const submit = () => {
    const text = value.trim();
    if (blank) return;
    const problem = o.validate?.(text);
    if (problem) {
      setError(problem);
      return;
    }
    finish(() => request.resolve(text));
  };
  const field = {
    label: o.label ?? o.title,
    hideLabel: o.label === undefined,
    value,
    onChange: (v: string) => {
      setValue(v);
      setError(null);
    },
    onSubmit: submit,
    placeholder: o.placeholder,
    maxLength: o.maxLength,
    showCount: o.maxLength !== undefined && value.length > o.maxLength * 0.7,
    inputMode: o.inputMode,
    error: error ?? undefined,
    autoFocus: true,
  } as const;
  return (
    <Dialog
      open={open}
      onClose={cancel}
      title={o.title}
      body={o.body}
      icon={o.icon}
      tone={o.tone ?? 'primary'}
      actions={
        <>
          <Button variant="secondary" onClick={cancel}>
            {o.cancelLabel ?? 'Cancel'}
          </Button>
          <Button onClick={submit} disabled={blank}>
            {o.confirmLabel ?? 'Save'}
          </Button>
        </>
      }
    >
      {o.multiline ? <TextArea {...field} minRows={3} maxRows={6} /> : <TextField {...field} />}
    </Dialog>
  );
}

/* ------------------------------------------------ Toasts ------------------------------------------------ */

export interface ToastOptions {
  /** 'neutral' (default) · 'good' · 'warn' · 'bad' · any tone. good / warn / bad bring their own icon. */
  tone?: Tone;
  icon?: IconLike;
  /** Ms on screen. Default 3200, longer for long text, 6000 with an action. */
  duration?: number;
  /** One button: 'Undo', 'Open'. Tapping it closes the toast. */
  action?: { label: string; onClick: () => void };
  /** A toast with the same key is replaced instead of stacked. */
  key?: string;
}

export interface ToastItem extends ToastOptions {
  id: number;
  message: ReactNode;
  closing: boolean;
}

/** How many show at once; the rest wait their turn. */
export const MAX_TOASTS = 3;
const toasts = createStore<readonly ToastItem[]>([]);

export function toastDuration(message: ReactNode, opts: Pick<ToastOptions, 'duration' | 'action'>): number {
  if (opts.duration !== undefined) return opts.duration;
  const reading = typeof message === 'string' ? 1500 + message.length * 55 : 3200;
  return Math.min(8000, Math.max(opts.action ? 6000 : 3200, reading));
}

/** A short message at the top of the screen. Returns a function that closes it. */
export function toast(message: ReactNode, opts: ToastOptions = {}): () => void {
  const list = toasts.get();
  const same = list.find((t) => !t.closing && (opts.key !== undefined ? t.key === opts.key : t.key === undefined && t.message === message));
  const item: ToastItem = { ...opts, id: ++seq, message, closing: false };
  toasts.set(same ? list.map((t) => (t === same ? item : t)) : [...list, item]);
  return () => closeToast(item.id);
}

function closeToast(id: number): void {
  const list = toasts.get();
  const item = list.find((t) => t.id === id);
  if (!item || item.closing) return;
  toasts.set(list.map((t) => (t === item ? { ...t, closing: true } : t)));
  setTimeout(() => toasts.set(toasts.get().filter((t) => t.id !== id)), prefersReducedMotion() ? 20 : 190);
}

const TONE_ICON: Partial<Record<Tone, LucideIcon>> = { good: Check, warn: TriangleAlert, bad: TriangleAlert, primary: Info };

function ToastView({ item }: { item: ToastItem }) {
  const el = useRef<HTMLDivElement>(null);
  const startY = useRef<number | null>(null);
  const { id, closing } = item;
  const ms = toastDuration(item.message, item);

  useEffect(() => {
    if (closing || !Number.isFinite(ms)) return;
    const timer = setTimeout(() => closeToast(id), ms);
    return () => clearTimeout(timer);
  }, [id, closing, ms]);

  const icon = noIcon(item.icon) ? (item.tone ? TONE_ICON[item.tone] : undefined) : item.icon;
  const lift = (event: PointerEvent) => {
    if (startY.current === null || !el.current) return;
    const dy = Math.min(0, event.clientY - startY.current);
    el.current.style.translate = `0 ${dy}px`;
  };
  const drop = (event: PointerEvent) => {
    if (startY.current === null || !el.current) return;
    const dy = event.clientY - startY.current;
    startY.current = null;
    if (dy < -18) closeToast(id);
    else el.current.style.translate = '';
  };
  return (
    <div
      ref={el}
      className="oh-toast"
      data-state={closing ? 'closing' : 'open'}
      data-tone={item.tone ?? 'neutral'}
      data-icon={noIcon(icon) ? undefined : 'true'}
      onPointerDown={(event) => {
        startY.current = event.clientY;
      }}
      onPointerMove={lift}
      onPointerUp={drop}
      onPointerCancel={drop}
    >
      {!noIcon(icon) && (
        <span className="oh-toast__icon" aria-hidden="true">
          {renderIcon(icon)}
        </span>
      )}
      <span className="oh-toast__msg">{item.message}</span>
      {item.action && (
        <button
          type="button"
          className="oh-toast__action"
          onClick={() => {
            closeToast(id);
            item.action?.onClick();
          }}
        >
          {item.action.label}
        </button>
      )}
    </div>
  );
}

function ToastHost() {
  const list = useSyncExternalStore(toasts.subscribe, toasts.get, toasts.get);
  const shown = list.slice(0, MAX_TOASTS);
  const urgent = (t: ToastItem) => t.tone === 'bad';
  if (!canUseDOM) return null;
  // The live regions stay mounted so screen readers notice what is added to them.
  return createPortal(
    <div className={cx('oh-toasts')}>
      <div className="oh-toasts__list" role="status" aria-live="polite" aria-atomic="false">
        {shown.filter((t) => !urgent(t)).map((t) => <ToastView key={t.id} item={t} />)}
      </div>
      <div className="oh-toasts__list" role="alert" aria-atomic="false">
        {shown.filter(urgent).map((t) => <ToastView key={t.id} item={t} />)}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------ Root ------------------------------------------------ */

/** Rendered once by the shell (and by standalone demo pages). Draws toasts, confirmDialog and promptDialog. */
export function UiRoot() {
  const [reduced] = usePref<boolean>(PREF.reducedMotion, false);
  useEffect(() => {
    ensureKeyboardTracking();
    ensureOverlayHistory();
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (reduced) root.dataset.reducedMotion = 'true';
    else delete root.dataset.reducedMotion;
  }, [reduced]);
  return (
    <>
      <DialogHost />
      <ToastHost />
    </>
  );
}
