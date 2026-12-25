// Small things drawn in code: crates and their emblems, the welcome basket, clams, gifts, rope, key charm.
import type { ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import type { Emblem } from '../content/crates';
import type { WelcomeGiftId } from '../types';

const INK = '#5a3b22';
const WOOD = '#cf9a60';
const WOOD_DARK = '#a8743f';
const WOOD_LIGHT = '#e3b982';
const ROPE = '#ecd9ae';

/** Drawn on a 24-unit square, in one colour so it reads as a stencil on wood. */
const EMBLEMS: Record<Emblem, ReactElement> = {
  clam: <path d="M12 19C6 19 2.5 15 2.5 11.5 2.5 7.5 7 4.5 12 4.5s9.5 3 9.5 7C21.5 15 18 19 12 19zM12 19V7M12 19 6.5 8.5M12 19l5.5-10.5" />,
  dice: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth="3" /></>,
  pencil: <path d="M5 19l1-4.5L15.5 5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L9.5 18zM13.5 7l3.5 3.5M13 20h6" />,
  compass: <><circle cx="12" cy="12" r="8.5" /><path d="M15.5 8.5l-2 5-5 2 2-5z" fill="currentColor" /></>,
  quill: <path d="M5 20c1-8 5-14 14-16-1 9-6 12-11.5 12M9 13c3-1 5-3 6.5-5.5" />,
  photo: <><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><path d="M4 16l4.5-4.5 4 4 2.5-2.5 5 4.5" /><circle cx="15.5" cy="9.2" r="1.3" /></>,
  pearl: <><circle cx="12" cy="12" r="7.5" /><path d="M9 9.5a4.2 4.2 0 0 1 3-1.7" /></>,
};

const STRAW = Array.from({ length: 12 }, (_, i) => ({ x: (i % 6) * 9 - 22, y: -16 - ((i * 7) % 18), r: (i * 47) % 180 - 90 }));

/** `pop` plays the unpacking once: lid up, a puff of straw, the emblem rises. */
export function CrateArt({ emblem, open, pop, dim, size = 72 }: { emblem: Emblem; open?: boolean; pop?: boolean; dim?: boolean; size?: number }): ReactElement {
  const reduced = useReducedMotion();
  const move = pop && !reduced;
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} aria-hidden="true" className="overflow-visible" style={{ opacity: dim ? 0.55 : 1 }}>
      {open && (
        <>
          <motion.g initial={move ? { y: 0, rotate: 0, x: 0 } : false} animate={{ y: -6, x: 8, rotate: 24 }} transition={{ type: 'spring', stiffness: 210, damping: 13 }} style={{ originX: 1, originY: 1 }}>
            <rect x="12" y="24" width="72" height="11" rx="3" fill={WOOD_DARK} />
          </motion.g>
          <path d="M16 44c4-9 8-3 12-8s7 2 11-3 8 3 12-2 7 4 12 0 9 4 13 3l4 12H16z" fill="#f0d692" />
          <motion.g
            initial={move ? { y: 26, opacity: 0 } : false}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: move ? 0.12 : 0, type: 'spring', stiffness: 160, damping: 12 }}
          >
            <circle cx="48" cy="27" r="18" fill="var(--oh-surface)" stroke={INK} strokeOpacity=".25" strokeWidth="1.5" />
            <g transform="translate(34 13) scale(1.17)" fill="none" stroke="var(--oh-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{EMBLEMS[emblem]}</g>
          </motion.g>
          {move && STRAW.map((s, i) => (
            <motion.rect
              key={i} x="46" y="38" width="9" height="2.4" rx="1.2" fill="#e9c971"
              initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
              animate={{ x: s.x * 1.5, y: [0, s.y * 1.7, 34], rotate: s.r * 2, opacity: [1, 1, 0] }}
              transition={{ duration: 0.75, ease: 'easeOut' }}
            />
          ))}
        </>
      )}
      <rect x="12" y="40" width="72" height="46" rx="5" fill={WOOD} />
      <path d="M12 55h72M12 70h72" stroke={WOOD_DARK} strokeWidth="2" />
      <path d="M19 40v46M77 40v46" stroke={WOOD_DARK} strokeWidth="9" />
      <g fill={INK} opacity=".55"><circle cx="19" cy="47" r="1.5" /><circle cx="77" cy="47" r="1.5" /><circle cx="19" cy="79" r="1.5" /><circle cx="77" cy="79" r="1.5" /></g>
      {!open && (
        <>
          <rect x="8" y="30" width="80" height="12" rx="4" fill={WOOD_LIGHT} />
          <path d="M14 36h26M56 36h18" stroke={WOOD_DARK} strokeOpacity=".5" strokeWidth="1.8" strokeLinecap="round" />
          <g transform="translate(33.5 48.5) scale(1.2)" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" opacity=".85">{EMBLEMS[emblem]}</g>
        </>
      )}
      {open && <g transform="translate(37.5 53) scale(.87)" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" opacity=".5">{EMBLEMS[emblem]}</g>}
    </svg>
  );
}

