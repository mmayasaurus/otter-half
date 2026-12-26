// Date nights and trips after (and before) the day (spec 4.6, 4.7).
import { createContext, use, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Images, Luggage, Plus, X } from 'lucide-react';
import { Button, Card, Checkbox, IconButton, OtterAvatar, Sheet, TextField } from '@/core/ui';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { canHandoff, handoff } from '@/kits/us-common-kit';
import { eventRef, occRef, routes, type Occ } from '../model';
import { OUTCOME, TRIP, fill, pick } from '../content/copy';
import { PACKING_STARTERS } from '../content/packing';
import { outcomeView, tripPhase } from '../logic/outcome';
import { nameOf } from '../logic/face';
import { useCalendar, useNowTick } from '../data/hooks';
import { patchOccState, sayNo, sayYes } from '../data/store';

const editPath = (o: Occ): string => routes.edit(o.eventId, o.occDay, o.occDay ? 'one' : undefined);

/** Hands the day over to Driftwood and remembers that it was offered. */
export function addMemory(o: Occ): void {
  patchOccState(o, { memorySentAt: now() });
  handoff({ to: 'us-memories', action: 'new-memory', draft: { title: o.title, day: o.day, from: occRef(o) } });
}

export function MemoryButton({ occ, block = false }: { occ: Occ; block?: boolean }): ReactElement | null {
  if (!canHandoff('us-memories')) return null;
  return <Button size="sm" variant="secondary" block={block} icon={<Images />} onClick={() => addMemory(occ)}>Add a memory</Button>;
}

/** Two otters leaning in until their noses meet. */
export function NoseBump({ size = 46 }: { size?: number }): ReactElement {
  const { me, partner } = useCalendar();
  const reduced = useReducedMotion();
  const lean = (dir: number) => (reduced ? {} : { initial: { x: dir * -16, rotate: 0 }, animate: { x: [dir * -16, dir * 3, dir * -1, 0], rotate: [0, dir * 9, dir * 4, dir * 5] }, transition: { duration: 0.9, delay: 0.15 } });
  return (
    <span className="flex justify-center" aria-hidden="true">
      <motion.span className="inline-flex" {...lean(1)}><OtterAvatar look={me.otter} size={size} mood="love" /></motion.span>
      {partner && <motion.span className="inline-flex" {...lean(-1)}><OtterAvatar look={partner.otter} size={size} mood="love" /></motion.span>}
    </span>
  );
}

/** Set by App.tsx. The answered card leaves the screen at once, so its thank-you lives above every screen. */
export const ThankContext = createContext<(o: Occ) => void>(() => undefined);

export function ThankYouSheet({ occ, onClose }: { occ: Occ | null; onClose(): void }): ReactElement {
  const canKeep = canHandoff('us-memories');
  return (
    <Sheet
      open={occ !== null} onClose={onClose} title={OUTCOME.kept} description={canKeep ? 'Save it to Driftwood with a photo?' : undefined}
      footer={(
        <div className="flex flex-col gap-2">
          {canKeep && <Button block icon={<Images />} onClick={() => {
            onClose();
            if (occ) addMemory(occ);
          }}>Add a memory</Button>}
          <Button block variant="ghost" onClick={onClose}>{canKeep ? 'Maybe later' : 'Lovely'}</Button>
        </div>
      )}
    >
      <div className="py-4"><NoseBump size={84} /></div>
    </Sheet>
  );
}

/** "Did it happen?" Renders nothing when there is nothing to ask me. */
export function OutcomeCard({ occ }: { occ: Occ }): ReactElement | null {
  const c = useCalendar();
  const nav = useNav();
  const at = useNowTick();
  const thank = use(ThankContext);
  const v = outcomeView(occ, c.me.id, at, c.tz);
  const yes = (): void => {
    const first = sayYes(occ, c);
    celebrate('stars');
    sfx.play('success');
    haptics.success();
    if (first) thank(occ);
  };
  if (!v.card) return null;
  return (
    <Card className="text-center">
      <p className="font-display text-lg break-words">
        {v.card === 'confirm' && v.saidBy
          ? fill(OUTCOME.confirm, { name: nameOf(v.saidBy, c.me, c.partner), title: occ.title })
          : fill(pick(OUTCOME.ask, occ.key), { title: occ.title })}
      </p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {v.card === 'confirm' ? <Button onClick={yes}>{OUTCOME.agree}</Button> : (
          <>
            <Button onClick={yes}>{OUTCOME.yes}</Button>
            <Button variant="secondary" onClick={() => {
              haptics.tap();
              sayNo(occ, c);
            }}>{OUTCOME.no}</Button>
          </>
        )}
      </div>
      {v.card === 'ask' && <Button variant="ghost" size="sm" className="mt-1" onClick={() => nav.go(editPath(occ))}>{OUTCOME.moved}</Button>}
    </Card>
  );
}

