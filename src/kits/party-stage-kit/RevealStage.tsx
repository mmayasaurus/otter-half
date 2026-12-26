// The ritual: two sealed faces, then both answers in the same frame. One state change drives both panels;
// there is no per-panel timer and no path that mounts one answer without the other.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, JSX, ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { nodeText, revealAnnouncement } from './a11y';
import { BubbleArt, CardBackPattern, Droplet, VerdictGlyph } from './glyphs';
import { useStageLabels } from './labels';
import { revealTimeline, safeColor } from './logic';
import { PartnerOtter } from './PartnerOtter';
import { cx, tintOf, useCopyGuard, useLargeText } from './parts';
import { partySfx } from './sfx';
import type { OtterMood, RevealStageProps, Verdict, Who } from './types';

type Phase = 'anticipation' | 'popped' | 'settled';

const HIDDEN_TAB_GRACE_MS = 300;
const DROPLETS: readonly [number, number][] = [[-46, -34], [44, -38], [-58, 8], [56, 12], [-30, 44], [34, 46]];
const VERDICT_TONE: Record<Exclude<Verdict, 'none'>, string> = {
  twin: 'bg-accent-soft', split: 'bg-surface-2', discovery: 'bg-pearl-soft',
};

function moodFor(verdict: Verdict): OtterMood {
  return verdict === 'twin' ? 'delighted' : verdict === 'discovery' ? 'curious' : 'idle';
}

function Panel(p: {
  who: Who; mood: OtterMood; phase: Phase; motion: boolean; effect: 'pop' | 'flip'; swell: boolean; alt: boolean;
  label: string; children: ReactNode;
}): JSX.Element {
  const revealed = p.phase !== 'anticipation';
  const bursting = p.phase === 'popped' && p.motion;
  const flip = p.effect === 'flip';

  const sealedFace = flip ? (
    <span className="relative flex h-full min-h-[6rem] w-full items-center justify-center overflow-hidden rounded-[1rem] border-2 border-primary/40 bg-primary-soft">
      <CardBackPattern />
      <span className="relative rounded-full bg-surface p-1 shadow-card">
        <PartnerOtter who={p.who} size={40} reducedMotion={!p.motion} silent />
      </span>
    </span>
  ) : (
    <span className={cx('block', p.motion && (p.alt ? 'psk-bob-alt' : 'psk-bob'))}>
      <BubbleArt size="4.5rem" variant="full" rim={safeColor(p.who.color)} />
    </span>
  );

  let body: ReactNode;
  if (!revealed) {
    body = (
      <div aria-hidden="true" data-sealed-face={p.effect}
        className={cx('flex min-h-[6rem] w-full items-center justify-center', flip ? 'p-0' : '', p.swell && p.motion && 'psk-swell')}>
        {sealedFace}
      </div>
    );
  } else if (flip) {
    body = (
      <div className={cx(bursting && 'psk-flip-scene')}>
        <div className={cx('relative', bursting && 'psk-flip-card psk-flipping')}>
          {bursting ? (
            <div aria-hidden="true" className="psk-flip-face absolute inset-0 flex">{sealedFace}</div>
          ) : null}
          <div data-reveal-content="" className={cx('flex min-h-[6rem] flex-col justify-center', bursting ? 'psk-flip-face psk-flip-back' : !p.motion && p.phase === 'popped' && 'psk-fade')}>
            {p.children}
          </div>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="relative">
        {bursting ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="psk-burst block"><BubbleArt size="4.5rem" variant="full" rim={safeColor(p.who.color)} /></span>
            {DROPLETS.map(([dx, dy], i) => (
              <span key={i} data-droplet="" className="psk-droplet absolute left-1/2 top-1/2 -ml-1.5 -mt-1.5"
                style={{ ['--psk-dx' as string]: `${dx}px`, ['--psk-dy' as string]: `${dy}px` } as CSSProperties}>
                <Droplet size={12} />
              </span>
            ))}
          </div>
        ) : null}
        <div data-reveal-content="" className={cx('flex min-h-[6rem] flex-col justify-center', bursting ? 'psk-content-in' : !p.motion && p.phase === 'popped' && 'psk-fade')}>
          {p.children}
        </div>
      </div>
    );
  }

  return (
    <div role={revealed ? 'group' : undefined} aria-label={revealed ? p.label : undefined} data-reveal-panel=""
      className="flex min-w-0 flex-col rounded-card border-2 border-line bg-surface shadow-card">
      <div aria-hidden={revealed ? undefined : true}
        className="flex items-center gap-2 border-b-[3px] px-3 py-2" style={{ borderBottomColor: tintOf(p.who) }}>
        <PartnerOtter who={p.who} size={40} mood={p.mood} reducedMotion={!p.motion} />
        <span className="min-w-0 text-[0.9375rem] font-extrabold leading-tight text-ink [overflow-wrap:anywhere]">{p.who.name}</span>
      </div>
      <div className="flex flex-1 flex-col justify-center p-3 text-ink">{body}</div>
    </div>
  );
}