export function BasketArt({ open, bow = '#d2694c', size = 120 }: { open?: boolean; bow?: string; size?: number }): ReactElement {
  const reduced = useReducedMotion();
  return (
    <svg viewBox="0 0 120 110" width={size} height={size * 0.917} aria-hidden="true" className="overflow-visible">
      <path d="M26 54C26 14 94 14 94 54" fill="none" stroke={WOOD_DARK} strokeWidth="6" strokeLinecap="round" />
      <path d="M26 54C26 14 94 14 94 54" fill="none" stroke={WOOD_LIGHT} strokeWidth="2" strokeDasharray="5 7" strokeLinecap="round" />
      {open && <path d="M22 56c6-16 16-10 22-16s14 4 20-2 12 6 18 2 12 6 16 16z" fill="#f6efe0" stroke="#dccfb2" strokeWidth="1.5" />}
      <path d="M14 58h92l-9 40a8 8 0 0 1-8 6H31a8 8 0 0 1-8-6z" fill={WOOD} />
      <g stroke={WOOD_DARK} strokeWidth="2.5" strokeLinecap="round" opacity=".75">
        <path d="M22 70h12M42 70h14M64 70h14M86 70h12M30 80h14M52 80h14M74 80h14M27 91h12M47 91h14M69 91h14" />
        <path d="M38 64v36M60 64v38M82 64v36" opacity=".5" />
      </g>
      <rect x="9" y="52" width="102" height="11" rx="5.5" fill={WOOD_LIGHT} />
      <path d="M16 57.5h88" stroke={WOOD_DARK} strokeWidth="2" strokeDasharray="8 5" strokeLinecap="round" />
      <motion.g
        initial={false}
        animate={open ? { rotate: -38, y: -20, x: -12, opacity: 0 } : { rotate: 0, y: 0, x: 0, opacity: 1 }}
        transition={{ duration: reduced ? 0.15 : 0.5, ease: 'easeOut' }}
        style={{ originX: 0, originY: 1 }}
      >
        <path d="M12 53c4-18 92-18 96 0z" fill={WOOD} />
        <path d="M22 48c10-9 66-9 76 0" fill="none" stroke={WOOD_DARK} strokeWidth="2.5" strokeDasharray="9 6" strokeLinecap="round" />
        <path d="M60 46c-5-12-20-11-19-3 1 6 12 6 19 3zm0 0c5-12 20-11 19-3-1 6-12 6-19 3z" fill={bow} />
        <path d="M57 47l-9 14M63 47l9 14" stroke={bow} strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="60" cy="45" r="4.5" fill={bow} stroke="#00000022" />
      </motion.g>
    </svg>
  );
}

