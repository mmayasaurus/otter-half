// The engine of the kit: composes what is due exactly once per Raft, keeps the private welcome-back clock, and
// answers every hook. It talks to the world only through port.ts, so two fake phones can run it in a test.
import type {
  AshoreState, DayKey, FirstSeasonDoc, MemberId, RaftDayDoc, ReactionId, RecapFeedItem, RecapMeDoc,
  RecapSettingsDoc, ReportDoc, ReportHistory, SuggestionCandidate, SuggestionClass, TideReport, Weekday,
} from './types';
import { COLL, FIRST_SEASON_ID, RECAP_CONFIG } from './config';
import { NOTICES, text } from './strings';
import { EMPTY_LIVE, type Live, type MilestoneKey, type Platform, type Receipt, type Services, type Who } from './port';
import { composeAshore } from './logic/ashore';
import { keepsakeLine, toKeepsake } from './logic/cards';
import { composeReport, pickSuggestion, weekHasActivity } from './logic/compose';
import { addDays, dayDiff, nextDueReport, previousRaftDay, utcMidnight } from './logic/dates';
import { composeFirstSeason } from './logic/firstSeason';
import { composeRaftDay } from './logic/raftday';
import { compareText } from './logic/hash';

const DAY_MS = 86_400_000;
/** Day labels are at most this far from UTC midnight in any time zone, rollover included. */
const ZONE_SLACK_MS = 36 * 3_600_000;
const PENDING_KEEP = 'recap.pendingKeep';
const SETTINGS_ID = 'raft';
const CFG = RECAP_CONFIG;

export type ReportStatus = 'loading' | 'none' | 'skipped' | 'provisional' | 'ready';
export interface ReportView {
  status: ReportStatus;
  week: string | null;
  /** '{actors}' unfilled. */
  report: TideReport | null;
  reactions: Record<MemberId, ReactionId>;
  kept: boolean;
  /** Its page in the Logbook, once that is made. */
  cardId?: string;
  opened: boolean;
}
export interface RaftDayView {
  status: 'loading' | 'none' | 'ready';
  doc: RaftDayDoc | null;
  opened: boolean;
}
export interface SpecialView {
  status: 'loading' | 'none' | 'ready';
  doc: FirstSeasonDoc | null;
  opened: boolean;
}

export const openKey = {
  report: (week: string): string => `report:${week}`,
  raftDay: (month: string): string => `raft-day:${month}`,
  firstSeason: FIRST_SEASON_ID,
};

/** First day an "opened" or "chips" key can belong to, for pruning. */
function dayOfMark(key: string): DayKey | null {
  const week = /^report:(\d{4})-W(\d{2})$/.exec(key);
  if (week) return addDays(`${week[1]}-01-01`, (Number(week[2]) - 1) * 7);
  const month = /^raft-day:(\d{4}-\d{2})$/.exec(key);
  return month ? `${month[1]}-01` : null;
}

export type RecapStore = ReturnType<typeof createRecapStore>;

