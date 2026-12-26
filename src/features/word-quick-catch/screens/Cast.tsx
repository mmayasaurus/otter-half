// The map of one cast (spec 3.3).
import { CircleHelp, Leaf } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Badge, Button, Card, ListRow, Menu, OtterAvatar, Screen, confirmDialog, toast } from '@/core/ui';
import { OwnerBadge, useHowTo } from '@/kits/word-play-kit';
import { MODULE_ID } from '../config';
import { t } from '../data/strings';
import { CastOutOfReach, HowTo, LetterPebble, NET_WORD, NetPip, clockLabel, netState } from '../parts/bits';
import { NextButton, useStatusLines } from '../parts/next';
import { dropCast, useCast, useCasts } from '../store';
import type { CastView, RoundView } from '../store';

function Scoreboard({ cast }: { cast: CastView }) {
  const { game, me, partner, summary } = cast;
  const totals = game.final?.totals ?? summary.totals;
  const matches = game.final?.matches ?? summary.matches;
  const side = (member: Member) => (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
      <OtterAvatar look={member.otter} size={64} mood={cast.action.kind === 'weigh' ? 'excited' : 'calm'} />
      <span className="flex max-w-full items-center gap-1.5 text-sm font-bold text-ink-2"><OwnerBadge owner={member.id} size="xs" /><span className="truncate">{member.name}</span></span>
      {game.style === 'clash' && <span className="nums font-display text-3xl leading-none font-bold text-ink">{totals[member.id] ?? 0}</span>}
    </div>
  );
  return (
    <Card>
      <div className="flex items-center gap-2">
        {side(me)}
        {game.style === 'net' ? (
          <div className="flex-none px-1 text-center">
            <p className="nums font-display text-4xl leading-none font-bold text-ink">{matches}</p>
            <p className="text-sm font-semibold text-ink-2">{matches === 1 ? 'match' : 'matches'}</p>
            <p className="nums mt-1 text-sm text-ink-2">{(totals[me.id] ?? 0) + (totals[partner.id] ?? 0)} points</p>
          </div>
        ) : <span aria-hidden="true" className="text-2xl">💥</span>}
        {side(partner)}
      </div>
      {!game.final && summary.soFar && <p className="mt-2 text-center text-sm text-ink-2">so far</p>}
    </Card>
  );
}

function RoundRow({ cast, view }: { cast: CastView; view: RoundView }) {
  const nav = useNav();
  const { me, partner, game } = cast;
  const started = view.run !== undefined || view.facts.sides[me.id]!.played;
  const points = game.final?.byRound[view.n - 1] ?? view.score?.totals;
  const reachable = view.phase !== 'locked';
  const half = (member: Member) => {
    const state = netState(view, member.id);
    return (
      <span className="flex items-center gap-1.5">
        <OwnerBadge owner={member.id} size="xs" />
        <span aria-hidden="true"><NetPip state={state} /></span>
        <span className="sr-only">{NET_WORD[state]}</span>
        {points && <span className="nums font-bold text-ink">{points[member.id] ?? 0}</span>}
      </span>
    );
  };
  return (
    <ListRow
      leading={<LetterPebble letter={view.def.letter} faceUp={started} px={44} />}
      title={`Round ${view.n}`}
      subtitle={<span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">{half(me)}{half(partner)}</span>}
      clamp={false} chevron={reachable} disabled={!reachable}
      onClick={reachable ? () => nav.go(`/g/${cast.id}/r/${view.n}`) : undefined}
    />
  );
}

function Waiting({ cast }: { cast: CastView }) {
  const nav = useNav();
  const lines = useStatusLines(cast);
  return (
    <div className="flex flex-col gap-2">
      <p role="status" className="text-center font-bold text-balance text-ink-2">{lines[0]}</p>
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => nav.go('/practice')}>{t('btn.practice')}</Button>
        <Button variant="secondary" className="flex-1" onClick={() => nav.go('/cats')}>{t('btn.write')}</Button>
      </div>
    </div>
  );
}

function Board({ cast }: { cast: CastView }) {
  const nav = useNav();
  const { done } = useCasts();
  const howTo = useHowTo(MODULE_ID);
  const lines = useStatusLines(cast);
  const waiting = cast.action.kind === 'wait';
  const { online } = useConnection();
  const letGo = async () => {
    const ok = await confirmDialog({ title: t('drop.title'), body: t('drop.body'), confirmLabel: t('btn.letGo'), cancelLabel: 'Keep it' });
    if (!ok) return;
    if (!online) return toast(t('offline.needs'), { tone: 'warn' });
    try {
      await dropCast(cast);
      toast(t('drop.done'), { icon: '🍃' });
      nav.go('/', { replace: true });
    } catch (error) {
      console.warn('word-quick-catch: cast not let go', error);
      toast(t('offline.needs'), { tone: 'warn' });
    }
  };
  return (
    <Screen
      title={t(`style.${cast.game.style}.with`, { p: cast.partner.name })} subtitle={t(`style.${cast.game.style}.short`)}
      back={() => nav.go('/')}
      actions={
        <Menu label="Cast options" items={[
          { label: 'How to play', icon: CircleHelp, onSelect: howTo.show },
          cast.game.status === 'open' && { label: 'Let this cast go', icon: Leaf, danger: true, onSelect: () => void letGo() },
        ]} />
      }
      footer={waiting ? <Waiting cast={cast} /> : (
        <div className="flex flex-col gap-2">
          <p role="status" className="text-center text-sm font-bold text-ink-2">{lines.join(' · ')}</p>
          <NextButton cast={cast} done={done} block size="lg" />
        </div>
      )}
    >
      <div className="mx-auto flex max-w-lg flex-col gap-4">
        <Scoreboard cast={cast} />
        <Card padded={false}>{cast.rounds.map((view) => <RoundRow key={view.n} cast={cast} view={view} />)}</Card>
        <div className="flex justify-center"><Badge icon={cast.game.secs === 0 ? '🫧' : '⏳'}>{clockLabel(cast.game.secs)}</Badge></div>
      </div>
      <HowTo open={howTo.open} onClose={howTo.hide} />
    </Screen>
  );
}

export function Cast({ id }: { id: string }) {
  const state = useCast(id);
  return state.status === 'ready' ? <Board cast={state.cast} /> : <CastOutOfReach status={state.status} />;
}
