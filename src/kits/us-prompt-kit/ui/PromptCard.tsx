import { useEffect, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { ChevronDown, Clock3, Eye, Feather, Fish, RefreshCw, Undo2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Variants } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { day as days, useMySetting } from '@/core/services';
import { Button, Card, Menu, cx } from '@/core/ui';
import { sayDay } from '../days';
import { COPY, renderText, timeChip } from '../text';
import type { CustomPrompt, DealtCard, Depth, Prompt } from '../types';
import { DepthBadge } from './DepthBadge';
import { PawsOverEyesOtter } from './cameos';
import { usePeople } from './people';
import './prompts.css';

export interface PromptCardProps {
  prompt: Prompt | CustomPrompt | DealtCard;
  size?: 'full' | 'compact' | 'table';
  showWhy?: boolean | 'toggle';
  onSwap?(): void;
  onRetire?(): void;
  onUnveil?(): void;
  extraActions?: { label: string; icon?: ReactNode; onSelect(): void }[];
}

interface Face {
  id: string; text: string; why?: string; depth: Depth; secs?: number; memory?: string;
  custom: boolean; askedBy?: string; askedFor?: string; echoDay?: string; veiled: string | null; canSwap: boolean;
}

const VEIL = { topic: COPY.veiled, depth: COPY.veiledDepth, retired: COPY.veiledRetired };

function faceOf(p: PromptCardProps['prompt']): Face {
  if ('prompt' in p) {
    return {
      id: p.prompt.id, text: p.prompt.text, depth: p.prompt.depth, secs: p.prompt.secs, custom: p.source === 'custom',
      veiled: p.veiled ? VEIL[p.veiledFor ?? 'topic'] : null, canSwap: !p.held && p.swapsLeft > 0,
      ...(p.prompt.why ? { why: p.prompt.why } : {}), ...(p.vars?.memory ? { memory: p.vars.memory } : {}),
      ...(p.askedBy ? { askedBy: p.askedBy } : {}), ...(p.askedFor ? { askedFor: p.askedFor } : {}),
      ...(p.echoOf ? { echoDay: p.echoOf.day } : {}),
    };
  }
  if ('by' in p) {
    return { id: `cu.${p.id}`, text: p.text, depth: p.depth, custom: true, askedBy: p.by, askedFor: p.for, veiled: null, canSwap: true };
  }
  return {
    id: p.id, text: p.text, depth: p.depth, secs: p.secs, custom: p.pack === 'custom', veiled: null, canSwap: true,
    ...(p.why ? { why: p.why } : {}),
  };
}

const FLIP: Variants = {
  hidden: { rotateY: -90, scaleY: 1 },
  shown: { rotateY: 0, scaleY: [1, 0.965, 1], transition: { rotateY: { duration: 0.22, ease: 'easeOut' }, scaleY: { delay: 0.14, duration: 0.2 } } },
  gone: { rotateY: 90, transition: { duration: 0.18, ease: 'easeIn' } },
};
const FADE: Variants = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: { duration: 0.075 } },
  gone: { opacity: 0, transition: { duration: 0.075 } },
};

/** The card itself. It flips when the prompt changes, and says the new question to screen readers. */
export function PromptCard(props: PromptCardProps): ReactElement {
  const face = faceOf(props.prompt);
  const people = usePeople();
  const still = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const tapped = useRef(false);                 // my own tap on "swap": keep the keyboard focus on the new card
  const last = useRef(face.id);
  const [said, setSaid] = useState('');
  const spoken = face.veiled ?? renderText(face.text, { me: people.myName, partner: people.partnerName, memory: face.memory });

  useEffect(() => {
    if (last.current === face.id) return;
    last.current = face.id;
    setSaid(spoken);
    sfx.play('flip');
    haptics.light();
  }, [face.id, spoken]);

  const landed = (): void => {
    if (!tapped.current) return;
    tapped.current = false;
    if (document.activeElement && document.activeElement !== document.body) return;
    (root.current?.querySelector<HTMLElement>('[data-pk-swap]') ?? root.current)?.focus({ preventScroll: true });
  };

  return (
    <div ref={root} className="pk-stage" tabIndex={-1}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={face.id} className="pk-flip" variants={still ? FADE : FLIP} initial="hidden" animate="shown" exit="gone"
          onAnimationComplete={(name) => (name === 'shown' ? landed() : undefined)}
        >
          <Front {...props} face={face} onSwap={props.onSwap && (() => { tapped.current = true; props.onSwap?.(); })} />
        </motion.div>
      </AnimatePresence>
      <p className="oh-sr" aria-live="polite">{said}</p>
    </div>
  );
}

