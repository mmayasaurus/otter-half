import { useEffect, useMemo, useState } from 'react';
import { useNav } from '@/core/nav';
import { notify, useInbox } from '@/core/services';
import { Avatar, Badge, Button, Card, confirmDialog, formatClock, PartnerGate, Screen, toast } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { PuzzleShimmer } from '@/kits/word-duo-kit';
import { VouchInbox } from '@/kits/word-play-kit';
import { SeaStar } from '../components/art';
import { Drained, Gate } from '../components/Gate';
import { Stars } from '../components/StarMeter';
import { DeepFinds, GotAway, sortWords, WordColumns, WordPeek } from '../components/WordViews';
import { BOARDS, noticeKey } from '../config';
import { CLOSE_LINE, many, OTTER_LINES, pickLine } from '../data/copy';
import { extra } from '../hooks/boards';
import { useHere } from '../hooks/useHere';
import { reportPool, usePool, type PoolView } from '../hooks/usePool';
import { useSettled } from '../hooks/useSettled';
import { diveLeft, isCleared, poolFinal, spentOf } from '../logic/coop';
import type { BoardPayload, PoolDoc } from '../logic/types';
import { dipIsOver } from '../logic/views';

export function CoopResult({ poolId }: { poolId: string }) {
  const nav = useNav();
  const view = usePool(poolId);
  const { pool, loading, myDip } = view;
  const stillIn = pool?.status === 'open' && !loading && !dipIsOver(myDip);
  const goIn = useSettled(stillIn);
  useEffect(() => {
    if (goIn) nav.go(`/coop/${poolId}`, { replace: true });
  }, [goIn]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen title={pool?.name ?? 'Clear the Pool'} subtitle={pool ? `${BOARDS[pool.board].label} · Clear the Pool` : undefined} back={() => nav.go('/')}>
      <PartnerGate>
        {!pool ? (loading ? <PuzzleShimmer /> : <Drained />) : stillIn ? <PuzzleShimmer /> : <Gate handle={view.handle}>{(dict, board) => board && <Haul poolId={poolId} pool={pool} view={view} dict={dict} board={board} />}</Gate>}
      </PartnerGate>
    </Screen>
  );
}

function Haul({ poolId, pool, view, dict, board }: { poolId: string; pool: PoolDoc; view: PoolView; dict: Dictionary; board: BoardPayload }) {
  const nav = useNav();
  const { me, partner, net, words, solution, theirDip, online, close } = view;
  useHere('play', poolId);
  const { items: inbox } = useInbox();
  const [busy, setBusy] = useState(false);
  const closed = pool.status === 'closed';
  const final = pool.final ?? poolFinal(net, pool.max, solution ? isCleared(solution.common, words) : false);
  const netted = useMemo(() => {
    const of = (id: string | undefined): string[] => {
      const seat = id === undefined ? -1 : final.members.indexOf(id);
      return seat < 0 ? [] : sortWords(final.words.filter(([, who]) => who === seat).map(([w]) => w));
    };
    return { mine: of(me.id), theirs: of(partner?.id) };
  }, [final, me.id, partner?.id]);
  const missed = useMemo(() => {
    const found = new Set(final.words.map(([w]) => w));
    return sortWords((solution?.common ?? []).filter((w) => !found.has(w)));
  }, [final, solution]);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (closed && online) void extra('the pool report', () => reportPool(poolId, pool, me.id, partner?.id ?? null));
  }, [closed, online]); // eslint-disable-line react-hooks/exhaustive-deps
  const mineKey = noticeKey('coopdone', poolId, me.id);
  const told = inbox.some((i) => i.key === mineKey);
  useEffect(() => {
    if (told) void extra('clearing the notice', () => notify.clear(mineKey));
  }, [told, mineKey]);

  const name = partner?.name ?? 'Your partner';
  const theirsOver = dipIsOver(theirDip);
  const closeNow = async (): Promise<void> => {
    if (!theirsOver) {
      const sure = await confirmDialog({ title: `${name} still has dive time left. Close anyway?`, body: 'What is in the net stays there. Nobody can add to it after that.', confirmLabel: 'Close the pool', cancelLabel: 'Leave it open' });
      if (!sure) return;
    }
    setBusy(true);
    try {
      await close('closed-by');
    } catch (err) {
      console.warn('word-tidepool: closing failed', err);
      toast('The pool did not close. Try again in a moment.');
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-col gap-6" data-testid="coop-result" data-closed={closed}>
      <Card className="text-center">
        {final.cleared && <SeaStar className="mx-auto w-24" />}
        <div className="flex justify-center"><Stars count={final.stars} size={40} /></div>
        <p className="mt-1 font-display text-5xl font-bold"><span className="nums">{final.pct}</span>%</p>
        <p className="text-ink-2">{many(final.score, 'point')}, one net{closed ? '' : ', so far'}</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {[me, partner].map((m) => m && (
            <div key={m.id} className="rounded-card bg-surface-2 p-2">
              <Avatar member={m} size={44} decorative className="mx-auto" />
              <p className="truncate font-bold">{m.id === me.id ? 'You' : m.name}</p>
              <p className="nums text-sm text-ink-2">{many(final.by[m.id]?.count ?? 0, 'word')} · {many(final.by[m.id]?.pts ?? 0, 'point')}</p>
            </div>
          ))}
        </div>
        {final.longest && <p className="mt-3">Longest catch: <b>{final.longest.toUpperCase()}</b></p>}
        <p className="mt-2 text-balance">{closed && pool.reason ? CLOSE_LINE[pool.reason] : theirsOver ? 'Both of you have surfaced.' : theirDip?.calm ? `${name} is taking it calmly.` : `${name} still has ${formatClock(diveLeft(spentOf(theirDip?.spentMs)))}.`}</p>
        <p className="mt-1 text-sm text-ink-2">“{pickLine(OTTER_LINES, poolId)}”</p>
      </Card>
      <div className="flex flex-col gap-2">
        {closed
          ? <Button block size="lg" onClick={() => nav.go('/new')}>Another pool</Button>
          : <Button block variant="secondary" loading={busy} disabled={!online} onClick={() => void closeNow()}>Close the pool</Button>}
        <Button block variant="ghost" onClick={() => nav.go(closed ? '/' : '/practice')}>{closed ? 'Back to the shore' : 'Practise meanwhile'}</Button>
      </div>
      {!closed && <p className="text-center"><Badge>Still open</Badge></p>}
      <WordColumns mine={netted.mine} theirs={netted.theirs} picked={picked} onPress={setPicked} />
      {(closed || theirsOver) && (
        <GotAway board={board} words={missed} picked={picked} onPress={setPicked} />
      )}
      <DeepFinds dict={dict} found={final.words.map(([word, who]) => ({ word, by: [final.members[who]] }))} picked={picked} onPress={setPicked} />
      <VouchInbox />
      {picked && <WordPeek board={board} word={picked} owner={netted.theirs.includes(picked) ? partner?.id : netted.mine.includes(picked) ? me.id : undefined} onClose={() => setPicked(null)} />}
    </div>
  );
}
