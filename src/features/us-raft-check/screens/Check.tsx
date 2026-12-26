// One check, in whatever state it is: sealed, a letter, ready to open, assembled, or its card from the log (spec 3.5).
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { notify, settings, useMySetting } from '@/core/services';
import { useNav } from '@/core/nav';
import { Avatar, Button, Card, EmptyState, Menu, Screen, Stack, confirmDialog, formatDate, toast } from '@/core/ui';
import { ReactionRow, ThreadButton, sendWave } from '@/kits/us-common-kit';
import { Clam, SealedPairView, sealErrorMessage } from '@/kits/us-seal-kit';
import { clearSide, removeCheck, useHalf } from '../data';
import { topicIdOf } from '../logic/ids';
import { LOG_CARD_AFTER_MS, completedAt, isActiveRoom, isComplete, isReadable, logSections, sectionsOf } from '../logic/state';
import type { PageSection } from '../logic/state';
import { SET_OPENED, checkRef, halfKey, readyKey, report, roomPath } from '../model';
import { useRaft } from '../raft';
import type { Check, HalfBody, MemberId } from '../types';
import { NotchCeremony } from '../ui/NotchCeremony';
import { Drifted, Loading, RangeLine, SectionView, usePerson, warn } from '../ui/bits';

export function CheckScreen({ id }: { id: string }): ReactElement {
  const { checks, pairs, loaded } = useRaft();
  const check = checks.find((c) => c.id === id);
  useEffect(() => {
    for (const key of [halfKey(id), readyKey(id)]) notify.clear(key, { who: 'me' }).catch(report('clearing a notice'));
  }, [id]);
  if (check?.data.deletedAt) return <Drifted />;
  // A half can arrive a moment before the page that says whose it is.
  if (!check && !pairs.get(id)) return loaded ? <Drifted /> : <Loading />;
  if (!loaded) return <Loading />;
  const known: Check = check ?? { id, data: { v: 1, week: id.slice(0, 8), n: 1, mode: 'own' } };
  if (!isReadable(known)) {
    return <Screen title="Raft Check"><EmptyState icon="🛶" title="Update the app on this phone to read this one." /></Screen>;
  }
  return known.data.mode === 'room' ? <RoomCheck key={id} check={known} /> : <OwnCheck key={id} check={known} />;
}

// ── in our own time ──────────────────────────────────────────────────────────────────────────────────────

