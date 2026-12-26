// One stamp: both sides of it, both paws (spec 3.8).
import { useState, type ReactElement } from 'react';
import { EllipsisVertical, PawPrint, Pencil } from 'lucide-react';
import { useNav } from '@/core/nav';
import type { Member } from '@/core/sdk';
import { Avatar, Button, Card, confirmDialog, EmptyState, Menu, Screen, Stack, toast } from '@/core/ui';
import { ReactionRow, SyncWave, ThreadButton } from '@/kits/us-common-kit';
import { OfflineLine } from '../components/bits';
import { Photo } from '../components/Photo';
import { Paws, Stamp } from '../components/Stamp';
import { StampSheet, type StampTarget } from '../components/StampSheet';
import { CATEGORY, longDay } from '../copy';
import { useDates } from '../context';
import { isFirst } from '../logic/done';
import { hasSource, ideaState } from '../logic/pile';
import { doneRef } from '../refs';
import { again, COLL, removeStamp, stamp } from '../store';

export function StampDetail({ planId }: { planId: string }): ReactElement {
  const { ctx, me, partner, today, pending, cardOf } = useDates();
  const nav = useNav();
  const [editing, setEditing] = useState<StampTarget | null>(null);
  const doc = ctx.done.get(planId);
  if (!doc || doc.removedAt) {
    return (
      <Screen title="Stamp">
        <EmptyState icon="🐾" title="This stamp was removed." action={<Button onClick={() => nav.go('/passport', { replace: true })}>Open the Passport</Button>} />
      </Screen>
    );
  }
  const people = partner ? [me, partner] : [me];
  const target = doneRef(planId, doc);
  const idea = { id: doc.cardId, title: doc.title, emoji: doc.emoji, cat: doc.cat };
  const stamped = doc.marks[me.id] !== undefined;
  const remove = async (): Promise<void> => {
    if (!(await confirmDialog({ title: 'Remove this stamp?', body: 'Remove the stamp for both of you? Your lines go with it.', confirmLabel: 'Remove', danger: true }))) return;
    removeStamp(planId);
    nav.go('/passport', { replace: true });
  };
  return (
    <Screen
      title={doc.title}
      actions={<><SyncWave pending={pending.has(`${COLL.done}/${planId}`)} /><Menu label="Stamp options" icon={EllipsisVertical} items={[{ label: 'Remove this stamp', danger: true, onSelect: () => void remove() }]} /></>}
    >
      <OfflineLine />
      <div className="flex flex-col items-center gap-3 pt-2">
        <Stamp stamp={{ ...doc, id: planId }} today={today} size={188} land />
        <p className="text-center text-ink-2">{CATEGORY[doc.cat].label} · {longDay(doc.day, today)}{isFirst(doc) ? ' · a first' : ''}</p>
        <Paws stamp={doc} people={people} size={26} names />
      </div>
      {!stamped && (
        <div className="mt-5 flex flex-col gap-2">
          <Button block icon={PawPrint} onClick={() => { stamp(planId, idea, { day: doc.day }); toast('Paw print added.', { icon: '🐾' }); }}>I was there too</Button>
          <Button block variant="ghost" onClick={() => setEditing({ planId, idea })}>Add a line too</Button>
        </div>
      )}
      <div className="mt-5"><Stack gap={3}>
        {people.map((m) => <SideCard key={m.id} member={m} side={doc.sides?.[m.id]} title={doc.title} mine={m.id === me.id} inked={doc.marks[m.id] !== undefined} onEdit={() => setEditing({ planId, idea })} />)}
      </Stack></div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <ReactionRow target={target} />
        <ThreadButton target={target} />
      </div>
      {cardOf(doc.cardId) && ideaState(doc.cardId, ctx, today) === 'done' && (
        <div className="mt-5"><Button block variant="secondary" onClick={() => { again(doc.cardId, hasSource(doc.cardId, ctx)); toast('Back in the Yes pile.', { icon: '🎟️' }); }}>Do it again</Button></div>
      )}
      <StampSheet target={editing} onClose={() => setEditing(null)} />
    </Screen>
  );
}

function SideCard({ member, side, title, mine, inked, onEdit }: { member: Member; side?: { line?: string; photo?: string }; title: string; mine: boolean; inked: boolean; onEdit(): void }): ReactElement | null {
  if (!inked) return null;
  return (
    <Card>
      <div className="flex items-start gap-3">
        <Avatar member={member} size={40} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink-2">{mine ? 'You' : member.name}</p>
          <p className={side?.line ? 'font-display text-lg leading-snug break-words' : 'text-ink-2'}>{side?.line ?? 'No line yet'}</p>
        </div>
        {mine && <Button size="sm" variant="ghost" icon={Pencil} onClick={onEdit}>Edit</Button>}
      </div>
      {side?.photo && <div className="mt-3"><Photo id={side.photo} alt={side.line ?? (mine ? `Your photo from ${title}` : `${member.name}'s photo from ${title}`)} /></div>}
    </Card>
  );
}
