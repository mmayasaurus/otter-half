// Home: the raft, one obvious next thing, this week's wishes, and a pocket for the next check (spec 3.1).
import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { NotebookPen, Send, Settings2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Badge, Button, Card, IconButton, ListRow, Screen, Section, Skeleton, Stack, TextField, confirmDialog, toast } from '@/core/ui';
import { canHandoff, handoff } from '@/kits/us-common-kit';
import { Clam } from '@/kits/us-seal-kit';
import { RaftScene } from '../art/Raft';
import { paddleLabel } from '../art/Paddle';
import { STEP_SHORT } from '../content';
import { act, takeOver, usePrep } from '../data';
import { MAX, hasContent } from '../logic/half';
import { stepsOf } from '../logic/room';
import { homeState, logEntries, wishes } from '../logic/state';
import type { HomeState, Wish } from '../logic/state';
import { checkPath, checkRef, roomPath } from '../model';
import { useRaft } from '../raft';
import { AskView } from '../ui/CurrentPicker';
import { useFeel } from '../ui/Calm';
import { BiggerThanAnApp, RangeLine } from '../ui/bits';
import { breatherLine } from '../ui/clock';

export function Home(): ReactElement {
  const nav = useNav();
  const raft = useRaft();
  const { me, partner, checks, pairs, loaded, now, week, draft, notches } = raft;
  const state = homeState({ checks, pairs, me: me.id, partner: partner?.id, now, week, hasDraft: hasContent(draft) });
  const mine = wishes(checks, pairs, me.id, partner?.id, now);
  const log = logEntries(checks, pairs, me.id, partner?.id, now);
  const first = loaded && notches.length === 0 && log.length === 0 && state.kind === 'fresh';
  return (
    <Screen title="Raft Check" actions={<>
      <IconButton label="Notes for next time" icon={NotebookPen} onClick={() => nav.go('/prep')} />
      <IconButton label="Raft Check settings" icon={Settings2} onClick={() => nav.go('/settings')} />
    </>}>
      <Stack gap={5}>
        <div className="text-center">
          <RaftScene left={partner} right={me} notches={notches} className="-mt-2" />
          {notches.length > 0 && <p className="mt-1 font-bold text-ink-2">{paddleLabel(notches.length)}</p>}
          {first && <p className="mt-1 font-display text-lg text-balance text-ink">A small ritual for two. Warm first, warm last.</p>}
        </div>
        <RangeLine />
        {loaded ? <NowCard state={state} /> : <Skeleton className="h-36 w-full" />}
        {first && <HowItGoes />}
        {mine.length > 0 && (
          <Section title="This week's wishes"><div className="flex flex-col gap-3">{mine.map((w) => <WishCard key={w.by} wish={w} />)}</div></Section>
        )}
        <Pocket />
        {log.length > 0 && <Card padded={false}><ListRow leading="📖" title="Raft log" subtitle={log.length === 1 ? 'One Raft Check' : `${log.length} Raft Checks`} onClick={() => nav.go('/log')} /></Card>}
        <BiggerThanAnApp />
      </Stack>
    </Screen>
  );
}

