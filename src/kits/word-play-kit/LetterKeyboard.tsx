import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, PointerEvent } from 'react';
import { Delete } from 'lucide-react';
import { haptics, useReducedMotion } from '@/core/fx';
import type { Mark } from '@/kits/word-kit';
import { copy } from './copy';
import { wordFx } from './fx';
import { keyBox, keyboardHeight, KEY_GAP, LAYOUTS, nearestKey, PAD, ROW_GAP } from './keyboard';
import type { KeyboardSpec, KeySpec } from './keyboard';
import { PebbleFace, UnderMark } from './LetterTile';
import { useWordPrefs } from './prefs';
import type { KeyboardLayout } from './types';
import './play.css';

const LONG_PRESS_MS = 500;
const REPEAT_MS = 90;
const BALLOON_MS = 90;

export interface LetterKeyboardProps {
  onKey: (ch: string) => void;
  onEnter: () => void;
  onBackspace: () => void;
  keyMarks?: Record<string, Mark>;
  /** visual only, still pressable */
  dimmed?: string[];
  /** not pressable (already guessed letters) */
  disabledKeys?: string[];
  /** default: the member's preference */
  layout?: KeyboardLayout;
  /** default 'Enter' */
  enterLabel?: string;
  enterDisabled?: boolean;
  /** long-press on backspace (500 ms) */
  onClear?: () => void;
  disabled?: boolean;
  /** physical keys; default true */
  captureHardware?: boolean;
}

const PRESSABLE = 'button, a[href], summary, [role="button"]';

/** Only the most recently mounted keyboard listens to physical keys. */
const captureStack: object[] = [];

function keyStyle(spec: KeyboardSpec, key: KeySpec): CSSProperties {
  const pitch = `((100% - ${2 * PAD}px) / ${spec.columns})`;
  return {
    left: `calc(${PAD + KEY_GAP / 2}px + ${key.x} * ${pitch})`,
    width: `calc(${key.w} * ${pitch} - ${KEY_GAP}px)`,
    top: PAD + key.row * (spec.keyHeight + ROW_GAP),
    height: spec.keyHeight,
  };
}

function typingElsewhere(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select') !== null);
}

