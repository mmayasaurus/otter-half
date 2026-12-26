// Mounted once above every screen: runs the workers and shows everything ambient (spec 3.6).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Button, Sheet, toast } from '@/core/ui';
import { LABEL, cap, useTone } from '@/core/copy';
import { useLedger as usePurseLedger } from '@/core/services';
import { useCollection, useConnection, useDoc } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { SPEND } from '../config';
import { on } from '../bus';
import type { LateNews } from '../bus';
import { useBond } from '../hooks';
import { postFeed } from '../ports';
import { canUndo, takeBack, withSeal } from '../spend';
import { t } from '../strings';
import { COLL, RAFT_DOC, get, knowsSeen, learnSeen, markSeen, meOrNull, now, ready, reportOnline, seenId, subscribe } from '../store';
import { UNLOCKS, latchOf, mentionable } from '../unlocks';
import { catchUp, paidLevel, resolveUnanswered, run, startWorkers, unanswered } from '../workers';
import type { GrantDoc, LedgerEntry, SeenDoc, UnlocksDoc } from '../types';
import { Ceremony } from './Ceremony';
import { bondFeed, pillText } from './ceremonyText';
import { isWatched } from './chips';
import { juice } from './juice';
import { lateText } from './lateText';
import { Pill } from './Pill';
import { ChipLayer } from './RewardChips';
import { UnlockRows } from './UnlockRows';
import { useMeOrNull, useSolo } from './who';
import './economy.css';

const isHome = (path: string): boolean => path === '/' || path === '/purse';
/** Games keep the screen to themselves, as with isBusyPath() of meta-onboarding: a pill waits for the next page. */
const GAMES = /^\/f\/(arcade|table|party|word|rpg)-/;

const undoToasts = new Map<string, () => void>();
/** Take away the toasts whose purchase can no longer be taken back: undone, sealed, or a pouch opened meanwhile. */
function dropStaleToasts(): void {
  const mine = meOrNull()?.id ?? '';
  for (const [id, dismiss] of undoToasts) {
    const entry = get(COLL.ledger, id);
    if (entry && canUndo(withSeal(entry), mine, now())) continue;
    undoToasts.delete(id);
    dismiss();
  }
}

/** Undo from the toast. The purse keeps offering it for the full ten minutes. */
function spendToast(entry: LedgerEntry): void {
  const item = entry.label ? cap(entry.label) : '';
  const text = entry.kind === 'pouch' ? t('spend.toast.pouch')
    : entry.kind === 'lantern' ? t('spend.toast.lantern')
      : entry.kind === 'gift' ? t('spend.toast.gift')
        : item ? t('spend.toast.item', { item }) : t('spend.toast.plain');
  undoToasts.set(entry.id, toast(text, {
    key: `meta-economy.undo.${entry.id}`, duration: SPEND.undoToastMs, tone: entry.currency === 'pearls' ? 'pearl' : 'shell',
    action: { label: LABEL.undo, onClick: () => void undoWithToast(entry.id) },
  }));
}

export async function undoWithToast(id: string): Promise<boolean> {
  const result = await takeBack(id).catch(() => 'offline' as const);
  const back = result === 'ok' || result === 'already';
  if (back) toast(t('spend.undone.toast'), { tone: 'shell' });
  else if (result === 'late') toast(t('spend.undo.late.toast'), { tone: 'neutral' });
  else toast(t('error.offline.toast'), { tone: 'neutral', action: { label: LABEL.tryAgain, onClick: () => void undoWithToast(id) } });
  return back;
}

function useAmbientToasts(calm: boolean, solo: boolean): void {
  const held = useRef<LateNews[]>([]);
  const state = useRef({ calm, solo });
  state.current = { calm, solo };
  const show = useCallback(() => {
    if (state.current.calm || held.current.length === 0) return;
    const text = state.current.solo ? '' : lateText(held.current.filter((item) => !isWatched(item.receipt.grantId)));
    held.current = [];
    if (!text) return;
    toast(text, { icon: '🫧', tone: 'pearl' });
    juice.pearl();
  }, []);
  useEffect(show, [calm, show]);
  useEffect(() => {
    const stops = [
      on('late', (news) => {
        held.current.push(...news);
        setTimeout(show, 300); // news of one moment shares a toast, and a chip gets the first word
      }),
      on('spend', ({ entry }) => {
        juice.spend();
        spendToast(entry);
      }),
      subscribe(COLL.ledger, dropStaleToasts),
      subscribe(COLL.seals, dropStaleToasts),
    ];
    return () => stops.forEach((stop) => stop());
  }, [show]);
}

/** Reads the wallet's own ledger, only while a purchase is still unanswered. */
function Recovery({ onDone }: { onDone: () => void }): null {
  const { entries, loading } = usePurseLedger(400);
  const { online, syncing } = useConnection();
  const settled = online && !syncing && !loading;
  useEffect(() => {
    if (!settled) return;
    const timer = setTimeout(() => void resolveUnanswered(entries).then(onDone, onDone), 1500);
    return () => clearTimeout(timer);
  }, [settled, entries, onDone]);
  return null;
}

function useUnanswered(): [boolean, () => void] {
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const look = (): void => setOpen(unanswered().length > 0);
    look();
    const stop = subscribe(COLL.ledger, look);
    const timer = setInterval(look, SPEND.pendingStaleMs);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, [tick]);
  return [open, useCallback(() => setTick((n) => n + 1), [])];
}

