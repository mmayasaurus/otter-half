// Raft Check: everything shared is read once in RaftProvider, then one screen per path (spec section 3).
import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { WaveLanding } from '@/kits/us-common-kit';
import { prepare } from '@/kits/us-prompt-kit';
import { Collector } from './Collector';
import { parseTopicId } from './logic/ids';
import { report } from './model';
import { RaftProvider } from './raft';
import './raft.css';
import { CheckScreen } from './screens/Check';
import { Half } from './screens/Half';
import { Home } from './screens/Home';
import { Log } from './screens/Log';
import { Prep } from './screens/Prep';
import { Room } from './screens/Room';
import { Settings } from './screens/Settings';
import { Start } from './screens/Start';
import { TopicScreen } from './screens/Topic';
import { Drifted } from './ui/bits';

export default function App(): ReactElement {
  useEffect(() => {
    prepare('check-in').catch(report('loading the prompts')); // out of range: every step has its own title
  }, []);
  return (
    <RaftProvider>
      <Collector />
      <Routes />
      <WaveLanding />
    </RaftProvider>
  );
}

function Routes(): ReactElement {
  const nav = useNav();
  if (nav.match('/')) return <Home />;
  if (nav.match('/start')) return <Start />;
  if (nav.match('/prep') || nav.match('/parked/:id')) return <Prep />;
  if (nav.match('/log')) return <Log />;
  if (nav.match('/settings')) return <Settings />;
  const step = nav.match('/half/:step')?.step;
  if (step) return <Half step={step} />;
  const room = nav.match('/room/:id')?.id;
  if (room) return <Room key={room} id={room} />;
  const check = nav.match('/check/:id')?.id;
  if (check) return <CheckScreen key={check} id={check} />;
  const topicId = nav.match('/topic/:id')?.id;
  const topic = topicId ? parseTopicId(topicId) : null;
  if (topicId && topic) return <TopicScreen key={topicId} id={topicId} checkId={topic.checkId} member={topic.member} />;
  return <Drifted />;
}
