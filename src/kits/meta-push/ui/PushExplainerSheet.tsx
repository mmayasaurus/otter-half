// "Turn on nudges": what will ring, in full, before the phone's own question. Only ever opened by a tap.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { Bell, Gift, Moon, Newspaper } from 'lucide-react';
import { defineStrings, LABEL, shortName, timeLabel, useNames } from '@/core/copy';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { NOTIFY_CONFIG, useNotifyPrefs } from '@/core/notify';
import type { NotifyPrefs } from '@/core/notify';
import { useSession } from '@/core/sdk';
import { Button, Sheet } from '@/core/ui';
import type { OtterAvatarProps } from '@/core/ui';
import { PUSH_CLIENT_CONFIG } from '../config';
import { browserDevice } from '../platform';
import { offerStore, pushStore } from '../runtime';
import type { PushSnapshot, PushStore } from '../store';
import { STRINGS } from '../strings';
import type { PushMoment, PushPlatform, PushState } from '../types';
import { DeniedHelp } from './PushDeniedHelp';
import { SignalLamp, SignalOtter } from './lamp';
import type { SignalScene } from './lamp';

const t = defineStrings(STRINGS);
/** The sheet's own way out takes a moment; the caller unmounts it after that. */
const LEAVE_MS = 240;

export interface PushExplainerProps {
  moment: PushMoment;
  /** Called exactly once, when the sheet has closed. The caller unmounts it. */
  onDone(s: PushState): void;
}

export interface ExplainerViewProps extends PushExplainerProps {
  store: Pick<PushStore, 'get' | 'subscribe' | 'ask' | 'prepare'>;
  platform: PushPlatform;
  partner: string | null;
  quietHours: NotifyPrefs['quietHours'];
  look: OtterAvatarProps['look'];
}

type Phase = 'intro' | 'asking' | 'on' | 'denied' | 'almost';

const clock = (hhmm: string): string => {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  return timeLabel(new Date(2000, 0, 1, h, m));
};

/** Keeps "3 a day" on one line. */
const hold = (text: string): string => text.replace(/(\d+) (a )?(day|week|hours|times)\b/g, (whole) => whole.replaceAll(' ', '\u00a0'));

/** Every number comes from the config that enforces it, so the promise can never drift. */
export function budgetRows(partner: string | null, quietHours: NotifyPrefs['quietHours']) {
  const { budget } = NOTIFY_CONFIG;
  return [
    { icon: Gift, title: t('signal.sheet.row.partner.title', { partner }), text: t('signal.sheet.row.partner', { touch: budget.touchPushPerDay }) },
    { icon: Bell, title: t('signal.sheet.row.turn.title'), text: t('signal.sheet.row.turn', { gap: budget.turnPushGapMs / 3_600_000, turn: budget.turnPushPerDay }) },
    { icon: Newspaper, title: t('signal.sheet.row.app.title'), text: t('signal.sheet.row.app', { day: budget.appPushPerDay, week: budget.appPushPerWeek }) },
    {
      icon: Moon,
      title: t('signal.sheet.row.quiet.title'),
      text: quietHours.on
        ? t('signal.sheet.row.quiet', { start: clock(quietHours.start), end: clock(quietHours.end) })
        : t('signal.sheet.row.quiet.off'),
    },
  ];
}

/** Why asking is impossible right now; null when it is possible. */
function blockedBy(s: PushSnapshot): 'unsupported' | 'needs-install' | 'denied' | 'subscribed' | null {
  if (s.state === 'needs-install' || s.state === 'denied' || s.state === 'subscribed') return s.state;
  if (!s.capable || s.key === 'none' || s.worker === 'missing') return 'unsupported';
  return null;
}

/** Whether the end of the promise is still out of sight. */
function useMoreBelow(end: RefObject<HTMLElement | null>, present: boolean): boolean {
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = end.current;
    if (!present || !el || typeof IntersectionObserver === 'undefined') return;
    const watch = new IntersectionObserver((seen) => setMore(!seen.at(-1)!.isIntersecting));
    watch.observe(el);
    return () => {
      watch.disconnect();
      setMore(false);
    };
  }, [end, present]);
  return more;
}

