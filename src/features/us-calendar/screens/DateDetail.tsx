// One key date: the count, getting ready for it, and a note tucked in for the day (spec 3.6, 4.9).
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { EllipsisVertical, Eye, EyeOff, Mail, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, Card, Checkbox, IconButton, Menu, PartnerGate, Screen, Section, Sheet, Skeleton, TextArea, TextField, confirmDialog, toast } from '@/core/ui';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { ReactionRow, Sticker, StickerGrid, ThreadButton, removeKeyDate, restoreKeyDate, saveKeyDate } from '@/kits/us-common-kit';
import { SealError, sealErrorMessage, useEnvelope, useEnvelopes } from '@/kits/us-seal-kit';
import { diffDays } from '@/kits/us-plan-kit';
import { PREP_MAX, SLOTS, SLOT_TEXT_MAX, TITLE_MAX, dateRef, routes, type LocalDay, type PrepItem, type Row, type SlotBody, type SlotIndex } from '../model';
import { NOTES, fill } from '../content/copy';
import { dateEmoji, isDone, myNoteFor, shelfCards, turningText, visibleItems, type DateCard } from '../logic/shelf';
import { dayText } from '../logic/time';
import { nameOf } from '../logic/face';
import { background } from '../data/core';
import { addPrep, editNote, removePrep, setPrepOnly, takeBackNote, tickPrep, tuckNote } from '../data/dates';
import { useCalendar } from '../data/hooks';
import { BannerOtters, Count } from '../ui/CountdownCard';
import { NoteBody, NoteCard } from '../ui/NoteCard';
import { Gone } from './EventDetail';

export function DateDetail({ dateId }: { dateId: string }): ReactElement {
  const c = useCalendar();
  const nav = useNav();
  const date = c.dates.find((d) => d.id === dateId);
  const removed = c.allDates.some((d) => d.id === dateId && d.deletedAt != null);
  // A date that has not arrived yet looks like one that is gone; give it a moment.
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), 1500);
    return () => clearTimeout(t);
  }, []);
  if (!date) {
    if (!waited && !removed) return <Screen title="Countdown"><Skeleton className="h-48 rounded-card" /></Screen>;
    return <Gone onRestore={removed ? () => background('putting a date back', restoreKeyDate(dateId)) : undefined} />;
  }
  const { coming, passed } = shelfCards([date], c.today);
  const card: DateCard = coming[0] ?? passed[0] ?? { date, day: date.day, inDays: diffDays(date.day, c.today) };
  const target = dateRef({ ...date, emoji: dateEmoji(date) });

  const tucked = myNoteFor(c.slots, date.id, c.me.id, card.day, c.today);
  const remove = (): void => {
    const since = date.fixed === 'together-since';
    const body = since ? 'This clears the day you two started, and its milestones.' : 'Its countdown comes off the shelf.';
    void confirmDialog({
      title: `Remove ${date.title}?`, body: !since && tucked && tucked.data.occ > c.today ? `${body} ${NOTES.waits}` : body, confirmLabel: 'Remove', danger: true,
    }).then((yes) => {
      if (!yes) return;
      background('removing a date', removeKeyDate(date.id));
      nav.back();
      const undo = (): void => background('putting a date back', since ? saveKeyDate({ ...date }) : restoreKeyDate(date.id));
      toast(`${date.title} is off the shelf`, { duration: 6000, action: { label: 'Undo', onClick: undo } });
    });
  };

  return (
    <Screen
      title="Countdown" actions={<Menu label="More" icon={<EllipsisVertical />} items={[{ label: 'Remove', icon: <Trash2 />, danger: true, onSelect: remove }]} />}
      footer={<Button block icon={<Pencil />} onClick={() => nav.go(routes.editDate(date.id))}>Edit</Button>}
    >
      <div className="space-y-6">
        <header className="flex flex-col items-center gap-2 text-center">
          {card.inDays === 0 ? <BannerOtters size={60} /> : <span aria-hidden="true" className="text-5xl leading-none">{dateEmoji(date)}</span>}
          <h2 className="max-w-full font-display text-2xl break-words">{date.title}</h2>
          <Count card={card} size="hero" />
          <p className="text-ink-2">{[dayText(card.day, c.today), turningText(card)].filter(Boolean).join(' · ')}</p>
        </header>
        <Prep card={card} />
        <NoteSection card={card} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ReactionRow target={target} />
          <ThreadButton target={target} />
        </div>
      </div>
    </Screen>
  );
}

