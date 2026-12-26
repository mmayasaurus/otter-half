// The swap card (spec 3.7): two notes, two results, one verdict. Folded until both notes are finished.
import { useEffect } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Avatar, Badge, Button, Card, EmptyState, Screen, Skeleton } from '@/core/ui';
import { VERDICTS, fill, marksPhrase, t, timePhrase } from '../copy';
import { resultShort } from '../parts/EndCard';
import { resultOf, swapDone, swapVerdict } from '../rules';
import type { Swap, Verdict } from '../rules';
import type { InkMail } from '../types';
import type { Shore } from '../useNote';

export function verdictLine(verdict: Verdict, nameOf: (memberId: string) => string): string {
  switch (verdict.kind) {
    case 'marks': return fill(VERDICTS.marks, { w: nameOf(verdict.winner), n: marksPhrase(verdict.by) });
    case 'time': return fill(VERDICTS.time, { w: nameOf(verdict.winner), n: timePhrase(verdict.by) });
    case 'finished': return fill(VERDICTS.finished, { w: nameOf(verdict.winner) });
    default: return VERDICTS[verdict.kind];
  }
}

function Half({ mail, shore, open }: { mail: InkMail; shore: Shore; open: boolean }) {
  const nav = useNav();
  const { me, partner } = shore;
  const p = partner?.name ?? '';
  const mine = mail.from === me.id;
  const text = shore.textOf(mail);
  const r = resultOf(mail);
  const waiting = mail.status === 'sent' || mail.status === 'opened';
  const result = open ? resultShort(mail, false) : waiting ? t('swapWaiting') : t('swapHidden');
  return (
    <Card padded={false} onClick={() => nav.go(`/note/${mail.id}`)} className="sq-develop overflow-hidden text-left">
      <span className="sq-paper flex min-h-48 flex-col gap-3 px-4 py-4">
        <span className="flex items-center gap-2 text-sm font-bold text-ink-2"><Avatar member={mine ? me : partner} size={28} decorative />{mine ? t('youWrote') : t('wroteIt', { p })}</span>
        <span className="flex-1 font-display text-xl leading-8 text-ink wrap-anywhere">{text ?? t(waiting ? 'swapWaiting' : 'tideHasIt')}</span>
        <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink">
          {mine ? t('solvedBy', { p, r: result }) : t('solvedByYou', { r: result })}
          {open && r && r.gifts + r.otter + r.ideas > 0 && <Badge icon="🦦">{t('withHelp')}</Badge>}
        </span>
      </span>
    </Card>
  );
}

const unfolded = new Set<string>();

function SwapCard({ swap, shore }: { swap: Swap; shore: Shore }) {
  const nav = useNav();
  const { me, partner } = shore;
  const open = swapDone(swap);
  const verdict = open && swap.reply ? swapVerdict(swap.first, swap.reply) : null;
  const level = verdict?.kind === 'level';
  useEffect(() => {
    if (!open || unfolded.has(swap.id)) return;
    unfolded.add(swap.id);
    sfx.play('flip');
    haptics.light();
    if (level) celebrate('confetti', { count: 60 });
  }, [open, swap.id, level]);
  const halves = [swap.first, swap.reply].filter((m) => m !== null).sort((a) => (a.from === me.id ? -1 : 1));
  return (
    <Screen title={t('swapTitle')} footer={<Button block size="lg" onClick={() => nav.go('/write?swap=1')}>{t('anotherSwap')}</Button>}>
      <div className="flex flex-col gap-4">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 10.4rem), 1fr))' }}>
          {halves.map((m) => <Half key={m.id} mail={m} shore={shore} open={open} />)}
        </div>
        {verdict ? (
          <Card tone={level ? 'good' : 'tone' in verdict ? undefined : 'play'} className="text-center">
            <p role="status" className="font-display text-xl font-bold text-ink">{verdictLine(verdict, (id) => (id === me.id ? 'You' : partner?.name ?? ''))}</p>
          </Card>
        ) : <p className="text-center text-ink-2">{t('folded')}</p>}
      </div>
    </Screen>
  );
}

export function SwapScreen({ id, shore }: { id: string; shore: Shore }) {
  const nav = useNav();
  const swap = shore.swaps.get(id);
  if (swap?.reply) return <SwapCard swap={swap} shore={shore} />;
  return (
    <Screen title={t('swapTitle')}>
      {shore.loading || !shore.asked ? <Skeleton lines={5} />
        : <EmptyState icon="🫧" title={t('swapGone')} action={<Button onClick={() => nav.go('/', { replace: true })}>{t('back')}</Button>} />}
    </Screen>
  );
}
