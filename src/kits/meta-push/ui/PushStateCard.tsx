// This phone's notifications at the top of the Locker's Notifications page (slot 'meta-settings.push').
import { useEffect, useState, useSyncExternalStore } from 'react';
import { defineStrings } from '@/core/copy';
import { go } from '@/core/nav';
import { Button } from '@/core/ui';
import { browserDevice } from '../platform';
import { pushStore } from '../runtime';
import type { PushSnapshot, PushStore } from '../store';
import { STRINGS } from '../strings';
import type { PushPlatform, PushState } from '../types';
import { SignalLamp } from './lamp';
import { DeniedHelp } from './PushDeniedHelp';
import { PushExplainerSheet } from './PushExplainerSheet';

const t = defineStrings(STRINGS);

export type CardKind = Exclude<PushState, 'unsupported'> | 'looking' | 'offline' | 'no-server' | 'unsupported';

/** 'unsupported' has four causes, and only one of them is the phone's fault. */
export function cardKind(s: PushSnapshot): CardKind {
  // Going to the Home Screen would change nothing while the server has no push.
  if (s.state === 'needs-install' && s.key === 'none') return 'no-server';
  if (s.state !== 'unsupported') return s.state;
  if (!s.capable || s.worker === 'missing') return 'unsupported';
  if (s.key === 'none') return 'no-server';
  if (s.key === 'offline') return 'offline';
  return 'looking';
}

export interface StateCardViewProps {
  store: Pick<PushStore, 'get' | 'subscribe' | 'prepare' | 'healthCheck' | 'disable'>;
  platform: PushPlatform;
  /** "Turn on": opens the explainer. Never asks the phone by itself. */
  onTurnOn(): void;
  onInstall(): void;
}

export function StateCardView({ store, platform, onTurnOn, onInstall }: StateCardViewProps) {
  const kind = cardKind(useSyncExternalStore(store.subscribe, store.get, store.get));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false); // the card's own attempt is over

  useEffect(() => void store.prepare(), [store]);
  // One quiet attempt when the card finds a half-made connection; after that it is the member's tap.
  const lapsed = kind === 'lapsed';
  useEffect(() => {
    if (!lapsed) return;
    let here = true;
    void store.healthCheck().finally(() => here && setTried(true));
    return () => {
      here = false;
      setTried(false);
    };
  }, [lapsed, store]);

  const during = (work: () => Promise<void>) => (): void => {
    setBusy(true);
    void work().finally(() => setBusy(false));
  };
  const check = during(store.healthCheck);
  const line = lapsed && !busy && tried ? t('signal.phone.is.lapsed.idle') : t(`signal.phone.is.${kind}`);
  const action =
    kind === 'not-asked' ? <Button block onClick={onTurnOn}>{t('signal.phone.turnOn')}</Button>
    : kind === 'needs-install' ? <Button block variant="secondary" onClick={onInstall}>{t('signal.phone.install')}</Button>
    : kind === 'subscribed' ? <Button block variant="secondary" loading={busy} onClick={during(store.disable)}>{t('signal.phone.turnOff')}</Button>
    : kind === 'denied' ? <Button block variant="secondary" loading={busy} onClick={check}>{t('signal.phone.changed')}</Button>
    : kind === 'lapsed' || kind === 'offline' ? <Button block variant="secondary" loading={busy} onClick={check}>{t('signal.phone.again')}</Button>
    : null;

  return (
    <section className="rounded-card border border-line bg-surface p-4" data-kind={kind}>
      <div className="flex items-center gap-3">
        <SignalLamp size={44} lit={kind === 'subscribed'} className="shrink-0" />
        <div className="min-w-0">
          <h2 className="text-lg">{t('signal.phone.title')}</h2>
          <p className="text-pretty text-ink-2" aria-live="polite">{line}</p>
        </div>
      </div>
      {kind === 'denied' && <div className="mt-3"><DeniedHelp platform={platform} compact /></div>}
      {action && <div className="mt-4">{action}</div>}
    </section>
  );
}

export default function PushStateCard() {
  const [explain, setExplain] = useState(false);
  return (
    <>
      <StateCardView store={pushStore} platform={browserDevice.platform} onTurnOn={() => setExplain(true)} onInstall={() => go('/install')} />
      {explain && <PushExplainerSheet moment="settings" onDone={() => setExplain(false)} />}
    </>
  );
}