function Prep({ card }: { card: DateCard }): ReactElement {
  const c = useCalendar();
  const { date, day } = card;
  const items = visibleItems(c.prep, date.id, c.me.id);
  const theirs = date.kind === 'birthday' && !!c.partner && date.who === c.partner.id;
  const [text, setText] = useState('');
  const [only, setOnly] = useState(theirs);
  const add = (value: string): void => {
    const t = value.trim();
    if (!t || items.length >= PREP_MAX) return;
    addPrep(date.id, t, only && !!c.partner, c);
    setText('');
    sfx.play('pop');
  };
  return (
    <Section title="Getting ready" description={items.length ? undefined : 'Tiny things to do before the day.'}>
      {items.length > 0 && <Card padded={false} className="mb-2 divide-y divide-line">{items.map((i) => <PrepRow key={i.id} item={i} day={day} />)}</Card>}
      {items.length < PREP_MAX ? (
        <>
          <TextField
            label="Add something to prepare" hideLabel placeholder="Add something to prepare" value={text} onChange={setText} onSubmit={add} maxLength={TITLE_MAX}
            trailing={<IconButton label="Add to the checklist" size="sm" variant="plain" icon={<Plus />} disabled={!text.trim()} onClick={() => add(text)} />}
          />
          {c.partner && <Checkbox label="Only I see this" value={only} onChange={setOnly} />}
        </>
      ) : <p className="px-1 text-sm text-ink-2">{PREP_MAX} is plenty. Tick or remove one to add another.</p>}
    </Section>
  );
}

function PrepRow({ item, day }: { item: Row<PrepItem>; day: LocalDay }): ReactElement {
  const c = useCalendar();
  const reduced = useReducedMotion();
  const done = isDone(item.data, day);
  const [stamped, setStamped] = useState(false);
  const only = item.data.only === c.me.id;
  return (
    <div className="relative flex items-center gap-1 pr-1 pl-3">
      <div className="min-w-0 flex-1">
        <Checkbox label={item.data.text} value={done} strike onChange={(on) => {
          tickPrep(item.id, on ? day : null, c);
          sfx.play('tap');
          haptics.light();
          setStamped(on);
        }} />
      </div>
      {done && stamped && (
        <motion.span aria-hidden="true" className="pointer-events-none text-lg" initial={reduced ? false : { scale: 2.4, opacity: 0, rotate: -25 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}>🐾</motion.span>
      )}
      {only && <span className="shrink-0 rounded-pill bg-surface-2 px-2 py-0.5 text-xs font-bold text-ink-2">Only you</span>}
      <Menu label={`More for ${item.data.text}`} items={[
        c.partner && item.data.by === c.me.id && (only
          ? { label: `Show ${c.partner.name} too`, icon: <Eye />, onSelect: () => setPrepOnly(item.id, null) }
          : { label: 'Only I see this', icon: <EyeOff />, onSelect: () => setPrepOnly(item.id, c.me.id) }),
        { label: 'Remove', icon: <Trash2 />, danger: true, onSelect: () => {
          const undo = removePrep(item.id, c);
          toast('Off the list', { duration: 6000, action: { label: 'Undo', onClick: undo } });
        } },
      ]} />
    </div>
  );
}

// ── the hidden note ────────────────────────────────────────────────────────────────────────────────────────

function NoteSection({ card }: { card: DateCard }): ReactElement {
  const c = useCalendar();
  const { date, day } = card;
  const here = c.slots.filter((s) => s.data.dateId === date.id);
  const own = myNoteFor(here, date.id, c.me.id, day, c.today);
  // A day that has gone offers no new note, but one that still waits stays mine to take back.
  const mine = card.inDays >= 0 || (own && own.data.occ > c.today) ? own : undefined;
  const envelopes = useEnvelopes<SlotBody>(SLOTS);
  const readable = useMemo(() => new Map(envelopes.map((e) => [e.id, e])), [envelopes]);
  const waiting = here.filter((s) => s.data.by !== c.me.id && s.data.occ <= c.today && readable.get(s.data.env)?.state === 'openable');
  const past = here.filter((s) => !waiting.includes(s) && s !== mine && s.data.occ <= c.today && readable.has(s.data.env));
  const today = here.find((s) => s.data.by !== c.me.id && s.data.occ === c.today && readable.get(s.data.env)?.state === 'opened');
  return (
    <Section title="A note for the day">
      <PartnerGate compact title="Notes need someone to find them">
        <div className="space-y-3">
          {waiting.map((s) => (
            <div key={s.id} data-note="waiting">
              <p className="mb-2 font-bold">{fill(NOTES.waiting, { name: nameOf(s.data.by, c.me, c.partner) })}</p>
              <NoteCard slot={s} />
            </div>
          ))}
          {today && <NoteCard slot={today} size="row" />}
          {(card.inDays >= 0 || mine) && <MyNote key={mine?.data.env ?? 'new'} card={card} slot={mine} />}
          {past.filter((s) => s !== today).length > 0 && (
            <div>
              <p className="mb-2 text-sm font-bold text-ink-2">{NOTES.past}</p>
              <div className="space-y-2">{past.filter((s) => s !== today).map((s) => <NoteCard key={s.id} slot={s} size="row" />)}</div>
            </div>
          )}
        </div>
      </PartnerGate>
    </Section>
  );
}

function MyNote({ card, slot }: { card: DateCard; slot: Row<SlotIndex> | undefined }): ReactElement {
  const c = useCalendar();
  const { online } = useConnection();
  const [writing, setWriting] = useState(false);
  const name = c.partner?.name ?? '';
  const envelope = useEnvelope<SlotBody>(SLOTS, slot?.data.env);
  if (!slot) {
    return (
      <Card className="text-center">
        <Mail aria-hidden="true" className="mx-auto size-7 text-ink-2" />
        <p className="mt-1 font-bold">{NOTES.invite}</p>
        <p className="mb-3 text-sm text-ink-2">{fill(NOTES.inviteBody, { name })}</p>
        <Button size="sm" onClick={() => setWriting(true)}>Write a note</Button>
        <NoteSheet open={writing} onClose={() => setWriting(false)} title={`For ${card.date.title}`} action="Tuck it in" onSave={async (body) => {
          await tuckNote({ id: card.date.id, title: card.date.title }, card.day, body, c);
          sfx.play('whoosh');
          haptics.success();
        }} />
      </Card>
    );
  }
  const opened = envelope?.state === 'opened';
  const moving = card.inDays >= 0 && slot.data.occ !== card.day;
  return (
    <Card data-note="mine">
      <p className="font-bold"><span aria-hidden="true">💌 </span>{opened ? `${name} opened your note` : moving ? (online ? NOTES.moving : NOTES.movingLater) : fill(NOTES.tucked, { date: dayText(slot.data.occ, c.today) })}</p>
      {envelope?.body && <div className="mt-2 rounded-control bg-surface-2 p-3"><NoteBody body={envelope.body} /></div>}
      {!opened && slot.data.occ > c.today && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={!online || !envelope || moving} onClick={() => setWriting(true)}>Edit</Button>
            <Button size="sm" variant="ghost" onClick={() => {
              takeBackNote(slot).then(
                (r) => toast(r === 'was-open' ? `${name} had already opened it.` : NOTES.took),
                (e: unknown) => toast(problemOf(e), { tone: 'warn' }),
              );
            }}>Take it back</Button>
          </div>
          {!online && !moving && <p className="mt-1 text-sm text-ink-2">Editing a tucked-in note needs a connection.</p>}
          <NoteSheet open={writing} onClose={() => setWriting(false)} title={`For ${card.date.title}`} action="Save" start={envelope?.body} onSave={(body) => editNote(slot, body)} />
        </>
      )}
    </Card>
  );
}
const problemOf = (e: unknown): string => (e instanceof SealError ? sealErrorMessage(e) : 'That did not go through. Try again in a moment.');