export function ClamArt({ open, color, size = 76 }: { open?: boolean; color: string; size?: number }): ReactElement {
  const reduced = useReducedMotion();
  const shell = 'M8 46C8 24 24 10 40 10s32 14 32 36c-8 4-20 6-32 6S16 50 8 46z';
  return (
    <svg viewBox="0 0 80 76" width={size} height={size * 0.95} aria-hidden="true" className="overflow-visible">
      <motion.g initial={false} animate={{ rotate: open ? -26 : 0, y: open ? -7 : 0 }} transition={{ duration: reduced ? 0 : 0.45, ease: [0.3, 1.5, 0.6, 1] }} style={{ originX: 0.1, originY: 0.9 }}>
        <path d={shell} fill={color} />
        <path d="M40 50V13M40 50 24 16M40 50 56 16M40 50 13 27M40 50l27-23" stroke="#fff" strokeOpacity=".45" strokeWidth="2.5" strokeLinecap="round" />
      </motion.g>
      {open && <ellipse cx="42" cy="49" rx="24" ry="6" fill="#fbe5dc" />}
      {open && <motion.circle cx="42" cy="46" r="6.5" fill="#fdfbf7" stroke="#d9d4e4" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: reduced ? 0 : 0.25 }} />}
      <path d="M8 46c8 5 20 7 32 7s24-2 32-7c-1 14-14 22-32 22S9 60 8 46z" fill={color} />
      <path d="M8 46c8 5 20 7 32 7s24-2 32-7c-1 14-14 22-32 22S9 60 8 46z" fill="#000" opacity=".13" />
      <path d="M40 54v12M29 53l3 12M51 53l-3 12" stroke="#fff" strokeOpacity=".35" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