function NowCard({ state }: { state: HomeState }): ReactElement {
  const nav = useNav();
  const { me, partner, partnerName, pairs, now, draft } = useRaft();
  const [moving, setMoving] = useState(false);
  const members = [me.id, partner?.id ?? ''] as const;
  const id = 'check' in state ? state.check.id : '';
  const pair = pairs.get(id);
  const continueHere = async (): Promise<void> => {
    setMoving(true);
    if (await takeOver(id, me.id)) nav.go(roomPath(id));
    setMoving(false);
  };
  const setAside = async (): Promise<void> => {
    if (!('check' in state)) return;
    if (!(await confirmDialog({ title: 'Set it aside?', body: 'Anything you jotted down is kept in the log.', confirmLabel: 'Set it aside', cancelLabel: 'Keep it going' }))) return;
    act(state.check, { type: 'setAside' }, members);
    toast('Set aside. Nothing owed.');
  };
  const theirs = <Clam color={partner?.color ?? me.color} state="sealed" size={92} label={`${partnerName}'s half, closed`} />;
  const own = <Clam color={me.color} state="sealed" size={92} label="Your half, closed" />;

  switch (state.kind) {
    case 'fresh': return (
      <Now title="Five minutes?" body="A thank-you, a look at the week, one small wish."
        actions={<Button size="lg" block onClick={() => nav.go('/start')}>Start</Button>} />
    );
    case 'resume': return (
      <Now title="You've got a half on the go." body="Right where you left it. Only you can see it."
        actions={<>
          <Button size="lg" block onClick={() => nav.go(`/half/${draft?.step ?? 'thanks'}`)}>Carry on</Button>
          <Button variant="ghost" block onClick={() => nav.go('/start?mode=room')}>Start side by side</Button>
        </>} />
    );
    case 'answer': {
      const readable = !!pair?.theirs?.body;
      return (
        <Now art={theirs} title={readable ? `${partnerName}'s half is here to read. Add yours too, if you like.` : `${partnerName} left their half. Add yours and both open.`}
          actions={<>
            <Button size="lg" block onClick={() => nav.go(`/half/thanks?for=${id}`)}>Add mine</Button>
            {readable && <Button variant="secondary" block onClick={() => nav.go(checkPath(id))}>Read it</Button>}
          </>} />
      );
    }
    case 'waiting': return (
      <Now art={own} title={pair?.mine?.openToPartner === 'released' ? 'Sent ahead. Yours is open on their side.' : pair?.mine?.openToPartner ? 'Yours has drifted over as a letter.' : 'Yours is tucked in. It opens when both are in.'}
        actions={<>
          <Button variant="secondary" block onClick={() => nav.go(checkPath(id))}>See mine</Button>
          <Button variant="ghost" block onClick={() => nav.go('/start?mode=room')}>Do one side by side</Button>
        </>} />
    );
    case 'ready': return (
      <Now art={<span className="flex -space-x-2">{own}{theirs}</span>} title="Both halves are in."
        actions={<Button size="lg" variant="accent" block onClick={() => nav.go(checkPath(id))}>Open</Button>} />
    );
    case 'room-here': return (
      <Now title="You two are part way through." body="It kept your place."
        actions={<>
          <Button size="lg" block onClick={() => nav.go(roomPath(id))}>Pick it back up</Button>
          <Button variant="ghost" block onClick={() => void setAside()}>Set it aside</Button>
        </>} />
    );
    case 'room-there': return (
      <Now title={`Side by side on ${partnerName}'s phone.`} body="Put this one down for a bit."
        actions={<>
          <Button variant="secondary" block onClick={() => nav.go('/prep')}>My notes</Button>
          <Button variant="ghost" block loading={moving} onClick={() => void continueHere()}>Continue here</Button>
        </>} />
    );
    case 'breather': {
      const room = state.check.data.room;
      const here = room?.host === me.id;
      const back = room?.breather?.backAt ?? now;
      return (
        <Now quiet title={breatherLine(back, now, 'Taking a breather')}
          actions={<>
            {here && <Button size="lg" block onClick={() => { act(state.check, { type: 'resume' }, members); nav.go(roomPath(id)); }}>We're back</Button>}
            <Button variant="ghost" block onClick={() => { act(state.check, { type: 'setAside' }, members); toast('Set aside. Nothing owed.'); }}>Leave it there for tonight</Button>
          </>} />
      );
    }
    case 'done': return (
      <Now title="This week's is done." body="Nice to float with you two."
        actions={<>
          <Button variant="secondary" block onClick={() => nav.go(checkPath(id))}>See it</Button>
          <Button variant="ghost" block onClick={() => nav.go('/start')}>Do another</Button>
        </>} />
    );
  }
}

function Now({ title, body, art, actions, quiet = false }: { title: string; body?: string; art?: ReactNode; actions: ReactNode; quiet?: boolean }): ReactElement {
  return (
    <Card tone={quiet ? 'neutral' : 'together'} padded="lg">
      <div className="flex flex-col items-center gap-4 text-center">
        {art}
        <div>
          <h2 className="font-display text-2xl leading-tight text-balance text-ink">{title}</h2>
          {body && <p className="mt-1 text-balance text-ink-2">{body}</p>}
        </div>
        <div className="flex w-full flex-col gap-1">{actions}</div>
      </div>
    </Card>
  );
}

function HowItGoes(): ReactElement {
  const { prefs, setPrefs } = useRaft();
  return (
    <details className="rounded-card border border-line px-4" open={!prefs.introSeen} onToggle={(e) => { if (!e.currentTarget.open && !prefs.introSeen) setPrefs({ introSeen: true }); }}>
      <summary className="min-h-11 cursor-pointer py-2.5 font-bold text-ink">How it goes</summary>
      <ol className="list-decimal pb-3 pl-6 text-ink-2">
        {stepsOf('quick').map((s) => <li key={s} className="py-0.5 first-letter:uppercase">{STEP_SHORT[s]}</li>)}
      </ol>
      <p className="pb-4 text-sm text-ink-2">Have twenty minutes? Standard adds what went well, room to talk something through, and a small plan. Skip whatever you like.</p>
    </details>
  );
}

/** A wish to keep in sight for the week. Nothing here can be ticked, and nobody is told anything. */
function WishCard({ wish }: { wish: Wish }): ReactElement {
  const { me, partner, partnerName } = useRaft();
  const feel = useFeel();
  const [heart, setHeart] = useState(0);
  const mine = wish.by === me.id;
  const say = (): void => {
    if (!partner) return;
    feel.play('pop');
    feel.touch('tap');
    setHeart((n) => n + 1);
    setTimeout(() => handoff({ to: 'us-jar', action: 'new-thanks', draft: { to: partner.id, about: checkRef(wish.checkId), ...(wish.ask.currents[0] ? { current: wish.ask.currents[0] } : {}) } }), feel.still ? 0 : 420);
  };
  return (
    <Card>
      <h3 className="mb-2 font-bold text-ink-2">{mine ? 'You asked for:' : `${partnerName} would love:`}</h3>
      <AskView ask={wish.ask} />
      {mine && canHandoff('us-jar', 'new-thanks') && (
        <div className="relative -mb-2 -ml-3 mt-1 w-fit">
          <Button variant="ghost" size="sm" onClick={say}>Something landed? Say thanks</Button>
          {heart > 0 && <span key={heart} className="rc-heart pointer-events-none absolute -top-2 left-1/2 text-2xl text-together" aria-hidden="true">♥</span>}
        </div>
      )}
    </Card>
  );
}

function Pocket(): ReactElement {
  const nav = useNav();
  const prep = usePrep(MAX.notes);
  const [text, setText] = useState('');
  const save = (): void => {
    if (!text.trim()) return;
    if (!prep.add(text)) return void toast("That's a full pocket. Let one go first.");
    setText('');
    toast('Tucked away. Only you can see it.');
  };
  const n = prep.notes.length;
  return (
    <Section title="Notes for next time">
      <TextField label="Tuck something away for the next one" value={text} onChange={setText} onSubmit={save} maxLength={MAX.prep} enterKeyHint="send"
        trailing={<IconButton label="Save note" icon={Send} disabled={!text.trim()} onClick={save} />} />
      {n > 0 && (
        <Button variant="ghost" size="sm" className="mt-1 -ml-3" onClick={() => nav.go('/prep')}>
          <Badge>{n}</Badge> {n === 1 ? 'note, only you can see it' : 'notes, only you can see them'}
        </Button>
      )}
    </Section>
  );
}