function NoteSheet({ open, onClose, title, action, start, onSave }: {
  open: boolean; onClose(): void; title: string; action: string; start?: SlotBody; onSave(body: SlotBody): Promise<void>;
}): ReactElement {
  const [text, setText] = useState(start?.text ?? '');
  const [sticker, setSticker] = useState(start?.sticker);
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = (): void => {
    setBusy(true);
    onSave({ text: text.trim(), ...(sticker ? { sticker } : {}) }).then(onClose, (e: unknown) => toast(problemOf(e), { tone: 'warn' })).finally(() => setBusy(false));
  };
  return (
    <Sheet open={open} onClose={onClose} title={title} footer={<Button block loading={busy} disabled={!text.trim()} onClick={save}>{action}</Button>}>
      <TextArea label="Your note" value={text} onChange={setText} maxLength={SLOT_TEXT_MAX} showCount minRows={4} autoFocus />
      <div className="mt-3 flex items-center gap-2">
        {sticker && <Sticker id={sticker} size={56} />}
        <Button size="sm" variant="secondary" onClick={() => setChoosing((v) => !v)}>{sticker ? 'Another sticker' : 'Add a sticker'}</Button>
        {sticker && <Button size="sm" variant="ghost" onClick={() => setSticker(undefined)}>No sticker</Button>}
      </div>
      {choosing && <div className="mt-2"><StickerGrid onPick={(id) => {
        setSticker(id);
        setChoosing(false);
        sfx.play('pop');
      }} /></div>}
    </Sheet>
  );
}