export function createRecapStore(p: Platform, s: Services) {
  let live: Live = EMPTY_LIVE;
  let version = 0;
  let running: Promise<void> | null = null;
  let again = false;
  let ranOnce = false;
  const provisional = new Map<string, TideReport>();
  const listeners = new Set<() => void>();

  const emit = (): void => {
    version += 1;
    listeners.forEach((cb) => cb());
  };

  // ---- days -------------------------------------------------------------------------------------------------------
  const anchorOf = (who: Who): MemberId => who.members[0]?.id ?? who.me;
  const raftDay = (who: Who, ms: number): DayKey => s.localDay(anchorOf(who), ms);
  const myDay = (who: Who): DayKey => s.localDay(who.me, p.now());

  // ---- documents --------------------------------------------------------------------------------------------------
  const reportDocs = (): { rev: number; data: ReportDoc }[] =>
    p.list<ReportDoc>(COLL.reports).slice().sort((a, b) => compareText(b.id, a.id));
  const isReady = (d: ReportDoc | undefined): d is ReportDoc & Required<Pick<ReportDoc, 'cards'>> =>
    d?.v === 1 && d.status === 'ready' && Boolean(d.cards?.moment && d.cards.number && d.cards.suggestion);
  /** Newest first. */
  const readyReports = (): (ReportDoc & Required<Pick<ReportDoc, 'cards'>>)[] => reportDocs().map((d) => d.data).filter(isReady);

  const meDoc = (who: Who): RecapMeDoc => {
    const d = p.get<RecapMeDoc>(COLL.me, who.me)?.data;
    return d?.v === 1 ? d : { v: 1 };
  };
  const mergeMe = (who: Who, patch: object): Promise<void> => p.merge(COLL.me, who.me, { v: 1, ...patch }, { private: true });

  function settings(): { dow: Weekday; weekly: boolean } {
    const d = p.get<RecapSettingsDoc>(COLL.settings, SETTINGS_ID)?.data;
    const dow = Number.isInteger(d?.dow) && d!.dow >= 0 && d!.dow <= 6 ? d!.dow : CFG.weekly.defaultDow;
    return { dow, weekly: d?.weekly ?? true };
  }

  function toReport(d: ReportDoc & Required<Pick<ReportDoc, 'cards'>>): TideReport {
    return {
      week: d.week, reportDay: d.reportDay, from: d.from, to: d.to, kind: d.kind ?? 'full', ...d.cards,
      marks: d.marks ?? [], snapshot: d.snapshot ?? {}, modules: d.modules ?? [],
    };
  }

  function dueReport(who: Who) {
    const docs = reportDocs().map((d) => d.data.reportDay).filter((day) => typeof day === 'string');
    const { dow, weekly } = settings();
    return nextDueReport({
      today: raftDay(who, p.now()),
      dow,
      weekly,
      createdDay: raftDay(who, who.createdAt),
      lastReportDay: docs.length > 0 ? docs.reduce((a, b) => (a > b ? a : b)) : null,
    });
  }

  // ---- gathering inputs (spec 4.10) -------------------------------------------------------------------------------
  function historyOf(before: string | null): ReportHistory {
    const past = readyReports().filter((r) => before === null || r.week < before);
    const refs = (n: number, slot: 'moment' | 'number' | 'suggestion'): string[] =>
      past.slice(0, n).map((r) => r.cards[slot].ref).filter((ref): ref is string => Boolean(ref));
    return {
      moments: refs(CFG.moment.historyDepth, 'moment'),
      numbers: refs(CFG.number.historyDepth, 'number'),
      suggestions: past.slice(0, CFG.suggestion.historyDepth).map((r) => ({
        cls: (r.cards.suggestion.ref?.split(':')[0] ?? 'evergreen') as SuggestionClass,
        ref: r.cards.suggestion.ref ?? '',
      })),
    };
  }

  /** Features without a trace of use. Not proof that nobody was there: a private tool leaves none, so no line says so. */
  function unseenFeatures() {
    const seen = new Set([...live.tried, ...readyReports().flatMap((r) => r.modules ?? [])]);
    return live.features.filter((f) => !seen.has(f.id));
  }

  const games = (): Record<string, string> => Object.fromEntries(live.features.filter((f) => f.game).map((f) => [f.id, f.title]));

  async function feedOfDays(who: Who, from: DayKey, to: DayKey): Promise<RecapFeedItem[]> {
    const items = await s.feedRange(utcMidnight(from) - ZONE_SLACK_MS, utcMidnight(to) + DAY_MS + ZONE_SLACK_MS);
    return items.filter((item) => {
      const day = raftDay(who, item.at);
      return day >= from && day <= to;
    });
  }

  function numbers(readySoFar: number): Record<string, number> {
    return {
      'together-days': live.togetherDays,
      questions: live.stats['meta.pairs.question'] ?? 0,
      rounds: live.stats['meta.together'] ?? 0,
      'paw-holds': live.pawHolds,
      'bond-level': live.bondLevel,
      moments: live.stats['meta.wake.moments'] ?? 0,
      reactions: live.stats['meta.wake.reactions'] ?? 0,
      kept: readyReports().filter((r) => r.kept).length,
      reports: readySoFar + 1,
    };
  }

  // ---- step 2: while you were ashore (spec 4.7) --------------------------------------------------------------------
  const giftRequest = (who: Who, day: DayKey, quiet: boolean) => ({
    key: CFG.ashore.rewardKey as MilestoneKey, sourceId: `welcome:${who.me}:${day}`, ...(quiet ? { quiet } : {}),
  });

  async function welcomeStep(who: Who): Promise<void> {
    const today = myDay(who);
    let me = meDoc(who);
    const old = me.ashore;
    if (old && old.day !== today && old.gift === 'offered') {
      await s.grant(giftRequest(who, old.day, true));
      await mergeMe(who, { ashore: { gift: 'opened' }, lastGiftDay: old.day });
      me = meDoc(who);
    }
    if (me.lastOpenDay === today) return;
    const patch: Record<string, unknown> = {
      lastOpenDay: today, lastOpenMs: p.now(), lastBondLevel: live.bondLevel, ...pruned(me, today),
    };
    const gap = me.lastOpenDay === undefined ? 0 : dayDiff(today, me.lastOpenDay);
    if (gap >= CFG.ashore.minGapDays && me.welcomeBack !== false && me.ashore?.day !== today) {
      patch.ashore = await composeWelcome(who, me, today);
    }
    await mergeMe(who, patch);
  }

  async function composeWelcome(who: Who, me: RecapMeDoc, today: DayKey): Promise<AshoreState> {
    const now = p.now();
    const since = Math.max(me.lastOpenMs ?? 0, now - CFG.ashore.lookbackDays * DAY_MS);
    const fresh = [...live.fresh];
    if (me.lastBondLevel !== undefined && live.bondLevel > me.lastBondLevel) {
      fresh.push({ ref: `bond:${live.bondLevel}`, key: 'ashore.new.bond', vars: { n: live.bondLevel }, link: '/purse' });
    }
    const solo = who.members.length < 2;
    // Without its minutes: no figure on a welcome-back card that could be taken for a length of time away.
    const features = unseenFeatures().filter((f) => !(solo && f.needsPartner)).map((f): SuggestionCandidate => ({
      cls: 'feature', ref: `feature:${f.id}`, link: f.link, vars: { title: f.title },
    }));
    const atSea = [...provisional.keys()][0];
    const cards = composeAshore({
      memberId: who.me,
      today,
      feed: await s.feedRange(since, now),
      waiting: live.waiting,
      unopenedReport: homeReport() ?? (atSea ? { week: atSea } : null),
      fresh,
      suggestion: pickSuggestion([...live.suggestions, ...features], historyOf(null), `${who.me}|${today}`),
      solo,
      hiddenModules: live.hiddenModules,
      links: live.links,
    });
    const rested = me.lastGiftDay === undefined || dayDiff(today, me.lastGiftDay) >= CFG.ashore.giftCooldownDays;
    return { day: today, cards, closed: false, gift: rested ? 'offered' : 'none' };
  }

  function pruned(me: RecapMeDoc, today: DayKey): Record<string, unknown> {
    const oldest = addDays(today, -CFG.marksKeepDays);
    const out: Record<string, unknown> = {};
    for (const field of ['opened', 'chips', 'tucked'] as const) {
      const stale = Object.keys(me[field] ?? {}).filter((k) => (dayOfMark(k) ?? oldest) < oldest);
      if (stale.length > 0) out[field] = Object.fromEntries(stale.map((k) => [k, null]));
    }
    return out;
  }

  // ---- step 1: the weekly report (spec 4.2) ------------------------------------------------------------------------
  async function weeklyStep(who: Who): Promise<void> {
    const due = dueReport(who);
    if (!due) return;
    const stored = p.get<ReportDoc>(COLL.reports, due.week);
    if (stored) {
      provisional.delete(due.week);
      const stillSoft = raftDay(who, p.now() - CFG.weekly.softSkipMs) < due.reportDay;
      if (stored.data.v !== 1 || stored.data.status !== 'skipped' || !stillSoft) return;
    }
    const from = due.days[0];
    const to = due.days[due.days.length - 1];
    const feed = await feedOfDays(who, from, to);
    const byDay = new Map((await s.marks(from, to)).map((m) => [m.day, m.mark]));
    const marks = due.days.map((d) => byDay.get(d) ?? 'none');
    const base = { v: 1 as const, week: due.week, reportDay: due.reportDay, from, to, composedAt: p.now() };
    const rev = stored?.rev ?? 0;

    if (!weekHasActivity({ feed, marks })) {
      if (!stored) await p.put(COLL.reports, due.week, { ...base, status: 'skipped' } satisfies ReportDoc, 0);
      return;
    }
    const past = readyReports().filter((r) => r.week < due.week);
    const report = composeReport({
      raftId: who.raftId,
      week: due.week,
      reportDay: due.reportDay,
      days: due.days,
      members: who.members.map((m) => m.id),
      feed,
      marks,
      numbers: numbers(past.length),
      prevNumbers: past[0]?.snapshot ?? null,
      history: historyOf(due.week),
      suggestions: live.suggestions,
      features: unseenFeatures(),
      hiddenModules: live.hiddenModules,
      season: live.season,
      links: live.links,
    });
    const { moment, number, suggestion, kind, snapshot, modules } = report;
    const doc: ReportDoc = { ...base, status: 'ready', kind, marks, cards: { moment, number, suggestion }, snapshot, modules };
    const result = await p.put(COLL.reports, due.week, doc, rev);
    if (result === 'offline') {
      provisional.set(due.week, report);
      emit();
      return;
    }
    provisional.delete(due.week);
    if (result === 'conflict') return;
    s.bumpStat('meta-recap.reports');
    await s.notice({
      kind: 'report.ready', title: NOTICES['notice.app.report.title'], link: `/report/${due.week}`,
      tag: openKey.report(due.week), icon: '🍾',
    });
  }

  // ---- step 3: Raft Day (spec 4.8) ----------------------------------------------------------------------------------

  async function raftDayStep(who: Who): Promise<void> {
    // The Almanac owns the date, n, the question, the Pearls, the notice and the feed line. This is only the card.
    const { raftDay: rd, pairedDay } = live;
    if (!rd || !pairedDay) return;
    const month = rd.date.slice(0, 7);
    const stored = p.get<RaftDayDoc>(COLL.raftdays, month)?.data;
    if (stored) {
      const age = dayDiff(raftDay(who, p.now()), rd.date);
      const settled = p.now() - stored.composedAt >= CFG.raftDay.repairAfterMs;
      if (stored.v === 1 && !stored.effects && settled && age < CFG.raftDay.repairDays) await raftDayEffects(stored);
      return;
    }
    if (!p.online()) return;
    const from = previousRaftDay(rd.date, pairedDay);
    const feed = await feedOfDays(who, from, addDays(rd.date, -1));
    const favourite = live.favouriteQuestion
      ? await live.favouriteQuestion(utcMidnight(from), utcMidnight(rd.date), `${who.raftId}|${month}`).catch((e: unknown) => {
          logFailure('kept question', e);
          return null;
        })
      : null;
    const card = composeRaftDay({
      raftId: who.raftId, month, day: rd.date, n: rd.n, question: rd.question, members: who.members.map((m) => m.id), feed,
      togetherDays: live.togetherDays, games: games(), hiddenModules: live.hiddenModules, favourite,
    });
    const doc: RaftDayDoc = { v: 1, month, day: rd.date, n: rd.n, card, questionId: card.question.id, composedAt: p.now() };
    if ((await p.put(COLL.raftdays, month, doc, 0)) !== 'ok') return;
    s.bumpStat('meta-recap.raftdays');
    await raftDayEffects(doc);
  }

  /** Idempotent by the card's id, so a second phone may repeat it. */
  async function raftDayEffects(doc: RaftDayDoc): Promise<void> {
    const cardId = await s.saveCard({
      kind: 'recap.raft-day', id: doc.month, moduleId: 'meta-recap', by: 'raft', day: doc.day, title: doc.card.title,
      lines: [...doc.card.rows.map((r) => `${r.label}: ${r.text}`), doc.card.question.text].map(keepsakeLine),
      art: '🚩', link: `/report/raft-day/${doc.month}`,
    });
    await p.merge(COLL.raftdays, doc.month, { effects: true, cardId });
  }

  // ---- step 4: First Season Together ---------------------------------------------------------------------------------
  async function firstSeasonStep(who: Who): Promise<void> {
    if (!live.firstSeasonOpen || who.members.length < 2) return;
    const stored = p.get<FirstSeasonDoc>(COLL.specials, FIRST_SEASON_ID)?.data;
    if (stored) {
      const settled = p.now() - stored.composedAt >= CFG.raftDay.repairAfterMs;
      if (stored.v === 1 && !stored.effects && settled) await firstSeasonEffects(stored);
      return;
    }
    if (!p.online()) return;
    const now = p.now();
    const card = composeFirstSeason({
      raftId: who.raftId,
      day: raftDay(who, now),
      members: who.members.map((m) => m.id),
      names: namesOf(who),
      togetherDays: live.togetherDays,
      bondLevel: live.bondLevel,
      feed: await s.feedRange(who.createdAt, now),
      gamesSince: now - CFG.firstSeason.lookbackDays * DAY_MS,
      games: games(),
      hiddenModules: live.hiddenModules,
    });
    const doc: FirstSeasonDoc = { v: 1, day: card.day, card, composedAt: now };
    if ((await p.put(COLL.specials, FIRST_SEASON_ID, doc, 0)) === 'ok') await firstSeasonEffects(doc);
  }

  async function firstSeasonEffects(doc: FirstSeasonDoc): Promise<void> {
    const link = `/report/${FIRST_SEASON_ID}`;
    await s.grant({ key: CFG.firstSeason.rewardKey, sourceId: FIRST_SEASON_ID, quiet: true });
    const cardId = await s.saveCard(doc.card);
    await s.post({ kind: 'recap.first-season', line: text('feed.season'), weight: 3, sourceId: FIRST_SEASON_ID, link, icon: '🎐' });
    await s.notice({ kind: 'recap.first-season', title: NOTICES['notice.app.season.title'], link, tag: FIRST_SEASON_ID, icon: '🎐' });
    await p.merge(COLL.specials, FIRST_SEASON_ID, { effects: true, cardId });
  }

  // ---- step 5: a keep that was asked for at sea ------------------------------------------------------------------------
  async function pendingKeepStep(who: Who): Promise<void> {
    const week = p.getPref<string | null>(PENDING_KEEP, null);
    if (!week) return;
    const doc = p.get<ReportDoc>(COLL.reports, week)?.data;
    if (!doc) return;
    if (isReady(doc)) {
      await performKeep(who, doc);
      s.toast(text('report.kept.toast'), `/report/${week}`);
    }
    p.setPref(PENDING_KEEP, null);
  }

  // ---- step 6: keeps that were made without signal, and not counted yet ------------------------------------------------
  async function countKeptStep(): Promise<void> {
    for (const { week, kept } of readyReports()) if (kept && !kept.counted) await countKept(week);
  }

  /** Two phones may keep the same report at once. Only the one whose claim is written counts it. */
  async function countKept(week: string): Promise<void> {
    const claimed = await p.update<ReportDoc>(COLL.reports, week, (doc) =>
      doc?.kept && !doc.kept.counted ? { ...doc, kept: { ...doc.kept, counted: true } } : undefined);
    if (claimed === 'ok') s.bumpStat('meta-recap.kept');
  }

  // ---- one run at a time ------------------------------------------------------------------------------------------------
  function logFailure(step: string, error: unknown): void {
    console.error(`[meta-recap] ${step} did not finish`, error);
  }

  async function runOnce(): Promise<void> {
    const who = p.who();
    if (!who) return;
    await Promise.all(Object.values(COLL).map((coll) => p.load(coll)));
    // The report comes before the welcome, so that a welcome on a report day can point at it.
    const steps: [string, (who: Who) => Promise<void>][] = [
      ['weekly report', weeklyStep], ['welcome back', welcomeStep], ['raft day', raftDayStep],
      ['first season', firstSeasonStep], ['pending keep', pendingKeepStep], ['kept count', countKeptStep],
    ];
    for (const [name, step] of steps) {
      try {
        await step(who);
      } catch (error) {
        logFailure(name, error);
      }
    }
  }

  /** Safe to call at any moment: one run at a time, and a call during a run asks for one more. */
  function ensureCurrent(): Promise<void> {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      do {
        again = false;
        await runOnce();
      } while (again);
    })()
      .catch((error: unknown) => logFailure('ensureCurrent', error))
      .finally(() => {
        running = null;
        ranOnce = true;
        emit();
      });
    return running;
  }

  // ---- answers ------------------------------------------------------------------------------------------------------------
  const namesOf = (who: Who): Record<MemberId, string> => Object.fromEntries(who.members.map((m) => [m.id, m.name]));
  const isLoading = (coll: string): boolean => p.who() === null || !p.loaded(coll) || !p.loaded(COLL.me);

  function currentWeek(): string | null {
    const who = p.who();
    if (!who) return null;
    return dueReport(who)?.week ?? readyReports()[0]?.week ?? null;
  }

  function reportView(week?: string): ReportView {
    const who = p.who();
    const blank = { report: null, reactions: {}, kept: false, opened: false };
    if (!who || isLoading(COLL.reports)) return { status: 'loading', week: week ?? null, ...blank };
    const id = week ?? currentWeek();
    if (id === null) return { status: 'none', week: null, ...blank };
    const doc = p.get<ReportDoc>(COLL.reports, id)?.data;
    const opened = meDoc(who).opened?.[openKey.report(id)] === 1;
    if (isReady(doc)) {
      return {
        status: 'ready', week: id, report: toReport(doc), reactions: doc.reactions ?? {}, kept: Boolean(doc.kept),
        cardId: doc.kept?.cardId, opened,
      };
    }
    if (doc) return { status: doc.v === 1 && doc.status === 'skipped' ? 'skipped' : 'none', week: id, ...blank };
    const draft = provisional.get(id);
    if (draft) {
      return { status: 'provisional', week: id, report: draft, reactions: {}, kept: p.getPref<string | null>(PENDING_KEEP, null) === id, opened };
    }
    const waiting = p.syncing() || (week === undefined && !ranOnce && running !== null);
    return { status: waiting ? 'loading' : 'none', week: id, ...blank };
  }

  function raftDayView(month?: string): RaftDayView {
    const who = p.who();
    if (!who || isLoading(COLL.raftdays)) return { status: 'loading', doc: null, opened: false };
    const all = p.list<RaftDayDoc>(COLL.raftdays).filter((d) => d.data.v === 1).sort((a, b) => compareText(b.id, a.id));
    const doc = (month === undefined ? all[0] : all.find((d) => d.id === month))?.data ?? null;
    if (!doc) return { status: p.syncing() ? 'loading' : 'none', doc: null, opened: false };
    return { status: 'ready', doc, opened: meDoc(who).opened?.[openKey.raftDay(doc.month)] === 1 };
  }

  function firstSeasonView(): SpecialView {
    const who = p.who();
    if (!who || isLoading(COLL.specials)) return { status: 'loading', doc: null, opened: false };
    const doc = p.get<FirstSeasonDoc>(COLL.specials, FIRST_SEASON_ID)?.data;
    if (doc?.v !== 1) return { status: p.syncing() ? 'loading' : 'none', doc: null, opened: false };
    return { status: 'ready', doc, opened: meDoc(who).opened?.[openKey.firstSeason] === 1 };
  }

  /** Still worth a tile on home: not opened, not tucked away, and only for the first days. */
  function onHome(key: string, day: DayKey, days: number): boolean {
    const who = p.who();
    if (!who) return false;
    const me = meDoc(who);
    const age = dayDiff(raftDay(who, p.now()), day);
    return age >= 0 && age <= days && me.opened?.[key] !== 1 && me.tucked?.[key] !== 1;
  }
  function homeReport(): { week: string } | null {
    if (isLoading(COLL.reports)) return null;
    const newest = readyReports()[0];
    return newest && onHome(openKey.report(newest.week), newest.reportDay, CFG.weekly.homeCardDays) ? { week: newest.week } : null;
  }
  function homeRaftDay(): { month: string } | null {
    const { doc } = raftDayView();
    return doc && onHome(openKey.raftDay(doc.month), doc.day, CFG.raftDay.homeCardDays) ? { month: doc.month } : null;
  }
  function homeFirstSeason(): FirstSeasonDoc | null {
    const { doc } = firstSeasonView();
    return doc && onHome(openKey.firstSeason, doc.day, CFG.firstSeason.homeCardDays) ? doc : null;
  }

  function ashoreView(): AshoreState | null {
    const who = p.who();
    if (!who || isLoading(COLL.me)) return null;
    const { ashore } = meDoc(who);
    return ashore && ashore.day === myDay(who) && !ashore.closed ? ashore : null;
  }

  // ---- actions --------------------------------------------------------------------------------------------------------------
  async function performKeep(who: Who, doc: ReportDoc & Required<Pick<ReportDoc, 'cards'>>): Promise<void> {
    if (!doc.kept) {
      await p.merge(COLL.reports, doc.week, { kept: { at: p.now() } });
      await s.post({
        kind: 'recap.kept', line: text('feed.kept'), weight: 1, dedupeKey: 'recap.kept', sourceId: doc.week,
        link: `/report/${doc.week}`, icon: '📖',
      });
    }
    await saveReportCard(who, doc.week);
    await countKept(doc.week);
  }

  async function saveReportCard(who: Who, week: string): Promise<void> {
    const doc = p.get<ReportDoc>(COLL.reports, week)?.data;
    if (!isReady(doc)) return;
    const cardId = await s.saveCard(toKeepsake(toReport(doc), namesOf(who), doc.reactions ?? {}));
    if (doc.kept?.cardId !== cardId) await p.merge(COLL.reports, week, { kept: { cardId } });
  }

  async function keep(week: string): Promise<void> {
    const who = p.who();
    if (!who) return;
    const doc = p.get<ReportDoc>(COLL.reports, week)?.data;
    if (isReady(doc)) await performKeep(who, doc);
    else if (provisional.has(week)) {
      p.setPref(PENDING_KEEP, week);
      emit();
    }
  }

  /** Where a page is in the Logbook. One that was put away comes back, because its owner is asking for it. */
  function openPage(cardId: string | undefined): string {
    if (!cardId) return '/logbook';
    s.untuckCard(cardId).catch((e: unknown) => logFailure('bringing a page back', e));
    return `/logbook/cards/${encodeURIComponent(cardId)}`;
  }

  async function react(week: string, r: ReactionId | null): Promise<void> {
    const who = p.who();
    const doc = p.get<ReportDoc>(COLL.reports, week)?.data;
    if (!who || !isReady(doc)) return;
    await p.merge(COLL.reports, week, { reactions: { [who.me]: r } });
    if (doc.kept) await saveReportCard(who, week);
  }

  async function reactRaftDay(month: string, r: ReactionId | null): Promise<void> {
    const who = p.who();
    if (who && p.get(COLL.raftdays, month)) await p.merge(COLL.raftdays, month, { reactions: { [who.me]: r } });
  }

  async function mark(field: 'opened' | 'chips' | 'tucked', key: string): Promise<void> {
    const who = p.who();
    if (who && meDoc(who)[field]?.[key] !== 1) await mergeMe(who, { [field]: { [key]: 1 } });
  }

  /** Private: my partner cannot tell. Uncorks the matching notice for me only. */
  async function markOpened(key: string): Promise<void> {
    await mark('opened', key);
    await s.resolveNotice(key);
  }

  async function openGift(): Promise<Receipt | null> {
    const who = p.who();
    const ashore = ashoreView();
    if (!who || ashore?.gift !== 'offered') return null;
    const receipt = await s.grant(giftRequest(who, ashore.day, false));
    await mergeMe(who, { ashore: { gift: 'opened' }, lastGiftDay: ashore.day });
    return receipt;
  }

  /** A gift nobody tapped is handed over on the way out. */
  async function closeAshore(): Promise<Receipt | null> {
    const who = p.who();
    if (!who || !ashoreView()) return null;
    const receipt = await openGift();
    await mergeMe(who, { ashore: { closed: true } });
    return receipt;
  }

  return {
    ensureCurrent,
    setLive(next: Live): void {
      const seasonChanged = next.season !== live.season;
      live = next;
      if (seasonChanged) emit();
    },
    live: (): Live => live,
    subscribe(cb: () => void): () => void {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    version: (): number => version,
    emit,
    /** Follows the collections, and loads them as soon as somebody is signed in. Returns the stop function. */
    start(): () => void {
      let loadedFor: string | null = null;
      const follow = (): void => {
        const who = p.who();
        const key = who && `${who.raftId}|${who.me}`;
        if (key !== loadedFor) {
          loadedFor = key;
          provisional.clear();
          if (key) Object.values(COLL).forEach((coll) => void p.load(coll).then(emit, (e: unknown) => logFailure(coll, e)));
        }
        emit();
      };
      const offs = [...Object.values(COLL).map((coll) => p.subscribe(coll, emit)), p.onChange(follow)];
      follow();
      return () => offs.forEach((off) => off());
    },

    who: (): Who | null => p.who(),
    names: (): Record<MemberId, string> => {
      const who = p.who();
      return who ? namesOf(who) : {};
    },
    /** The welcome-back cards are mine, so they follow my own day. */
    today: (): DayKey | null => {
      const who = p.who();
      return who ? myDay(who) : null;
    },
    preview: (key: MilestoneKey) => s.preview(key),
    settings,
    welcomeBack: (): boolean => {
      const who = p.who();
      return who ? meDoc(who).welcomeBack !== false : true;
    },
    reportView,
    readyReports,
    raftDayView,
    firstSeasonView,
    ashoreView,
    homeReport,
    homeRaftDay,
    homeFirstSeason,
    chipsSeen: (key: string): boolean => {
      const who = p.who();
      return who ? meDoc(who).chips?.[key] === 1 : true;
    },

    keep,
    openPage,
    react,
    reactRaftDay,
    markOpened,
    markChips: (key: string): Promise<void> => mark('chips', key),
    tuckAway: (key: string): Promise<void> => mark('tucked', key),
    openGift,
    closeAshore,
    async setSettings(patch: { dow?: number; weekly?: boolean }): Promise<void> {
      if (patch.dow !== undefined && !(Number.isInteger(patch.dow) && patch.dow >= 0 && patch.dow <= 6)) {
        throw new RangeError('dow must be 0 (Sunday) to 6 (Saturday)');
      }
      await p.merge(COLL.settings, SETTINGS_ID, { v: 1, ...patch });
    },
    async setWelcomeBack(on: boolean): Promise<void> {
      const who = p.who();
      if (who) await mergeMe(who, { welcomeBack: on });
    },
  };
}
