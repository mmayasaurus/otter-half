// A partner's otter inside party screens. Three tiers, decided once per mount (spec 4.3):
//   1. pet-otter-kit's OtterAvatar when that kit is present (found through otterBridge, no static import)
//   2. the platform OtterAvatar when `who.otter` is given
//   3. a disc in the identity colour with the initial
import { Component, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { OtterAvatar as PlatformOtter } from '@/core/ui';
import { MoodGlyph } from './glyphs';
import { clampOtterSize, initialOf, readableInk, safeColor, snapOtterSize } from './logic';
import { loadOtterKit, peekOtterKit } from './otterBridge';
import type { OtterKitLike } from './otterBridge';
import { cx, useMotion } from './parts';
import type { OtterMood, PartnerOtterProps } from './types';

const REACTION_CALL: Partial<Record<OtterMood, string>> = { curious: 'coo', delighted: 'chirp', smug: 'chuckle' };
const REACTION_GAP_MS = 1500;
/** Stage moods whose NAME the platform OtterAvatar's `mood` prop accepts (its moods: calm, happy, excited, sleepy,
 *  love, worried). Only these are passed through; every other mood shows the kit's own badge instead. */
const PLATFORM_MOODS: Partial<Record<OtterMood, 'sleepy'>> = { sleepy: 'sleepy' };

class Guard extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  componentDidCatch(): void {
    this.props.onError();
  }
  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

/** Tier 1 must actually draw something. The kit promises a drawing on the first render, so an avatar without one
 *  is treated like one that threw: the next tier takes over and there is never a hole where a partner should be. */
function KitOtter(p: { onEmpty: () => void; children: ReactNode }): JSX.Element {
  const box = useRef<HTMLSpanElement | null>(null);
  const { onEmpty } = p;
  const report = useRef(onEmpty);
  report.current = onEmpty;
  useLayoutEffect(() => {
    if (box.current && !box.current.querySelector('svg, img, canvas')) report.current();
  }, []);
  return <span ref={box} data-otter-tier="1" className="flex">{p.children}</span>;
}

function Disc(p: { who: PartnerOtterProps['who']; size: number }): JSX.Element {
  const color = safeColor(p.who.color);
  return (
    <span
      data-otter-tier="3"
      className={cx('flex items-center justify-center rounded-full font-display font-bold leading-none ring-2 ring-surface',
        color ? '' : 'bg-primary text-primary-ink')}
      style={{
        width: p.size, height: p.size, fontSize: Math.round(p.size * 0.46),
        ...(color ? { backgroundColor: color, color: readableInk(color) } : null),
      }}
    >
      {initialOf(p.who.name)}
    </span>
  );
}

export function PartnerOtter(p: PartnerOtterProps): JSX.Element {
  const size = clampOtterSize(p.size);
  const mood: OtterMood = p.mood ?? 'idle';
  const deviceMotion = useMotion();
  const motion = p.reducedMotion === undefined ? deviceMotion : !p.reducedMotion;
  const [kit, setKit] = useState<OtterKitLike | null>(() => peekOtterKit() ?? null);
  const [kitFailed, setKitFailed] = useState(false);
  const [platformFailed, setPlatformFailed] = useState(false);
  const [reaction, setReaction] = useState<{ call: string; n: number } | null>(null);
  const [beat, setBeat] = useState(0);
  const lastMood = useRef<OtterMood>(mood);
  const lastReactionAt = useRef(Number.NEGATIVE_INFINITY);

  useEffect(() => {
    let alive = true;
    if (peekOtterKit() === undefined) {
      void loadOtterKit().then((found) => {
        if (alive && found) setKit(found);
      });
    }
    return () => {
      alive = false;
    };
  }, []);

  const tier: 1 | 2 | 3 = kit && !kitFailed ? 1 : p.who.otter && !platformFailed ? 2 : 3;

  // A mood CHANGE after mount: replay the one-shot motion and, in tier 1, let the couple's otter call out.
  useEffect(() => {
    if (lastMood.current === mood) return;
    lastMood.current = mood;
    setBeat((b) => b + 1);
    const call = REACTION_CALL[mood];
    if (!call || p.silent || tier !== 1 || !kit?.OtterReaction) return;
    const t = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (t - lastReactionAt.current < REACTION_GAP_MS) return;
    lastReactionAt.current = t;
    if (!motion) {
      kit.playOtterCall?.(call, { memberId: p.who.id }); // heard, not seen
      return;
    }
    setReaction((r) => ({ call, n: (r?.n ?? 0) + 1 }));
  }, [mood, p.silent, tier, kit, motion, p.who.id]);

  const idleMotion = !motion ? '' : mood === 'sleepy' ? 'psk-slow-bob' : beat > 0 && mood === 'curious' ? 'psk-tilt'
    : beat > 0 && mood === 'delighted' ? 'psk-hop' : '';

  let art: ReactNode;
  if (tier === 1 && kit) {
    const Avatar = kit.OtterAvatar;
    const Reaction = kit.OtterReaction;
    const performing = reaction !== null && Reaction !== undefined && motion;
    art = (
      <Guard onError={() => setKitFailed(true)}>
        {/* The reaction plays in the avatar's own box, over it: it must never push the avatar out of place. */}
        <span className={cx('flex', performing && 'invisible')}>
          <KitOtter onEmpty={() => setKitFailed(true)}>
            <Avatar memberId={p.who.id} size={snapOtterSize(size)} />
          </KitOtter>
        </span>
        {performing && Reaction ? (
          <span data-otter-reaction={reaction.call} className="absolute inset-0 flex items-center justify-center rounded-full bg-surface-2">
            <Reaction key={reaction.n} memberId={p.who.id} call={reaction.call} size={size} onDone={() => setReaction(null)} />
          </span>
        ) : null}
      </Guard>
    );
  } else if (tier === 2 && p.who.otter) {
    art = (
      <Guard onError={() => setPlatformFailed(true)}>
        <span data-otter-tier="2" className="flex">
          <PlatformOtter look={p.who.otter} size={size} mood={PLATFORM_MOODS[mood]} animated={motion} />
        </span>
      </Guard>
    );
  } else {
    art = <Disc who={p.who} size={size} />;
  }

  return (
    <span role="img" aria-label={p.who.name} data-stage="PartnerOtter" data-mood={mood}
      className="relative inline-flex flex-none items-center justify-center align-middle" style={{ width: size, height: size }}>
      <span aria-hidden="true" key={beat} className={cx('flex h-full w-full items-center justify-center', idleMotion)}>
        {art}
      </span>
      {mood !== 'idle' && !(tier === 2 && PLATFORM_MOODS[mood]) ? (
        <span aria-hidden="true" data-mood-badge={mood}
          className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-surface shadow-card">
          <MoodGlyph mood={mood} size={12} />
        </span>
      ) : null}
    </span>
  );
}
