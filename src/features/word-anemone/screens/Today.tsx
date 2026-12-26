// Today's ring: one ring, one list, both of you.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now, useDoc } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Card, Dialog, EmptyState, IconButton, confirmDialog } from '@/core/ui';
import { raftDayKey, usePuzzleMail, useRaftDay } from '@/kits/word-duo-kit';
import { VouchInbox, useVouchCount, useWordToast } from '@/kits/word-play-kit';
import { DAYS_COLL, JOINT_WORDS, MODULE, dailyKey } from '../config';
import { copy } from '../data/copy';
import { rankName } from '../data/ranks';
import { BudStrip } from '../components/BudStrip';
import { MoreToDo } from '../components/MoreToDo';
import { PlayBoard } from '../components/PlayBoard';
import type { SheetName } from '../components/PlayBoard';
import { DictionaryTrouble, RingFrame, RingSkeleton, longDate } from '../components/parts';
import { useBoard } from '../hooks/useBoard';
import { useBuds } from '../hooks/useBuds';
import { useSharedFound } from '../hooks/useFound';
import { readLocal, writeLocal } from '../hooks/local';
import { useMine } from '../hooks/useMine';
import { useDailyMoments } from '../hooks/useMoments';
import { usePeople, useRingPresence } from '../hooks/usePeople';
import type { People } from '../hooks/usePeople';
import { warn } from '../hooks/report';
import { useDailyRing } from '../hooks/useRing';
import { useSolved, useWords } from '../hooks/useWords';
import type { Words } from '../hooks/useWords';
import { FLAG, acceptsClaims } from '../logic/day';
import { budLabel, matchBud } from '../logic/buds';
import type { Bud } from '../logic/buds';
import { addDays } from '../logic/ring';
import type { DayDoc, DayKey, GiftPub, GiftSecret, RingPayload } from '../types';

export function Today({ openSheet }: { openSheet: SheetName }) {
  const day = useRaftDay();
  const words = useWords();
  const people = usePeople();
  const nav = useNav();
  const [sheet, setSheet] = useState<SheetName>(openSheet);
  // /words and /soundings are doors into the same room: open the sheet, then drop the door from the history.
  useEffect(() => {
    if (!openSheet) return;
    setSheet(openSheet);
    nav.go('/', { replace: true });
  }, [openSheet, nav]);

  // The ring on the table stays put when the day turns; the player decides when to move on.
  const [pinned, setPinned] = useState<DayKey | null>(null);
  if (pinned === null && day.ready) setPinned(day.dayKey);
  const dayKey = pinned ?? day.dayKey;
  const [rolled, setRolled] = useState(false);
  const isOver = pinned !== null && day.dayKey !== pinned;
  const canEnter = useCallback(() => {
    if (acceptsClaims(dayKey, now(), raftDayKey)) return true;
    setRolled(true);
    return false;
  }, [dayKey]);

  return (
    <>
      <DailyRingScreen key={dayKey} dayKey={dayKey} words={words} people={people} sheet={sheet} onSheet={setSheet} canEnter={canEnter} />
      <Dialog
        open={isOver || rolled}
        onClose={() => { setRolled(false); setPinned(day.dayKey); }}
        icon="🌊"
        title={copy.rolledTitle}
        body={copy.rolledBody}
        actions={
          <>
            <Button variant="secondary" onClick={() => { setRolled(false); setPinned(day.dayKey); nav.go(`/day/${dayKey}`); }}>{copy.rolledCard}</Button>
            <Button onClick={() => { setRolled(false); setPinned(day.dayKey); }}>{copy.rolledToday}</Button>
          </>
        }
      />
    </>
  );
}

interface DailyProps {
  dayKey: DayKey;
  words: Words;
  people: People;
  sheet: SheetName;
  onSheet: (sheet: SheetName) => void;
  canEnter: () => boolean;
}

