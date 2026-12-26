// Tide Question — the drawings that are this module's own: two clamshells on the water, an otter with a pencil
// stub, and two otters holding paws. Clamshells come from the seal kit, otters from the UI kit.
import type { ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { DEFAULT_OTTER_LOOK, OtterAvatar, cx } from '@/core/ui';
import type { Member } from '@/core/sdk';
import { Clam } from '@/kits/us-seal-kit';

type ClamLook = 'dim' | 'sealed' | 'ajar' | 'open';
type Mood = 'calm' | 'happy' | 'sleepy';
export interface ClamSide { member: Member | null; name: string; state: ClamLook; mood: Mood; label: string; teaser?: string }

const CLAM = 118;
const GREY = 'var(--oh-line-strong)';

function Side({ side, mirror, wobble }: { side: ClamSide; mirror?: boolean; wobble?: boolean }): ReactElement {
  const still = useReducedMotion();
  return (
    <div className="flex min-w-0 flex-1 basis-32 flex-col items-center gap-1">
      <div className="relative" style={{ width: CLAM, height: CLAM * 0.83 + 26 }}>
        <span className={cx('absolute top-0', mirror ? 'left-3' : 'right-3')}>
          <OtterAvatar look={side.member?.otter ?? DEFAULT_OTTER_LOOK} size={46} mood={side.mood} animated={!still} />
        </span>
        <motion.span
          className="absolute inset-x-0 bottom-0 block"
          animate={wobble && !still ? { rotate: [0, -3, 3, -2, 2, 0] } : { rotate: 0 }}
          transition={wobble && !still ? { duration: 0.9, repeat: Infinity, repeatDelay: 2.4 } : { duration: 0.2 }}
        >
          <span className="block" style={mirror ? { transform: 'scaleX(-1)' } : undefined}>
            <Clam color={side.member?.color ?? GREY} state={side.state} size={CLAM} label={side.label} />
          </span>
        </motion.span>
      </div>
      <p className="max-w-full truncate text-sm font-bold text-ink">{side.name}</p>
      {side.teaser && <Hint text={side.teaser} />}
    </div>
  );
}

function Hint({ text }: { text: string }): ReactElement {
  return <p className="max-w-full rounded-pill border border-line-strong/40 bg-surface px-3 py-1 font-display text-lg text-ink italic [overflow-wrap:anywhere]">“{text}”</p>;
}

/** My partner's clamshell alone, with its line beside it: low enough that my own answer box stays on screen. */
export function ClamAlone({ side, line, wobble }: { side: ClamSide; line: string; wobble?: boolean }): ReactElement {
  const { teaser, ...clam } = side;
  return (
    <div className="relative overflow-hidden rounded-card bg-cove-soft px-3 pt-4 pb-7">
      <Water />
      <div className="relative flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex flex-none"><Side side={clam} mirror wobble={wobble} /></div>
        <div className="flex min-w-0 flex-1 basis-36 flex-col items-start gap-2.5">
          <p className="font-display text-xl leading-snug text-balance text-ink">{line}</p>
          {teaser && <Hint text={teaser} />}
        </div>
      </div>
    </div>
  );
}

/** Two clamshells afloat, mine on the left. */
export function ClamPair({ mine, theirs }: { mine: ClamSide; theirs: ClamSide }): ReactElement {
  return (
    <div className="relative overflow-hidden rounded-card bg-cove-soft px-3 pt-4 pb-8">
      <Water />
      <div className="relative flex flex-wrap items-start justify-center gap-3">
        <Side side={mine} />
        <Side side={theirs} mirror />
      </div>
    </div>
  );
}

function Water(): ReactElement {
  const crest = 'q15 -9 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0';
  return (
    <svg className="absolute inset-x-0 bottom-0 h-14 w-full" viewBox="0 0 360 56" preserveAspectRatio="none" aria-hidden="true">
      <path d={`M-10 20 ${crest} V56 H-10Z`} fill="var(--oh-cove)" opacity="0.15" />
      <path d={`M-28 36 ${crest} V56 H-28Z`} fill="var(--oh-cove)" opacity="0.2" />
    </svg>
  );
}

/** My otter with a pencil stub, scribbling along while I type. */
export function WritingOtter({ me, busy }: { me: Member; busy: boolean }): ReactElement {
  const still = useReducedMotion();
  return (
    <span className="relative inline-block size-11 flex-none" aria-hidden="true">
      <OtterAvatar look={me.otter} size={44} mood={busy ? 'happy' : 'calm'} animated={!still} />
      <motion.svg
        viewBox="0 0 24 24" className="absolute -right-1.5 -bottom-1 size-6"
        animate={busy && !still ? { rotate: [0, -14, 6, -10, 0], x: [0, 2, -1, 2, 0] } : { rotate: 0, x: 0 }}
        transition={busy && !still ? { duration: 0.7, repeat: Infinity } : { duration: 0.15 }}
      >
        <path d="M5 19 6.4 13.6 15.6 4.4a2 2 0 0 1 2.8 0l1.2 1.2a2 2 0 0 1 0 2.8L10.4 17.6Z" fill="var(--oh-shell)" stroke="var(--oh-ink)" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M5 19 6.4 13.6 10.4 17.6Z" fill="#f6e3c5" stroke="var(--oh-ink)" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="m14 6 4 4" stroke="var(--oh-ink)" strokeWidth="1.4" />
      </motion.svg>
    </span>
  );
}

/** A lifetime milestone: the two of you, holding paws. */
export function HoldingPaws({ me, partner }: { me: Member; partner: Member | null }): ReactElement {
  const left = me.otter;
  const right = partner?.otter ?? DEFAULT_OTTER_LOOK;
  return (
    <span className="relative inline-flex items-end justify-center" aria-hidden="true">
      <OtterAvatar look={left} size={76} mood="happy" />
      <OtterAvatar look={right} size={76} mood="happy" />
      <svg viewBox="0 0 60 26" className="absolute -bottom-2 h-7 w-16">
        <path d="M2 24C8 10 18 7 28 12" fill="none" stroke={left.fur} strokeWidth="9" strokeLinecap="round" />
        <path d="M58 24C52 10 42 7 32 12" fill="none" stroke={right.fur} strokeWidth="9" strokeLinecap="round" />
        <circle cx="28" cy="12.5" r="6" fill={left.belly} />
        <circle cx="33.5" cy="13" r="5.5" fill={right.belly} />
      </svg>
    </span>
  );
}