const GIFT_ART: Record<string, ReactElement> = {
  'gift.driftwood-heart': (
    <>
      <path d="M24 41C10 31 5 24 6 16c1-7 11-10 18 0 7-10 17-7 18 0 1 8-4 15-18 25z" fill="#b98a5b" />
      <path d="M12 17c1 7 5 11 12 17M19 15c1 5 3 9 7 13M34 14c1 6-2 11-7 16" fill="none" stroke="#8a6139" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="32" cy="22" rx="3" ry="2" fill="none" stroke="#8a6139" strokeWidth="1.5" />
    </>
  ),
  'gift.striped-pebble': (
    <>
      <path d="M8 28c0-10 8-17 18-16s15 8 14 16-9 12-17 12S8 36 8 28z" fill="#7d8f98" />
      <path d="M10 22c10 4 20 2 28-4M8 29c12 5 23 3 32-4M12 35c9 3 18 2 25-2" fill="none" stroke="#f3ede0" strokeWidth="2.8" strokeLinecap="round" />
    </>
  ),
  'gift.lantern-jar': (
    <>
      <circle cx="24" cy="28" r="17" fill="#ffcf6b" opacity=".35" />
      <path d="M15 14h18l3 7v17a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V21z" fill="#bfe0dd" />
      <path d="M24 24c5 5 6 9 0 13-6-4-5-8 0-13z" fill="#f2a53b" />
      <rect x="14" y="8" width="20" height="7" rx="2.5" fill="#8f6a45" />
      <path d="M15 8C15 1 33 1 33 8" fill="none" stroke="#5a3b22" strokeWidth="1.8" />
      <path d="M16 22v14" stroke="#fff" strokeOpacity=".8" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  'gift.kelp-bow': (
    <>
      <path d="M24 22C16 8 5 10 6 19s12 8 18 3zM24 22c8-14 19-12 18-3s-12 8-18 3z" fill="#6f9a4e" />
      <path d="M22 24 13 42l6-2 3 4 4-18M26 24l9 18-6-2-3 4" fill="#567d3a" />
      <path d="M11 17c4-1 8 1 11 4M37 17c-4-1-8 1-11 4" stroke="#cfe3a8" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle cx="24" cy="22.5" r="4.5" fill="#48692f" />
    </>
  ),
  'gift.tin-kettle': (
    <>
      <path d="M13 20C13 5 35 5 35 20" fill="none" stroke="#5f6b73" strokeWidth="2.8" />
      <path d="M36 27l8-7 1 3-7 12z" fill="#8c9aa3" />
      <path d="M10 26c0-8 28-8 28 0l2 11a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5z" fill="#a9b7bf" />
      <path d="M14 20h20" stroke="#7c8a93" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24" cy="17" r="2.2" fill="#5f6b73" />
      <path d="M14 28c0 4-1 7-1 9" stroke="#fff" strokeOpacity=".7" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  'gift.star-blanket': (
    <>
      <path d="M7 14l26-6 9 24-26 9z" fill="#5a6fae" />
      <path d="M7 14l26-6 3 8-26 7z" fill="#4a5d97" />
      <path d="M16 41l-3 2M21 39l-2 4M26 37.5 25 42M31 36l-1 4M36 34l0 4M41 32l1 4" stroke="#dfe5fa" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M22 20l1.7 3.3 3.7.3-2.7 2.5.9 3.6-3.3-1.8-3 2 .8-3.7-2.8-2.3 3.6-.5z" fill="#ffd978" />
      <path d="M33 22l1 1.9 2.1.2-1.5 1.5.4 2.1-1.9-1-1.8 1.1.5-2.1-1.6-1.4 2.1-.3z" fill="#ffd978" />
    </>
  ),
};
export function GiftArt({ id, size = 48 }: { id: WelcomeGiftId; size?: number }): ReactElement {
  return <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">{GIFT_ART[id] ?? <EmblemPath />}</svg>;
}
/** A gift this version does not know yet still arrives, as a parcel. */
const EmblemPath = (): ReactElement => (
  <><rect x="8" y="16" width="32" height="24" rx="4" fill={WOOD} /><path d="M24 16v24M8 26h32" stroke={ROPE} strokeWidth="4" /></>
);

/** The rope: two loose ends, loops while waiting, pulled tight when `tight`. */
export function KnotArt({ tight, width = 240 }: { tight: boolean; width?: number }): ReactElement {
  const reduced = useReducedMotion();
  const loose = 'M4 46C50 46 70 12 112 14S158 74 118 74 84 20 132 14 190 46 236 46';
  const pulled = 'M4 46C60 46 92 42 108 34S136 34 132 46 108 60 108 46 180 46 236 46';
  return (
    <svg viewBox="0 0 240 90" width={width} height={width * 0.375} aria-hidden="true">
      {[{ c: '#a5834f', w: 13 }, { c: ROPE, w: 9 }].map(({ c, w }) => (
        <motion.path
          key={w} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"
          initial={{ d: loose }} animate={{ d: tight ? pulled : loose }}
          transition={{ duration: reduced ? 0 : 0.35, ease: 'easeIn' }}
        />
      ))}
      <motion.path
        fill="none" stroke="#c7a56c" strokeWidth="2" strokeDasharray="3 8" strokeLinecap="round"
        initial={{ d: loose }} animate={{ d: tight ? pulled : loose }} transition={{ duration: reduced ? 0 : 0.35, ease: 'easeIn' }}
      />
    </svg>
  );
}

/** A small key on a kelp cord. */
export function KeyCharm({ color, size = 64, flip }: { color: string; size?: number; flip?: boolean }): ReactElement {
  return (
    <svg viewBox="0 0 64 80" width={size} height={size * 1.25} aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M14 0c0 16 10 14 18 24" fill="none" stroke="#6f9a4e" strokeWidth="4" strokeLinecap="round" />
      <path d="M20 6l6-3M24 14l7-1" stroke="#6f9a4e" strokeWidth="3" strokeLinecap="round" />
      <circle cx="34" cy="34" r="12" fill="none" stroke="#d9a441" strokeWidth="7" />
      <path d="M34 47v28M34 62h10M34 72h13" stroke="#d9a441" strokeWidth="7" strokeLinecap="round" />
      <circle cx="34" cy="34" r="5.5" fill={color} />
    </svg>
  );
}