export function RevealStage(p: RevealStageProps): JSX.Element {
  const labels = useStageLabels();
  const deviceReduced = useReducedMotion();
  const reduced = p.reducedMotion ?? deviceReduced;
  const motion = !reduced;
  const verdict: Verdict = p.verdict ?? 'none';
  const effect = p.effect ?? 'pop';
  const instant = p.instant === true;

  const [phase, setPhase] = useState<Phase>(instant ? 'settled' : 'anticipation');
  const [swell, setSwell] = useState(false);
  const [aftermath, setAftermath] = useState(instant);

  // The ritual is fixed at mount: later prop changes update in place and never restart it (a new reveal needs a key).
  const plan = useRef({ instant, timeline: revealTimeline(p.delayMs, reduced), reduced });
  // The caller worked out `delayMs` in this render. On a busy phone the effect below runs noticeably later, so the
  // pop is counted from here: otherwise every phone would add its own lag to a moment the two are meant to share.
  const [bornAt] = useState(() => performance.now());
  const live = useRef({ onDone: p.onDone, verdict });
  live.current = { onDone: p.onDone, verdict };
  const popped = useRef(instant);
  const done = useRef(instant);
  const popNow = useRef<(() => void) | null>(null);

  useCopyGuard('RevealStage', [p.caption]);

  useEffect(() => {
    const { timeline, reduced: planReduced } = plan.current;
    if (plan.current.instant) return undefined;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    let alive = true;
    let onVisible: (() => void) | null = null;
    const later = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        timers.delete(id);
        if (alive) fn();
      }, Math.max(0, ms));
      timers.add(id);
      return id;
    };
    const settle = () => {
      setPhase('settled');
      if (done.current) return;
      done.current = true;
      live.current.onDone?.();
    };
    const afterPop = () => {
      later(() => {
        if (live.current.verdict === 'twin') partySfx.twin();
        else if (live.current.verdict === 'discovery') partySfx.discovery();
      }, timeline.verdictSoundAt - timeline.popAt);
      if (timeline.bannerAt <= timeline.popAt) setAftermath(true);
      else later(() => setAftermath(true), timeline.bannerAt - timeline.popAt);
      later(settle, timeline.doneAt - timeline.popAt);
    };
    const pop = () => {
      if (popped.current) return;
      popped.current = true;
      setPhase('popped'); // the single state change: both panels switch in the same render
      partySfx.pop();
      afterPop();
    };
    const due = () => {
      if (popped.current) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        if (onVisible) return;
        onVisible = () => {
          if (document.visibilityState !== 'visible') return;
          if (onVisible) document.removeEventListener('visibilitychange', onVisible);
          onVisible = null;
          later(pop, HIDDEN_TAB_GRACE_MS);
        };
        document.addEventListener('visibilitychange', onVisible);
        return;
      }
      pop();
    };

    if (popped.current) {
      // Remounted effects after the pop (development double-invoke): finish the tail, never replay the pop.
      setAftermath(true);
      later(settle, planReduced ? 300 : 1200);
    } else {
      const spent = Math.max(0, performance.now() - bornAt);
      if (timeline.swellAt !== null) later(() => setSwell(true), timeline.swellAt - spent);
      later(due, timeline.popAt - spent);
      popNow.current = pop;
    }
    return () => {
      alive = false;
      popNow.current = null;
      for (const id of timers) clearTimeout(id);
      timers.clear();
      if (onVisible) document.removeEventListener('visibilitychange', onVisible);
    };
  }, [bornAt]);

  const revealed = phase !== 'anticipation';
  const announcement = revealAnnouncement({
    me: p.me, partner: p.partner, answers: p.answers,
    leftText: nodeText(p.left), rightText: nodeText(p.right), verdict, caption: p.caption,
  }, labels);
  const mood = aftermath ? moodFor(verdict) : 'idle';
  // Side by side, a very large text size would break the names into single letters.
  const large = useLargeText();
  const stack = large || p.layout === 'stack';
  const showBanner = aftermath && verdict !== 'none';
  const rise = motion && phase === 'popped';

  return (
    <div data-stage="RevealStage" data-phase={phase} data-verdict={verdict} className="relative"
      onClick={phase === 'anticipation' ? () => popNow.current?.() : undefined}>
      {instant ? (
        <span className="psk-sr-only">{announcement}</span>
      ) : (
        <div role="status" aria-live="polite" aria-atomic="true" className="psk-sr-only" data-reveal-live="">
          {revealed ? announcement : labels.reveal.ready}
        </div>
      )}
      <div className={cx('relative grid gap-3', stack ? 'grid-cols-1' : 'grid-cols-2')}>
        <Panel who={p.me} mood={mood} phase={phase} motion={motion} effect={effect} swell={swell} alt={false}
          label={labels.reveal.answerOf(p.me.name)}>
          {revealed ? p.left : null}
        </Panel>
        <Panel who={p.partner} mood={mood} phase={phase} motion={motion} effect={effect} swell={swell} alt
          label={labels.reveal.answerOf(p.partner.name)}>
          {revealed ? p.right : null}
        </Panel>
        {showBanner && verdict === 'twin' && rise ? (
          <span aria-hidden="true" data-ripple=""
            className="psk-ripple pointer-events-none absolute left-1/2 top-1/2 -ml-[7rem] -mt-[7rem] h-[14rem] w-[14rem] rounded-full border-[3px] border-accent" />
        ) : null}
      </div>
      {showBanner ? (
        <div data-verdict-banner={verdict}
          className={cx('mt-3 flex items-center justify-center gap-2 rounded-pill px-4 py-2 text-ink', VERDICT_TONE[verdict as Exclude<Verdict, 'none'>], rise && 'psk-rise')}>
          <VerdictGlyph verdict={verdict as Exclude<Verdict, 'none'>} size={24} twinkle={rise && verdict === 'discovery'} />
          <span className="font-display text-[1.125rem] font-semibold leading-tight">{labels.reveal.verdict[verdict as Exclude<Verdict, 'none'>]}</span>
        </div>
      ) : null}
      {aftermath && p.caption ? (
        <p data-reveal-caption="" className={cx('mt-2 text-center text-[0.9375rem] leading-snug text-ink-2', rise && 'psk-rise')}>{p.caption}</p>
      ) : null}
    </div>
  );
}
