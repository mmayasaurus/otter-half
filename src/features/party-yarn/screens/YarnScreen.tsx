// One yarn at /m/:id. The view is worked out from the documents, never stored (spec 4.9).
import { useEffect, useRef, useState } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { PartnerGate, Screen } from '@/core/ui';
import { Gone, Unrolling } from '../components/Bits';
import { COLL, TITLE } from '../config';
import { useBook } from '../data';
import { useLiveLink } from '../hooks/useLiveLink';
import { useLoaded } from '../hooks/useLoaded';
import { useYarnFlow } from '../hooks/useYarnFlow';
import type { Yarn } from '../logic/types';
import { useYarn } from '../store';
import { BoundView, isCeremony } from './BoundView';
import { FoldedView } from './FoldedView';
import { PagesView } from './PagesView';
import { TitleView } from './TitleView';
import { VoteView } from './VoteView';
import { WriteView } from './WriteView';

export function YarnScreen({ id }: { id: string }) {
  const { missing, yarn, myTurn } = useYarn(id);
  const { book } = useBook(id);
  if (yarn) return <OneYarn yarn={yarn} myTurn={myTurn} />;
  if (book) return <ToBook id={id} />;
  return missing ? <Gone title="This yarn is not on the line." body="It may have drifted off, or it never was." /> : <Unrolling />;
}

function ToBook({ id }: { id: string }) {
  const nav = useNav();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => nav.go(`/b/${id}`, { replace: true }), [id]);
  return <Unrolling label="Fetching the book" />;
}

function OneYarn({ yarn, myTurn }: { yarn: Yarn; myTurn: boolean }) {
  const nav = useNav();
  const partner = usePartner();
  const flow = useYarnFlow(yarn, myTurn);
  const live = useLiveLink(yarn.id, flow.view);
  const booksHere = useLoaded(COLL.books);
  const metaHere = useLoaded(COLL.meta);
  const told = yarn.state.n >= yarn.state.length;
  const settled = !told || (booksHere && metaHere && flow.titles.ready);
  const { view } = flow;

  // A book that was bound before I came in is just opened; one that is bound while I am here gets its moment.
  const met = useRef<typeof view | null>(null);
  if (settled && met.current === null) met.current = view;

  // The line I just wrote, for the fold. Gone as soon as the pen is back.
  const [sent, setSent] = useState<string | null>(null);
  const n = yarn.state.n;

  const before = useRef(view);
  const arrived = before.current === 'folded' && view === 'write';
  const cameBack = useRef(0);
  if (arrived) cameBack.current = n;
  useEffect(() => {
    if (before.current === 'folded' && (view === 'write' || view === 'title')) { sfx.play('notify'); haptics.light(); }
    if (view === 'write') setSent(null);
    before.current = view;
  }, [view]);

  const onExit = nav.back;
  if (!settled) return <Unrolling />;
  if (view === 'drifted') return <Gone title="This yarn drifted off." body="There is plenty more on the spool." />;
  if (view === 'bound' && met.current === 'bound') return <ToBook id={yarn.id} />;
  if (!partner) return <Screen title={TITLE}><PartnerGate title="A yarn takes two" /></Screen>;
  const stage = { flow, live, onExit };
  if (isCeremony(view)) return <BoundView {...stage} />;
  if (view === 'title') return <TitleView {...stage} />;
  if (view === 'vote') return <VoteView {...stage} />;
  if (view === 'pages') return <PagesView {...stage} />;
  if (view === 'folded') return <FoldedView key={`f${n}`} {...stage} sent={sent} />;
  return <WriteView key={`w${n}`} {...stage} arrived={cameBack.current === n && n > 0} onSending={setSent} />;
}