function OwnCheck({ check }: { check: Check }): ReactElement {
  const nav = useNav();
  const { id } = check;
  const { me, partner, partnerName } = useRaft();
  const half = useHalf(id);
  const { state } = half.pair;
  // The opening plays to its end before the page takes over.
  const [opening, setOpening] = useState(false);
  const ref = checkRef(id);
  const [waved, setWaved] = useState(false);
  const [leaving, setLeaving] = useState(false); // on the way Home after an unsend

  const letter = state.status === 'theirs-only' && !!state.theirs?.body;
  const { markSeen } = half.pair;
  useEffect(() => {
    if (letter) markSeen();
  }, [letter, markSeen]);

  if (!state.ready) return <Loading />;
  const page = sectionsOf(check, state, me.id, partner?.id);

  if (state.status === 'theirs-only') {
    if (state.theirs?.removed) return <Screen title="Raft Check"><EmptyState icon="🛶" title={`${partnerName} took theirs back`} action={<Button onClick={() => nav.go('/start?mode=own')}>Start one of your own</Button>} /></Screen>;
    const add = <Button size="lg" block onClick={() => nav.go(`/half/thanks?for=${id}`)}>{letter ? 'Add mine, if you like' : 'Add mine'}</Button>;
    if (letter) {
      return (
        <Screen title={`A letter from ${partnerName}'s half`} footer={add}>
          <Stack gap={5}><RangeLine /><Sections sections={page} checkId={id} /><Below checkId={id} /></Stack>
        </Screen>
      );
    }
    return (
      <Screen title="Raft Check" footer={add}>
        <div className="flex flex-col items-center gap-4 pt-8 text-center">
          <Clam color={partner?.color ?? me.color} state="sealed" size={170} label={`${partnerName}'s half, closed`} />
          <h2 className="font-display text-2xl text-balance text-ink">{partnerName} left their half.</h2>
          <p className="text-ink-2">Add yours and both open.</p>
          <RangeLine />
        </div>
      </Screen>
    );
  }

  if (state.status === 'mine-only' || state.status === 'both' || opening) {
    const takeBack = async (): Promise<void> => {
      setLeaving(true);
      await half.takeBack().finally(() => setLeaving(false));
      nav.go('/', { replace: true });
    };
    const actions = {
      markSeen: () => { setOpening(true); markSeen(); }, unsend: takeBack, sendMineNow: half.sendNow, removeMine: half.takeWordsOut,
    };
    const alone = state.status === 'mine-only';
    return (
      <Screen title="Raft Check">
        <Stack gap={4}>
          <RangeLine />
          <SealedPairView<HalfBody>
            quiet state={state} actions={actions} onRevealed={() => setOpening(false)}
            labels={{ waiting: 'Yours is tucked in. It opens when both are in.', open: 'Open' }}
            onEdit={() => nav.go(`/half/thanks?edit=${id}`)}
            {...(alone && !waved && !state.mine?.removed ? { onWave: () => { setWaved(true); void wave(ref); } } : {})}
            renderBody={(body, by) => (alone
              ? <Sections sections={page} checkId={id} />
              : <p className="text-ink-2">{things(sectionsOf(check, by === me.id ? { status: 'mine-only', mine: { body, sealedAt: 0, openToPartner: false } } : { status: 'theirs-only', theirs: { body } }, me.id, partner?.id).length)}</p>)}
          />
          {alone && state.mine?.body && !state.mine.locked && (
            <Card>
              <h2 className="mb-4 font-bold text-ink-2">What you tucked in</h2>
              <Sections sections={page} checkId={id} />
            </Card>
          )}
        </Stack>
      </Screen>
    );
  }
  if (state.status === 'empty') return leaving ? <Loading /> : <Drifted />;
  return <Assembled check={check} sections={page} gone={state.theirs?.removed === true} onTakeOut={state.mine && !state.mine.removed ? half.takeWordsOut : undefined} />;
}

const things = (n: number): string => (n === 1 ? 'One thing in here' : `${n} things in here`);
async function wave(ref: ReturnType<typeof checkRef>): Promise<void> {
  const result = await sendWave('left-you-something', ref).catch(() => null);
  toast(result === 'sent' ? 'Wave sent.' : result === 'held-for-quiet-hours' ? "Wave sent. It'll surface when their quiet hours end." : "That's plenty of waving for now.");
}

// ── side by side, once it is over ────────────────────────────────────────────────────────────────────────

function RoomCheck({ check }: { check: Check }): ReactElement {
  const nav = useNav();
  const { me, partner, now } = useRaft();
  if (isActiveRoom(check, now)) {
    return (
      <Screen title="Raft Check">
        <EmptyState icon="🛶" title="You two are part way through." action={<Button onClick={() => nav.go(roomPath(check.id), { replace: true })}>Pick it back up</Button>} />
      </Screen>
    );
  }
  const mine = check.data.sides?.[me.id];
  return (
    <Assembled check={check} sections={sectionsOf(check, undefined, me.id, partner?.id)} gone={false}
      onTakeOut={mine && Object.keys(mine).length > 0 ? async () => { await clearSide(check.id, me.id); } : undefined} />
  );
}

// ── the page both kinds end up as ────────────────────────────────────────────────────────────────────────

