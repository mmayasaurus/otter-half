// Still Water: small, private, offline ways to settle. Routes, presence, and the care-log housekeeping.
import { useEffect, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { useConnection, usePartner } from '@/core/sdk';
import { getPattern, lengthsFor, SOUNDSCAPES, useBreathPrefs } from '@/kits/pet-calm-kit';
import { CareToast, useCovePresence, useShareDefault } from '@/kits/pet-cove-kit';
import { useQuery } from './bridge';
import { lengthWords } from './logic/care';
import { isBreathId, variantOf } from './logic/menu';
import { resolveRedirect } from './logic/params';
import { Breath } from './screens/Breath';
import { Done } from './screens/Done';
import { Listen } from './screens/Listen';
import { Menu } from './screens/Menu';
import { Patterns } from './screens/Patterns';
import { Sweep } from './screens/Sweep';
import { Tide } from './screens/Tide';
import { Unknot } from './screens/Unknot';
import { collectLeftovers, drainOutbox, forgetResult, hideToast, noteScreen, recoverLeftovers, startVisit, useRecents, useShownResult, useUnknotPrefs } from './store';
import './ui/calm.css';

export default function App() {
  // Before any screen below can start a session under the same key.
  useState(collectLeftovers);
  useCovePresence();
  useHousekeeping();
  return (
    <>
      <Route />
      <ResultToast />
    </>
  );
}

function useHousekeeping(): void {
  const { path } = useNav();
  useEffect(() => {
    noteScreen(path);
    return () => noteScreen(null);
  }, [path]);

  const { online } = useConnection();
  const partner = usePartner();
  const [shareDefault] = useShareDefault('calm');
  const once = useRef(false);

  useEffect(() => {
    if (once.current) return;
    once.current = true;
    startVisit();
    recoverLeftovers({ paired: partner !== null, shareDefault }, (meta, summary) => {
      const breath = isBreathId(meta.ref) ? getPattern(meta.ref) : undefined;
      return {
        patternName: breath?.name,
        lengthLabel: lengthWords('', { completed: false, minutes: summary.minutes }),
        scapeName: SOUNDSCAPES.find((s) => s.id === meta.ref)?.name,
      };
    });
  }, [partner, shareDefault]);

  useEffect(() => {
    if (online) void drainOutbox();
  }, [online]);
}

/** One toast for every screen: a session that ends on the way out is still celebrated on the next one. */
function ResultToast() {
  const result = useShownResult();
  const { online } = useConnection();
  if (!result) return null;
  // The offline strip of the app pushes every footer up; the toast, fixed to the screen, has to move with it.
  // `transform` makes this box, and not the screen, the thing the toast is fixed to.
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-55" style={{ bottom: online ? 0 : '3.5rem', transform: 'translateZ(0)' }}>
      <CareToast
        key={result.entry.id}
        result={result}
        onDone={() => hideToast(result)}
        onUndo={(ok) => {
          if (ok) forgetResult(result.entry.id);
        }}
      />
    </div>
  );
}

function Route() {
  const nav = useNav();
  const query = useQuery();
  const target = useRedirect();
  if (target) return null;
  switch (nav.path) {
    case '/breath':
      return <Patterns />;
    case '/breath/go':
      return <Breath key={`${query.pattern}:${query.lee}`} />;
    case '/sweep':
      return <Sweep />;
    case '/unknot':
      return <Unknot />;
    case '/sound':
      return <Listen />;
    case '/lee/tide':
      return <Tide />;
    case '/done':
      return <Done key={`${query.tool}:${query.ref}`} />;
    default:
      return <Menu key={query.intent ?? ''} />;
  }
}

/** Entry links all arrive at `/`; whatever names a tool moves on before anything is drawn. */
function useRedirect(): string | null {
  const nav = useNav();
  const query = useQuery();
  const recents = useRecents();
  const [breath] = useBreathPrefs();
  const [unknot] = useUnknotPrefs();
  const pace = { gentler: breath.gentler, skipHolds: breath.skipHolds };
  let target: string | null = null;
  if (nav.path === '/') {
    target = resolveRedirect(query, {
      lengths: (id) => (isBreathId(id) ? lengthsFor(getPattern(id), pace).map((l) => l.seconds) : null),
      lastSeconds: (id) => (isBreathId(id) ? (variantOf(recents, id).seconds ?? (breath.patternId === id ? breath.seconds : undefined)) : undefined),
      lastStops: unknot.stops,
      hasScape: (id) => SOUNDSCAPES.some((s) => s.id === id),
    });
  } else if (nav.path === '/breath/go' && !isBreathId(query.pattern)) {
    target = '/breath';
  } else if (nav.path === '/done' && !query.tool) {
    target = '/';
  }
  useEffect(() => {
    if (target) nav.go(target, { replace: true });
  }, [target, nav]);
  return target;
}