function DailyRingScreen(props: DailyProps) {
  const { dayKey, words, people } = props;
  const { ring, status, retry } = useDailyRing(dayKey, words.core);
  const subtitle = longDate(dayKey);
  if (words.status === 'error') {
    return <RingFrame subtitle={subtitle}><DictionaryTrouble retry={words.retry} /><MoreToDo people={people} dayKey={dayKey} /></RingFrame>;
  }
  if (ring) return <DailyBoard {...props} ring={ring} />;
  if (status === 'loading') return <RingFrame subtitle={subtitle}><RingSkeleton /></RingFrame>;
  const offline = status === 'offline';
  return (
    <RingFrame subtitle={subtitle}>
      <EmptyState
        icon={offline ? '🫧' : '🪢'}
        title={offline ? copy.ringOffline : copy.ringError}
        body={offline ? copy.ringOfflineBody : copy.ringErrorBody}
        action={<Button onClick={retry}>{copy.tryAgain}</Button>}
      />
      <MoreToDo people={people} dayKey={dayKey} />
    </RingFrame>
  );
}

function DailyBoard({ dayKey, words, people, sheet, onSheet, canEnter, ring }: DailyProps & { ring: RingPayload }) {
  const nav = useNav();
  const toast = useWordToast();
  const ringKey = dailyKey(dayKey);
  const { me, partner } = people;
  const store = useSharedFound(ringKey, ring.letters);
  const solved = useSolved(words.core, ring.letters);
  const partnerHere = useRingPresence(ringKey);
  const { tookSoundings } = useMine(ringKey);
  const buds = useBuds(ringKey, dayKey, store.finds, people);
  const [confirmBud] = useMySetting(`${MODULE}.confirmBud`, true);
  const [ownBud, setOwnBud] = useState<string | null>(null);

  const board = useBoard({
    ringKey, letters: ring.letters, max: ring.maxScore, joint: [me.id, partner?.id ?? null],
    store, words, solved, people, canEnter,
    sealed: buds.isForMe,
    assistFor: buds.assistFor,
    intercept: (word) => {
      if (!matchBud(buds.mine, word)) return false;
      setOwnBud(word);
      return true;
    },
  });
  const { confirmed, tide, entry } = board;
  useDailyMoments({ dayKey, tide: store.loading ? null : confirmed, people, partnerHere });

  const leaveBud = async (): Promise<void> => {
    if (!partner) return;
    const word = board.probe();
    if (!word) return;
    const no = buds.refusal(word);
    if (no) {
      toast.say('rule', no === 'full' ? copy.budFull : no === 'already-bud' ? copy.budIsBud : copy.repeatMine);
      return;
    }
    const label = budLabel({ prefix: word.slice(0, 2), length: word.length });
    if (confirmBud && !(await confirmDialog({ title: copy.budConfirm(word, partner.name), body: copy.budConfirmBody(label), confirmLabel: copy.budLeave, cancelLabel: copy.notNow }))) return;
    try {
      await buds.leave(word);
      entry.clear();
      toast.say('nice', copy.budLeft(partner.name, label));
    } catch (error) {
      warn('a bud was not left')(error);
      toast.say('rule', copy.budFailed);
    }
  };
  const takeBack = (bud: Bud): void => {
    const word = buds.wordOf(bud);
    if (word) board.addAnyway(word);
    else toast.say('rule', copy.budElsewhere);
  };

  // ---- the line under the gauge ----
  const left = useMemo(() => {
    const found = new Set(store.finds.map((f) => f.w));
    return solved ? solved.required.filter((w) => !found.has(w)).length : null;
  }, [solved, store.finds]);
  const mineCount = tide.counts[me.id] ?? 0;
  const theirCount = partner ? (tide.counts[partner.id] ?? 0) : 0;
  let notice: ReactNode = null;
  if (tide.brimming) {
    if (!partner) notice = copy.brimmingAlone;
    else if (mineCount < JOINT_WORDS) notice = copy.brimmingMe(partner.name, mineCount);
    else notice = copy.brimmingPartner(partner.name, theirCount);
  } else if (partner && left !== null && left > 0 && left <= 3 && theirCount < JOINT_WORDS && mineCount >= JOINT_WORDS) {
    notice = copy.nearlyFull(partner.name);
  }

  return (
    <>
      <PlayBoard
        board={board}
        subtitle={longDate(dayKey)}
        partnerHere={partnerHere}
        sheet={sheet}
        onSheet={onSheet}
        onSoundings={tookSoundings}
        crownLine={copy.crowned}
        notice={notice}
        top={<Banner dayKey={dayKey} people={people} />}
        buds={<BudStrip incoming={buds.incoming} mine={buds.mine} people={people} onTakeBack={takeBack} />}
        bud={partner ? { label: copy.budHint(partner.name, buds.left), left: buds.left, onPress: () => void leaveBud() } : undefined}
        menu={[
          { label: copy.archiveTitle, onSelect: () => nav.go('/archive') },
          partner && { label: copy.moreMake(partner.name), onSelect: () => nav.go('/make') },
        ]}
      >
        {(tide.rank === 7 || tide.brimming) && <MoreToDo people={people} dayKey={dayKey} />}
      </PlayBoard>
      <Dialog
        open={ownBud !== null}
        onClose={() => setOwnBud(null)}
        icon="🌱"
        title={copy.budMineTitle(partner?.name ?? copy.someone)}
        actions={
          <>
            <Button variant="secondary" onClick={() => { setOwnBud(null); entry.clear(); }}>{copy.budMineKeep(partner?.name ?? copy.someone)}</Button>
            <Button onClick={() => { if (ownBud) board.addAnyway(ownBud); setOwnBud(null); }}>{copy.budMineAdd}</Button>
          </>
        }
      />
    </>
  );
}

