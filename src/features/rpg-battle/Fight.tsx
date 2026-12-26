// One fight, all its phases on one route. This file asks the kits; the parts below it only draw.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { useNav } from '@/core/nav';
import { haptics, pulse, sfx } from '@/core/fx';
import { usePref } from '@/core/prefs';
import { now, useConnection } from '@/core/sdk';
import { Menu, toast } from '@/core/ui';
import { FrayMascot } from '@/kits/rpg-art-world';
import { loadingLine, pickBanter } from '@/kits/rpg-content';
import { hash32 } from '@/kits/rpg-engine';
import type { ContentIndex, EncounterDef, Id, ItemBaseDef, NodeKind, RegionDef, SkillDef, SnarlDef } from '@/kits/rpg-engine';
import {
  FRAY_ID, RpgError, rpg, rpgErrorLine, rpgLinks, rpgMoments, useAssists, useBattleDriver, useCampaign, useCodex, useEquipped, useItems, useOrders, useReceipt, useRpgSettings,
  useTogetherGate, useYarn, type BattleDriver, type RunBattle, type RunDoc,
} from '@/kits/rpg-save';
import { namesFromContent, RpgNotice, RpgScreen, rpgHaptics, TogetherCard } from '@/kits/rpg-ui';
import { useCore } from './hooks/useCore';
import { useDraft } from './hooks/useDraft';
import { useExchange } from './hooks/useExchange';
import { nameOfSplice, useFights } from './hooks/useFights';
import { useFinish } from './hooks/useFinish';
import { useLessons } from './hooks/useLessons';
import { useLive } from './hooks/useLive';
import { useOnceMore } from './hooks/useOnceMore';
import { usePlanView } from './hooks/usePlanView';
import { useShow } from './hooks/useShow';
import { signalsAt, useSignals } from './hooks/useSignals';
import { useWorld, type World } from './hooks/useWorld';
import { nameOfUse } from './logic/beat';
import { newSpliceKey, sumTallies, tangleLeft } from './logic/finish';
import { hintFor } from './logic/hints';
import { unitLabels } from './logic/labels';
import { notableOf } from './logic/notable';
import { castOf, openingLine, settleTales } from './logic/packExtras';
import { phaseOf } from './logic/phase';
import { toPayload } from './logic/plan';
import { linksOf, planRows } from './logic/reveal';
import { isDown, rowsOfPlan, rowsOfReveal, type RowWords } from './logic/rows';
import { partnerOffer, spliceId } from './logic/splice';
import { otherSeat, type Seat, type Slot, type SlotIndex } from './logic/types';
import { callingOf, foesOf, heroOf, isReversed, openKnots, unit, upright } from './logic/units';
import { AssistSheet } from './parts/AssistSheet';
import { BackToHub } from './parts/BackToHub';
import { FoeSheet } from './parts/FoeSheet';
import { HeroSheet } from './parts/HeroSheet';
import { CastSheet, HelpSheet, skyFacts, SkySheet } from './parts/InfoSheets';
import { KnotSheet } from './parts/KnotSheet';
import { LogSheet } from './parts/LogSheet';
import { MoveSheet } from './parts/MoveSheet';
import { SignalSheet } from './parts/SignalSheet';
import { FooterSlot } from './phases/frame';
import { Intro } from './phases/Intro';
import { Plan } from './phases/Plan';
import { Playback } from './phases/Playback';
import { Reveal } from './phases/Reveal';
import { Sealed } from './phases/Sealed';
import { KnotRow } from './stage/KnotRow';
import { PairStrip } from './stage/PairStrip';
import { SplicePlate } from './stage/SplicePlate';
import { Stage } from './stage/Stage';
import { HINTS, NOTABLE, pickLine, REGROUPS, say, SEALED, T, type Line } from './strings';

const Settled = lazy(() => import('./phases/Settled'));
const Regroup = lazy(() => import('./phases/Regroup'));

/** Any other kind of stop has its screens somewhere else. */
export const isBattle = (kind: NodeKind): boolean => kind === 'untangle' || kind === 'knotty' || kind === 'snarl';

/** After "the": a Snarl brings an article of its own, and a number says nothing here. */
const bare = (name: string): string => name.replace(/^The /, '').replace(/ \d+$/, '');

const GONE_AFTER_MS = 1200;
const SEEN_RUNS = 20;
const NEARLY_PCT = 35;
const CLICK_MS = 2000;

/** Nothing of this run on this phone, and nothing still on its way. */
function useMissing(there: boolean, ready: boolean): boolean {
  const { syncing } = useConnection();
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (there || !ready || syncing) {
      setMissing(false);
      return undefined;
    }
    const timer = setTimeout(() => setMissing(true), GONE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [there, ready, syncing]);
  return missing;
}

