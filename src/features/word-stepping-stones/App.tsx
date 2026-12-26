// Stepping Stones: routes, and the work that goes on whichever screen is open.
import { useCallback, useState } from 'react';
import { useNav } from '@/core/nav';
import { WordToastHost } from '@/kits/word-play-kit';
import { MailKeeper, MeetKeeper, RoundKeeper } from './keepers';
import { Lobby } from './Lobby';
import { MailRoute } from './Mail';
import { MeetRoute } from './Meet';
import { NewCrossing } from './NewCrossing';
import { Relay } from './Relay';
import { Solo } from './Solo';
import { mailRunId, useStream, versusRunId } from './store';
import type { RoundNews, Stream } from './store';
import { Versus } from './Versus';
import { Write } from './Write';

function Routes({ stream }: { stream: Stream }) {
  const nav = useNav();
  const relay = nav.match('/m/:id');
  const round = nav.match('/v/:id');
  const meet = nav.match('/x/:id');
  const mail = nav.match('/mail/:id');
  if (relay) return <Relay key={relay.id} id={relay.id} stream={stream} />;
  if (round) return <Versus key={round.id} id={round.id} stream={stream} />;
  if (meet) return <MeetRoute key={meet.id} id={meet.id} stream={stream} />;
  if (mail) return <MailRoute key={mail.id} id={mail.id} stream={stream} />;
  if (nav.match('/solo')) return <Solo />;
  if (nav.match('/new')) return <NewCrossing stream={stream} />;
  if (nav.match('/write')) return <Write stream={stream} />;
  return <Lobby stream={stream} />;
}

export default function App() {
  const [news, setNews] = useState<Record<string, RoundNews>>({});
  const [gifts, setGifts] = useState<Record<string, number>>({});
  const stream = useStream(news, gifts);
  const onNews = useCallback((id: string, item: RoundNews) => setNews((all) => (all[id]?.sealed === item.sealed && all[id]?.gifts === item.gifts ? all : { ...all, [id]: item })), []);
  const onGifts = useCallback((id: string, n: number) => setGifts((all) => ((all[id] ?? 0) === n ? all : { ...all, [id]: n })), []);
  const { letter, runs } = stream;
  return (
    <>
      <Routes stream={stream} />
      <WordToastHost placement="top" />
      {stream.roundDocs.map((d) => <RoundKeeper key={d.id} doc={d} run={runs.get(versusRunId(d.id, letter))} letter={letter} onNews={onNews} />)}
      {stream.meets.map((m) => <MeetKeeper key={m.id} meet={m} />)}
      {stream.mail.inbox.map((m) => <MailKeeper key={m.id} mail={m} handle={stream.mail} run={runs.get(mailRunId(m.id))} onGifts={onGifts} />)}
    </>
  );
}