export function ExplainerView({ moment, onDone, store, platform, partner, quietHours, look }: ExplainerViewProps) {
  const snap = useSyncExternalStore(store.subscribe, store.get, store.get);
  const still = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('intro');
  const [open, setOpen] = useState(true);
  const done = useRef(false);

  // The key and the service worker have to be in memory before the tap: iOS forgets the tap after any wait.
  useEffect(() => void store.prepare(), [store]);

  const finish = (result: PushState): void => {
    if (done.current) return;
    done.current = true;
    setOpen(false);
    // Closed while the phone was still asking: whatever has been answered by then is the truth.
    setTimeout(() => onDone(phase === 'asking' && result === 'not-asked' ? store.get().state : result), LEAVE_MS);
  };

  useEffect(() => {
    if (phase !== 'on') return;
    sfx.tone(440, 0.09, { volume: 0.4 });
    sfx.tone(660, 0.09, { volume: 0.4, delay: 0.1 });
    haptics.light();
    const timer = setTimeout(() => finish('subscribed'), PUSH_CLIENT_CONFIG.sheetAutoCloseMs);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `finish` only closes over onDone and guards itself
  }, [phase]);

  const turnOn = (): void => {
    const asked = store.ask(); // first, inside the tap
    setPhase('asking');
    void asked.then((state) => {
      if (state === 'subscribed') setPhase('on');
      else if (state === 'denied') setPhase('denied');
      else if (state === 'lapsed') setPhase('almost');
      else finish('not-asked');
    });
  };

  const blocked = phase === 'intro' ? blockedBy(snap) : null;
  const denied = phase === 'denied' || blocked === 'denied';
  const settled: PushState = denied ? 'denied' : phase === 'on' ? 'subscribed' : phase === 'almost' ? 'lapsed' : (blocked ?? 'not-asked');
  const scene: SignalScene = denied ? 'denied' : phase === 'on' || blocked === 'subscribed' ? 'on' : phase === 'asking' ? 'asking' : 'idle';
  const asksNow = !denied && !blocked && (phase === 'intro' || phase === 'asking');
  const end = useRef<HTMLParagraphElement>(null);
  const more = useMoreBelow(end, asksNow);

  let title: string = t(`signal.sheet.head.${moment}`, { partner });
  let body: ReactNode = null;
  if (denied) {
    title = t('signal.denied.head');
    body = <div className="mt-4"><DeniedHelp platform={platform} compact /></div>;
  } else if (snap.key === 'none' && (blocked === 'needs-install' || (blocked === 'unsupported' && snap.capable))) title = t('signal.state.no-server');
  else if (blocked) title = t(`signal.state.${blocked as 'unsupported' | 'needs-install' | 'subscribed'}`);
  else if (phase === 'on') title = t('signal.sheet.on');
  else if (phase === 'almost') title = t('signal.sheet.almost');
  else {
    body = (
      <>
        {snap.key === 'offline' && <p className="mt-3 rounded-control bg-warn-soft px-3 py-2.5 text-ink">{t('signal.sheet.offline')}</p>}
        <ul className="mt-3.5 space-y-3">
          {budgetRows(partner, quietHours).map((row, i) => (
            <li key={row.title} className="ps-row flex items-start gap-3" style={{ '--i': i } as CSSProperties}>
              <span className="grid size-10 shrink-0 place-items-center rounded-control bg-tone-soft text-tone" aria-hidden="true"><row.icon size={20} strokeWidth={2.4} /></span>
              <span className="min-w-0 pt-0.5">
                <span className="block font-bold text-ink">{row.title}</span>
                <span className="block text-pretty text-[0.95rem] leading-snug text-ink-2">{hold(row.text)}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-pretty text-ink">{t('signal.sheet.foot')}</p>
        <p ref={end} className="mt-1 text-sm text-ink-2">{t('signal.sheet.change')}</p>
      </>
    );
  }

  const live = phase === 'asking' ? t('signal.sheet.asking') : phase === 'on' ? t('signal.sheet.on') : phase === 'almost' ? t('signal.sheet.almost') : denied ? t('signal.denied.head') : '';

  return (
    <Sheet
      open={open}
      onClose={() => finish(settled)}
      tone="cove"
      label={title}
      footer={
        asksNow ? (
          <div className="ps-foot">
            <Button size="lg" variant="secondary" onClick={() => finish('not-asked')} disabled={phase === 'asking'}>{LABEL.notNow}</Button>
            <Button
              size="lg" onClick={turnOn}
              disabled={phase === 'asking' || snap.key !== 'ready' || snap.worker !== 'ready'}
              icon={<SignalLamp size={24} bob={phase === 'asking'} />}
            >
              {t('signal.sheet.cta')}
            </Button>
          </div>
        ) : phase === 'on' ? undefined : (
          <Button size="lg" block onClick={() => finish(settled)}>{LABEL.gotIt}</Button>
        )
      }
    >
      <div data-still={still} data-phase={blocked ?? phase} className={phase === 'on' ? 'ps-sheet pb-6' : 'ps-sheet'}>
        {/* beside the close button, not under it */}
        <div className="ps-sheet__art"><SignalOtter look={look} scene={scene} /></div>
        <h2 className="ps-sheet__head mt-3 text-balance text-center font-display text-[1.4rem] leading-tight text-ink">{title}</h2>
        {body}
        {asksNow && <div className="ps-more" data-on={more} aria-hidden="true" />}
        <p className="sr-only" aria-live="polite">{live}</p>
      </div>
    </Sheet>
  );
}

/** The sheet wired to this phone, without counting an offer (the chip has already been counted). */
export function WiredExplainer(p: PushExplainerProps) {
  const { partner } = useNames();
  const me = useSession().me;
  const [prefs] = useNotifyPrefs();
  return (
    <ExplainerView
      {...p} store={pushStore} platform={browserDevice.platform} look={me?.otter}
      partner={partner === null ? null : shortName(partner)} quietHours={prefs.quietHours}
    />
  );
}

/** Render it only as the result of a tap; unmount it in `onDone`. */
export function PushExplainerSheet(p: PushExplainerProps) {
  const counted = useRef(false);
  useEffect(() => {
    if (counted.current) return;
    counted.current = true;
    offerStore.sheetOpened(p.moment);
  }, [p.moment]);
  return <WiredExplainer {...p} />;
}