export function Fight({ runId }: { runId: string }): JSX.Element {
  const driver = useBattleDriver(runId);
  const world = useWorld(driver.run);
  const { run } = driver;
  const missing = useMissing(run !== undefined, world.campaignReady) || (run !== undefined && !isBattle(run.kind));
  const { c, content } = world;
  const early = phaseOf({
    status: driver.status, missing, contentReady: c !== null && content.status === 'ready', hasBattle: run?.battle !== undefined, round: 1, toPlay: false, revealDone: true, introDone: true, sealed: false,
  });
  if (run?.battle && c && early !== 'gone' && early !== 'failed' && early !== 'loading') return <Arena driver={driver} run={run} battle={run.battle} world={world} c={c} />;
  return (
    <RpgScreen title={say(T.titleUntangle)} regionId={world.regionId}>
      {early === 'gone' ? <BackToHub title={say(T.gone)} body={say(T.goneBody)} /> : early === 'failed' ? <BackToHub title={say(T.failed)} body={say(T.noneBody)} />
        : content.status === 'missing' ? <RpgNotice kind="missing-chapter" onRetry={content.retry} onAction={content.retry} /> : (
          <div className="flex flex-col gap-3"><RpgNotice kind="loading" /><p className="oh-sr">{loadingLine(runId)}</p></div>
        )}
    </RpgScreen>
  );
}

type SheetName = { k: 'foe'; uid: string } | { k: 'hero'; seat: Seat } | { k: 'move' | 'knots' | 'signal' | 'log' | 'cast' | 'help' | 'sky' | 'assist' } | null;
interface ArenaProps { driver: BattleDriver; run: RunDoc; battle: RunBattle; world: World; c: ContentIndex }

