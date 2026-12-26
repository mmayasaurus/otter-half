// One dream (spec 3.4): who dreams of it, and how it went once it is done.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { MessageCircle, Pencil, Trash2, Undo2, X } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { blobs } from '@/core/sdk';
import { notify } from '@/core/services';
import { Avatar, Button, Card, Chip, IconButton, Menu, Screen, Skeleton, confirmDialog, cx, formatDate } from '@/core/ui';
import { ReactionRow, SyncWave, ThreadButton, WhoDot } from '@/kits/us-common-kit';
import { useLosingEdit } from '@/kits/us-plan-kit';
import { canPlan, canShare, plan, share } from '../actions';
import { DreamSheet } from '../components/DreamSheet';
import { Gone, LinkButton, StarShape, undoToast } from '../components/common';
import { FloatingPair, SkyBox } from '../components/Sky';
import { COLL } from '../constants';
import { CATEGORY } from '../content/categories';
import { monthYear } from '../copy';
import { useDreams, useWishesApp } from '../hooks';
import { isLive, wantedByBoth, type DreamRow } from '../logic/dreams';
import { dreamRef, routes } from '../refs';
import { background, doneKey, editDream, removeDream, restoreDream, setSent, toggleWant, unstampDream } from '../store';

const PALETTE = ['✨', '❤️', '😂', '🙌', '🥹', '🌊'];

export function DreamDetail({ id }: { id: string }): ReactElement {
  const { all, loading } = useDreams();
  const row = all.find((r) => r.id === id);
  if (row && isLive(row)) return <Detail row={row} />;
  if (loading) return <Screen title="Wishes"><Skeleton height={180} /></Screen>;
  return <Gone to={routes.home} label="Back to Someday" />;
}

/** "{name} changed this too": my words lost a race, and can win it back (spec 2). */
function Losing({ id, field }: { id: string; field: 'title' | 'why' }): ReactElement | null {
  const { name } = useWishesApp();
  const { losing, restore, dismiss } = useLosingEdit(COLL.dreams, id, field);
  if (!losing?.mine) return null;
  return (
    <Card variant="flat" padded="sm" tone="shell">
      <p className="text-sm font-bold text-ink">{name} changed this too. You wrote:</p>
      <p className="mt-1 whitespace-pre-line text-ink-2">{losing.text}</p>
      <div className="mt-2 flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => background(restore())}>Use mine</Button>
        <Button size="sm" variant="ghost" onClick={() => background(dismiss())}>Leave it</Button>
      </div>
    </Card>
  );
}

