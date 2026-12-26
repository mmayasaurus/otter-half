// The tender middle of a side-by-side session (spec 3.4): the gate, then for each topic speak, say back, and a
// soft landing. Calm zone: no otters, no sound, and not one word of it is saved.
import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { newId } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { rng } from '@/core/gamekit';
import { Button, Card, Row, Screen, Stack, Switch, TextField, cx, toast } from '@/core/ui';
import { saveForLater, useTalkLater } from '@/kits/us-seal-kit';
import { AFTER_LINE, LISTENER_LINES, STEP_HELP } from '../content';
import type { RoomSession } from '../data';
import { MAX } from '../logic/half';
import { limitOf } from '../logic/room';
import { parkedRef, report } from '../model';
import { useRaft } from '../raft';
import type { Check, RoomState } from '../types';
import { Calm } from '../ui/Calm';
import { FeelingWords } from '../ui/FeelingWords';
import { TideRing, useRingFill } from '../ui/TideRing';
import { BiggerThanAnApp, RangeLine, StepTitle } from '../ui/bits';
import { Parked } from './Prep';

interface Props {
  check: Check; room: RoomState; session: RoomSession; people: readonly [Member, Member]; speaker: Member | null; listener: Member | null;
  header: ReactNode; actions: ReactNode; title: string; onClose(): void; onBreather(): void;
}

export function TopicBeat(p: Props): ReactElement {
  const phase = p.room.beat.split('.')[2];
  return (
    <Calm>
      {!p.speaker || !p.listener ? <Gate {...p} /> : phase === 'after' ? <After key={p.room.beat} {...p} /> : <Turn key={p.room.beat} {...p} speaker={p.speaker} listener={p.listener} echo={phase === 'echo'} />}
    </Calm>
  );
}

function Frame({ p, footer, children, fixed = false }: { p: Props; footer: ReactNode; children: ReactNode; fixed?: boolean }): ReactElement {
  return (
    <Screen title="Side by side" tone="neutral" back={p.onClose} backLabel="Close, keep our place" actions={p.actions} headerExtra={p.header} footer={footer} scroll={!fixed} padded={!fixed}>
      {children}
    </Screen>
  );
}

function Gate(p: Props): ReactElement {
  const parked = useTalkLater('raft-check');
  const topics = p.room.topics ?? {};
  const any = Object.values(topics).some(Boolean);
  return (
    <Frame p={p} footer={<Button size="lg" block onClick={() => p.session.act({ type: 'next' })}>{any ? 'Go on' : 'Nothing tonight'}</Button>}>
      <div className="rc-fade"><Stack gap={5}>
        <div className="text-center"><StepTitle id={p.room.beat} big>{p.title}</StepTitle><p className="mt-2 text-ink-2">{STEP_HELP.topic}</p></div>
        <Card variant="flat"><Stack gap={3}>
          {p.people.map((m) => <Switch key={m.id} label={`${m.name} has one`} value={topics[m.id] === true} onChange={(on) => p.session.act({ type: 'setTopic', member: m.id, on })} />)}
        </Stack></Card>
        <RangeLine />
        {parked.length > 0 && (
          <section>
            <h3 className="mb-2 font-bold text-ink-2">Parked for this</h3>
            <Card variant="flat" padded={false}><ul className="divide-y divide-line">{parked.map((t) => <Parked key={t.id} item={t} removable={false} />)}</ul></Card>
          </section>
        )}
        <BiggerThanAnApp />
      </Stack></div>
    </Frame>
  );
}

