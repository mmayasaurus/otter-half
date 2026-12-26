// An ask on the shelf (spec 4.6): theirs to answer, or mine to wait with.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useConnection, useMembers, useSession } from '@/core/sdk';
import { useWallet } from '@/core/services';
import { Button, Card, toast } from '@/core/ui';
import { ItemArt } from '../art/ItemArt';
import { itemName } from '../catalog';
import { shortBy } from '../logic/buyRules';
import { goods } from '../store/live';
import { S } from '../strings';
import type { AskCardProps } from '../types';
import { Plate, PriceTag } from './bits';

export function AskCard({ ask, ctx, className }: AskCardProps): ReactNode {
  const { me } = useSession();
  const members = useMembers();
  const { online } = useConnection();
  const wallet = useWallet();
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null);
  const mine = ask.by === me?.id;
  const other = members.find((m) => (mine ? m.id !== ask.by : m.id === ask.by))?.name ?? S.partner;
  const name = itemName(ask.itemId, ask.variant);
  const price = { pearls: ask.pearls };
  const short = shortBy(price, wallet);

  async function answer(a: 'yes' | 'not-now'): Promise<void> {
    setBusy(a === 'yes' ? 'yes' : 'no');
    try {
      const r = await goods.asks.answerAsk(ask.id, a, ctx);
      if (a === 'not-now') { if (!r.ok) toast(r.reason === 'offline' ? S.fail.offline : S.ask.gone, { tone: 'warn' }); return; }
      if (r.ok) {
        sfx.play('pearl');
        haptics.success();
        celebrate('pearls');
        toast(S.ask.yesTitle(name), { tone: 'good' });
      } else toast(r.reason === 'funds' ? S.ask.funds : r.reason === 'not-for-sale' ? S.ask.gone : S.fail[r.reason], { tone: 'warn' });
    } catch (error) {
      goods.deps.report('answering an ask', error);
      toast(S.buy.error, { tone: 'warn' });
    } finally {
      setBusy(null);
    }
  }
  async function withdraw(): Promise<void> {
    setBusy('no');
    try {
      await goods.asks.withdrawAsk(ask.id);
    } catch (error) {
      goods.deps.report('withdrawing an ask', error);
      toast(S.fail.offline, { tone: 'warn' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card {...(className ? { className } : {})}>
      <div className="flex items-center gap-3">
        <Plate className="size-18 shrink-0"><ItemArt itemId={ask.itemId} size={58} decorative {...(ask.variant ? { variant: ask.variant } : {})} /></Plate>
        <div className="min-w-0 flex-1">
          <p className="font-bold [overflow-wrap:anywhere]">{name}</p>
          <p className="text-sm text-ink-2">{ask.state === 'later' ? S.ask.later : mine ? S.ask.outgoing(other) : S.ask.incoming(other)}</p>
          <PriceTag price={price} affordable={short === 0} />
        </div>
      </div>
      {!mine && ask.state === 'open' && (
        <div className="mt-3 flex gap-2">
          <Button className="flex-1" loading={busy === 'yes'} disabled={!online || short > 0 || busy !== null} onClick={() => { void answer('yes'); }}>{S.ask.yes}</Button>
          <Button className="flex-1" variant="secondary" loading={busy === 'no'} disabled={!online || busy !== null} onClick={() => { void answer('not-now'); }}>{S.ask.notNow}</Button>
        </div>
      )}
      {!mine && ask.state === 'open' && short > 0 && <p className="mt-2 text-sm text-ink-2">{S.ask.funds}</p>}
      {mine && ask.state === 'open' && (
        <Button className="mt-2 -ml-3" size="sm" variant="ghost" loading={busy !== null} disabled={!online} onClick={() => { void withdraw(); }}>{S.ask.withdraw}</Button>
      )}
    </Card>
  );
}
