// Mounted once by the shell inside the signed-in app (spec 4.9). Draws nothing.
import { Suspense, lazy, useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import { getPref, setPref } from '@/core/prefs';
import { session, useConnection, useDoc, useMe, usePartner, useSpace } from '@/core/sdk';
import { MEMBER_COLORS, toast } from '@/core/ui';
import { loadSwitches } from '../consent/store';
import { PERSIST_ASKED_PREF, noteSync } from '../data/health';
import { LIFE, LIFE_ID } from '../data/life';
import { colourToWear, sameColour, wearing, type Worn } from '../platform/colour';
import { ErrorBoundary } from '../platform/ErrorBoundary';
import { ensurePrivacyDoc } from '../privacy/store';
import { forgetWordsWhenSignedOut } from '../recovery/words-store';
import { str } from '../strings';
import { iRenamedIt } from './rename';

const HealthSampler = lazy(() => import('./HealthSampler'));

/** Asks the phone once, silently, to keep our storage: the first time the app runs from the Home Screen. */
function protectStorageOnce(): void {
  if (getPref<boolean>(PERSIST_ASKED_PREF, false) || !window.matchMedia('(display-mode: standalone)').matches) return;
  if (typeof navigator.storage?.persist !== 'function') return;
  setPref(PERSIST_ASKED_PREF, true);
  void navigator.storage.persist().catch(() => undefined); // the phone decides; the tide pool shows what it said
}

/** "The Raft has a new name", on the other phone only. */
function useRenameToast(): void {
  const name = useSpace()?.name;
  const before = useRef(name);
  useEffect(() => {
    const was = before.current;
    before.current = name;
    if (name && was && name !== was && !iRenamedIt(name)) toast(str('toast.renamed', { raft: name }));
  }, [name]);
}

/**
 * Each of us can take the same free colour in the same moment, and the server lets both. The one who came aboard later
 * then goes back to the colour they had. Two who were alike from the start are left alone: the welcome asks about that.
 */
function useOwnColour(): void {
  const me = useMe();
  const partner = usePartner();
  const worn = useRef<Worn | null>(null);
  useEffect(() => {
    if (!me || !partner) {
      worn.current = null;
      return;
    }
    worn.current = wearing(worn.current, me, partner);
    const next = colourToWear(worn.current, me, partner, MEMBER_COLORS.map((c) => c.color));
    if (next === null) return;
    const name = MEMBER_COLORS.find((c) => sameColour(c.color, next))?.name ?? '';
    session.updateMe({ color: next }).then(
      () => toast(str('toast.colour', { colour: name })),
      (err: unknown) => console.warn('[meta-settings] same colours', err), // the You page still says so
    );
  }, [me, partner]);
}

export function LockerRuntime(): ReactElement {
  const { online, syncing, pendingWrites } = useConnection();
  useDoc(LIFE, LIFE_ID); // keeps the life state on this phone and current
  useRenameToast();
  useOwnColour();

  useEffect(() => {
    void ensurePrivacyDoc();
    void loadSwitches().catch(() => undefined); // offline: loads by itself once a screen or the next start asks
    protectStorageOnce();
    forgetWordsWhenSignedOut();
  }, []);

  // In step right now: remember when. While it stays so, once a minute keeps the clock time truthful.
  const inStep = online && !syncing && pendingWrites === 0;
  useEffect(() => {
    if (!inStep) return;
    noteSync();
    const timer = setInterval(() => noteSync(), 60_000);
    return () => clearInterval(timer);
  }, [inStep]);

  return (
    <ErrorBoundary fallback={() => null}>
      <Suspense fallback={null}><HealthSampler /></Suspense>
    </ErrorBoundary>
  );
}

export default LockerRuntime;
