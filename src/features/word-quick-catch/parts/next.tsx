// The one thing to do next in a cast: its words, its button, and what the button does. Same on every screen.
import { useState } from 'react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { Button, toast } from '@/core/ui';
import type { ButtonProps } from '@/core/ui';
import { t } from '../data/strings';
import { challengedCount, weigh } from '../store';
import type { CastView } from '../store';
import type { GameDoc } from '../types';

export function useStatusLines(cast: CastView): string[] {
  const { online } = useConnection();
  const { action, partner, me, rounds } = cast;
  const p = partner.name;
  switch (action.kind) {
    case 'reveal': return [t('status.reveal', { n: action.n })];
    case 'appeal': return [t('status.appeal', { p, k: challengedCount(rounds[action.n - 1]!, me.id) })];
    case 'running': return [t(rounds[action.n - 1]!.run?.endsAt === 0 ? 'status.runningCalm' : 'status.running', { n: action.n })];
    case 'play': {
      const sealed = rounds[action.n - 1]!.facts.sides[partner.id]!.played;
      return [t('status.play', { n: action.n }), ...(sealed ? [t('status.netIn', { p })] : [])];
    }
    case 'weigh': return [t('status.weigh')];
    case 'none': return [t('status.weighed')];
    default:
      if (action.reason === 'wrap') return [t(online ? 'wait.wrap' : 'wait.wrapOffline')];
      if (action.reason === 'opening') return [t('wait.opening')];
      return [action.reason === 'appeal' ? t('wait.appeal', { p }) : t(`wait.${action.reason}`, { p, n: action.n })];
  }
}

export interface Next {
  label: string;
  run: () => void;
  busy: boolean;
}
/** `done`: every finished cast, to number this one. */
export function useNext(cast: CastView, done: readonly Doc<GameDoc>[]): Next {
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  const { action, id } = cast;
  switch (action.kind) {
    case 'reveal':
    case 'appeal':
    case 'running':
    case 'play':
      return { busy: false, label: t(`btn.${action.kind}`, { n: action.n }), run: () => nav.go(`/g/${id}/r/${action.n}`) };
    case 'weigh':
      return {
        busy, label: t('btn.weigh'),
        run: () => {
          if (busy) return;
          setBusy(true);
          sfx.play('whoosh', { volume: 0.6 });
          weigh(cast, done).then(() => nav.go(`/g/${id}/final`), (error: unknown) => {
            console.warn('word-quick-catch: cast not weighed', error);
            toast(t('offline.needs'), { tone: 'warn' });
            setBusy(false);
          });
        },
      };
    case 'none':
      return { busy: false, label: t('btn.finale'), run: () => nav.go(`/g/${id}/final`) };
    default:
      return { busy: false, label: t('btn.open'), run: () => nav.go(`/g/${id}`) };
  }
}

export function NextButton({ cast, done, ...rest }: { cast: CastView; done: readonly Doc<GameDoc>[] } & Pick<ButtonProps, 'block' | 'size' | 'className'>) {
  const next = useNext(cast, done);
  return <Button {...rest} variant={cast.action.kind === 'wait' ? 'secondary' : 'primary'} loading={next.busy} onClick={next.run}>{next.label}</Button>;
}
