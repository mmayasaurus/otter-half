// At most one thing to say at the top of the shelf (spec 3.1, 4.8).
import { useMemo, type ReactElement, type ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { day, useMySetting } from '@/core/services';
import { Button, Card } from '@/core/ui';
import { useBlindMatch } from '@/kits/us-seal-kit';
import { SETTING, hush } from '../actions';
import { nowCard, type Now } from '../logic/items';
import { myOrder } from '../logic/night';
import { VOTES } from '../refs';
import { glanceOf, useHushed, useShelf } from '../shelf';
import type { Item, Night } from '../types';
import { Cover } from './Cover';
import { RecAnswers } from './RecAnswers';
import { partnerName } from './parts';

export function NowCard({ onFinish }: { onFinish(item: Item): void }): ReactElement | null {
  const { night } = useShelf();
  // The votes are only looked at while there is something to vote on.
  return night && !night.pick ? <WithCards key={night.id} night={night} onFinish={onFinish} /> : <Say cardsLeft={0} onFinish={onFinish} />;
}

function WithCards({ night, onFinish }: { night: Night; onFinish(item: Item): void }): ReactElement | null {
  const { items, me, members } = useShelf();
  const order = useMemo(() => myOrder(night, me.id, items, members), [night, me.id, items, members]);
  const match = useBlindMatch(VOTES, night.id, order, { shareDone: true });
  return match.ready ? <Say cardsLeft={match.mineLeft} onFinish={onFinish} /> : null;
}

function Say({ cardsLeft, onFinish }: { cardsLeft: number; onFinish(item: Item): void }): ReactElement | null {
  const shelf = useShelf();
  const nav = useNav();
  const [hushed] = useHushed();
  const [hushedRecs] = useMySetting<string[]>(SETTING.hushedRecs, []);
  const pairs = useMemo(() => new Map([...shelf.pairs].map(([id, p]) => [id, { ready: glanceOf(p) }])), [shelf.pairs]);
  const card: Now = nowCard({
    items: shelf.items, me: shelf.me.id, members: shelf.members, night: shelf.night, cardsLeft, pairs, hushedRecs, hushed,
    today: shelf.today, dayOf: (at) => day.key(at), diff: (a, b) => day.diff(a, b),
  });
  if (!card) return null;
  if (card.type === 'cards') {
    return <Box type="cards" art={<Fan />} title={card.by === shelf.me.id ? "Tonight's cards are out" : `${partnerName(shelf)} dealt tonight's cards`} body="Only what you both fancy comes back."><Button onClick={() => nav.go('/tonight')}>Swipe</Button></Box>;
  }
  const { item } = card;
  const art = <Cover title={item.title} kind={item.kind} size={64} />;
  const open = (): void => nav.go(`/item/${item.id}`);
  switch (card.type) {
    case 'open':
      return <Box type="open" art={art} title={<>Two verdicts on <em>{item.title}</em></>} body="Both sealed, both in."><Button variant="accent" onClick={open}>Open together</Button></Box>;
    case 'add-mine':
      return <Box type="add-mine" art={art} title={<>{partnerName(shelf)} left a verdict on <em>{item.title}</em></>} body="Add yours and both open."><Button onClick={open}>Add mine</Button></Box>;
    case 'tonight':
      return <Box type="tonight" art={art} title={<>Tonight: <em>{item.title}</em></>} body="Blankets at the ready."><Button onClick={open}>Open it</Button></Box>;
    case 'how':
      return (
        <Box type="how" art={art} title={<>How was <em>{item.title}</em>?</>}>
          <Button onClick={() => onFinish(item)}>{item.who === 'both' && shelf.partner ? 'We finished it' : 'Finished it'}</Button>
          <Button variant="ghost" onClick={() => hush(item, hushed)}>Not yet</Button>
        </Box>
      );
    case 'rec':
      return (
        <Box type="rec" art={art} title={`${partnerName(shelf)} thinks you'd like this`} body={<><strong className="text-ink">{item.title}</strong>{item.rec?.line && <span className="block">“{item.rec.line}”</span>}</>}>
          <RecAnswers item={item} />
        </Box>
      );
  }
}

function Box({ type, art, title, body, children }: { type: string; art: ReactNode; title: ReactNode; body?: ReactNode; children: ReactNode }): ReactElement {
  return (
    <Card className="flex flex-col gap-3 bg-tone-soft/70" data-now={type}>
      <div className="flex items-center gap-3">
        <span className="shrink-0">{art}</span>
        <div className="min-w-0"><h2 className="font-display text-lg leading-snug font-semibold break-words text-ink">{title}</h2>{body && <div className="mt-0.5 break-words text-ink-2">{body}</div>}</div>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </Card>
  );
}

/** Three blank backs in a fan. */
function Fan(): ReactElement {
  return (
    <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
      {[-16, 0, 16].map((a, n) => (
        <g key={a} transform={`rotate(${a} 32 78)`}>
          <rect x="18" y="12" width="28" height="40" rx="6" fill={n === 1 ? 'var(--oh-accent)' : n ? 'var(--oh-cove)' : 'var(--oh-shell)'} stroke="var(--oh-surface)" strokeWidth="2.5" />
          <path d="M24 34 q4 -6 8 0 t8 0" fill="none" stroke="var(--oh-surface)" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}
