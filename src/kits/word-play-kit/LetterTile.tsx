import type { CSSProperties } from 'react';
import { useReducedMotion } from '@/core/fx';
import type { Mark, MemberId } from '@/kits/word-kit';
import { DotUnder, WaveUnder } from './glyphs';
import { showLetter, tileLabel } from './marks';
import { drawn, useOwnerStyle } from './owner';
import { OwnerBadge } from './OwnerBadge';
import { pebbleRadius } from './pebble';
import type { TileSize, TileState } from './types';
import './play.css';

export interface LetterTileProps {
  /** one lowercase letter, 'qu', or '' for an empty slot; shown uppercase ('Qu') */
  letter: string;
  /** default 'md' */
  size?: TileSize;
  mark?: Mark;
  state?: TileState;
  owner?: MemberId;
  value?: number;
  /** present: renders a <button>; absent: role="img" */
  onPress?: () => void;
  disabled?: boolean;
  /** picks one of the four pebble outlines; default from the letter */
  index?: number;
  /** overrides the generated aria-label */
  label?: string;
}

/** The pebble's body: fill, outline and extra shape. Shared by tiles and key caps. */
export function PebbleFace({ mark, index, letter }: { mark?: Mark; index?: number; letter?: string }) {
  return (
    <span
      className="wpk-face"
      data-mark={mark}
      style={{ '--wpk-pebble': pebbleRadius(index, letter) } as CSSProperties}
      aria-hidden="true"
    />
  );
}

export function UnderMark({ mark }: { mark?: Mark }) {
  if (mark === 'adrift') return <WaveUnder className="wpk-under" />;
  if (mark === 'gone') return <DotUnder className="wpk-under" />;
  return null;
}

/** `cursor` and `decorative` are for the kit's own rows. */
export function Pebble({
  letter, size = 'md', mark, state = 'idle', owner, value, onPress, disabled, index, label, cursor, decorative,
}: LetterTileProps & { cursor?: boolean; decorative?: boolean }) {
  const still = useReducedMotion();
  const styleOf = useOwnerStyle();
  const ownerStyle = owner === undefined ? null : styleOf(owner);
  const name = label ?? tileLabel({ letter, mark, state, ownerName: ownerStyle?.name, value });
  const body = (
    <>
      <PebbleFace mark={mark} index={index} letter={letter} />
      {letter && (
        <span className="wpk-letter" data-wide={letter.length > 1 ? 'true' : undefined} aria-hidden="true">
          {showLetter(letter)}
        </span>
      )}
      <UnderMark mark={mark} />
      {state === 'locked' && <span className="wpk-knot" aria-hidden="true" />}
      {ownerStyle && (
        <>
          <span className="wpk-ownerbar" data-pattern={ownerStyle.pattern} style={{ '--wpk-owner': drawn(ownerStyle.color) } as CSSProperties} aria-hidden="true" />
          {size !== 'sm' && <span className="wpk-corner" aria-hidden="true"><OwnerBadge owner={ownerStyle.memberId} size="xs" /></span>}
        </>
      )}
      {value !== undefined && <span className="wpk-value" aria-hidden="true">{value}</span>}
    </>
  );
  const shared = {
    className: 'wpk-tile',
    'data-size': size,
    'data-state': state,
    'data-mark': mark,
    'data-cursor': cursor ? 'true' : undefined,
    'data-still': still ? 'true' : undefined,
  } as const;
  if (onPress) {
    return (
      <button type="button" {...shared} onClick={onPress} disabled={disabled} aria-label={name}>
        {body}
      </button>
    );
  }
  if (decorative) return <span {...shared} aria-hidden="true">{body}</span>;
  return <span {...shared} role="img" aria-label={name}>{body}</span>;
}

/** One letter pebble. Give it `onPress` to make it a button; it plays no sound by itself. */
export function LetterTile(props: LetterTileProps) {
  return <Pebble {...props} />;
}
