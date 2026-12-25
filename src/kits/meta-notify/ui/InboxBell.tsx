import { MailOpen } from 'lucide-react';
import { useInbox } from '../store/hooks';
import { useKit } from '../store/KitContext';
import { t } from '../strings';
import { cx } from '@/core/ui';

/** Header button to Bottle Post: how many wait for you as a number, else a dot for new bottles, else nothing. */
export function InboxBell({ onPress }: { onPress?: () => void }) {
  const { platform } = useKit();
  const { waiting, unread } = useInbox();
  const n = waiting.length;
  const label = n > 0 ? t('bell.waiting', { n }) : unread > 0 ? t('bell.new') : t('bell.label');
  return (
    <button
      type="button" aria-label={label} onClick={onPress ?? (() => platform.go('/inbox'))}
      className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-pill text-ink transition-transform active:scale-95"
    >
      <MailOpen aria-hidden="true" size={24} strokeWidth={2.200} />
      {(n > 0 || unread > 0) && (
        <span
          aria-hidden="true"
          className={cx('absolute bg-accent text-accent-ink ring-2 ring-bg', n > 0
            ? 'top-0.5 right-0 flex h-5 min-w-5 items-center justify-center rounded-pill px-1 text-xs font-extrabold'
            : 'top-1.5 right-1.5 size-2.5 rounded-pill')}
        >
          {n > 0 ? (n > 9 ? '9+' : n) : null}
        </span>
      )}
    </button>
  );
}
