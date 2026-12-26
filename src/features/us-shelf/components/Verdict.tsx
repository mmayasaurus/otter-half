// Two sealed verdicts and what comes of them (spec 3.5, 4.7). The clams, their lines and the opening are the Seal Kit's.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { celebrate, haptics, semitones, sfx } from '@/core/fx';
import { Button, Card, TextField, confirmDialog, cx, toast } from '@/core/ui';
import { ThreadSheet, WaveButton, hasMoment, keep, unkeep, useIsKept } from '@/kits/us-common-kit';
import { SealedPairView, sealErrorMessage, useSealedPair, type SealedPair } from '@/kits/us-seal-kit';
import { finish, forgetVerdictNote, notMeYet, payFinish, payTogether, tellVerdict } from '../actions';
import { HEADLINES, OTTERS, VERDICT_PLACEHOLDERS, ottersInWords, steady } from '../copy';
import { finishedDay, mayRate } from '../logic/items';
import { lapseFor, lineFor, readVerdict, verdictBand } from '../logic/verdict';
import { RATINGS, itemRef, pairIdOf } from '../refs';
import { openedPair, useShelf } from '../shelf';
import type { Item, Otters, Verdict, VerdictDraft } from '../types';
import { OtterRow, OtterScale, singOtters } from './OtterScale';
import { partnerName } from './parts';

export function VerdictArea({ item }: { item: Item }): ReactElement | null {
  const { me, partner } = useShelf();
  const pair = useSealedPair<VerdictDraft>(RATINGS, pairIdOf(item), { lapseHours: lapseFor(partner !== null && item.doneBy?.[partner.id] !== undefined) });
  if (!pair.state.ready) return null;
  if (item.who === 'both') return <Shared item={item} pair={pair} />;
  return item.who === me.id ? <Mine item={item} pair={pair} /> : <Theirs pair={pair} />;
}

function Shared({ item, pair }: { item: Item; pair: SealedPair<VerdictDraft> }): ReactElement {
  const shelf = useShelf();
  const { me, partner, today } = shelf;
  const { state } = pair;
  const [editing, setEditing] = useState(false);
  const [sealedNow, setSealedNow] = useState(false);
  const [saying, setSaying] = useState('');
  const ref = itemRef(item);

  // While the clams are opening the headline waits its turn; a pair opened earlier shows it at once.
  const [opened, setOpened] = useState(false);
  const watched = useRef(false);
  const openable = state.status === 'both' && state.theirs?.body !== undefined;
  useEffect(() => {
    if (openable) watched.current = true;
  }, [openable]);
  const both = openedPair(state);
  const showBand = both !== null && (opened || !watched.current);

  // A phone closed in the middle of the ceremony still gets its moment. The key makes repeats harmless.
  const owed = showBand && !hasMoment('shelf.finished-together', item.id);
  const latest = useRef(item);
  latest.current = item;
  useEffect(() => {
    if (owed) payTogether(latest.current);
  }, [owed]);

  const revealed = (): void => {
    setOpened(true);
    if (!both) return;
    const band = verdictBand(both.mine.otters, both.theirs.otters);
    singOtters(0, Math.max(both.mine.otters, both.theirs.otters), 0.4);
    if (band === 'twin') celebrate('stars', { sound: true });
    else if (band !== 'near') {
      sfx.play('combo', { delay: 0.7, pitch: semitones(band === 'shores' ? 5 : 0) });
      celebrate('confetti', { count: 60 });
    }
    setSaying(`Verdicts open. You: ${ottersInWords(both.mine.otters)}. ${partnerName(shelf)}: ${ottersInWords(both.theirs.otters)}. ${HEADLINES[band]}`);
  };

  const sealed = (): void => {
    payFinish(shelf, item);
    if (partner && item.doneBy?.[partner.id]) tellVerdict(shelf, item);
    setSealedNow(true);
  };

  if (!mayRate(item, me.id)) {
    return (
      <>
        {state.theirs?.body !== undefined && <SealedPairView state={state} actions={pair} renderBody={(b) => <Body verdict={b} />} />}
        {shelf.stateOf(item) === 'done' && <Card className="flex flex-col items-center gap-3 text-center">
          <p className="font-display text-xl font-semibold text-ink">Seen it too?</p>
          <p className="text-ink-2">{state.theirs && state.theirs.body === undefined ? `${partnerName(shelf)} left a verdict. Add yours and both open.` : `Then ${partnerName(shelf)} would love your verdict.`}</p>
          <Button onClick={() => { finish(shelf, item, { day: today, both: false }); sfx.play('flip'); }}>Me too</Button>
        </Card>}
      </>
    );
  }
  // My partner said "both of us", and I had no part in it.
  const markedForMe = (item.paid?.[me.id] ?? 0) < item.round && !state.mine;
  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">{saying}</p>
      {(state.mine || state.theirs) && !editing && (
        <SealedPairView
          state={state}
          actions={{ ...pair, unsend: async () => { await pair.unsend(); forgetVerdictNote(shelf, item); } }}
          renderBody={(b) => <Body verdict={b} />}
          onEdit={() => setEditing(true)}
          onRevealed={revealed}
          openAfterMs={sealedNow ? 900 : undefined}
        />
      )}
      {state.status === 'mine-only' && !state.mine?.removed && !editing && partner && (
        <div className="flex justify-center"><WaveButton about={ref} presets={['left-you-something']} /></div>
      )}
      {(!state.mine || editing) && (
        <Composer key={editing ? 'edit' : 'new'} item={item} pair={pair} editing={editing} onSealed={sealed} onClose={() => setEditing(false)}
          aside={markedForMe ? <Button variant="ghost" onClick={() => notMeYet(shelf, item)}>I haven't finished it</Button> : undefined} />
      )}
      {showBand && <Band item={item} mine={both.mine} theirs={both.theirs} fresh={opened} />}
    </>
  );
}

