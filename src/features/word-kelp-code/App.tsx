// Kelp Code: routes, and the background work that has to go on whichever screen is open.
import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { WordToastHost } from '@/kits/word-play-kit';
import { t } from './copy';
import { Crack, Waiting } from './Crack';
import { AnswerWord, NewWord } from './HideWord';
import { Lobby } from './Lobby';
import { useLinger } from './parts';
import { Practice } from './Practice';
import { Reveal } from './Reveal';
import { COLL, Chores, Settler, useAsked, useClearNotices, useShore } from './store';
import type { Duel, Shore } from './store';
import './kelp.css';

const Loading = () => <Screen title="Kelp Code"><Skeleton lines={5} /></Screen>;

function DuelScreen({ duel, shore }: { duel: Duel; shore: Shore }) {
  const partner = usePartner();
  useClearNotices('duel', duel.id);
  // My last row gets its moment before the wait or the reveal takes over. A duel that was called off does not linger.
  const lingering = useLinger(duel.live && duel.mine.status === 'open');
  if (!partner) return <Loading />;
  if (duel.live ? duel.mine.status === 'open' || lingering : lingering && !duel.calledOff) return <Crack duel={duel} partner={partner} />;
  if (duel.live) return <Waiting duel={duel} partner={partner} shore={shore} />;
  return <Reveal duel={duel} partner={partner} shore={shore} />;
}

function DuelRoute({ id, shore }: { id: string; shore: Shore }) {
  const nav = useNav();
  const asked = useAsked(COLL.matches);
  const duel = shore.duels.find((d) => d.id === id);
  if (shore.loading || (!duel && !asked)) return <Loading />;
  if (duel) return <DuelScreen key={id} duel={duel} shore={shore} />;
  return (
    <Screen title="Kelp Code">
      <EmptyState icon="🫧" title={t('noDuel')} body={t('noDuelBody')} action={<Button onClick={() => nav.go('/', { replace: true })}>{t('back')}</Button>} />
    </Screen>
  );
}

function InviteRoute({ id, shore }: { id: string; shore: Shore }) {
  const nav = useNav();
  const asked = useAsked(COLL.invites);
  useClearNotices('invite', id);
  const invite = shore.invitesToMe.find((d) => d.id === id);
  // An old link to an invite that has become a duel goes to that duel.
  const duelId = invite ? undefined : shore.duels.find((d) => d.state.inviteId === id)?.id;
  const loading = shore.loading || (!invite && !asked);
  useEffect(() => {
    if (duelId) nav.go(`/m/${duelId}`, { replace: true });
  }, [duelId, nav]);
  if (loading || duelId) return <Loading />;
  return <AnswerWord key={id} invite={invite} shore={shore} />;
}

function Routes({ shore }: { shore: Shore }) {
  const nav = useNav();
  const invite = nav.match('/i/:id');
  const duel = nav.match('/m/:id');
  if (invite) return <InviteRoute id={invite.id} shore={shore} />;
  if (duel) return <DuelRoute id={duel.id} shore={shore} />;
  if (nav.match('/new')) return <NewWord shore={shore} />;
  if (nav.match('/practice')) return <Practice />;
  return <Lobby shore={shore} />;
}

export default function App() {
  const shore = useShore();
  return (
    <>
      <Routes shore={shore} />
      <WordToastHost placement="top" />
      {shore.duels.filter((d) => d.live).map((d) => <Settler key={d.id} duel={d} />)}
      <Chores duels={shore.duels} />
    </>
  );
}
