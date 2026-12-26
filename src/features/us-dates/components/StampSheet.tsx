// "We did this": the first paw print, the second one, or a change to my own line and photo (spec 3.7, 4.9).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { rng } from '@/core/gamekit';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import type { Member } from '@/core/sdk';
import { Button, Chip, Sheet, Stack, Switch, TextField } from '@/core/ui';
import { CATEGORY, longDay, shortDay, STAMP_LINES } from '../copy';
import { useDates } from '../context';
import { addDays, isDay } from '../logic/dates';
import { isFirst, isOffFeed } from '../logic/done';
import { dropPhoto, editSide, LIMIT, stamp, type Snapshot } from '../store';
import type { BlobId, LocalDay } from '../types';
import { Announce, useLast } from './bits';
import { EmojiTile } from './DateCardFace';
import { PhotoField } from './Photo';
import { Paws, Stamp } from './Stamp';

/** What is being stamped. The plan id is fixed when the sheet opens: stamping starts the card's next round. */
export interface StampTarget {
  planId: string;
  idea: Snapshot;
}

export function StampSheet({ target, onClose, onDone }: { target: StampTarget | null; onClose(): void; onDone?(planId: string): void }): ReactElement {
  const { ctx, me, partner } = useDates();
  const shown = useLast(target);
  const doc = shown ? ctx.done.get(shown.planId) : undefined;
  const live = doc && !doc.removedAt ? doc : undefined;
  // Which form it is gets decided on opening, except that a partner's stamp arriving meanwhile turns mine into the second.
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    if (target) setLanded(false);
  }, [target]);
  const mineIn = live?.marks[me.id] !== undefined;
  const second = live !== undefined && partner !== null && live.marks[partner.id] !== undefined && !mineIn;
  const mode: Mode = landed ? 'landed' : mineIn ? 'edit' : second ? 'second' : 'first';
  const title = { first: 'Stamp it', second: 'Add your paw print', edit: 'Your side of it', landed: 'Stamped' }[mode];
  return (
    <Sheet open={target !== null} onClose={onClose} title={title}>
      {shown && (landed ? <Landed target={shown} onClose={onClose} onDone={onDone} />
        : <Form key={`${shown.planId}:${mineIn ? 'edit' : 'new'}`} target={shown} mode={mode} onSaved={mineIn ? onClose : () => setLanded(true)} />)}
    </Sheet>
  );
}
type Mode = 'first' | 'second' | 'edit' | 'landed';