function Front({ face, size = 'full', showWhy = 'toggle', onSwap, onRetire, onUnveil, extraActions }: PromptCardProps & { face: Face }): ReactElement {
  const { me, myName, partnerName, nameOf } = usePeople();
  if (face.veiled) {
    return (
      <Card className="pk-card" padded={size === 'compact' ? 'md' : 'lg'} data-size={size}>
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <PawsOverEyesOtter member={me} />
          <p className="max-w-[20rem] text-base text-ink-2">{face.veiled}</p>
          {onUnveil && <Button variant="ghost" size="sm" icon={Eye} onClick={onUnveil}>Show me anyway</Button>}
        </div>
      </Card>
    );
  }
  const text = renderText(face.text, { me: myName, partner: partnerName, memory: face.memory });
  const actions = [
    ...(extraActions ?? []).map((a) => ({ label: a.label, onSelect: a.onSelect, ...(a.icon ? { icon: a.icon as ReactElement } : {}) })),
    ...(onRetire && !face.custom ? [{ label: 'Not for us', icon: Fish, onSelect: onRetire }] : []),
  ];
  const ribbon = face.echoDay
    ? { icon: <Undo2 size={16} aria-hidden="true" />, text: `Still true? · you both answered on ${sayDay(face.echoDay, days.today())}` }
    : face.custom
      ? { icon: <Feather size={16} aria-hidden="true" />, text: face.askedBy === me?.id && face.askedFor === 'both' ? 'One you two wrote' : `A question from ${face.askedBy === me?.id ? 'you' : nameOf(face.askedBy ?? '')}` }
      : null;
  return (
    <Card className="pk-card" padded={size === 'compact' ? 'md' : 'lg'} data-size={size} data-depth={face.depth}>
      <SeaFloor depth={face.depth} />
      <div className="relative flex min-w-0 flex-col gap-3">
        <div className="flex min-h-11 items-start gap-1">
          <div className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
            <DepthBadge depth={face.depth} size={size === 'compact' ? 'sm' : 'md'} />
            {face.secs !== undefined && (
              <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink-2">
                <Clock3 size={15} aria-hidden="true" className="flex-none" />{timeChip(face.secs)}
              </span>
            )}
          </div>
          {actions.length > 0 && <span className="-mr-2 flex-none"><Menu label="More for this question" items={actions} /></span>}
        </div>
        {ribbon && <p className="pk-ribbon">{ribbon.icon}<span className="min-w-0">{ribbon.text}</span></p>}
        <p className={cx('pk-text font-display', `pk-text--${size}`)}>{text}</p>
        {(face.why || onSwap) && (
          <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
            {face.why && showWhy !== false && <div className="min-w-0 flex-1 basis-40"><Why text={face.why} mode={showWhy} /></div>}
            {onSwap && face.canSwap && (
              <Button data-pk-swap="" className="ml-auto" variant="secondary" size="sm" icon={RefreshCw} aria-label="Swap this question" onClick={onSwap}>Swap</Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

function Why({ text, mode }: { text: string; mode: true | 'toggle' }): ReactElement {
  const [open, setOpen] = useMySetting('us-prompt-kit.showWhy', false);
  const [local, setLocal] = useState<boolean | null>(null);          // works before the setting has synced, and signed out
  const { me } = usePeople();
  if (mode === true) return <p className="text-sm text-ink-2">{text}</p>;
  const shown = local ?? open;
  return (
    <>
      <button
        type="button" aria-expanded={shown} className="pk-why"
        onClick={() => {
          setLocal(!shown);
          if (me) setOpen(!shown).catch(() => setLocal(null));        // signed out: nothing to remember
        }}
      >
        <ChevronDown size={16} aria-hidden="true" className={cx('transition-transform', shown && 'rotate-180')} />Why this one?
      </button>
      {shown && <p className="pb-1 text-sm text-ink-2">{text}</p>}
    </>
  );
}

/** A quiet strip of water at the foot of the card: one more wave for each step down. */
function SeaFloor({ depth }: { depth: Depth }): ReactElement {
  return (
    <svg className="pk-sea" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: depth }, (_, i) => {
        const y = 48 - i * 11;
        return <path key={i} d={`M0 ${y} q25 -${7 + i} 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 V60 H0Z`} />;
      })}
    </svg>
  );
}