function Mine({ item, pair }: { item: Item; pair: SealedPair<VerdictDraft> }): ReactElement | null {
  const shelf = useShelf();
  const mine = readVerdict(pair.state.mine?.body);
  if (!mayRate(item, shelf.me.id)) return null;
  if (pair.state.mine?.removed) return <p className="text-center text-ink-2">You took this verdict back.</p>;
  if (!mine) return <Composer item={item} pair={pair} personal onSealed={() => { payFinish(shelf, item); toast('Your verdict is up'); }} onClose={() => undefined} />;
  const take = async (): Promise<void> => {
    if (!(await confirmDialog({ title: 'Take your verdict back?', body: 'It disappears for both of you and stays gone for this time through.', confirmLabel: 'Take it back', cancelLabel: 'Leave it up', danger: true }))) return;
    pair.removeMine().catch((e: unknown) => toast(sealErrorMessage(e), { tone: 'warn' }));
  };
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-center font-display text-xl font-semibold text-ink">Your verdict is up</h2>
      <OtterRow who={shelf.me} name="You" count={mine.otters} />
      <Body verdict={mine} />
      <div className="flex flex-wrap justify-center gap-2"><Keep item={item} mine={mine} /><Button variant="ghost" onClick={() => void take()}>Take it back</Button></div>
    </Card>
  );
}

function Theirs({ pair }: { pair: SealedPair<VerdictDraft> }): ReactElement | null {
  const { partner } = useShelf();
  const theirs = readVerdict(pair.state.theirs?.body);
  if (!partner || !theirs) return null;
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-xl font-semibold text-ink">{partner.name}'s verdict</h2>
      <OtterRow who={partner} name={partner.name} count={theirs.otters} />
      <Body verdict={theirs} />
    </Card>
  );
}

/** The words of one verdict. */
function Body({ verdict }: { verdict: VerdictDraft }): ReactElement | null {
  const v = readVerdict(verdict);
  if (!v) return null;
  return (
    <div>
      <p className="font-bold text-ink">{v.otters} {v.otters === 1 ? 'otter' : 'otters'} <span className="font-semibold text-ink-2">· {OTTERS[v.otters]}</span></p>
      {v.line && <p className="mt-0.5 font-display text-lg leading-snug break-words text-ink">“{v.line}”</p>}
    </div>
  );
}

