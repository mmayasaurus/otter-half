// Numbers about this phone, for bug reports. No names, notes or content (spec 3.7).
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { useConnection, useSession } from '@/core/sdk';
import { getPref } from '@/core/prefs';
import { Button, toast } from '@/core/ui';
import { LAST_SYNC_PREF, measureStorage } from '../data/health';
import { APP_VERSION, buildHash } from '../platform/version';
import { usePhonePush } from '../platform/push';
import { deviceKindFromUA } from '../recovery/device';
import { readSamples, summarize } from '../runtime/signals';
import { str } from '../strings';
import { LockerPage } from './LockerPage';

/** What a CSS length comes to on this phone right now. */
function measured(css: string): number {
  const probe = document.createElement('div');
  probe.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;width:0;height:${css}`;
  document.body.append(probe);
  const px = probe.getBoundingClientRect().height;
  probe.remove();
  return Math.round(px * 10) / 10;
}

type Facts = [name: string, value: string][];

function viewportFacts(): Facts {
  const vv = window.visualViewport;
  return [
    ['display mode', window.matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser'],
    ['device kind', deviceKindFromUA(navigator.userAgent, navigator.maxTouchPoints)],
    ['window', `${innerWidth} × ${innerHeight}`],
    ['visual viewport', vv ? `${Math.round(vv.width)} × ${Math.round(vv.height)}, top ${Math.round(vv.offsetTop)}` : 'none'],
    ['100dvh', `${measured('100dvh')}`],
    ['pixel ratio', `${devicePixelRatio}`],
    ['safe area t r b l', (['top', 'right', 'bottom', 'left'] as const).map((s) => measured(`env(safe-area-inset-${s}, 0px)`)).join(' ')],
  ];
}

async function slowFacts(): Promise<Facts> {
  const sw = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  const s = await measureStorage();
  return [
    ['service worker', sw ? (sw.active?.state ?? 'installing') : 'none'],
    ['update waiting', sw?.waiting ? 'yes' : 'no'],
    ['storage kept', s.persisted === null ? 'unknown' : String(s.persisted)],
    ['storage used', `${s.usageBytes ?? 'unknown'}`],
    ['storage quota', `${s.quotaBytes ?? 'unknown'}`],
  ];
}

const percent = (n: number): string => `${Math.round(n * 100)}%`;

export default function Diagnostics(): ReactElement {
  const { online, syncing, pendingWrites } = useConnection();
  const { me } = useSession();
  const push = usePhonePush();
  const [view, setView] = useState(viewportFacts);
  const [slow, setSlow] = useState<Facts>([]);
  useEffect(() => {
    const again = () => setView(viewportFacts());
    window.addEventListener('resize', again);
    void slowFacts().then(setSlow);
    return () => window.removeEventListener('resize', again);
  }, []);
  const last = getPref<number>(LAST_SYNC_PREF, 0);
  const s = summarize(readSamples());
  const facts: Facts = [
    ['version', APP_VERSION],
    ['build', buildHash()],
    ...slow.slice(0, 2),
    ...view,
    ...slow.slice(2),
    ['socket', online ? (syncing ? 'syncing' : 'open') : 'closed'],
    ['last sync', last ? new Date(last).toISOString() : 'never'],
    ['waiting to send', String(pendingWrites)],
    ['push', push],
    ['member', me?.id.slice(0, 6) ?? 'none'],
  ];
  const signals: Facts = [
    ['days sampled', String(s.days)],
    ['tucked in', percent(s.tuckedShare)],
    ['both in', percent(s.bothInShare)],
    ['at the shell ceiling', `${s.ceilingDays}`],
  ];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText([...facts, ...signals].map(([k, v]) => `${k}: ${v}`).join('\n'));
      toast(str('diag.copied'));
    } catch {
      toast(str('diag.failed'), { tone: 'warn' });
    }
  };
  const list = (rows: Facts) => (
    <dl className="rounded-card border border-line bg-surface px-4 py-2 font-mono text-[0.8125rem]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex flex-wrap justify-between gap-x-4 py-1"><dt className="text-ink-2">{k}</dt><dd className="min-w-0 break-all">{v}</dd></div>
      ))}
    </dl>
  );
  return (
    <LockerPage title={str('diag.title')}>
      <p className="mb-3 text-sm text-ink-2">{str('diag.note')}</p>
      {list(facts)}
      <h2 className="mb-2 mt-6 text-lg">{str('diag.signals')}</h2>
      {list(signals)}
      <div className="mt-5"><Button block variant="secondary" onClick={() => void copy()}>{str('diag.copy')}</Button></div>
    </LockerPage>
  );
}
