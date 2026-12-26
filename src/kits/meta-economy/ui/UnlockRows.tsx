// "New on the Raft": a crate per rung, its lid tilting open.
import { type ReactElement } from 'react';
import { Button } from '@/core/ui';
import { go } from '@/core/nav';
import { t } from '../strings';
import type { UnlockDef } from '../types';
import { CrateIcon } from './icons';
import { useLinkWorks } from './links';

function Look({ link, title, onOpen }: { link: string | undefined; title: string; onOpen: (to: string) => void }): ReactElement | null {
  if (!useLinkWorks(link)) return null;
  return <Button size="sm" variant="secondary" aria-label={t('ceremony.aria.look', { title })} onClick={() => onOpen(link!)}>{t('ceremony.btn.look')}</Button>;
}

export function UnlockRows({ items, max = items.length, onLeave }: { items: readonly UnlockDef[]; max?: number; onLeave: () => void }): ReactElement {
  const open = (to: string): void => {
    onLeave();
    go(to);
  };
  const rest = items.length - max;
  return (
    <ul className="flex flex-col gap-3 text-left">
      {items.slice(0, max).map((def, i) => (
        <li key={def.id} className="flex items-center gap-3">
          <CrateIcon icon={def.icon} delay={300 + i * 140} />
          <div className="min-w-0 flex-1">
            <p className="font-bold leading-snug text-ink">{def.title}</p>
            <p className="text-sm leading-snug text-ink-2">{def.line}</p>
          </div>
          <Look link={def.link} title={def.title} onOpen={open} />
        </li>
      ))}
      {rest > 0 && (
        <li><Button size="sm" variant="ghost" onClick={() => open('/purse')}>{t('ceremony.more', { n: rest })}</Button></li>
      )}
    </ul>
  );
}