/** At most one banner: a ring made for me, yesterday's card, or a word waiting for my verdict. */
function Banner({ dayKey, people }: { dayKey: DayKey; people: People }) {
  const nav = useNav();
  const mail = usePuzzleMail<GiftPub, GiftSecret>(MODULE);
  const vouches = useVouchCount();
  const yesterday = addDays(dayKey, -1);
  const { data } = useDoc<DayDoc>(DAYS_COLL, yesterday);
  const [closed, setClosed] = useState<string | null>(null);
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    let alive = true;
    void readLocal<string>('banner', 'day').then((seen) => {
      if (!alive) return;
      setClosed((c) => c ?? seen ?? '');
      setAsked(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  const seen = (): void => {
    setClosed(yesterday);
    void writeLocal('banner', 'day', yesterday);
  };

  const gift = mail.inbox.find((m) => m.status === 'sent' && m.kind === 'ring');
  if (gift) {
    return (
      <Card padded="sm" tone="accent" className="flex items-center gap-3">
        <span className="text-3xl" aria-hidden="true">🎁</span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-ink">{copy.giftWaiting(people.nameOf(gift.from))}</p>
          <p className="text-sm text-ink-2">{copy.giftWaitingBody}</p>
        </div>
        <Button size="sm" onClick={() => nav.go(`/ring/${gift.id}`)}>{copy.open}</Button>
      </Card>
    );
  }
  if (asked && data?.final && closed !== yesterday) {
    const stayed = data.requiredCount - data.final.words.filter(([, , flags]) => flags & FLAG.req).length;
    return (
      <Card padded="sm" className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-sm leading-snug text-ink">{copy.yesterday(rankName(data.final.rank), Math.max(0, stayed))}</p>
        <Button size="sm" variant="secondary" onClick={() => { seen(); nav.go(`/day/${yesterday}`); }}>{copy.seeCard}</Button>
        <IconButton label={copy.dismiss} icon={X} size="sm" onClick={seen} />
      </Card>
    );
  }
  return vouches > 0 ? <VouchInbox /> : null;
}