/** Speak and say back share one table: the lower half faces whoever is speaking, the upper half the one opposite. */
function Turn(p: Props & { speaker: Member; listener: Member; echo: boolean }): ReactElement {
  const { room, session, speaker, listener, echo } = p;
  const { prefs, setPrefs } = useRaft();
  const fill = useRingFill(room, prefs.ring);
  const tries = room.tries ?? 0;
  const facing = prefs.facing;
  const [line] = useState(() => rng(`${p.check.id}/${room.beat}/${tries}`).pick(LISTENER_LINES.slice(1)));
  const minutes = (limitOf(room.beat, room.length) ?? 0) > 90 ? 'Two or three minutes, or more' : 'About a minute';

  const speakerSide = (
    <section aria-label={`For ${speaker.name}`} className="flex min-h-0 flex-1 flex-col items-center justify-center-safe gap-3 overflow-y-auto px-5 py-4 text-center">
      <div className="flex items-center gap-2 text-ink-2">
        <TideRing fill={fill} color={speaker.color} size={28}><span className="size-3 rounded-pill" style={{ background: speaker.color }} /></TideRing>
        <span className="font-bold break-words">{speaker.name} has the paddle</span>
      </div>
      <StepTitle id={room.beat} className="sr-only">{echo ? `${listener.name} says back what they heard` : `${speaker.name} speaks, ${listener.name} listens`}</StepTitle>
      {echo ? (
        <>
          <p className="font-display text-2xl leading-snug text-balance text-ink">Is that what you meant?</p>
          <div className="flex w-full max-w-sm flex-col gap-2">
            <Button block onClick={() => session.act({ type: 'next' })}>Yes, that's it</Button>
            <Button block variant="secondary" onClick={() => session.act({ type: 'again' })}>Not quite, let me try again</Button>
            {tries >= 2 && <Button block variant="ghost" onClick={() => session.act({ type: 'next' })}>Close enough for tonight</Button>}
          </div>
        </>
      ) : (
        <>
          <p className="flex flex-col font-display text-3xl leading-tight text-ink"><span>I feel…</span><span>about…</span><span>I would love…</span></p>
          <details className="w-full max-w-sm text-left"><summary className="min-h-11 cursor-pointer py-2.5 text-center font-bold text-ink-2">Feeling words</summary><FeelingWords value={[]} /></details>
        </>
      )}
      <p className="text-sm text-ink-2">{fill === 1 ? 'Take what you need.' : minutes}. Nothing on this screen is saved.</p>
    </section>
  );
  const listenerSide = (
    <section aria-label="For the listener" className={cx('flex min-h-0 flex-col items-center justify-center-safe gap-2 overflow-y-auto border-line bg-surface-2 px-5 py-4 text-center', facing ? 'flex-1 rotate-180' : 'flex-none border-b')}>
      <span className="font-bold break-words text-ink-2">{listener.name}</span>
      {echo ? (
        <><p className="font-display text-2xl leading-snug text-balance text-ink">"What I'm hearing is…"</p><p className="text-lg text-ink-2">and then "Is there more?"</p></>
      ) : (
        <><p className="font-display text-2xl leading-snug text-balance text-ink">{LISTENER_LINES[0]}</p><p className="text-ink-2">{line}</p></>
      )}
    </section>
  );
  return (
    <Frame p={p} fixed footer={(
      <div className="flex flex-col gap-2">
        <Row gap={2}>
          <Button variant="ghost" size="sm" className="flex-1" onClick={p.onBreather}>Need a breather</Button>
          <Button variant="ghost" size="sm" className="flex-1" onClick={() => setPrefs({ facing: !facing })}>{facing ? "We're on the same side" : 'We sit opposite'}</Button>
        </Row>
        {!echo && <Button size="lg" block onClick={() => session.act({ type: 'next' })}>That's it from me</Button>}
      </div>
    )}>
      {/* Reading order is speaker first; on screen the listener sits at the top. */}
      <div className="rc-fade flex h-full flex-col-reverse">{speakerSide}{listenerSide}</div>
    </Frame>
  );
}

function After(p: Props): ReactElement {
  const [parking, setParking] = useState(false);
  const [title, setTitle] = useState('');
  const park = async (): Promise<void> => {
    await saveForLater(parkedRef(newId()), title.trim(), 'raft-check');
    toast('Parked for another week.');
    p.session.act({ type: 'next' });
  };
  return (
    <Frame p={p} footer={<Button size="lg" block onClick={() => p.session.act({ type: 'next' })}>Go on</Button>}>
      <div className="rc-fade flex flex-col items-center gap-5 pt-8 text-center">
        <StepTitle id={p.room.beat} big>{AFTER_LINE}</StepTitle>
        <RangeLine />
        {parking ? (
          <div className="flex w-full flex-col gap-3 text-left">
            <TextField label="What shall we call it?" value={title} onChange={setTitle} maxLength={MAX.title} hint="You'll both see this title, nothing else" autoFocus />
            <Button variant="secondary" block disabled={!title.trim()} onClick={() => void park().catch(report('parking a topic'))}>Park it</Button>
          </div>
        ) : <Button variant="secondary" onClick={() => setParking(true)}>Come back to this another week</Button>}
        <Button variant="ghost" onClick={p.onBreather}>Need a breather</Button>
      </div>
    </Frame>
  );
}