function Suitcase({ open }: { open: boolean }): ReactElement {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" className="-ml-3 self-end">
      {open && <path d="M10 19q3-9 7-3 2-8 6-1 4-5 6 4z" fill="var(--oh-together)" stroke="var(--oh-ink)" strokeWidth="1.4" />}
      <g className={open ? 'us-cal-lid' : undefined}>
        <path d="M5 19q0-4 4-4h22q4 0 4 4z" fill="var(--oh-accent)" stroke="var(--oh-ink)" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M15 15v-3q0-2 2-2h6q2 0 2 2v3" fill="none" stroke="var(--oh-ink)" strokeWidth="1.8" />
      </g>
      <rect x="5" y="19" width="30" height="15" rx="3.5" fill="var(--oh-accent)" stroke="var(--oh-ink)" strokeWidth="1.6" />
      <path d="M12 19v15M28 19v15" stroke="var(--oh-ink)" strokeWidth="1.4" opacity="0.55" />
    </svg>
  );
}

export function TripCard({ occ }: { occ: Occ }): ReactElement {
  const { me, today } = useCalendar();
  const nav = useNav();
  const [packing, setPacking] = useState(false);
  const t = tripPhase(occ, today);
  const line = t.phase === 'before' ? (t.days === 1 ? TRIP.tomorrow : fill(TRIP.before, { n: t.days }))
    : t.phase === 'during' ? (t.last ? TRIP.last : fill(TRIP.during, { i: t.day, m: t.of }))
      : fill(TRIP.back, { title: occ.title });
  const lists = canHandoff('us-lists');
  return (
    <Card>
      <div className="flex items-center gap-3">
        <span className="flex shrink-0" aria-hidden="true">
          <OtterAvatar look={me.otter} size={56} mood={t.phase === 'during' ? 'excited' : 'happy'} />
          <Suitcase open={t.phase === 'during' && t.day === 1} />
        </span>
        <p className="min-w-0 flex-1 font-display text-lg break-words">{line}</p>
      </div>
      {t.phase === 'after'
        ? !occ.state.memorySentAt && canHandoff('us-memories') && <div className="mt-3"><p className="mb-2 text-sm text-ink-2">{TRIP.backBody}</p><MemoryButton occ={occ} block /></div>
        : lists && (
          <div className="mt-3">
            {occ.state.packingSentAt
              ? <Button size="sm" variant="secondary" block icon={<ArrowRight />} onClick={() => nav.open('us-lists')}>Open Lists</Button>
              : <Button size="sm" variant="secondary" block icon={<Luggage />} onClick={() => setPacking(true)}>Start a packing list</Button>}
          </div>
        )}
      <PackingSheet occ={occ} open={packing} onClose={() => setPacking(false)} />
    </Card>
  );
}

function PackingSheet({ occ, open, onClose }: { occ: Occ; open: boolean; onClose(): void }): ReactElement {
  const [items, setItems] = useState(() => PACKING_STARTERS.map((text) => ({ text, on: true })));
  const [own, setOwn] = useState('');
  const add = (value: string): void => {
    const text = value.trim();
    if (!text) return;
    setItems((list) => [...list, { text, on: true }]);
    setOwn('');
    sfx.play('pop');
  };
  const chosen = items.filter((i) => i.on).map((i) => i.text);
  return (
    <Sheet
      open={open} onClose={onClose} title="Start a packing list" description="Untick what this trip can do without."
      footer={(
        <Button block disabled={chosen.length === 0} onClick={() => {
          onClose();
          patchOccState(occ, { packingSentAt: now() });
          handoff({ to: 'us-lists', action: 'add-items', draft: { listKind: 'packing', items: chosen, from: eventRef(occ.eventId, occ.title, occ.emoji ?? '🧳') } });
        }}>Send {chosen.length} to Lists</Button>
      )}
    >
      <div className="grid gap-x-3 sm:grid-cols-2">
        {items.map((i, at) => (
          <Checkbox key={at} label={i.text} value={i.on} onChange={(on) => {
            sfx.play('tap');
            setItems((list) => list.map((x, k) => (k === at ? { ...x, on } : x)));
          }} />
        ))}
      </div>
      <TextField
        className="mt-3" label="Add your own" value={own} onChange={setOwn} onSubmit={add} maxLength={80}
        trailing={<IconButton label="Add to the list" size="sm" variant="plain" icon={<Plus />} disabled={!own.trim()} onClick={() => add(own)} />}
      />
    </Sheet>
  );
}

/** Home, after a trip: one good moment, or close it. */
export function BackCard({ occ }: { occ: Occ }): ReactElement {
  const { me } = useCalendar();
  return (
    <Card className="flex items-center gap-3">
      <OtterAvatar look={me.otter} size={44} mood="happy" />
      <div className="min-w-0 flex-1">
        <p className="font-bold break-words">{fill(TRIP.back, { title: occ.title })}</p>
        <p className="mb-2 text-sm text-ink-2">{TRIP.backBody}</p>
        <MemoryButton occ={occ} />
      </div>
      <IconButton label="Close" size="sm" variant="plain" icon={<X />} className="self-start" onClick={() => patchOccState(occ, { dismissed: { [me.id]: true } })} />
    </Card>
  );
}