function Assembled({ check, sections, gone, onTakeOut }: { check: Check; sections: PageSection[]; gone: boolean; onTakeOut?(): Promise<void> }): ReactElement {
  const nav = useNav();
  const { me, partner, partnerName, pairs, now, checks, notches } = useRaft();
  const { id } = check;
  const done = isComplete(check, pairs.get(id));
  const finishedAt = completedAt(check);
  const own = check.data.mode === 'own';
  const old = finishedAt > 0 && now - finishedAt > LOG_CARD_AFTER_MS;
  const [everything, setEverything] = useState(false);
  const ceremony = useFirstOpening(check, done && own);
  const hasTopic = sections.some((s) => s.kind === 'topic');
  const shown = old && !everything ? logSections(sections) : sections;

  const attempt = async (title: string, body: string, confirmLabel: string, work: () => Promise<unknown>, said: string): Promise<void> => {
    if (!(await confirmDialog({ title, body, confirmLabel, cancelLabel: 'Keep it', danger: true }))) return;
    try {
      await work();
      toast(said);
    } catch (e) {
      report('changing a check')(e);
      warn(sealErrorMessage(e));
    }
  };
  const items = [
    onTakeOut && { label: 'Take my words out', onSelect: () => void attempt('Take your words out?', `They leave this page and the log, on both phones. ${partnerName}'s stay.`, 'Take them out', onTakeOut, 'Your words are out.') },
    { label: 'Remove this check', danger: true, onSelect: () => void attempt('Remove this check for both of you?', 'It leaves the log on both phones. The notch on the paddle stays.', 'Remove it', async () => {
      await removeCheck(checks.find((c) => c.id === id) ?? check, [me.id, partner?.id].filter((m): m is MemberId => !!m));
      nav.go('/', { replace: true });
    }, 'Removed.') },
  ];
  return (
    <Screen title="Raft Check" subtitle={`${formatDate(finishedAt || now, now)} · ${own ? 'In our own time' : 'Side by side'}`} actions={<Menu label="More for this check" items={items} />}>
      <Stack gap={5}>
        {ceremony && <NotchCeremony notches={notches.slice(0, notches.indexOf(id) + 1)} silent={hasTopic} />}
        <RangeLine />
        {gone && <p className="text-center text-ink-2">{partnerName} took theirs back.</p>}
        {shown.length > 0 ? <Sections sections={shown} checkId={id} full={!old || everything} /> : (
          <EmptyState compact icon="🛶" title={own ? 'Nothing left in this one.' : 'You said it out loud.'} body={own ? undefined : 'Nothing was jotted down, and that counts just as much.'} />
        )}
        {old && !everything ? <Button variant="secondary" block onClick={() => setEverything(true)}>Show everything</Button> : <Below checkId={id} />}
      </Stack>
    </Screen>
  );
}

/** True for the visit in which I open this finished check for the first time. Opening an older one never replays it. */
function useFirstOpening(check: Check, done: boolean): boolean {
  const { checks } = useRaft();
  const [opened] = useMySetting<string | null>(SET_OPENED, null);
  const [first, setFirst] = useState(false);
  const looked = useRef(false);
  const at = completedAt(check);
  useEffect(() => {
    if (!done || looked.current) return;
    looked.current = true;
    const last = checks.find((c) => c.id === opened);
    if (opened === check.id || (last && completedAt(last) >= at)) return;
    settings.setMine(SET_OPENED, check.id).catch(report('remembering an opening'));
    setFirst(true);
  }, [done, opened, checks, check.id, at]);
  return first;
}

function Sections({ sections, checkId, full = true }: { sections: PageSection[]; checkId: string; full?: boolean }): ReactElement {
  return (
    <div className="flex flex-col gap-6">
      {sections.map((s) => (
        <SectionView key={s.kind} section={s} checkId={checkId} handoffs={full}>
          {s.kind === 'topic' ? s.voices.map((v) => <FoldedTopic key={v.by} checkId={checkId} by={v.by ?? ''} />) : undefined}
        </SectionView>
      ))}
    </div>
  );
}

/** Always folded, always a separate, quiet page. */
function FoldedTopic({ checkId, by }: { checkId: string; by: MemberId }): ReactElement {
  const nav = useNav();
  const { me, partnerName } = useRaft();
  const person = usePerson()(by);
  return (
    <Card tone="neutral" variant="flat" onClick={() => nav.go(`/topic/${topicIdOf(checkId, by)}`)}>
      <span className="flex items-center gap-3 text-left">
        {person && <Avatar member={person} size={36} />}
        <span className="min-w-0 flex-1 text-ink">{by === me.id ? 'You wrote something to talk through.' : `${partnerName} has something to talk through. Read it when you have a quiet minute.`}</span>
        <ChevronRight size={20} className="flex-none text-ink-2" aria-hidden="true" />
      </span>
    </Card>
  );
}

function Below({ checkId }: { checkId: string }): ReactElement {
  const ref = checkRef(checkId);
  return <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3"><ReactionRow target={ref} /><ThreadButton target={ref} /></div>;
}