function Arena({ driver, run, battle, world, c }: ArenaProps): JSX.Element {
  const nav = useNav();
  const { online } = useConnection();
  const { me, meId, names, heroes, partnerName, party, chapter, regionId } = world;
  const { seedKey } = run;
  const them = otherSeat(me);
  const chapterId = chapter?.id ?? run.defId;
  const realPartner = heroes[them].memberId !== FRAY_ID && world.partnerId !== undefined;
  const { basics: basicOf, about } = useCore();
  const basics = useMemo(() => Object.fromEntries((['a', 'b'] as const).map((s) => [s, basicOf[callingOf(battle.state, s) ?? 'breakwater'] ?? 'Tug'])), [basicOf, battle.state]);
  const looks = useMemo(() => ({ a: heroes.a.look, b: heroes.b.look }), [heroes]);
  const [wornA, wornB] = [useEquipped(heroes.a.memberId), useEquipped(heroes.b.memberId)];
  const gear = useMemo(() => {
    const art = (worn: typeof wornA): Id[] => Object.values(worn).flatMap((i) => c.get<ItemBaseDef>('item', i.baseId)?.art ?? []);
    return { a: art(wornA), b: art(wornB) };
  }, [wornA, wornB, c]);
  const settings = useRpgSettings();
  const { campaign } = useCampaign();

  // ----- what is on -----
  const ex = useExchange(run.id, driver, c);
  const { x } = ex;
  const [introSeen, setIntroSeen] = usePref<string[]>('rpg-battle.introSeen', []);
  const { plan, tempo, maxActions } = driver;
  const locked = Boolean(plan.mine?.locked);
  const phase = phaseOf({
    status: driver.status, missing: false, contentReady: true, hasBattle: true, round: battle.round, toPlay: x !== null, revealDone: ex.revealed,
    introDone: introSeen.includes(run.id), sealed: locked,
  });
  const [wasDone] = useState(run.status === 'done' && !driver.eventsToPlay.length);
  const round = battle.round;
  const { state } = battle;

  // ----- both plans -----
  const live = useLive(run.id, useCallback(() => undefined, []));
  const signals = useSignals(run.id, meId, world.partnerId);
  const d = useDraft({ runId: run.id, driver, state, round, me, c, storedSignals: signals.mine?.epoch === round ? signals.mine.signals : [] });
  const theirOrders = useOrders(realPartner ? heroes[them].memberId : FRAY_ID);
  const myOrders = useOrders(meId);
  const echo = tempo === 'echo';
  const view = usePlanView({
    d, state, c, me, seedKey, names, heroName: names[them] ?? partnerName, orders: echo ? theirOrders : undefined, theirs: settings.openTable ? plan.theirs?.actions : undefined,
  });
  const offer = partnerOffer(signals.theirs, round, plan.theirsLocked && !plan.theirsByFray, maxActions);
  const [sealing, setSealing] = useState(false);
  const theirsAt = useRef(0);

  const spliceWord = useCallback((half: 'open' | 'finish', seat: Seat): string => {
    const [open, finish] = half === 'open' ? [seat, otherSeat(seat)] : [otherSeat(seat), seat];
    const [o, f] = [callingOf(state, open), callingOf(state, finish)];
    return o && f ? nameOfSplice(c, spliceId(o, f)) : say(T.slotSplice);
  }, [state, c]);
  const words = useMemo((): RowWords => ({ names, basics, spliceName: spliceWord }), [names, basics, spliceWord]);
  const slotName = (s: Slot): string => (s.use === 'splice' && s.splice ? spliceWord(s.splice, me) : nameOfUse(c, me, s.use, basics));

  const seal = async (): Promise<void> => {
    if (sealing || !d.draft.slots.length) return;
    setSealing(true);
    const waits = tempo === 'relay' && realPartner && !party.partnerHere;
    try {
      sfx.play('slide');
      if (realPartner) await signals.write(round, d.draft).catch(() => undefined);
      await plan.lock(toPayload(d.draft));
      rpgHaptics.seal();
      // both within a moment of each other: the two shells click together
      if (theirsAt.current && performance.now() - theirsAt.current < CLICK_MS) sfx.play('match', { volume: 0.6 });
      d.remember();
      live.sendSealed(round);
      if (waits) void rpgMoments.waiting('plan', run.id, rpgLinks.run(run)).catch(() => undefined);
    } catch (err) {
      const reason = err instanceof RpgError ? err.reason : 'offline';
      if (reason !== 'stale') toast(rpgErrorLine(reason), { tone: 'warn' });
    } finally {
      setSealing(false);
    }
  };
  const unseal = (): void => {
    plan.unlock().catch((err: unknown) => {
      const reason = err instanceof RpgError ? err.reason : 'offline';
      toast(reason === 'stale' ? say(T.bothOpen) : rpgErrorLine(reason), { tone: reason === 'stale' ? 'pearl' : 'warn' });
    });
  };

  // ----- what my partner notices -----
  const theirsLocked = plan.theirsLocked && !plan.theirsByFray;
  useEffect(() => {
    if (!theirsLocked) {
      theirsAt.current = 0;
      return;
    }
    theirsAt.current = performance.now();
    if (phase === 'plan') {
      sfx.play('place', { volume: 0.4 });
      haptics.light();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each time it locks
  }, [theirsLocked]);
  const { sendReach } = live;
  const reachingFor = phase === 'plan' && d.slot?.use === 'splice' ? (d.slot.splice ?? null) : null;
  const reachRound = round + Math.min(d.draft.active, d.draft.slots.length);
  const reached = useRef(false);
  useEffect(() => {
    if (!reachingFor && !reached.current) return;
    reached.current = reachingFor !== null;
    sendReach(reachRound, reachingFor);
  }, [reachingFor, reachRound, sendReach]);
  const lastTempo = useRef(tempo);
  useEffect(() => {
    if (lastTempo.current === 'echo' && tempo === 'live') toast(say(T.hello, { partner: partnerName }), { tone: 'pearl', key: 'rpg-battle.hello' });
    lastTempo.current = tempo;
  }, [tempo, partnerName]);
  useEffect(() => { void rpgMoments.firstTry('rpg-battle').catch(() => undefined); }, []);

  // ----- showing an exchange -----
  const fights = useFights(run, x, c, meId, chapterId);
  const temps = useMemo(() => {
    const [a, b] = [heroes.a.build?.temperaments, heroes.b.build?.temperaments];
    return a && b ? { a, b } : null;
  }, [heroes]);
  const playing = phase === 'playback';
  const show = useShow({ x, on: playing, firstSplice: fights.firstSplice, c, seedKey, me, names, basics, temps });
  const [skipped, setSkipped] = useState('');
  const { player } = show;
  const { finish, onRevealed } = ex;
  useEffect(() => {
    // to the end by itself: a breath, and on. Skipped, or with calm motion: a tap
    if (!playing || !player.done || show.calm || skipped === x?.key) return undefined;
    const timer = setTimeout(finish, 500);
    return () => clearTimeout(timer);
  }, [playing, player.done, show.calm, skipped, x?.key, finish]);
  // an open table has shown it all already
  const noReveal = phase === 'reveal' && settings.openTable && x?.tempo !== 'echo';
  useEffect(() => { if (noReveal) onRevealed(); }, [noReveal, onRevealed]);

  const heldInX: Seat | null = !x || x.tempo !== 'echo' ? null : heroes.a.memberId === x.by ? 'b' : 'a';
  const reveal = useMemo(() => {
    if (!x) return null;
    const rows = planRows(x.events, x.start);
    const links = linksOf(x.events);
    const linked = new Set(links.map((l) => l.round));
    const said = { [me]: signalsAt(signals.mine, x.from), [them]: signalsAt(signals.theirs, x.from) };
    const n = notableOf(x.events, x.start, c, said);
    const pick = (set: readonly [Line, Line]): Line => pickLine(set, hash32(`${seedKey}|${x.from}`));
    const caption = !n ? '' : n.k === 'splice' ? say(pick(NOTABLE.splice), { splice: spliceWord('open', x.events.find((e) => e.t === 'splice')?.opener === 'b' ? 'b' : 'a') })
      : n.k === 'cash' ? say(pick(NOTABLE.cash), { a: names[n.from] ?? '', b: names[n.to] ?? '' }) : n.k === 'same' ? say(pick(NOTABLE.same), { foe: bare(names[n.foe] ?? '') })
        : n.k === 'signal' ? say(NOTABLE.signal[n.which === 'cover' ? 0 : 1]) : say(pick(NOTABLE[n.k]));
    return {
      mine: rowsOfReveal(rows[me], me, c, words, { fray: heldInX === me, linked }), theirs: rowsOfReveal(rows[them], them, c, words, { fray: heldInX === them, linked }), links: links.length, caption,
      said, rule: heldInX ? rows[heldInX].find((r) => r.byRule !== undefined)?.byRule : undefined,
    };
  }, [x, me, them, c, words, names, seedKey, signals.mine, signals.theirs, heldInX, spliceWord]);
  const heldLine = !x ? '' : heldInX === me ? (x.round - 1 > x.from ? say(T.heldFor, { n: x.from, m: x.round - 1 }) : say(T.heldForOne, { n: x.from }))
    : x.from > x.since && driver.missedExchanges > 0 ? (x.from - 1 > x.since ? say(T.whileAway, { n: x.since, m: x.from - 1 }) : say(T.whileAwayOne, { n: x.since })) : '';

  // ----- closing it -----
  const feed = chapter?.feed?.snarl;
  const finished = useFinish({
    run, over: driver.status === 'done', c, tallies: fights.tallies, talliesReady: !fights.loading, me: meId, chapterId, snarlLine: useCallback((name: string) => feed ?? say(T.feedSnarl, { snarl: name }), [feed]),
  });
  const kept = useReceipt(`run.${run.id}`);
  const receipt = finished.receipt ?? kept;
  const items = useItems();
  const again = useOnceMore(run);
  const yarn = useYarn();

  // ----- around it -----
  const met = useCodex('looseEnd');
  // the codex has no page for Snarls: the Yarn remembers whether this one was tried before
  const tried = yarn.some((y) => y.data?.defId === run.defId && y.data?.runId !== run.id);
  const isNew = useCallback((id: Id) => (c.has('snarl', id) ? !tried : c.has('looseEnd', id) && !met[id]), [met, tried, c]);
  const rows = useMemo(() => castOf(state, c), [state, c]);
  const encounter = c.get<EncounterDef>('encounter', run.defId);
  const region = c.get<RegionDef>('region', regionId);
  const facts = useMemo(() => skyFacts(state, c, region?.conditionId), [state, c, region]);
  const lessons = useLessons({
    encounterId: run.defId, chapter, c, me: meId, words: { partner: partnerName, basic: basics[me] ?? '' },
    moment: { phase, round, tether: state.tether, knots: openKnots(state).length, anyFrazzled: isDown(state, 'a') || isDown(state, 'b'), echo, intents: view.intents[0] ?? [] },
  });
  const assists = useAssists(meId);
  const [sheet, setSheet] = useState<SheetName>(null);
  const [asked, setAsked] = useState(false);
  const close = useCallback(() => setSheet(null), []);
  const depart = useCallback(() => {
    const to = rpgLinks.parse(run.returnTo);
    if (to) nav.open(to.moduleId, to.rest, { replace: true });
    else nav.back();
  }, [nav, run.returnTo]);
  const mayLeaveAssist = realPartner && tempo === 'relay' && locked && phase === 'sealed' && assists.tokens.length < assists.cap;
  const leave = (): void => {
    if (mayLeaveAssist && !asked) {
      setAsked(true);
      setLeaving(true);
      setSheet({ k: 'assist' });
    } else depart();
  };
  const bank = (id: Id, thenLeave: boolean): void => {
    driver.bankAssist(id).then(
      () => toast(say(T.assistLeft, { skill: c.skill(id).name, partner: partnerName }), { tone: 'good' }),
      (err: unknown) => toast(rpgErrorLine(err instanceof RpgError ? err.reason : 'offline'), { tone: 'warn' }),
    );
    setSheet(null);
    if (thenLeave) depart();
  };
  const [leaving, setLeaving] = useState(true);

  const gate = useTogetherGate(run.id);
  const [seenAt, setSeenAt] = useState(() => now());
  useEffect(() => setSeenAt(now()), [gate.state, phase]);
  const [invited, setInvited] = useState(false);
  const snarl = foesOf(state).find((u) => u.kind === 'snarl');
  const snarlName = snarl && c.get<SnarlDef>('snarl', snarl.defId)?.name;
  const playWithFray = (): void => driver.setFrayMode(true);
  const together = gate.state === 'waiting' && realPartner ? (
    <TogetherCard
      what={snarlName ?? say(T.inviteTo)} nowMs={seenAt} partnerName={partnerName} invited={invited} onElsewhere={leave} mascot={<FrayMascot mood="holding" size={72} decorative />} onContinueWithFray={playWithFray}
      {...(gate.until !== undefined && { waitUntil: gate.until })}
      onInvite={() => { setInvited(true); void rpgMoments.waiting('together', run.id, rpgLinks.run(run)).catch(() => setInvited(false)); }}
    />
  ) : null;

  // ----- the stage -----
  const showing = x ? (phase === 'reveal' ? x.start : (show.frame ?? x.start)) : state;
  const planning = phase === 'plan';
  const held: Seat | null = x ? heldInX : echo && phase !== 'outcome' ? them : null;
  const lookAt = live.look && planning ? { uid: live.look, name: partnerName } : null;
  const calmIntents = useMemo(() => (x || phase === 'outcome' ? [] : (view.intents[0] ?? [])), [x, phase, view.intents]);
  const labels = useMemo(() => unitLabels(showing, c, names, calmIntents, lookAt), [showing, c, names, calmIntents, lookAt?.uid]); // eslint-disable-line react-hooks/exhaustive-deps -- lookAt is rebuilt each render
  const onFoe = (uid: string, at: HTMLElement): void => {
    const u = unit(showing, uid);
    if (!u || u.settled) {
      pulse(at);
      sfx.play('pop', { volume: 0.4 });
      return;
    }
    if (x) return;
    if (planning && view.aim?.legal.includes(uid) && !view.aim.chosen.includes(uid)) {
      sfx.play('place', { volume: 0.5 });
      d.aim(uid);
      live.sendLook(uid);
    } else setSheet({ k: 'foe', uid });
  };
  const start = (): void => {
    setIntroSeen([...introSeen.filter((id) => id !== run.id), run.id].slice(-SEEN_RUNS));
    sfx.play('whoosh', { volume: 0.4 });
  };
  const pickSound = <A extends unknown[]>(f: (...a: A) => void) => (...a: A): void => {
    sfx.play('tap');
    haptics.tap();
    f(...a);
  };

  // ----- a move the absent partner left behind -----
  const { assist } = d.draft;
  const gift = assist && driver.partnerAssists.find((t) => t.id === assist.tokenId);
  const giftTargets = (def: SkillDef): string[] => (def.target === 'foe' ? [view.aim?.chosen.find((uid) => upright(unit(state, uid))) ?? foesOf(state).find(upright)?.uid ?? ''].filter(Boolean)
    : def.target === 'allFoes' ? foesOf(state).filter(upright).map((u) => u.uid) : def.target === 'partner' ? [me] : def.target === 'self' ? [them] : [me, them]);
  const giftRow = gift && assist ? {
    text: say(T.assistRow, { skill: c.skill(gift.skillId).name, target: assist.targets.length > 1 ? say(T.targetsBoth) : (names[assist.targets[0] ?? ''] ?? '') }), target: assist.targets[0] ?? '',
    targets: c.skill(gift.skillId).target === 'foe' ? foesOf(state).filter(upright).map((u) => ({ uid: u.uid, name: names[u.uid] ?? '' })) : [],
  } : null;

  const [slotEl, setSlotEl] = useState<HTMLElement | null>(null);
  const partyView = useMemo(() => ({
    meId: heroes[me].memberId, heroes: [me, them].map((s) => ({ memberId: heroes[s].memberId, name: names[s] ?? '', ...(heroes[s].look && { look: heroes[s].look }), ...(receipt && !receipt.took.includes(heroes[s].memberId) && { heldByFray: true }) })),
  }), [heroes, me, them, names, receipt]);
  const uiNames = useMemo(() => namesFromContent(c), [c]);
  const settled = phase === 'outcome' && state.outcome === 'settled';
  const sum = sumTallies(fights.tallies);
  const openRound = x ? show.round : round;
  const tempoWord = say(x ? { live: T.live, relay: T.relay, echo: T.echo }[x.tempo] : { live: T.live, relay: T.relay, echo: T.echo }[tempo]);
  const log = x ?? null;
  const frayFor = echo && !x ? { heroName: names[them] ?? partnerName, ...view.echo } : null;
  const canFray = driver.canFray && !echo && realPartner;
  const firstPlate = x && fights.firstSplice ? fights.firstSplice : null;
  const spliceBeat = show.beat?.splice;
  const foeSheet = sheet?.k === 'foe' ? unit(state, sheet.uid) : undefined;
  const heroSheet = sheet?.k === 'hero' ? heroOf(state, sheet.seat) : undefined;

  return (
    <RpgScreen
      title={snarlName ?? say(run.kind === 'knotty' ? T.titleKnotty : T.titleUntangle)} subtitle={phase === 'outcome' ? say(T.round, { n: Math.max(1, state.round - 1) }) : `${say(T.round, { n: openRound })} · ${tempoWord}`} regionId={regionId} scroll={false} padded={false} onBack={leave}
      party={partyView} names={uiNames} footer={phase === 'opening' || (settled && receipt) ? undefined : <div ref={setSlotEl} className="rpgb-footer" />}
      actions={(
        <Menu
          label={say(T.more)} items={[
            { label: say(T.menuLog), onSelect: () => setSheet({ k: 'log' }) }, { label: say(T.menuWho), onSelect: () => setSheet({ k: 'cast' }) }, { label: say(T.menuHow), onSelect: () => setSheet({ k: 'help' }) },
            realPartner && echo && driver.frayMode && !x && phase !== 'outcome' && { label: say(T.aheadAgain), onSelect: () => driver.setFrayMode(false) },
            { label: say(T.menuSettings), onSelect: () => nav.open('rpg-hub', '/settings') }, 'divider', { label: say(T.menuLeave), onSelect: leave },
          ]}
        />
      )}
    >
      <FooterSlot value={slotEl}>
        <div className="rpgb-fight" data-phase={phase} data-testid="fight">
          <div className="rpgb-area" key={phase === 'opening' ? 'sealed' : phase}>
            {phase === 'intro' && (
              <>
                {together && <div className="px-3 pt-2.5">{together}</div>}
                <Intro
                  c={c} line={openingLine(c, run.defId, seedKey)} rows={rows} isNew={isNew} facts={facts} tempo={tempo} partnerName={partnerName} canFray={canFray} onReady={start} onFray={() => { playWithFray(); start(); }}
                />
              </>
            )}
            {planning && (
              <Plan
                d={{ ...d, pick: pickSound(d.pick), open: pickSound(d.open) }} c={c} state={state} me={me} names={names} looks={looks} round={round} max={maxActions} tempo={tempo} partnerName={partnerName}
                partnerHere={tempo === 'live' || party.partnerHere} theirsLocked={theirsLocked} theirSignals={theirsLocked && signals.theirs?.epoch === round ? signals.theirs.signals : []} offer={offer} reach={live.reach?.round === reachRound ? live.reach.half : null}
                openDraft={settings.openTable && plan.theirs ? plan.theirs.actions.map((a) => (a.use === 'splice' && a.splice ? spliceWord(a.splice, them) : nameOfUse(c, them, a.use, basics))).join(', ') : ''}
                fray={frayFor} canFray={canFray} onFray={playWithFray} versions={view.versions} cost={view.cost} hot={view.hot} basicName={basics[me] ?? ''} slotName={slotName} preview={view.preview} warning={view.warning} timing={view.timing}
                order={view.order} lands={view.lands} assists={echo ? driver.partnerAssists : []} assistRow={giftRow}
                onAssist={(id) => { const token = driver.partnerAssists.find((t) => t.id === id); d.setAssist(token ? { round: Math.min(d.draft.active, Math.max(0, d.draft.slots.length - 1)) as SlotIndex, tokenId: token.id, targets: giftTargets(c.skill(token.skillId)) } : undefined); }}
                onAssistAim={(uid) => { if (assist) d.setAssist({ ...assist, targets: [uid] }); }}
                lesson={lessons.card} onLesson={lessons.dismiss} onDetails={() => setSheet({ k: 'move' })} onSignal={() => setSheet({ k: 'signal' })} onSeal={() => void seal()} sealing={sealing}
                onTakeEnd={() => { if (offer) { sfx.play('match'); haptics.medium(); d.put(offer.slot, { use: 'splice', splice: offer.mine }); } }}
              />
            )}
            {(phase === 'sealed' || phase === 'opening') && (
              <Sealed
                rows={rowsOfPlan(plan.mine?.payload.actions ?? d.draft.slots, round, me, isDown(state, me), c, words)} c={c} names={names} partnerName={echo ? say(T.fray) : partnerName} line={say(pickLine(SEALED, hash32(`${run.id}|${round}`)), { partner: partnerName })}
                opening={phase === 'opening' || (echo && !driver.waitingOffline)} live={tempo === 'live'} offline={!online || driver.waitingOffline} canUnseal={plan.canUnlock} onUnseal={unseal}
                mayAddTwo={tempo === 'relay' && (plan.mine?.payload.actions.length ?? 3) < 2} canFray={canFray} onFray={playWithFray} canAssist={mayLeaveAssist} onAssist={() => { setLeaving(false); setSheet({ k: 'assist' }); }}
                together={together} onLeave={leave}
              />
            )}
            {phase === 'reveal' && x && reveal && !noReveal && (
              <Reveal
                key={x.key} revealKey={x.key} mine={reveal.mine} theirs={reveal.theirs} mySignals={reveal.said[me] ?? []} theirSignals={reveal.said[them] ?? []} partnerName={partnerName} myName={names[me] ?? ''} c={c} names={names} caption={reveal.caption} links={reveal.links}
                fray={heldInX === them ? { heroName: names[them] ?? partnerName, ...(reveal.rule !== undefined && { ruleIndex: reveal.rule }) } : null} {...(heldLine && { held: heldLine })} onDone={onRevealed}
              />
            )}
            {playing && x && (
              <Playback
                title={`${say(T.round, { n: show.round })}${isReversed(showing, show.round) ? ` · ${say(T.reversedNow)}` : ''}`} lines={show.lines} digest={skipped === x.key ? show.digest : null} speed={show.speed} onSpeed={show.setSpeed} calm={show.calm} holding={player.holding} over={player.done}
                onNext={player.next} onSkip={() => { setSkipped(x.key); player.skip(); }} onGoOn={finish}
              />
            )}
            {phase === 'outcome' && (
              <Suspense fallback={<RpgNotice kind="loading" />}>
                {settled ? (
                  <Settled
                    c={c} gear={gear} looks={{ ...(looks.a && { a: looks.a }), ...(looks.b && { b: looks.b }) }} names={names} instant={wasDone} joint={receipt?.joint ?? battle.real.length > 1} status={finished.status} offline={!online} onRetry={finished.retry} onDone={depart}
                    tales={settleTales(state, c)}
                    wandered={!foesOf(state).some((u) => u.away) ? 'none' : foesOf(state).every((u) => u.away) ? 'all' : 'some'}
                    banter={temps && c.has('banter', 'banter-settled') ? pickBanter(c, 'banter-settled', temps.a, temps.b, seedKey, 'settled') : []}
                    {...(snarl?.settled && { snarlId: snarl.defId })} {...(receipt && { receipt })} {...(finished.reward && { reward: finished.reward })} item={(uid) => items.find((i) => i.uid === uid)}
                    plates={[
                      ...[...new Set(sum.splices)].filter((id) => fights.doc?.[newSpliceKey(id)]).map((id) => ({ key: `s-${id}`, title: say(T.newSplice), name: nameOfSplice(c, id), note: say(T.journal) })),
                      ...(receipt?.codexNew ?? []).filter((n) => n.kind === 'looseEnd').map((n) => ({ key: `m-${n.id}`, title: say(T.meet), name: c.get<{ name: string }>('looseEnd', n.id)?.name ?? '', note: '' })),
                    ]}
                    onward={say(snarl && chapter?.tieupSceneId && !campaign?.linesTied.includes(chapter.id) ? T.tieUp : T.onward)}
                  />
                ) : (
                  <Regroup
                    regionId={regionId} looks={{ ...(looks.a && { a: looks.a }), ...(looks.b && { b: looks.b }) }} names={names} me={me} held={battle.tempo === 'echo' ? them : null} instant={wasDone}
                    lines={[chapter?.regroup?.lines.length ? pickLine(chapter.regroup.lines, hash32(`${seedKey}|regroup`)) : say(pickLine(REGROUPS, hash32(`${seedKey}|regroup`)))]}
                    banter={temps && c.has('banter', 'banter-regroup') ? pickBanter(c, 'banter-regroup', temps.a, temps.b, seedKey, 'regroup') : []}
                    hint={(() => { const h = hintFor({ encounterId: encounter?.id ?? run.defId, ...(chapter && { chapter }), sum, tether: state.tether, seed: seedKey }); return h.k === 'pack' ? h.text : say(HINTS[h.id]); })()}
                    nearly={tangleLeft(state) < NEARLY_PCT} gentler={yarn.filter((y) => y.kind === 'run.regroup' && y.data?.defId === run.defId).length >= 2} joining={again.waiting} partnerName={partnerName} busy={again.busy}
                    onAgain={again.go} onLater={depart} onGentler={() => nav.open('rpg-hub', '/settings')}
                  />
                )}
              </Suspense>
            )}
          </div>
          {/* after the choices for a keyboard and a screen reader, above them on the screen */}
          {!(phase === 'outcome' && !settled) && (
            <div className="rpgb-top">
              <Stage
                state={showing} c={c} regionId={regionId} names={names} me={me} heroes={{ a: { ...(looks.a && { look: looks.a }), gear: gear.a }, b: { ...(looks.b && { look: looks.b }), gear: gear.b } }} held={held}
                intents={calmIntents} aim={planning ? view.aim : null} preview={planning ? view.bars : {}} look={lookAt} beat={x ? show.beat : null} shot={phase === 'playback' ? 'close' : phase === 'outcome' ? 'far' : 'wide'} entering={phase === 'intro'} cheering={settled || (player.done && x?.end.outcome === 'settled')} waving={false}
                labels={labels} onFoe={onFoe} onHero={(seat) => setSheet({ k: 'hero', seat })} onSky={() => setSheet({ k: 'sky' })}
                overlay={spliceBeat && <SplicePlate key={spliceBeat.key} name={spliceWord('open', spliceBeat.opener === 'b' ? 'b' : 'a')} isNew={firstPlate !== null} />}
              />
              {!settled && showing.knots.length > 0 && <KnotRow state={showing} me={me} partnerName={partnerName} c={c} caption={!x ? view.caption : showing.knots.every((k) => k.untied) ? say(T.knotsOff) : ''} reached={planning ? view.reached : []} onPress={() => setSheet({ k: 'knots' })} />}
              {!settled && <PairStrip state={showing} c={c} me={me} names={names} looks={looks} spend={planning ? view.spend : 0} pulse={show.beat?.tether ?? null} labels={labels} onHero={(seat) => setSheet({ k: 'hero', seat })} />}
            </div>
          )}
        </div>
      </FooterSlot>

      <FoeSheet
        unit={foeSheet} onClose={close} c={c} names={names} me={me} round={round} intents={foeSheet ? view.intents.map((r) => r.find((i) => i.uid === foeSheet.uid)) : []}
        cashable={(mark) => (heroOf(state, me)?.skillIds ?? []).some((id) => c.get<SkillDef>('skill', id)?.effects.some((e) => e.op === 'cash' && e.mark === mark))}
        {...(foeSheet && planning && view.aim?.legal.includes(foeSheet.uid) && { onReach: () => { d.aim(foeSheet.uid); close(); } })}
      />
      <HeroSheet unit={heroSheet} name={heroSheet ? (names[heroSheet.uid] ?? '') : ''} c={c} onClose={close} {...(sheet?.k === 'hero' && looks[sheet.seat] && { look: looks[sheet.seat]! })} />
      <MoveSheet
        open={sheet?.k === 'move'} onClose={close} option={d.option} title={d.slot ? slotName(d.slot) : ''} c={c} targets={d.slot?.targets ?? []} names={names} partnerName={names[them] ?? partnerName} cashers={view.cashers} onAim={d.aimAt}
        {...(d.slot && about[d.slot.use] && { about: about[d.slot.use]! })}
      />
      <KnotSheet open={sheet?.k === 'knots'} onClose={close} state={showing} help={view.help} me={me} names={names} c={c} />
      <SignalSheet open={sheet?.k === 'signal'} onClose={close} signals={d.draft.signals} max={d.maxSignals} partnerName={partnerName} onToggle={d.toggleSignal} />
      <LogSheet
        open={sheet?.k === 'log'} onClose={close} events={log?.events ?? battle.lastEvents} start={log?.start ?? state} end={log?.end ?? state} c={c} names={names} orders={{ [me]: myOrders, [them]: theirOrders }}
      />
      <CastSheet open={sheet?.k === 'cast'} onClose={close} rows={rows} c={c} isNew={isNew} />
      <HelpSheet open={sheet?.k === 'help'} onClose={close} lessons={lessons.read} hint={say({ live: T.liveHint, relay: T.relayHint, echo: T.echoHint }[tempo])} />
      <SkySheet open={sheet?.k === 'sky'} onClose={close} facts={facts} />
      <AssistSheet
        key={sheet?.k === 'assist' ? 'open' : 'shut'} open={sheet?.k === 'assist'} partnerName={partnerName} skillIds={heroOf(state, me)?.skillIds ?? []} c={c} onLeave={(id) => bank(id, leaving)}
        onNo={() => { const go = leaving; setSheet(null); setLeaving(true); if (go) depart(); }}
      />
    </RpgScreen>
  );
}