/** On-screen letter keys: QWERTY, or the larger A to Z grid. Physical keys work too. */
export function LetterKeyboard(props: LetterKeyboardProps) {
  const { keyMarks, dimmed, disabledKeys, enterLabel = copy.keyboard.enter, enterDisabled, disabled, captureHardware = true } = props;
  const prefs = useWordPrefs();
  const layout = props.layout ?? prefs.keyboard;
  const spec = LAYOUTS[layout];
  const still = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const [down, setDown] = useState<readonly string[]>([]);
  const [balloon, setBalloon] = useState<{ id: string; left: number; top: number } | null>(null);
  const pointers = useRef(new Map<number, { key: KeySpec; used: boolean; stop: () => void }>());
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  /** Runs a key's action. Returns false when nothing happened. */
  const fire = (id: string): boolean => {
    const p = latest.current;
    if (p.disabled) return false;
    if (id === 'enter') {
      if (p.enterDisabled) {
        wordFx.reject('bump');
        return false;
      }
      p.onEnter();
      return true;
    }
    if (id === 'backspace') {
      wordFx.backspace();
      p.onBackspace();
      return true;
    }
    if (p.disabledKeys?.includes(id)) {
      wordFx.reject('bump');
      return false;
    }
    wordFx.key();
    p.onKey(id);
    return true;
  };
  const fireRef = useRef(fire);
  useEffect(() => {
    fireRef.current = fire;
  });

  const press = (id: string) => setDown((list) => [...list, id]);
  const release = (id: string) =>
    setDown((list) => {
      const at = list.indexOf(id);
      return at < 0 ? list : list.filter((_, i) => i !== at);
    });

  useEffect(() => {
    if (!balloon) return;
    const timer = setTimeout(() => setBalloon(null), BALLOON_MS);
    return () => clearTimeout(timer);
  }, [balloon]);

  useEffect(() => {
    const active = pointers.current;
    return () => active.forEach((p) => p.stop());
  }, []);

  useEffect(() => {
    if (!captureHardware) return;
    const token = {};
    captureStack.push(token);
    const onKeyDown = (e: KeyboardEvent) => {
      if (captureStack[captureStack.length - 1] !== token || latest.current.disabled) return;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || typingElsewhere(e.target)) return;
      const modal = document.querySelector('[aria-modal="true"]');
      if (modal && !modal.contains(root.current)) return;
      const id = e.key.length === 1 ? e.key.toLowerCase() : e.key === 'Enter' ? 'enter' : e.key === 'Backspace' ? 'backspace' : '';
      if (!/^([a-z]|enter|backspace)$/.test(id)) return;
      if (id === 'enter' && walkedTo && e.target instanceof Element && e.target.closest(PRESSABLE)) return;
      e.preventDefault();
      walkedTo = false; // back to typing: the next Enter is for the word
      if (e.repeat && id !== 'backspace') return;
      fireRef.current(id);
      press(id);
      setTimeout(() => release(id), BALLOON_MS);
    };
    // Enter presses a focused button only when the player walked to it with the keyboard. One that was tapped or clicked
    // keeps the focus too, and :focus-visible cannot tell them apart: it turns on with the first key pressed.
    let walking = false;
    let walkedTo = false;
    const onAnyKey = (e: KeyboardEvent) => {
      walking = /^(Tab|Arrow\w+|Home|End)$/.test(e.key);
    };
    const onPointer = () => {
      walking = false;
      walkedTo = false;
    };
    const onFocus = () => {
      walkedTo = walking;
    };
    window.addEventListener('keydown', onAnyKey, true);
    window.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('focusin', onFocus);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onAnyKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('focusin', onFocus);
      window.removeEventListener('keydown', onKeyDown);
      captureStack.splice(captureStack.indexOf(token), 1);
    };
  }, [captureHardware]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const key = nearestKey(layout, rect.width, e.clientX - rect.left, e.clientY - rect.top);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let repeat: ReturnType<typeof setInterval> | undefined;
    const held = {
      key,
      used: false,
      stop: () => {
        clearTimeout(timer);
        clearInterval(repeat);
      },
    };
    pointers.current.set(e.pointerId, held);
    press(key.id);
    if (key.id === 'backspace') {
      timer = setTimeout(() => {
        held.used = true;
        const clear = latest.current.onClear;
        if (clear) {
          haptics.medium();
          clear();
        } else {
          fireRef.current('backspace');
          repeat = setInterval(() => fireRef.current('backspace'), REPEAT_MS);
        }
      }, LONG_PRESS_MS);
    } else if (key.id !== 'enter') {
      held.used = true;
      if (fire(key.id) && !still) {
        const box = keyBox(layout, rect.width, key);
        setBalloon({ id: key.id, left: Math.min(rect.width - 50, Math.max(2, box.left + box.width / 2 - 24)), top: box.top - 60 });
      }
    }
  };
  const finish = (e: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const held = pointers.current.get(e.pointerId);
    if (!held) return;
    pointers.current.delete(e.pointerId);
    held.stop();
    release(held.key.id);
    if (held.used || cancelled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;
    if (nearestKey(layout, rect.width, x, y).id === held.key.id) fire(held.key.id);
  };

  const keyButton = (key: KeySpec) => {
    const word = key.id.length > 1;
    const mark = word ? undefined : keyMarks?.[key.id];
    const blocked = !word && disabledKeys?.includes(key.id);
    const text = key.id === 'enter' ? enterLabel : key.id === 'backspace' ? copy.keyboard.backspace : key.id.toUpperCase();
    const note = blocked ? copy.keyboard.notAvailable : mark;
    return (
      <button
        key={key.id}
        type="button"
        className="wpk-key"
        data-id={key.id}
        data-word={word ? 'true' : undefined}
        data-mark={mark}
        data-dim={dimmed?.includes(key.id) ? 'true' : undefined}
        data-down={down.includes(key.id) ? 'true' : undefined}
        disabled={disabled}
        aria-disabled={blocked || (key.id === 'enter' && enterDisabled) || undefined}
        aria-label={note ? `${text}, ${note}` : text}
        style={keyStyle(spec, key)}
        // Pointer presses are handled by the keyboard box; only a screen reader or a focused key lands here.
        onClick={(e: MouseEvent) => {
          if (e.detail === 0) fire(key.id);
        }}
      >
        <PebbleFace key={mark ?? 'none'} mark={mark} letter={word ? 'a' : key.id} />
        <span className="wpk-letter" aria-hidden="true">
          {key.id === 'backspace' ? <Delete size={22} strokeWidth={2.2} /> : text}
        </span>
        <UnderMark mark={mark} />
        {blocked && (
          <svg className="wpk-strike" viewBox="0 0 10 10" preserveAspectRatio="none" aria-hidden="true">
            <path d="M1 9 9 1" stroke="currentColor" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
          </svg>
        )}
      </button>
    );
  };

  return (
    <div className="pb-safe">
      <div
        ref={root}
        className="wpk-keyboard"
        role="group"
        aria-label={copy.keyboard.label}
        data-disabled={disabled ? 'true' : undefined}
        data-still={still ? 'true' : undefined}
        style={{ height: keyboardHeight(layout) }}
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={onPointerDown}
        onPointerUp={(e) => finish(e, false)}
        onPointerCancel={(e) => finish(e, true)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {spec.keys.map(keyButton)}
        {balloon && (
          <span className="wpk-balloon" style={{ left: balloon.left, top: balloon.top }} aria-hidden="true">
            {balloon.id.toUpperCase()}
          </span>
        )}
      </div>
    </div>
  );
}
