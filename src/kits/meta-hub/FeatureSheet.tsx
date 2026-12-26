// The introduction to a feature: what it is, how it works alone, our record, pin, invite and the open button.
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { CloudOff, Clock, Waves } from 'lucide-react';
import { LABEL } from '@/core/copy';
import { haptics, sfx } from '@/core/fx';
import { go } from '@/core/nav';
import { getPref, setPref } from '@/core/prefs';
import { useMe, usePartner, useSpace } from '@/core/sdk';
import { useStats } from '@/core/services';
import { Badge, Button, Sheet } from '@/core/ui';
import { Bottle, FeatureIcon, PinMark } from './art';
import { InviteControl } from './InviteControl';
import { preloadFeature } from './features';
import { useWhenGone } from './gone';
import { openFeature } from './open';
import { firstGoShells } from './ports';
import { useAtSea } from './sea';
import { MODEL_LABELS, timeLabel } from './shelves';
import { useFavorites, useFeature, useInvite, useOpened } from './stores';
import { t } from './strings';
import type { HubFeature } from './types';

const PIN_HINT_PREF = 'hub.pinHintSeen';

function Note({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <div className="rounded-card bg-surface-2 px-3.5 py-3">
      <h3 className="text-[0.82rem] font-extrabold text-ink-3">{title}</h3>
      <div className="mt-0.5 text-[0.98rem] leading-snug text-ink">{children}</div>
    </div>
  );
}

/** The same line on both phones: the Raft's member order, no leader, hidden until there is something to say. */
function BetweenYou({ feature }: { feature: HubFeature }): ReactElement | null {
  const me = useMe();
  const { members } = useSpace();
  const { h2h, me: mine, partner: theirs } = useStats(feature.id);
  if (members.length < 2 || feature.record === 'none') return null;
  if (feature.record === 'versus') {
    if (h2h.plays === 0) return null;
    const [a, b] = members;
    const won = (id: string): number => (id === me.id ? h2h.me : h2h.partner);
    return (
      <Note title={t('sheet.record')}>
        <span className="flex flex-wrap items-center gap-x-2 nums">
          <Name name={a.name} color={a.color} /> {won(a.id)} · {won(b.id)} <Name name={b.name} color={b.color} />
          {h2h.draws > 0 && <span className="text-ink-2">· {t('sheet.drawn', { n: h2h.draws })}</span>}
        </span>
      </Note>
    );
  }
  const n = Math.max(mine.vs.partner.done, theirs.vs.partner.done);
  if (n === 0) return null;
  return <Note title={t('sheet.record')}>{n === 1 ? t('sheet.finished.one') : t('sheet.finished', { n })}</Note>;
}

// The member's colour sits beside the name: as text it would not be readable on every surface.
function Name({ name, color }: { name: string; color: string }): ReactElement {
  return (
    <span className="inline-flex items-center gap-1.5 font-bold">
      <span className="h-3 w-3 shrink-0 rounded-pill border border-line-strong" style={{ backgroundColor: color }} aria-hidden="true" />
      {name}
    </span>
  );
}

function FirstGo({ id }: { id: string }): ReactElement | null {
  const { opened, ready } = useOpened();
  const n = firstGoShells();
  if (!ready || opened.has(id) || n === 0) return null;
  return <p className="text-[0.95rem] text-ink-2">{t('sheet.firstGo', { n })}</p>;
}

function InviteBanner({ feature, onClose }: { feature: HubFeature; onClose: () => void }): ReactElement | null {
  const partner = usePartner();
  const { incoming, answer } = useInvite(feature.id);
  if (!incoming || !partner) return null;
  return (
    <section className="rounded-card border border-line bg-tone-soft p-4" aria-label={t('invite.banner', { partner: partner.name })}>
      <div className="flex items-center gap-3">
        <Bottle size={38} color={partner.color} />
        <div className="min-w-0">
          <p className="font-display text-[1.1rem] font-semibold leading-tight text-ink [overflow-wrap:anywhere]">{t('invite.banner', { partner: partner.name })}</p>
          <p className="text-[0.92rem] text-ink-2">{t(`invite.banner.${incoming.when}`)}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          onClick={() => {
            answer('later').catch(() => undefined);
            onClose();
          }}
        >
          {LABEL.notNow}
        </Button>
        <Button
          onClick={() => {
            answer('joined').catch(() => undefined); // going there never waits for the answer to arrive
            openFeature(feature.id, feature.inviteLink);
          }}
        >
          {feature.openLabel}
        </Button>
      </div>
    </section>
  );
}

function SwapChooser({ feature, onDone }: { feature: HubFeature; onDone: () => void }): ReactElement {
  const { ids, swap } = useFavorites();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[1rem] text-ink-2">{t('swap.body', { title: feature.title })}</p>
      <div className="flex items-center gap-3 rounded-card border-2 border-dashed border-line-strong p-3">
        <FeatureIcon feature={feature} size={44} />
        <span className="font-bold text-ink">{feature.title}</span>
      </div>
      <ul className="flex flex-col gap-2">
        {ids.map((id) => (
          <SwapRow
            key={id} id={id}
            onPick={() => {
              swap(id, feature.id);
              sfx.play('place');
              haptics.light();
              onDone();
            }}
          />
        ))}
      </ul>
      <Button variant="ghost" block onClick={onDone}>
        {LABEL.notNow}
      </Button>
    </div>
  );
}