function Detail({ row }: { row: DreamRow }): ReactElement {
  const { me, partner, name } = useWishesApp();
  const { go, back } = useNav();
  const [editing, setEditing] = useState(false);
  const [clap, setClap] = useState(false);
  const d = row.data;
  const ref = dreamRef(row.id, d.title);
  const mine = d.wants[me.id] !== undefined;
  const theirs = partner !== null && d.wants[partner.id] !== undefined;
  const both = wantedByBoth(d);
  /** whose star it is: who dreams of it, or who was there */
  const stars = [me, partner].flatMap((m) => (m && (d.done?.marks ?? d.wants)[m.id] !== undefined ? [m.color] : []));
  const author = d.by === me.id ? 'you' : name;

  useEffect(() => background(notify.clear(doneKey(row.id), { who: 'me' })), [row.id]);
  // It turned double while we were looking, from either phone.
  const was = useRef(both);
  useEffect(() => {
    if (both && !was.current) {
      setClap(true);
      const timer = setTimeout(() => setClap(false), 700);
      was.current = both;
      return () => clearTimeout(timer);
    }
    was.current = both;
  }, [both]);

  const want = (): void => {
    background(toggleWant(me.id, row.id, !mine));
    if (mine) return haptics.light();
    sfx.play('match');
    haptics.medium();
  };
  const remove = (): void => {
    background(removeDream(me.id, row.id));
    undoToast('Taken down from the sky', () => background(restoreDream(row.id)));
    back();
  };
  const unstamp = async (): Promise<void> => {
    const alone = Object.keys(d.done?.marks ?? {}).length === 1;
    const body = alone ? 'It goes back up among your dreams, and its keepsake goes away.' : `Your line and photo go. ${name}'s stay.`;
    if (await confirmDialog({ title: 'Not done after all?', body, confirmLabel: 'Take it back', cancelLabel: 'Leave it' })) background(unstampDream(me.id, row.id));
  };

  return (
    <Screen
      title={d.done ? 'Made real' : 'A dream'} padded={false}
      actions={<Menu label="More" items={[
        { label: 'Edit', icon: Pencil, onSelect: () => setEditing(true) },
        d.done?.marks[me.id] !== undefined && { label: 'Not done after all', icon: Undo2, onSelect: () => void unstamp() },
        { label: 'Remove', icon: Trash2, danger: true, onSelect: remove },
      ]} />}
    >
      <SkyBox height={150}>
        <div aria-hidden="true" className="absolute inset-x-0 top-5 flex justify-center">
          {stars.length > 1 ? <span className="relative block h-16 w-24"><StarShape lit size={56} color={stars[0]} className="absolute left-1 top-0" /><StarShape lit key="second" size={56} color={stars[1]} className="usw-second absolute right-1 bottom-0" /></span>
            : <StarShape lit size={66} color={stars[0] ?? '#fff4d6'} />}
        </div>
        <div className="usw-water" aria-hidden="true" />
        <FloatingPair clap={clap} mood={d.done ? 'love' : undefined} />
      </SkyBox>
      <div className="flex flex-col gap-5 px-4 pt-5 pb-8">
        <header className="text-center">
          <h2 className="font-display text-3xl leading-tight font-semibold text-balance break-words text-ink">{d.title}</h2>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-ink-2">
            <Chip size="sm" icon={CATEGORY[d.cat].emoji}>{CATEGORY[d.cat].label}</Chip>
            <span>Added by {author} · {monthYear(d.createdAt)}</span>
            <SyncWave pending={row.pending} />
          </p>
        </header>
        <Losing id={row.id} field="title" />
        {d.why ? <p className="text-center text-lg whitespace-pre-line text-ink-2">{d.why}</p> : !d.done && <LinkButton className="self-center" onClick={() => setEditing(true)}>Add a why</LinkButton>}
        <Losing id={row.id} field="why" />

        {d.done ? <DoneCard row={row} /> : (
          <>
            <Card variant="flat">
              <h3 className="font-display text-lg font-semibold text-ink">Who's dreaming of it</h3>
              <div className="mt-3 flex flex-wrap items-center gap-4">
                {partner || mine ? (
                  <button type="button" aria-pressed={mine} onClick={want} disabled={!partner} className={cx('flex min-h-12 items-center gap-2 rounded-pill border-2 py-1 pr-4 pl-1.5 font-bold transition-transform active:scale-95', mine ? 'border-tone bg-tone-soft text-ink' : 'border-dashed border-line-strong text-ink-2')}>
                    <Avatar member={me} size={36} decorative /> {partner ? (mine ? "I'm in ✓" : 'Me too') : 'You'}
                  </button>
                ) : null}
                {theirs && <span className="flex items-center gap-2 font-bold text-ink"><Avatar member={partner} size={36} decorative /> {name} too</span>}
              </div>
            </Card>
            <Button block size="lg" icon="🌠" onClick={() => go(routes.done(row.id))}>We did it!</Button>
            {(canPlan() || canShare()) && (
              <div className="flex flex-wrap gap-2">
                {canPlan() && <Button className="min-w-0 flex-1" variant="secondary" icon="📅" onClick={() => plan(row)}>Plan it</Button>}
                {canShare() && <Button className="min-w-0 flex-1" variant="secondary" icon={MessageCircle} onClick={() => share(row)}>Share in Chat</Button>}
              </div>
            )}
            {d.sentAt !== undefined && (
              <p className="flex items-center justify-center gap-1 text-sm font-semibold text-ink-2">Taken to Calendar · {formatDate(d.sentAt)}<IconButton size="sm" label="Clear the Calendar note" icon={X} onClick={() => background(setSent(row.id, false))} /></p>
            )}
          </>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ReactionRow target={ref} palette={PALETTE} />
          <ThreadButton target={ref} />
        </div>
      </div>
      {editing && <DreamSheet editing={row} onClose={() => setEditing(false)} onOpen={() => undefined} onSave={(next) => background(editDream(me.id, row.id, next))} />}
    </Screen>
  );
}

export function SideLines({ row }: { row: DreamRow }): ReactElement | null {
  const { me, partner } = useWishesApp();
  const sides = row.data.done?.sides ?? {};
  const people = [me, partner].flatMap((m) => (m && sides[m.id]?.line ? [m] : []));
  if (people.length === 0) return null;
  return (
    <ul className={cx('grid gap-3', people.length > 1 && 'min-[400px]:grid-cols-2')}>
      {people.map((m) => (
        <li key={m.id} className="rounded-control bg-surface-2 px-3 py-2">
          <WhoDot who={m.id} label />
          <p className="mt-0.5 font-display text-lg leading-snug break-words text-ink">“{sides[m.id]?.line}”</p>
        </li>
      ))}
    </ul>
  );
}

function DoneCard({ row }: { row: DreamRow }): ReactElement | null {
  const { me, partner } = useWishesApp();
  const { go } = useNav();
  const done = row.data.done;
  if (!done) return null;
  const mine = done.marks[me.id] !== undefined;
  const side = done.sides?.[me.id];
  const photos = [me, partner].flatMap((m) => (m && done.sides?.[m.id]?.photo ? [{ id: done.sides[m.id].photo as string, by: m.name }] : []));
  const edit = (): void => go(routes.done(row.id));
  return (
    <Card data-done>
      <p className="nums text-center font-display text-xl font-semibold text-ink">{formatDate(done.day)}</p>
      {photos.length > 0 && <div className={cx('mt-3 grid gap-2', photos.length > 1 && 'grid-cols-2')}>{photos.map((p) => <img key={p.id} src={blobs.url(p.id)} alt={`From ${p.by}: ${row.data.title}`} className="aspect-4/3 w-full rounded-control object-cover" />)}</div>}
      <div className="mt-3"><SideLines row={row} /></div>
      <div className="mt-4 flex flex-wrap gap-2">
        {mine ? (
          <>
            <Button size="sm" variant="secondary" onClick={edit}>{side?.line ? 'Edit my line' : 'Add my line'}</Button>
            {!side?.photo && <Button size="sm" variant="ghost" onClick={edit}>Add a photo</Button>}
          </>
        ) : <Button block onClick={edit}>I was there too</Button>}
      </div>
    </Card>
  );
}
