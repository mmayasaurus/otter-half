import { useState, type JSX } from 'react';
import { Check, Send } from 'lucide-react';
import { sfx } from '@/core/fx';
import type { Member } from '@/core/sdk';
import { Button } from '@/core/ui';
import { HeroSilhouette } from '@/kits/rpg-art';
import { rpgMoments, useReceipts } from '@/kits/rpg-save';
import { EMPTY, say } from '../content/copy';
import { Backdrop } from '../parts/Backdrop';
import { attempt } from '../saveReads';

/** The other half's place while nobody stands there. */
export function EmptySheet({ partner }: { partner: Member | null }): JSX.Element {
  const [busy, setBusy] = useState(false);
  const sent = useReceipts({ kinds: ['notice'] }).some((r) => r.key === `notice.hero.${partner?.id}`);
  const invite = async (): Promise<void> => {
    if (!partner) return;
    setBusy(true);
    if (await attempt(() => rpgMoments.waiting('together', `hero.${partner.id}`, '/f/rpg-hero'))) sfx.play('whoosh');
    setBusy(false);
  };
  return (
    <div className="flex flex-col items-center gap-4 pt-2 text-center">
      <Backdrop className="flex h-52 w-full items-end justify-center rounded-card pb-4 shadow-card"><HeroSilhouette size={144} /></Backdrop>
      <h2 className="font-display text-2xl font-semibold">{partner ? say(EMPTY.title, { partner: partner.name }) : say(EMPTY.aloneTitle)}</h2>
      <p className="max-w-xs text-balance text-ink-2">{partner ? say(EMPTY.body) : say(EMPTY.alone)}</p>
      {partner && (
        <Button variant={sent ? 'secondary' : 'primary'} icon={sent ? Check : Send} loading={busy} disabled={sent} onClick={() => void invite()}>{say(sent ? EMPTY.invited : EMPTY.invite)}</Button>
      )}
    </div>
  );
}