function SwapRow({ id, onPick }: { id: string; onPick: () => void }): ReactElement | null {
  const f = useFeature(id);
  if (!f) return null;
  return (
    <li>
      <button type="button" aria-label={t('swap.pick', { title: f.title })} onClick={onPick} className="flex min-h-14 w-full items-center gap-3 rounded-card border border-line bg-surface p-2.5 text-left active:scale-[0.98]">
        <FeatureIcon feature={f} size={36} />
        <span className="min-w-0 flex-1 truncate font-bold text-ink">{f.title}</span>
        <PinMark kind="mine" />
      </button>
    </li>
  );
}

export interface FeatureSheetProps {
  id: string;
  /** Kept for links from a notice; the banner shows whenever an invite to this feature is open. */
  inviteId?: string;
  onClose?: () => void;
}

export function FeatureSheet({ id, onClose }: FeatureSheetProps): ReactElement | null {
  const feature = useFeature(id);
  const partner = usePartner();
  const atSea = useAtSea();
  const favorites = useFavorites();
  const { incoming } = useInvite(id);
  const [open, setOpen] = useState(true);
  const [swapping, setSwapping] = useState(false);
  const [hint, setHint] = useState(false);
  useEffect(() => preloadFeature(id), [id]);
  useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(() => onClose?.(), 230); // let it slide away first
    return () => window.clearTimeout(timer);
  }, [open, onClose]);
  // Its tier was switched off: closed for good, so it does not come back by itself with the switch.
  useWhenGone(feature !== undefined, () => setOpen(false));
  if (!feature) return null;

  const close = (): void => setOpen(false);
  const pinned = favorites.ids.includes(id);
  const ours = favorites.ours.includes(id);
  const theirs = favorites.partner.includes(id);
  const names = { partner: partner?.name ?? null };

  const pin = (): void => {
    if (!pinned && favorites.full) {
      setSwapping(true);
      return;
    }
    favorites.toggle(id);
    if (pinned) {
      setHint(false);
      return;
    }
    sfx.play(theirs ? 'success' : 'place');
    if (theirs) haptics.success();
    else haptics.light();
    if (!getPref(PIN_HINT_PREF, false)) {
      setPref(PIN_HINT_PREF, true);
      setHint(true);
    }
  };

  return (
    <Sheet
      open={open} onClose={close} tone={feature.pillar}
      title={
        <span className="flex items-center gap-3">
          <FeatureIcon feature={feature} size={48} />
          <span className="min-w-0 [overflow-wrap:anywhere]">{swapping ? t('swap.title') : feature.title}</span>
        </span>
      }
      description={swapping ? undefined : feature.tagline}
      footer={swapping || incoming ? undefined : <Button block size="lg" onClick={() => openFeature(id)}>{feature.openLabel}</Button>}
    >
      {swapping ? (
        <SwapChooser feature={feature} onDone={() => setSwapping(false)} />
      ) : (
        <div className="flex flex-col gap-3.5">
          <InviteBanner feature={feature} onClose={close} />
          <div className="flex flex-wrap gap-2">
            <Badge icon={Clock}>{timeLabel(feature.minutes)}</Badge>
            {feature.offlineSolo && <Badge icon={Waves} tone="cove">{t('sea.works')}</Badge>}
            {feature.beta && <Badge tone="shell">{t('sheet.beta')}</Badge>}
            {ours ? <Badge tone="pearl">{t('sheet.ours')}</Badge> : theirs && <Badge tone="pearl">{t('sheet.partnerShelf', names)}</Badge>}
          </div>
          {feature.description !== feature.tagline && <p className="text-[1rem] leading-relaxed text-ink-2">{feature.description}</p>}
          <ul className="flex flex-col gap-1 text-[0.95rem] text-ink-2">
            {feature.models.map((m) => (
              <li key={m}>
                <b className="text-ink">{MODEL_LABELS[m].label}.</b> {MODEL_LABELS[m].phrase}.
              </li>
            ))}
          </ul>
          <Note title={t('sheet.alone')}>{t(`sheet.alone.${feature.soloPlay}`, names)}</Note>
          {atSea && !feature.offlineSolo && (
            <p className="flex items-start gap-2 text-[0.95rem] text-ink-2">
              <CloudOff size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> {t('sea.needs')}
            </p>
          )}
          <BetweenYou feature={feature} />
          <FirstGo id={id} />
          {feature.quickActions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {feature.quickActions.map((a) => (
                <Button key={a.id} variant="secondary" size="sm" icon={a.icon} onClick={() => go(a.link)}>
                  {a.label}
                </Button>
              ))}
            </div>
          )}
          <Button variant={pinned ? 'secondary' : 'ghost'} block aria-pressed={pinned} icon={<PinMark kind={ours ? 'ours' : 'mine'} />} onClick={pin}>
            {pinned ? (ours ? t('sheet.ours') : t('pin.remove')) : t('pin.add')}
          </Button>
          {hint && pinned && <p role="status" className="text-center text-[0.9rem] leading-snug text-ink-2">{t('pin.hint', names)}</p>}
          {!incoming && <InviteControl id={id} />}
        </div>
      )}
    </Sheet>
  );
}