const ASK_AGAIN_MS = 5000;
/** Old news must not pass for new on a phone that has not heard yet what I have already seen. */
function useKnowsSeen(isReady: boolean, online: boolean, found: boolean): boolean {
  const [knows, setKnows] = useState(knowsSeen);
  useEffect(() => {
    if (!isReady || knows || found) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    const ask = (): void => void learnSeen().then((known) => {
      if (!alive) return;
      if (known) setKnows(true);
      else if (online) timer = setTimeout(ask, ASK_AGAIN_MS);
    });
    ask();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [isReady, online, knows, found]);
  return isReady && (knows || found);
}

export function LevelUpCeremony(): ReactElement | null {
  const me = useMeOrNull();
  return me ? <Host key={me.id} memberId={me.id} /> : null;
}
export default LevelUpCeremony;

function Host({ memberId }: { memberId: string }): ReactElement | null {
  const { online } = useConnection();
  const { level, xp } = useBond();
  const solo = useSolo();
  const calm = useTone() === 'calm';
  const { full: path } = useNav();
  const [isReady, setReady] = useState(false);
  const [recovering, recovered] = useUnanswered();
  useAmbientToasts(calm, solo);

  useEffect(startWorkers, []);
  useEffect(() => {
    let alive = true;
    void ready().then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    reportOnline(online);
    if (online) void catchUp();
  }, [online]);
  useEffect(() => () => reportOnline(null), []);
  useEffect(() => {
    if (!isReady) return;
    void run('levels');
    void run('unlocks');
  }, [isReady, xp]);

  const { docs: grants } = useCollection<GrantDoc>(COLL.grants);
  const { data: seen } = useDoc<SeenDoc>(COLL.seen, seenId(memberId));
  const { data: latched } = useDoc<UnlocksDoc>(COLL.unlocks, RAFT_DOC);
  const knows = useKnowsSeen(isReady, online, Boolean(seen));
  const seenLevel = seen?.level ?? 1;
  const paid = useMemo(() => paidLevel(grants), [grants]);
  const bondWaits = knows && paid > seenLevel;
  // Alone, nobody hears of Pearls. Those rungs stay unseen, and come up once the partner has joined.
  const unseen = useMemo(
    () => mentionable(UNLOCKS, solo).filter((def) => latchOf(latched, def.id) && !seen?.[`u_${def.id}`]),
    [latched, seen, solo],
  );
  // What a level opened belongs in that level's ceremony, so it waits for the payout.
  const comingUp = level > seenLevel;
  const news = useMemo(() => (comingUp ? unseen.filter((def) => latchOf(latched, def.id)?.by === 'day') : unseen), [comingUp, unseen, latched]);
  const newsWait = knows && !bondWaits && news.length > 0;

  // A level-up from a quiet grant keeps its pill for the next visit to home or the purse.
  const quietLevel = useRef(0);
  useEffect(() => {
    const note = ({ receipt }: { receipt: { quiet?: boolean; levelUp?: { to: number } } }): void => {
      if (receipt.quiet && receipt.levelUp) quietLevel.current = Math.max(quietLevel.current, receipt.levelUp.to);
    };
    const stops = [on('grant', note), on('pair', note)];
    return () => stops.forEach((stop) => stop());
  }, []);

  const [open, setOpen] = useState<'bond' | 'unlocks' | null>(null);
  const home = isHome(path);
  useEffect(() => {
    if (calm || !home) return;
    if (bondWaits) setOpen('bond');
    else if (newsWait) setOpen((current) => current ?? 'unlocks');
  }, [calm, home, bondWaits, newsWait]);

  const closeBond = useCallback(() => {
    setOpen(null);
    void markSeen({ level: paid, ...Object.fromEntries(unseen.map((def) => [`u_${def.id}`, true])) });
    void postFeed({ kind: 'bond.level', ...bondFeed(paid), weight: 3, link: '/purse', dedupeKey: `bond:${paid}`, icon: '✨' }).catch(() => undefined);
  }, [paid, unseen]);
  const closeUnlocks = useCallback(() => {
    setOpen(null);
    void markSeen(Object.fromEntries(news.map((def) => [`u_${def.id}`, true])));
  }, [news]);

  const sums = useMemo(() => {
    let shells = 0;
    let pearls = 0;
    for (const { data } of grants) {
      if (typeof data?.level !== 'number' || !data.applied || data.level <= seenLevel) continue;
      shells += data.shells;
      pearls += data.pearls;
    }
    return { shells, pearls };
  }, [grants, seenLevel]);

  useEffect(() => {
    if (open === 'unlocks') juice.crate();
  }, [open]);

  const muted = quietLevel.current >= paid && !home;
  const pills = !calm && !open && !GAMES.test(path);
  return (
    <>
      <ChipLayer />
      {recovering && <Recovery onDone={recovered} />}
      {pills && bondWaits && !muted && (
        <Pill text={pillText(paid)} place={path} onPress={() => setOpen('bond')} />
      )}
      {pills && newsWait && (
        <Pill text={t('pill.unlock')} place={path} onPress={() => setOpen('unlocks')} />
      )}
      {!calm && open === 'bond' && bondWaits && (
        <Ceremony from={seenLevel} to={paid} shells={sums.shells} pearls={sums.pearls} unlocks={unseen} onDone={closeBond} />
      )}
      <Sheet
        open={!calm && open === 'unlocks' && news.length > 0} onClose={closeUnlocks} title={t('unlocks.sheet.title')} tone="cove"
        footer={<Button block onClick={closeUnlocks}>{t('ceremony.btn.done')}</Button>}
      >
        <UnlockRows items={news} onLeave={closeUnlocks} />
      </Sheet>
    </>
  );
}

