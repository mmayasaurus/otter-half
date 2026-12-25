// Small shared pieces of the Logbook's screens.
import { dateLabel } from '@/core/copy';
import { go } from '@/core/nav';
import { Badge, Button, Currency, EmptyState, ProgressBar, Screen, Skeleton, Stack } from '@/core/ui';
import { TIER_SHELLS } from '../config';
import { useLogbook } from '../context';
import { t } from '../strings';
import type { KeystoneDef, KeystoneView, TierKey } from '../types';

export const openKeystone = (id: string): void => go(`/logbook/keystones/${encodeURIComponent(id)}`);
export const openSet = (id: string): void => go(`/logbook/sets/${encodeURIComponent(id)}`);
export const openCard = (docId: string): void => go(`/logbook/cards/${encodeURIComponent(docId)}`);

/** '4 June' for a moment in time, in the Raft's own days. */
export function useDateOf(): (ms: number) => string {
  const { core } = useLogbook();
  return (ms) => dateLabel(core.ports.dayOf(ms), 'short');
}

/** '40 days' */
export const amount = (def: KeystoneDef, n: number): string => `${n}${def.unit ? ` ${def.unit[n === 1 ? 0 : 1]}` : ''}`;

export function progressText(view: KeystoneView): string {
  if (view.next === undefined) return '';
  return t(view.eachWay ? 'keystone.each' : 'keystone.progress', { a: view.progress, b: amount(view.def, view.next) });
}

export function KeystoneBar({ view, size = 'md' }: { view: KeystoneView; size?: 'sm' | 'md' }) {
  if (view.next === undefined) return null;
  const text = progressText(view);
  return (
    <span className="block">
      <ProgressBar value={view.fraction} label={`${view.def.title}, ${text}`} size={size} />
      <span className="mt-1 block text-sm font-semibold text-ink-2">{text}</span>
    </span>
  );
}

/** Does it wait for a partner who has not come aboard yet? */
export const waitsForTwo = (def: KeystoneDef, aboard: number): boolean =>
  aboard < 2 && ('mirror' in def.source || def.source.combine === 'each');

export function Reward({ k }: { k: TierKey }) {
  return <Badge tone="shell"><Currency kind="shells" amount={TIER_SHELLS[k]} size="sm" signed /></Badge>;
}

export function LoadingPage({ title }: { title: string }) {
  return (
    <Screen title={title}>
      <Stack gap={4}>
        <Skeleton variant="card" height={150} />
        <Skeleton variant="card" height={92} />
        <Skeleton variant="card" height={92} />
        <Skeleton variant="card" height={92} />
      </Stack>
    </Screen>
  );
}

export function MissingPage() {
  return (
    <Screen title={t('cover.title')}>
      <EmptyState
        icon="📖" title={t('missing.title')}
        action={<Button onClick={() => go('/logbook', { replace: true })}>{t('missing.btn')}</Button>}
      />
    </Screen>
  );
}