function Composer({ item, pair, editing, personal, aside, onSealed, onClose }: {
  item: Item; pair: SealedPair<VerdictDraft>; editing?: boolean; personal?: boolean; aside?: ReactElement; onSealed(): void; onClose(): void;
}): ReactElement {
  const { me } = useShelf();
  const begin = editing ? (pair.state.draft ?? pair.state.mine?.body) : pair.state.draft;
  const [otters, setOtters] = useState<Otters | null>(readVerdict(begin)?.otters ?? null);
  const [line, setLine] = useState(begin?.line ?? '');
  const [later, setLater] = useState(false);
  const [busy, setBusy] = useState(false);
  const change = (n: Otters | null, text: string): void => {
    setOtters(n);
    setLine(text);
    pair.saveDraft({ otters: n, ...(text ? { line: text } : {}) });
  };
  const seal = async (): Promise<void> => {
    if (!otters || busy) return;
    const verdict: Verdict = { otters, ...(line.trim() ? { line: line.trim() } : {}) };
    setBusy(true);
    try {
      if (editing) await pair.editBeforeReveal(verdict);
      else {
        await pair.seal(verdict);
        if (personal) await pair.sendMineNow();
        onSealed();
      }
      sfx.play('place');
      haptics.light();
      onClose();
    } catch (e) {
      toast(sealErrorMessage(e), { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };
  if (later) return <div className="flex justify-center"><Button variant="secondary" icon="🦦" onClick={() => setLater(false)}>Add your verdict</Button></div>;
  return (
    <Card className="flex flex-col gap-3" data-composer>
      <OtterScale value={otters} onChange={(n) => change(n, line)} who={me} />
      <TextField label="In one line" optional value={line} onChange={(t) => change(otters, t)} maxLength={140} placeholder={steady(VERDICT_PLACEHOLDERS, pairIdOf(item))} onSubmit={() => void seal()} enterKeyHint="done" />
      <Button block size="lg" disabled={!otters} loading={busy} onClick={() => void seal()}>{personal ? 'Put up my verdict' : 'Seal my verdict'}</Button>
      <div className="-my-1 flex flex-wrap justify-center gap-x-2">
        <Button variant="ghost" onClick={() => (editing ? onClose() : setLater(true))}>{editing ? 'Leave it as it was' : 'Later'}</Button>
        {aside}
      </div>
    </Card>
  );
}

/** Two rows of otters, one headline, one line. No average, no winner. */
function Band({ item, mine, theirs, fresh }: { item: Item; mine: Verdict; theirs: Verdict; fresh: boolean }): ReactElement {
  const { me, partner } = useShelf();
  const [arguing, setArguing] = useState(false);
  const band = verdictBand(mine.otters, theirs.otters);
  const apart = band === 'split' || band === 'shores';
  const ref = itemRef(item);
  return (
    <Card className="flex flex-col gap-3" data-band={band}>
      <div className="flex flex-col gap-2.5">
        <OtterRow who={me} name="You" count={mine.otters} bump={fresh && apart ? 'l' : undefined} sing={fresh} />
        {partner && <OtterRow who={partner} name={partner.name} count={theirs.otters} bump={fresh && apart ? 'r' : undefined} sing={fresh} />}
      </div>
      <div className={cx('border-t border-line pt-3 text-center', fresh && 'sh-lift')}>
        <h2 className="font-display text-2xl font-bold text-tone">{HEADLINES[band]}</h2>
        <p className="mt-1 text-balance text-ink" data-band-line>{lineFor(pairIdOf(item), mine.otters, theirs.otters)}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {apart && <Button variant="secondary" icon="💬" onClick={() => setArguing(true)}>Make your case</Button>}
        <Keep item={item} mine={mine} theirs={theirs} />
      </div>
      <ThreadSheet target={ref} open={arguing} onClose={() => setArguing(false)} />
    </Card>
  );
}

function Keep({ item, mine, theirs }: { item: Item; mine: Verdict; theirs?: Verdict }): ReactElement {
  const { me, partner, today } = useShelf();
  const ref = itemRef(item);
  const kept = useIsKept(ref);
  const loved = theirs !== undefined && mine.otters >= 4 && theirs.otters >= 4;
  const failed = (e: unknown): void => console.warn('us-shelf: keeping did not go through', e);
  if (kept) return <span className="inline-flex flex-wrap items-center justify-center gap-1"><span className="font-bold text-good">Kept</span><Button variant="ghost" onClick={() => { unkeep(ref).catch(failed); }}>Take it out</Button></span>;
  const put = (): void => {
    const sides = { ...(mine.line ? { [me.id]: mine.line } : {}), ...(partner && theirs?.line ? { [partner.id]: theirs.line } : {}) };
    keep({ kind: 'memory', day: finishedDay(item) ?? today, title: item.title, by: item.who, source: ref, sides }).catch(failed);
    sfx.play('pop');
    haptics.success();
  };
  return <Button variant={loved ? 'primary' : 'ghost'} icon="📌" onClick={put}>Keep this one</Button>;
}
