// The picture of one die, with no behaviour: body, texture, pips, or a face-down or empty slot. Internal.
import { useId, type ReactElement } from 'react';
import { Numeral, PipMarks } from './PipFace';
import { diceSkin } from './skins';
import { BLANK, HIDDEN, MAX_SIDES, type DiceSkin, type DiceSkinId } from './types';

/** Is this something a die can show? 1..20, an empty slot, or face down. */
export function isDieValue(value: number): boolean {
  return Number.isInteger(value) && value >= HIDDEN && value <= MAX_SIDES;
}

function Texture({ skin }: { skin: DiceSkin }): ReactElement {
  if (skin.texture === 'speckle') {
    return (
      <g fill={skin.shade}>
        {[[18, 30], [80, 22], [38, 84], [70, 66], [86, 48]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r={1.5} />
        ))}
      </g>
    );
  }
  if (skin.texture === 'ridges') {
    return (
      <g stroke={skin.shade} strokeWidth={1.5} strokeLinecap="round" opacity={0.5}>
        {[14, 32, 50, 68, 86].map((x) => (
          <line key={x} x1={50} y1={94} x2={x} y2={6} />
        ))}
      </g>
    );
  }
  return <rect x={14} y={14} width={72} height={72} rx={13} fill="none" stroke="#fff" strokeWidth={2} opacity={0.35} />;
}

export interface DieArtProps {
  value: number;
  skin: DiceSkinId;
  numerals?: boolean;
  /** A tiny die in a list: with numbers on, the numeral replaces the pips so it can be read. */
  mini?: boolean;
}

export function DieArt({ value, skin: skinId, numerals, mini }: DieArtProps): ReactElement {
  const gradient = `dice-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const skin = diceSkin(skinId);
  const shown = isDieValue(value) ? value : BLANK;
  return (
    <svg viewBox="0 0 100 100" className="block size-full overflow-visible" aria-hidden="true" focusable="false">
      {shown === BLANK ? (
        <rect
          x={5} y={5} width={90} height={90} rx={20}
          fill="none" strokeWidth={2} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" className="stroke-line-strong"
          opacity={0.7}
        />
      ) : (
        <>
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={skin.body} />
              <stop offset="1" stopColor={skin.shade} />
            </linearGradient>
          </defs>
          <rect x={4} y={4} width={92} height={92} rx={20} fill={`url(#${gradient})`} stroke={skin.edge} strokeWidth={2} />
          <Texture skin={skin} />
          <ellipse cx={30} cy={22} rx={16} ry={7} fill="#fff" opacity={0.3} />
          {shown === HIDDEN ? (
            <g fill="none" stroke={skin.edge} strokeWidth={4} strokeLinecap="round">
              {[34, 50, 66].map((y) => (
                <path key={y} d={`M22 ${y} q7 -8 14 0 t14 0 t14 0 t14 0`} />
              ))}
            </g>
          ) : mini && numerals ? (
            <Numeral value={shown} color={skin.pip} height={52} />
          ) : (
            <>
              <PipMarks value={shown} color={skin.pip} />
              {/* The disc hangs over the corner so it never covers the bottom-right pip. */}
              {numerals && shown <= 9 && (
                <g>
                  <circle cx={94} cy={94} r={17} fill={skin.body} stroke={skin.edge} strokeWidth={2} />
                  <text x={94} y={102.5} textAnchor="middle" fontSize={25} fontWeight={700} fill={skin.pip} className="font-body">
                    {shown}
                  </text>
                </g>
              )}
            </>
          )}
        </>
      )}
    </svg>
  );
}

/** A closed padlock. Drawn here, not an emoji, so it looks the same on every phone. */
export function LockGlyph({ className }: { className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" />
      <rect x={5} y={10.5} width={14} height={10} rx={3} fill="currentColor" />
    </svg>
  );
}
