// Home card. It reads the inbox only and never opens a message collection by itself (spec 3.11).
import { useLayoutEffect, useState, type ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { go, link } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { useInbox } from '@/core/services';
import { AvatarPair, Button, toast } from '@/core/ui';
import { useUs } from '@/kits/us-common-kit';
import { t } from './content/copy';
import { background, setLive } from './data/env';
import { usePartnerHere } from './data/live';
import { newKey } from './data/notify';
import { sendTap } from './data/send';
import { FEATURE, TAP_COOLDOWN_MS } from './model';

export default function Widget(): ReactElement {
  const { me, partner } = useUs();
  const { items } = useInbox();
  const { online } = useConnection();
  const { inThread } = usePartnerHere();
  useLayoutEffect(() => setLive({ online, partnerInThread: inThread }), [online, inThread]);
  const [waved, setWaved] = useState(false);
  const waiting = items.find((i) => i.key === newKey(me.id) && i.readAt == null);
  if (waiting) {
    return (
      <button type="button" className="flex min-h-14 w-full items-center gap-3 rounded-control bg-accent-soft px-3.5 py-2.5 text-left text-ink" onClick={() => go(link(FEATURE))}>
        <span className="min-w-0 flex-1">
          <span className="block font-extrabold">{waiting.title}</span>
          {waiting.body ? <span className="line-clamp-2 text-sm text-ink-2 [overflow-wrap:anywhere]">{waiting.body}</span> : null}
        </span>
        <ChevronRight className="size-5 shrink-0 text-ink-2" aria-hidden="true" />
      </button>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <AvatarPair size={40} />
      <button type="button" className="min-h-11 flex-1 text-left font-display text-lg font-semibold text-ink" onClick={() => go(link(FEATURE))}>{t('widget.hi')}</button>
      {partner ? (
        <Button
          size="sm" variant="secondary" icon="👋" disabled={waved}
          onClick={() => {
            setWaved(true);
            setTimeout(() => setWaved(false), TAP_COOLDOWN_MS);
            sfx.play('pop', { volume: 0.4 });
            haptics.tap();
            background('waving', sendTap('wave').then(({ quietWave }) => {
              if (quietWave) toast(t('wave.quiet'), { duration: 6000 });
            }));
          }}
        >
          {t(waved ? 'widget.waved' : 'widget.wave')}
        </Button>
      ) : null}
    </div>
  );
}
