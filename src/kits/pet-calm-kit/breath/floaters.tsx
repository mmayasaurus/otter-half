// Which otters float on the swell, and how: one, two paw to paw, or one beside a soft echo.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useSession } from '@/core/sdk';
import { Otter, OtterPair, type OtterFace, type OtterPose } from '@/kits/pet-otter-kit';
import type { Floater } from './SwellScene';
import { DUET_SIZE, DUET_X, SOLO_SIZE, SOLO_X } from './scene-math';

export const ECHO_FADE_MS = 600;

/** The quantised breath, kept out of React state so only the otters re-render with it. */
export interface BreathStore {
  get(): number;
  set(v: number): void;
  subscribe(fn: () => void): () => void;
}

export function createBreathStore(initial: number): BreathStore {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(v) {
      if (v === value) return;
      value = v;
      listeners.forEach((fn) => fn());
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
}

function WithBreath({ store, children }: { store: BreathStore; children: (breath: number) => ReactNode }) {
  return children(useSyncExternalStore(store.subscribe, store.get, store.get));
}

/**
 * Where the waterline sits in the otter kit's 240 unit rig, and in its 400 x 260 pair scene. In the pair it
 * runs from 154 for the youngest otters to 163 for grown ones; the value between hides either way in the ripple.
 */
const OTTER_WATERLINE = 156 / 240;
const PAIR_WATERLINE = 157 / 260;
/** Scene units wide. The pair scene draws each otter 150 of its 400 units wide: the same size as side by side. */
const PAIR_WIDTH = Math.round((DUET_SIZE * 400) / 150);

export interface FloaterLook {
  pose: OtterPose;
  face: OtterFace;
  /** Bumped at each top-up: the otter gives a tiny wiggle. */
  wiggle: number;
  /** This phone joined after the shared start: slide in from the edge. */
  late: boolean;
}

function EchoRing({ store }: { store: BreathStore }) {
  return (
    <WithBreath store={store}>
      {(b) => (
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r={47 + b * 4}
            fill="none"
            stroke="var(--oh-ink)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeDasharray="0.1 6.2"
            opacity={0.42 + b * 0.24}
          />
        </svg>
      )}
    </WithBreath>
  );
}

type Mode = 'solo' | 'raft' | 'me-first' | 'split';
interface Layer {
  mode: Mode;
  ids: string[];
  echoes: string[];
}

/** Two solid otters are drawn paw to paw when the otter kit's pair can show them in the order that was asked for. */
export function modeFor(ids: string[], echoes: string[], me: string | undefined, members: string[]): Mode {
  if (ids.length < 2) return 'solo';
  if (echoes.length > 0) return 'split';
  if (ids[0] === members[0] && ids[1] === members[1]) return 'raft';
  if (ids[0] === me && members.includes(ids[1])) return 'me-first';
  return 'split';
}

export function useFloaters(otters: string[] | undefined, echo: string[] | undefined, store: BreathStore, look: FloaterLook): Floater[] {
  const { me, space } = useSession();
  const ids = (otters && otters.length > 0 ? otters : [me?.id ?? '']).slice(0, 2);
  const echoes = ids.filter((id) => echo?.includes(id));
  const layer: Layer = { mode: modeFor(ids, echoes, me?.id, (space?.members ?? []).map((m) => m.id)), ids, echoes };

  // When the drawing changes (an echo turns solid) the old layer stays for one fade, exactly as it was.
  const [shown, setShown] = useState(layer);
  const [leaving, setLeaving] = useState<Layer | null>(null);
  if (shown.mode !== layer.mode) {
    setLeaving(shown);
    setShown(layer);
  }
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setLeaving(null), ECHO_FADE_MS + 50);
    return () => clearTimeout(t);
  }, [leaving]);

  const wrap = (node: ReactNode, slides: boolean) => (
    <div className={look.late && slides ? 'pck-slide-in' : undefined}>
      <div key={look.wiggle} className={look.wiggle > 0 ? 'pck-lift' : undefined}>
        {node}
      </div>
    </div>
  );

  const build = ({ mode: m, ids: who, echoes: soft }: Layer, isLeaving: boolean): Floater[] => {
    if (m === 'raft' || m === 'me-first') {
      return [
        {
          key: 'pair',
          x: SOLO_X,
          width: PAIR_WIDTH,
          height: PAIR_WIDTH * 0.65,
          waterline: PAIR_WATERLINE,
          leaving: isLeaving,
          entering: leaving !== null,
          render: (k) =>
            wrap(
              <WithBreath store={store}>
                {(breath) => <OtterPair scene="raft-up" order={m} size={Math.round(PAIR_WIDTH * k)} faces={[look.face, look.face]} breath={breath} label="" />}
              </WithBreath>,
              true,
            ),
        },
      ];
    }
    return who.map((id, i) => {
      const size = m === 'solo' ? SOLO_SIZE : DUET_SIZE;
      const isEcho = soft.includes(id);
      return {
        key: `${m}-${i}`,
        x: m === 'solo' ? SOLO_X : DUET_X[i],
        width: size,
        height: size,
        waterline: OTTER_WATERLINE,
        leaving: isLeaving,
        entering: leaving !== null,
        render: (k: number) =>
          wrap(
            <div className={isEcho ? 'pck-echo' : undefined} data-echo={isEcho ? 'true' : undefined}>
              <div data-body style={{ transition: `opacity ${ECHO_FADE_MS}ms ease` }}>
                <WithBreath store={store}>
                  {(breath) => (
                    <Otter
                      memberId={id || undefined}
                      pose={isEcho ? 'breathe' : look.pose}
                      face={look.face}
                      facing={i === 1 ? 'left' : 'right'}
                      size={Math.round(size * k)}
                      breath={breath}
                      label=""
                    />
                  )}
                </WithBreath>
              </div>
              {isEcho && <EchoRing store={store} />}
            </div>,
            i === 0,
          ),
      };
    });
  };

  const current = build(layer, false);
  return leaving && leaving.mode !== layer.mode ? [...current, ...build(leaving, true)] : current;
}
