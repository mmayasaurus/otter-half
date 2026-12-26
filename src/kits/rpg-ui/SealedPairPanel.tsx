import { useEffect, useLayoutEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { Button, cx } from '@/core/ui';
import { useRpgUi } from './context';
import { COPY, SEAL_COPY, say, type Line } from './copy';
import { LockGlyph, RopeEnd } from './glyphs';
import { useBusy, useMotionMode, useTimeline, type Beat } from './motion';
import { RevealStage, SealArt } from './reveal-art';
import { rpgHaptics, rpgSfx } from './sfx';
import { SkipButton } from './Skip';
import type { RevealStyle, SealState, SealedPairPanelProps } from './types';

/** When each style makes its noise. */
const CRACK: Record<RevealStyle, number> = { shell: 540, kettle: 300, envelope: 450 };
const SHOW = 800;
const END = 1100;
const CALM_END = 200;
/** A second tap on Seal lands on whatever took its place; for this long after the reveal starts, that does nothing. */
const DOUBLE_TAP = 400;

const Dots = ({ lively, label }: { lively: boolean; label: string }): JSX.Element => (
  <span className={cx('rpgu-dots', lively && 'rpgu-a-dots')} role="img" aria-label={label}><i /><i /><i /></span>
);

interface SlotProps { look: 'open' | 'sealed' | 'empty'; head: ReactNode; tag?: ReactNode; aside?: ReactNode; motion?: string; veiled?: boolean; children?: ReactNode; testId: string }
function Slot({ look, head, tag, aside, motion, veiled, children, testId }: SlotProps): JSX.Element {
  return (
    <div className={cx('rpgu-slot', motion)} data-look={look} data-testid={testId}>
      <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1" style={veiled ? { visibility: 'hidden' } : undefined}>
        <span className="min-w-0 font-display text-base leading-tight font-semibold wrap-anywhere">{head}</span>{tag}{aside}
      </div>
      {children}
    </div>
  );
}

export function SealedPairPanel(p: SealedPairPanelProps): JSX.Element {
  const {
    state, partnerName, mine, theirs, onSeal, onUnseal, revealStyle = 'shell', what = 'plan', canSeal = true, sealHint, open = false,
    theirsBy = 'partner', revealed = false, onRevealed, revealKey = 'r', partnerActive, offline, layout = 'stack', footer,
  } = p;
  const copy = SEAL_COPY[what];
  const ui = useRpgUi();
  const quiet = p.quiet ?? ui.quiet;
  const mode = useMotionMode();
  const heading = useRef<HTMLHeadingElement>(null);
  const [told, setTold] = useState('');
  const { busy, press } = useBusy(JSON.stringify([state, revealKey, canSeal]));
  const v = { partner: partnerName };

  // ----- the reveal -----
  const both = state === 'both';
  const crack = (): void => {
    if (quiet) return;
    if (revealStyle === 'kettle') rpgSfx.kettle();
    else if (revealStyle === 'envelope') sfx.play('flip');
    else rpgSfx.reveal();
    rpgHaptics.reveal();
  };
  const beats: Beat[] = open ? [] : mode === 'normal'
    ? [{ at: 300, ...(CRACK[revealStyle] === 300 && { run: crack }) }, ...(CRACK[revealStyle] === 300 ? [] : [{ at: CRACK[revealStyle], run: crack }]), { at: SHOW }]
    : [{ at: 0, run: crack }];
  const line = useTimeline({
    armKey: both && !revealed ? revealKey : null, beats, end: mode === 'calm' ? CALM_END : END, instant: open || mode === 'quick',
    onEnd: () => {
      onRevealed?.();
      if (open) return;
      setTold(say(COPY.areOpen, { what: say(copy.both) }));
      heading.current?.focus({ preventScroll: true });
    },
  });
  useEffect(() => { if (!both) setTold(''); }, [both, revealKey]);
  const staged = both && line.playing && mode === 'normal';
  const hidden = staged && line.t < SHOW;
  const entering = both && line.playing && (mode === 'calm' ? 'rpgu-fade' : !hidden && 'rpgu-a-rise');

  // The feature's footer takes the place of the Seal button. It keeps its room but waits until the reveal is over.
  const [settling, setSettling] = useState(false);
  const wasBoth = useRef(both);
  useLayoutEffect(() => {
    const live = both && !wasBoth.current;
    wasBoth.current = both;
    setSettling(live);
    if (!live) return undefined;
    const timer = setTimeout(() => setSettling(false), DOUBLE_TAP);
    return () => clearTimeout(timer);
  }, [both]);
  const footerWaits = both && (line.playing || settling);

  // ----- sealing feedback, on changes only -----
  const seen = useRef<{ state: SealState; key: string }>({ state, key: revealKey });
  const [pulse, setPulse] = useState({ mine: 0, theirs: 0 });
  useEffect(() => {
    const before = seen.current;
    seen.current = { state, key: revealKey };
    if (before.state === state || before.key !== revealKey) return;
    if (state === 'mine-sealed') {
      if (!quiet) sfx.play('place');
      if (!quiet) rpgHaptics.seal();
      setPulse((n) => ({ ...n, mine: n.mine + 1 }));
    } else if (state === 'theirs-sealed') {
      if (!quiet) sfx.play('pop', { volume: 0.5 });
      setPulse((n) => ({ ...n, theirs: n.theirs + 1 }));
    }
  }, [state, revealKey, quiet]);

  const mineSealed = state === 'mine-sealed';
  const theirsSealed = state === 'theirs-sealed';
  const lively = mode === 'normal';
  const tag = (line_: Line, lock = false): JSX.Element => <span className="rpgu-tag" data-size="sm" data-tone="shell">{lock && <LockGlyph size={11} />}{say(line_)}</span>;
  const dots = partnerActive && !both && <Dots lively={lively} label={say(COPY.here, v)} />;
  const theirHead = both && theirsBy === 'fray' ? say(COPY.byFray, { hero: partnerName }) : both ? say(COPY.theirsWhat, { ...v, what: copy.noun }) : say(COPY.theirs, v);
  const sealedLine = say(/^[aeiou]/.test(copy.noun) ? COPY.sealedByAn : COPY.sealedBy, { ...v, what: copy.noun });
  const status = mineSealed ? copy.mine : theirsSealed ? copy.theirs : undefined;

  const mySlot = (
    <Slot
      testId="slot-mine" veiled={hidden} look={mineSealed ? 'sealed' : 'open'} head={say(COPY.yours)} motion={mineSealed && lively && pulse.mine > 0 ? 'rpgu-a-close' : undefined}
      tag={mineSealed && tag(what === 'answer' ? COPY.tagPrivate : COPY.tagSealed, true)}
    >
      <div className={cx(entering)} style={hidden ? { visibility: 'hidden' } : undefined}>{mine}</div>
      {offline && mineSealed && <p className="mt-2 text-sm leading-snug font-semibold text-ink-2">{say(COPY.travels)}</p>}
    </Slot>
  );
  const theirSlot = (
    <Slot
      testId="slot-theirs" veiled={hidden} look={both || open ? 'open' : theirsSealed ? 'sealed' : 'empty'} motion={theirsSealed && lively && pulse.theirs > 0 ? 'rpgu-a-pulse' : undefined}
      head={<span className="inline-flex items-center gap-1.5">{both && theirsBy === 'fray' && <RopeEnd size={20} />}{theirHead}</span>} tag={open && tag(COPY.tagOpen)} aside={dots}
    >
      {both || open ? (
        <div className={cx(entering)} style={hidden ? { visibility: 'hidden' } : undefined}>{theirs}</div>
      ) : theirsSealed ? (
        <div className={cx('flex items-center', layout === 'split' ? 'flex-col gap-1 text-center' : 'gap-3')}><SealArt style={revealStyle} /><p className="min-w-0 leading-snug font-semibold wrap-anywhere">{sealedLine}</p></div>
      ) : (
        <p className="leading-snug text-ink-2 wrap-anywhere">{say(copy.empty, v)}</p>
      )}
    </Slot>
  );

  return (
    <section className="flex flex-col gap-3" aria-label={say(copy.both)} data-state={state}>
      {both && <h2 ref={heading} tabIndex={-1} className="rpgu-focus font-display text-lg leading-tight font-semibold" style={hidden ? { opacity: 0 } : undefined}>{say(copy.both)}</h2>}
      <div className="relative" onClick={staged && !settling ? line.skip : undefined}>
        <div className={layout === 'split' ? 'grid grid-cols-2 gap-2.5' : 'flex flex-col gap-2.5'}>{mySlot}{theirSlot}</div>
        {staged && <RevealStage style={revealStyle} t={line.t}><SkipButton onSkip={line.skip} /></RevealStage>}
      </div>
      <p className="oh-sr" aria-live="polite">{told}</p>
      {!both && (
        <div className="flex flex-col items-center gap-2 text-center">
          {status && <p className="max-w-full leading-snug font-semibold text-ink-2 wrap-anywhere" role="status">{say(status, v)}</p>}
          {!mineSealed && onSeal && (
            <Button block size="lg" disabled={!canSeal} loading={busy === 'seal'} onClick={() => { if (canSeal && press('seal')) onSeal(); }}>{say(copy.seal)}</Button>
          )}
          {!mineSealed && !canSeal && sealHint && <p className="max-w-full text-sm leading-snug text-ink-2 wrap-anywhere">{sealHint}</p>}
          {mineSealed && onUnseal && (
            <Button variant="secondary" loading={busy === 'unseal'} onClick={() => { if (press('unseal')) onUnseal(); }}>{say(COPY.unseal)}</Button>
          )}
        </div>
      )}
      {footer && <div className="flex flex-col gap-3" data-testid="seal-footer" inert={footerWaits} style={staged ? { visibility: 'hidden' } : undefined}>{footer}</div>}
    </section>
  );
}