function Form({ target, mode, onSaved }: { target: StampTarget; mode: Mode; onSaved(): void }): ReactElement {
  const { ctx, me, partnerName, today, feedTitles, online } = useDates();
  const { planId, idea } = target;
  const doc = ctx.done.get(planId);
  const plan = ctx.plans.get(planId);
  const own = mode === 'edit' ? doc?.sides?.[me.id] : undefined;
  const round = Number(planId.slice(planId.lastIndexOf('_') + 1)) || 1;
  const planned = plan?.day && !plan.cancelledAt && plan.day < addDays(today, -1) ? plan.day : null;
  const quick: [LocalDay, string][] = [[today, 'Today'], [addDays(today, -1), 'Yesterday'], ...(planned ? [[planned, shortDay(planned)] as [LocalDay, string]] : [])];

  const [day, setDay] = useState<string>(planned ?? (plan?.day === addDays(today, -1) ? plan.day : today));
  const [picking, setPicking] = useState(false);
  const [line, setLine] = useState(own?.line ?? '');
  const [photo, setPhoto] = useState<BlobId | undefined>(own?.photo);
  const [first, setFirst] = useState(false);
  const [offFeed, setOffFeed] = useState(plan?.offFeed === true || !feedTitles);
  const [hint] = useState(() => rng(`${planId}:${me.id}:hint`).pick(STAMP_LINES));
  const ok = isDay(day) && day <= today;

  // A photo nobody will ever see is taken back: the one replaced before saving, or all of them when the sheet closes.
  const loose = useRef(new Set<BlobId>());
  const saved = useRef(false);
  useEffect(() => {
    const ids = loose.current;
    return () => {
      if (!saved.current) for (const id of ids) dropPhoto(id);
    };
  }, []);
  const choose = (id: BlobId | undefined): void => {
    if (photo && loose.current.delete(photo)) dropPhoto(photo);
    if (id) loose.current.add(id);
    setPhoto(id);
  };

  const save = (): void => {
    if (mode !== 'edit' && !ok) return;
    saved.current = true;
    if (mode === 'edit') editSide(planId, { line, photo });
    else stamp(planId, idea, { day: isDay(day) ? day : today, line, photo, first, offFeed });
    onSaved();
  };
  return (
    <Stack gap={4}>
      <div className="flex items-center gap-3">
        <EmojiTile card={idea} />
        <p className="min-w-0 flex-1 font-display text-lg leading-tight font-semibold">{idea.title}</p>
      </div>
      {mode === 'first' && (
        <div className="flex flex-col gap-2">
          <p id="us-dates-when" className="text-sm font-bold text-ink-2">When was it?</p>
          <div role="group" aria-labelledby="us-dates-when" className="flex flex-wrap gap-2">
            {quick.map(([d, label]) => <Chip key={label} selected={!picking && day === d} onClick={() => { setPicking(false); setDay(d); }}>{label}</Chip>)}
            <Chip selected={picking} onClick={() => setPicking(true)}>Pick a day</Chip>
          </div>
          {picking && <TextField label="Which day?" type="date" max={today} value={day} onChange={setDay} error={ok ? undefined : 'Pick today or a day before it.'} />}
        </div>
      )}
      {mode === 'second' && doc && (
        <p className="rounded-control bg-surface-2 px-3 py-2 text-sm text-ink-2">
          {[longDay(doc.day, today), CATEGORY[doc.cat].label, isFirst(doc) && 'a first for you both', isOffFeed(doc, plan) && 'off the feed'].filter(Boolean).join(' · ')}
        </p>
      )}
      <TextField label="One line about it" optional value={line} onChange={setLine} maxLength={LIMIT.line} placeholder={hint} />
      <PhotoField value={photo} onChange={choose} online={online} />
      {mode === 'first' && (
        <Stack gap={1}>
          {round === 1 && <Switch label="A first for us" value={first} onChange={setFirst} />}
          <Switch label="Keep this one off the feed" value={offFeed} onChange={setOffFeed} description="It still counts, just without its name." />
        </Stack>
      )}
      {mode === 'second' && !line && !photo && <p className="text-sm text-ink-2">No line needed. A paw says plenty, and {partnerName} sees it either way.</p>}
      <Button block disabled={mode === 'first' && !ok} onClick={save}>{mode === 'edit' ? 'Save' : mode === 'second' ? 'I was there too' : 'Stamp it'}</Button>
    </Stack>
  );
}

/** The stamp comes down on the page. */
function Landed({ target, onClose, onDone }: { target: StampTarget; onClose(): void; onDone?(planId: string): void }): ReactElement | null {
  const { ctx, me, partner, today } = useDates();
  const still = useReducedMotion();
  const doc = ctx.done.get(target.planId);
  const first = doc ? isFirst(doc) : false;
  useEffect(() => {
    sfx.play('place', { pitch: 0.8 });
    haptics.heavy();
    if (!first) return;
    sfx.play('levelup', { volume: 0.6, delay: 0.25 });
    haptics.medium();
    // Once, when it lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!doc) return null;
  const people: Member[] = partner ? [me, partner] : [me];
  return (
    <Stack gap={4} align="center">
      <div className="relative grid place-items-center py-3">
        {!still && (
          <motion.span aria-hidden="true" className="absolute size-36 rounded-pill border-4 border-tone" initial={{ scale: 0.8, opacity: 0.6 }} animate={{ scale: 1.7, opacity: 0 }}
            transition={{ duration: 0.7, delay: 0.12, ease: 'easeOut' }} />
        )}
        <Stamp stamp={{ ...doc, id: target.planId }} today={today} size={168} land />
      </div>
      <p className="text-center font-display text-xl font-semibold">{doc.title}</p>
      <motion.div initial={still ? { opacity: 0 } : { opacity: 0, scale: 1.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: still ? 0 : 0.35, duration: 0.25 }}>
        <Paws stamp={doc} people={people} size={24} names />
      </motion.div>
      <Announce>{partner && doc.marks[partner.id] === undefined ? `Stamped. ${partner.name} can add their paw print.` : 'Stamped.'}</Announce>
      <div className="flex w-full flex-col gap-2">
        <Button block onClick={() => { onClose(); onDone?.(target.planId); }}>See it in the Passport</Button>
        <Button block variant="ghost" onClick={onClose}>Done</Button>
      </div>
    </Stack>
  );
}
