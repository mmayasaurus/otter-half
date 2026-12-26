// One feature as a tile, in three sizes, with its badges.
import { useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { CloudOff, Info } from 'lucide-react';
import { haptics, useReducedMotion } from '@/core/fx';
import { usePartner } from '@/core/sdk';
import { Button, IconButton, cx } from '@/core/ui';
import { Bottle, FeatureIcon, PinMark } from './art';
import { FeatureSheet } from './FeatureSheet';
import { preloadFeature } from './features';
import { useWhenGone } from './gone';
import { openFeature, useSheetOpener, useTap } from './open';
import { MODEL_LABELS, timeLabel } from './shelves';
import { useFeature, useTileBadges } from './stores';
import { t } from './strings';
import type { TileBadges } from './types';

const NO_BADGES: TileBadges = { turn: 0, invited: false, isNew: false, fresh: false, pin: null, atSea: null };
const LONG_PRESS_MS = 450;

/** The visible badge in words. */
export function badgeWords(b: TileBadges, partner: string | null): string[] {
  const first = b.turn > 0 ? t('badge.turn') : b.invited ? t('badge.invited', { partner }) : b.isNew ? t('badge.new') : b.fresh ? t('badge.fresh') : null;
  const pin = b.pin === 'ours' ? t('badge.ours') : b.pin === 'mine' ? t('badge.mine') : null;
  return [first, pin, b.atSea === 'needs-signal' ? t('badge.signal') : null].filter((w): w is string => w !== null);
}

function CornerBadge({ badges, color }: { badges: TileBadges; color?: string }): ReactElement | null {
  const reduced = useReducedMotion();
  if (badges.turn > 0) {
    return (
      <span className="grid h-5 min-w-5 place-items-center rounded-pill border-2 border-surface bg-accent px-1 text-[0.7rem] font-extrabold leading-none text-accent-ink nums">
        {badges.turn > 1 ? Math.min(badges.turn, 99) : ''}
      </span>
    );
  }
  if (badges.invited) return <Bottle size={24} color={color} />;
  if (badges.isNew || badges.fresh) {
    return (
      <motion.span
        className="block h-3.5 w-3.5 rounded-pill border-2 border-surface bg-good"
        initial={false} whileInView={reduced ? undefined : { scale: [1, 1.6, 1] }} viewport={{ once: true }} transition={{ duration: 0.6 }}
      />
    );
  }
  return null;
}

export interface FeatureTileProps {
  id: string;
  /** Default 'md'. */
  size?: 'sm' | 'md' | 'lg';
  /** Replaces the tap rule. The info button and the long press still open the sheet. */
  onPress?: (id: string) => void;
  /** Default 'auto'. */
  badges?: 'auto' | 'none';
}

export function FeatureTile({ id, size = 'md', onPress, badges: show = 'auto' }: FeatureTileProps): ReactElement | null {
  const feature = useFeature(id);
  const live = useTileBadges(id);
  const partner = usePartner();
  const fromPage = useSheetOpener();
  const [own, setOwn] = useState(false);
  const openSheet = fromPage ?? (() => setOwn(true));
  const tap = useTap(openSheet);
  const press = useRef<{ timer: number; long: boolean }>({ timer: 0, long: false });
  useWhenGone(feature !== undefined, () => setOwn(false));
  if (!feature) return null;

  const badges = show === 'none' ? NO_BADGES : live;
  const cancel = (): void => window.clearTimeout(press.current.timer);
  const label = [`${feature.title}. ${feature.tagline}`, timeLabel(feature.minutes), ...badgeWords(badges, partner?.name ?? null)].join('. ');
  const big = size === 'lg';
  const small = size === 'sm';
  const iconSize = small ? 48 : big ? 56 : 40;

  const icon = (
    // Never stretched: the badges belong to the icon's corners, clear of the info button.
    <span className="relative w-fit shrink-0">
      <FeatureIcon feature={feature} size={iconSize} />
      <span className="absolute -right-1.5 -top-1.5">
        <CornerBadge badges={badges} color={partner?.color} />
      </span>
      {badges.pin && (
        <span className="absolute -bottom-1.5 -left-1.5">
          <PinMark kind={badges.pin} size={18} />
        </span>
      )}
    </span>
  );
  const signal = badges.atSea === 'needs-signal' && <CloudOff size={14} aria-hidden="true" className="shrink-0" />;

  return (
    <div className="relative h-full min-w-0" data-feature={id}>
      <button
        type="button"
        aria-label={label}
        className={cx(
          'relative flex h-full w-full select-none rounded-card transition-transform duration-[80ms] ease-squish active:scale-[0.96] [-webkit-touch-callout:none]',
          small ? 'min-h-[92px] flex-col items-center gap-1.5 px-0.5 py-1.5 text-center' : 'border border-line bg-surface p-3 text-left shadow-card',
          !small && !big && 'min-h-[116px] flex-col gap-1.5',
          big && 'min-h-[136px] items-center gap-3.5 pt-4 pr-4 pb-16',
        )}
        onPointerDown={() => {
          preloadFeature(id);
          cancel();
          press.current = {
            long: false,
            timer: window.setTimeout(() => {
              press.current.long = true;
              haptics.light();
              openSheet(id);
            }, LONG_PRESS_MS),
          };
        }}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onClick={() => {
          cancel();
          if (press.current.long) press.current.long = false; // the long press has opened the sheet already
          else (onPress ?? tap)(id);
        }}
      >
        <span className={cx('flex w-full min-w-0 gap-3', small ? 'flex-col items-center gap-1.5' : big ? 'flex-wrap items-center' : 'flex-col gap-1.5', badges.atSea === 'needs-signal' && 'opacity-55')}>
          {icon}
          {/* At large text the words of the wide tile move under the icon instead of breaking into syllables. */}
          <span className={cx(big ? 'min-w-[min(100%,8rem)] flex-1' : 'min-w-0', small && 'w-full')}>
            <span className={cx('block leading-tight text-ink [overflow-wrap:anywhere]', small ? 'line-clamp-2 text-[0.8rem] font-bold' : 'font-display font-semibold', big ? 'pr-[min(2.25rem,36px)] text-[1.2rem]' : !small && 'text-[1.02rem]')}>
              {feature.title}
            </span>
            {!small && <span className={cx('mt-0.5 line-clamp-2 leading-snug text-ink-2', big ? 'text-[0.92rem]' : 'text-[0.82rem]')}>{feature.tagline}</span>}
          </span>
        </span>
        {!big && signal && <span className={cx('absolute text-ink-3', small ? 'right-1 top-1' : 'bottom-2.5 right-3')}>{signal}</span>}
      </button>
      {big && (
        <div className="@container pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-3">
          <span className="@max-[15rem]:hidden flex min-w-0 flex-wrap items-center gap-x-2 text-[0.8rem] font-bold leading-tight text-ink-3">
            {signal}
            {[timeLabel(feature.minutes), ...feature.models.slice(0, 2).map((m) => MODEL_LABELS[m].label)].join(' · ')}
          </span>
          <Button size="sm" className="pointer-events-auto ml-auto shrink-0" aria-label={`${feature.openLabel}: ${feature.title}`} onClick={() => openFeature(id)}>
            {feature.openLabel}
          </Button>
        </div>
      )}
      {!small && (
        <IconButton
          label={t('link.about', { title: feature.title })} icon={Info} className="!absolute right-1 top-1 text-ink-3"
          onClick={() => openSheet(id)}
        />
      )}
      {own && <FeatureSheet id={id} onClose={() => setOwn(false)} />}
    </div>
  );
}
