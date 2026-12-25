// Bottle Notes: routes, and this phone's part in telling the other one that something is ready.
import { useEffect, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Bay } from './Bay';
import { CapsulePage } from './CapsulePage';
import { Capsules } from './Capsules';
import { Composer } from './Composer';
import { DropEntry, IdeaEntry, NewEntry, ReplyEntry } from './Entry';
import { NoteView } from './NoteView';
import { Sent } from './Sent';
import { Settings } from './Settings';
import { Stash } from './Stash';
import { Tin } from './Tin';
import { useBottleUs, useCapsules, useNoticeRunner, useSent } from './useNotes';
import { useCapsuleMoments } from './useYear';

function Home(): null {
  const nav = useNav();
  useEffect(() => nav.go('/', { replace: true }), [nav]);
  return null;
}

export default function App(): ReactElement {
  const nav = useNav();
  const us = useBottleUs();
  const sent = useSent();
  const { capsules } = useCapsules();
  useNoticeRunner(us, sent, capsules);
  useCapsuleMoments(us, capsules);

  const m = nav.match('/:kind/:id');
  const id = m?.id;
  switch (m?.kind) {
    case undefined: break;
    case 'draft': return <Composer key={id} id={id ?? ''} us={us} />;
    case 'note': return <NoteView key={id} id={id ?? ''} us={us} />;
    case 'reply': return <ReplyEntry key={id} id={id ?? ''} />;
    case 'idea': return <IdeaEntry key={id} id={id ?? ''} us={us} />;
    case 'drop': return <DropEntry key={id} id={id ?? ''} us={us} />;
    case 'capsule': return <CapsulePage key={id} id={id ?? ''} us={us} />;
    default: return <Home />;
  }
  switch (nav.path) {
    case '/': return <Bay us={us} />;
    case '/new': return <NewEntry />;
    case '/sent': return <Sent us={us} />;
    case '/tin': return <Tin us={us} />;
    case '/stash': return <Stash us={us} />;
    case '/settings': return <Settings us={us} />;
    case '/capsules': return <Capsules us={us} />;
    default: return <Home />;
  }
}
