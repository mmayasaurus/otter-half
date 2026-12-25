import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Delete, Shuffle } from 'lucide-react';
import { haptics, useReducedMotion } from '@/core/fx';
import { Button, IconButton } from '@/core/ui';
import { copy } from './copy';
import { wordFx } from './fx';
import { Pebble } from './LetterTile';
import { useShake, useWidth } from './pebble';
import { slotMoves } from './rack';
import { rowGap } from './WordRow';
import './play.css';

const LONG_PRESS_MS = 500;
const FLICK_MS = 160;
const SLIDE_MS = 180;
const CAP = 56;
const GAP = 6;

export interface LetterRackProps {
  /** the rack in display order (useRack().order) */
  letters: string[];
  /** rack indices in pick order */
  picked: number[];
  onPick: (i: number) => void;
  onUnpick: (i: number) => void;
  onShuffle: () => void;
  onSubmit: () => void;
  onClear?: () => void;
  values?: number[];
  /** submit is disabled below this; default 3 */
  minLength?: number;
  /** default 'Catch' */
  submitLabel?: string;
  disabled?: boolean;
  shake?: boolean | number;
}

/** A handful of letters, the word being built from them, and the controls. */
export function LetterRack({
  letters, picked, onPick, onUnpick, onShuffle, onSubmit, onClear, values, minLength = 3, submitLabel = copy.rack.submit,
  disabled, shake,
}: LetterRackProps) {
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box, 328);
  const entry = useRef<HTMLDivElement>(null);
  const flash = useShake(entry, shake, still);
  const tiles = useRef<(HTMLSpanElement | null)[]>([]);

  // Shuffled letters slide to their new places.
  const before = useRef(letters);
  useLayoutEffect(() => {
    const old = before.current;
    before.current = letters;
    const moves = still ? null : slotMoves(old, letters);
    moves?.forEach((from, to) => {
      const a = tiles.current[from];
      const b = tiles.current[to];
      if (from === to || !a || !b) return;
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      b.animate?.([{ transform: `translate(${ra.left - rb.left}px, ${ra.top - rb.top}px)` }, { transform: 'none' }], {
        duration: SLIDE_MS,
        easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)',
      });
    });
  }, [letters, still]);

  // An accepted word (submitted, then cleared by the owner) flicks up out of the entry line.
  const submitted = useRef(false);
  const lastPicked = useRef<string[]>([]);
  const [flick, setFlick] = useState<string[] | null>(null);
  useLayoutEffect(() => {
    if (submitted.current && picked.length === 0 && lastPicked.current.length > 0) setFlick(lastPicked.current);
    lastPicked.current = picked.map((i) => letters[i] ?? '');
  }, [picked, letters]);
  useEffect(() => {
    if (!flick) return;
    const timer = setTimeout(() => setFlick(null), FLICK_MS);
    return () => clearTimeout(timer);
  }, [flick]);

  const submit = () => {
    submitted.current = true;
    onSubmit();
    setTimeout(() => {
      submitted.current = false;
    }, 50);
  };

  const hold = useRef<{ timer?: ReturnType<typeof setTimeout>; used: boolean }>({ used: false });
  useEffect(() => {
    const h = hold.current;
    return () => clearTimeout(h.timer);
  }, []);
  const back = () => {
    if (hold.current.used) {
      hold.current.used = false;
      return;
    }
    if (picked.length === 0) return;
    wordFx.backspace();
    onUnpick(picked[picked.length - 1]);
  };
  const holdStart = () => {
    hold.current.used = false;
    clearTimeout(hold.current.timer);
    if (!onClear) return;
    hold.current.timer = setTimeout(() => {
      hold.current.used = true;
      haptics.medium();
      onClear();
    }, LONG_PRESS_MS);
  };
  const holdEnd = () => clearTimeout(hold.current.timer);

  const n = letters.length;
  const twoRows = n > 8 || (n > 6 && width < 400);
  const top = twoRows ? Math.ceil(n / 2) : n;
  // Even rows are pushed half a tile apart so the rack reads as a scatter, not a table.
  const offset = twoRows && n % 2 === 0 ? 0.5 : 0;
  const tile = Math.min(CAP, Math.floor((width - (top - 1) * GAP) / (top + offset)));

  const rackTile = (i: number): ReactNode => {
    const used = picked.includes(i);
    return (
      <span key={i} ref={(el) => { tiles.current[i] = el; }} style={{ width: tile, height: tile }}>
        {used ? (
          <Pebble letter={letters[i]} size="fill" state="ghost" index={i} />
        ) : (
          <Pebble
            letter={letters[i]}
            size="fill"
            index={i}
            value={values?.[i]}
            disabled={disabled}
            onPress={() => {
              wordFx.pick();
              onPick(i);
            }}
          />
        )}
      </span>
    );
  };
  const indices = letters.map((_, i) => i);
  const slots = Math.min(n, picked.length + 1);
  const columns = (count: number) => ({
    gridTemplateColumns: `repeat(${count}, minmax(0, 44px))`,
    gap: rowGap(count, 44),
  });

  return (
    <div ref={box} className="wpk-rackbox" data-still={still ? 'true' : undefined}>
      <div className="wpk-entry" role="group" aria-label={copy.rack.entry}>
        <div ref={entry} className="wpk-row" data-flash={flash ? 'true' : undefined} style={picked.length ? columns(slots) : undefined}>
          {picked.length === 0 && !flick && <p className="text-center text-ink-3">{copy.rack.empty}</p>}
          {picked.map((i) => (
            <Pebble
              key={i}
              letter={letters[i] ?? ''}
              size="fill"
              index={i}
              value={values?.[i]}
              disabled={disabled}
              onPress={() => {
                wordFx.unpick();
                onUnpick(i);
              }}
            />
          ))}
          {picked.length > 0 && picked.length < n && <Pebble letter="" size="fill" index={picked.length} cursor decorative />}
        </div>
        {flick && (
          <div className="wpk-flick" aria-hidden="true">
            <div className="wpk-row" style={columns(flick.length)}>
              {flick.map((ch, i) => <Pebble key={i} letter={ch} size="fill" index={i} decorative />)}
            </div>
          </div>
        )}
      </div>
      <div role="group" aria-label={copy.rack.rack} className="flex flex-col" style={{ gap: GAP }}>
        <div className="wpk-rackrow" style={{ marginRight: offset * tile }}>{indices.slice(0, top).map(rackTile)}</div>
        {twoRows && <div className="wpk-rackrow" style={{ marginLeft: offset * tile }}>{indices.slice(top).map(rackTile)}</div>}
      </div>
      <div className="flex items-center gap-3">
        <IconButton
          label={copy.rack.shuffle}
          icon={Shuffle}
          size="lg"
          variant="soft"
          disabled={disabled}
          onClick={() => {
            wordFx.shuffle();
            onShuffle();
          }}
        />
        <Button block className="flex-1" disabled={disabled || picked.length < minLength} onClick={submit}>{submitLabel}</Button>
        <IconButton
          label={copy.rack.backspace}
          icon={Delete}
          size="lg"
          variant="soft"
          disabled={disabled || picked.length === 0}
          onPointerDown={holdStart}
          onPointerUp={holdEnd}
          onPointerLeave={holdEnd}
          onPointerCancel={holdEnd}
          onClick={back}
        />
      </div>
    </div>
  );
}
