// One Buoy run, from the first clue to the summary. What is on screen comes from documents (spec 4.4).
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { useConnection } from '@/core/sdk';
import { Button, Skeleton, toast } from '@/core/ui';
import { CardMenu } from '@/kits/party-deck-kit';
import type { Deck } from '@/kits/party-deck-kit';
import { PartyError, barnacle, useSession } from '@/kits/party-play-kit';
import { HostLine, SessionShell } from '@/kits/party-stage-kit';
import { Lift, Pill, Waiting } from '../components/Away';
import { NUMBER_SETTING } from '../config';
import { buoyFollowUp } from '../content/lines';
import { pairDeck } from '../deck';
import { useBuoy } from '../hooks/useBuoy';
import { useFinish } from '../hooks/useFinish';
import { useLater } from '../hooks/useLater';
import { useLiveLink } from '../hooks/useLiveLink';
import type { Where } from '../hooks/useLiveLink';
import { usePair } from '../hooks/usePair';
import { useMyView } from '../hooks/useViews';
import { useWaveSessions } from '../hooks/useWaveSessions';
import { buoyView, isPassive, myGiverLines, myGuessLines, playableLines, sameView } from '../logic/flow';
import type { BuoyFlowInput, BuoyView } from '../logic/flow';
import { isScored } from '../logic/score';
import { has } from '../logic/types';
import type { BuoySession, Clues, Marks, WaveLine } from '../logic/types';
import { useBuoyClue } from './BuoyClue';
import { useBuoyGuess } from './BuoyGuess';
import { BuoyReveal } from './BuoyReveal';
import { BuoySummaryView } from './BuoySummary';
import { useBuoyWatch } from './BuoyWatch';

type Shell = Omit<ComponentProps<typeof SessionShell>, 'children'>;
type StepIndex = 0 | 1;

const WHERE: Partial<Record<BuoyView['kind'], Where>> = { clue: 'clue', guess: 'guess', watch: 'watch' };

/** Both editors are hooks that give a body and a footer; this puts them into the shell. */
function Frame(p: { shell: Shell; line: WaveLine; made: { body: ReactNode; footer: ReactNode }; lift: number; host?: string | null; pill?: string | false }) {
  return (
    <SessionShell {...p.shell}
      menu={p.line.pack ? <CardMenu deck={pairDeck as Deck<unknown>} cardId={p.line.cardId} /> : undefined}
      footer={p.made.footer || p.pill ? <>{p.pill ? <Pill text={p.pill} /> : null}{p.made.footer}</> : undefined}>
      <div className="relative flex flex-col gap-4">
        <Lift n={p.lift} />
        {p.made.body}
        {p.host ? <HostLine text={p.host} /> : null}
      </div>
    </SessionShell>
  );
}
type FrameProps = Omit<ComponentProps<typeof Frame>, 'made'>;
const ClueStep = ({ frame, ...p }: Parameters<typeof useBuoyClue>[0] & { frame: FrameProps }) => <Frame {...frame} made={useBuoyClue(p)} />;
const GuessStep = ({ frame, ...p }: Parameters<typeof useBuoyGuess>[0] & { frame: FrameProps }) => <Frame {...frame} made={useBuoyGuess(p)} />;
const WatchStep = ({ frame, ...p }: Parameters<typeof useBuoyWatch>[0] & { frame: FrameProps }) => <Frame {...frame} made={useBuoyWatch(p)} />;

export function BuoySessionView({ session }: { session: BuoySession }) {
  const nav = useNav();
  const { me, partner, other } = usePair();
  const { online } = useConnection();
  const buoy = useBuoy(session);
  const { lines, mySeat, live, input: facts, clueStep, markStep, resting, summary } = buoy;
  const view = useMyView(session.id);
  const { markWatched } = useSession(session.id);
  const { canBank, resumeOf } = useWaveSessions();
  const later = useLater(view);
  const [showNumber] = useMySetting(NUMBER_SETTING, false);
  const loaded = buoy.ready && !view.loading;
  const warn = (what: string) => (err: unknown): void => console.warn(`[party-same-wave] ${what}`, err);

  // ---- the state machine
  const [shown, setShown] = useState<BuoyView | null>(null);
  const [due, setDue] = useState(false);
  const [ahead, setAhead] = useState(false);
  const [peek, setPeek] = useState<number | null>(null);
  const [passed, setPassed] = useState<number[]>([]);
  const [justSealed, setJustSealed] = useState<StepIndex[]>([]);
  /** Steps I took back: their old entry may linger for a moment. */
  const [reopened, setReopened] = useState<StepIndex[]>([]);
  const [lift, setLift] = useState(0);
  const [host, setHost] = useState<string | null>(null);

  const mine = ([0, 1] as const).filter((s) => !reopened.includes(s)
    && (justSealed.includes(s) || (session.sealed[me.id] ?? []).includes(s) || (s === 0 ? clueStep : markStep).mine !== undefined));
  const watched = [...(view.doc.watched ?? []), ...passed];
  const input: BuoyFlowInput = { ...facts, mine, watched, ahead };
  const latest = useRef(input);
  latest.current = input;
  const over = view.doc.finishedAt !== undefined && summary !== undefined;

  useEffect(() => {
    if (!loaded) return;
    const at = shown?.kind === 'clue' || shown?.kind === 'guess' ? shown : null;
    // A card came to rest, or a newer document says this one is done already: never stay on it.
    const stale = (at !== null && peek === null && (resting.has(at.line) || mine.includes(at.kind === 'clue' ? 0 : 1) || (at.kind === 'guess' && live && has(facts.open, at.line))))
      || (shown?.kind === 'reveal' && !buoy.rowAt(shown.line));
    if (!(shown === null || due || stale || isPassive(shown))) return;
    const next = over ? { kind: 'summary' as const } : buoyView(latest.current);
    if (due) setDue(false);
    if (!shown || !sameView(shown, next)) setShown(next);
  });
  const again = useCallback(() => { setPeek(null); setDue(true); }, []);

  // ---- sealing
  const seal = (step: StepIndex, edit?: { line: number; value: string | number | null }): void => {
    const at = <T,>(line: number, from: Record<string, T | null>): T | null => (resting.has(line) ? null : edit?.line === line ? edit.value as T | null : from[line] ?? null);
    const job = step === 0
      ? clueStep.seal({ c: Object.fromEntries(lines.flatMap((l, i) => (l.giver === mySeat ? [[i, at<string>(i, facts.draft.c)]] : []))) as Clues })
      : markStep.seal({ m: Object.fromEntries(lines.flatMap((l, i) => (l.giver !== mySeat && typeof buoy.clues?.[i] === 'string' ? [[i, at<number>(i, live ? facts.open : facts.draft.m)]] : []))) as Marks });
    setReopened((l) => l.filter((s) => s !== step));
    setJustSealed((l) => [...l, step]);
    job.catch((err) => {
      warn('seal')(err);
      toast('That did not seal. Try once more.', { tone: 'warn' });
      setJustSealed((l) => l.filter((s) => s !== step));
      again();
    });
  };
  const autoSent = useRef<StepIndex[]>([]);
  useEffect(() => {
    if (shown?.kind !== 'autoSeal' || autoSent.current.includes(shown.step)) return;
    autoSent.current.push(shown.step);
    seal(shown.step);
  });
  const takeBack = async (step: StepIndex): Promise<void> => {
    try {
      await (step === 0 ? clueStep : markStep).unseal();
      setJustSealed((l) => l.filter((s) => s !== step));
      setReopened((l) => [...l, step]);
      again();
    } catch (err) {
      const code = err instanceof PartyError ? err.code : '';
      toast(code === 'offline' ? 'That needs a connection. Try again in a moment.' : 'Sealed for good. Theirs is in too.', { tone: 'warn' });
    }
  };

  /** One value for one line: kept as a draft, sealed with the last one, or (live) locked for good. */
  const settle = (kind: 'clue' | 'guess', line: number, value: string | number | null, last: boolean): void => {
    if (value === null) {
      toast('Passed. Plenty more in the sea.', { key: 'wave-pass' });
      sfx.play('splash', { volume: 0.5 });
    }
    setHost(value === null ? barnacle.line('skip', `${session.id}:${line}`) : null);
    if (kind === 'guess' && live) {
      buoy.lockOpen(line, value as number | null);
      setAhead(false);
    } else {
      buoy.save(kind === 'clue' ? 'c' : 'm', line, value);
      if (last && peek === null) { seal(kind === 'clue' ? 0 : 1, { line, value }); if (value !== null) setLift((n) => n + 1); }
    }
    again();
  };

  // ---- play-kit's own list of what I have seen: the clues once they lie open, the rest only after the finish,
  // so that whoever leaves in between still finds the reveal waiting.
  const cluesOpen = loaded && buoy.clues !== undefined && !(session.watched[me.id] ?? []).includes(0);
  useEffect(() => { if (cluesOpen) markWatched([0]).catch((err) => console.warn('[party-same-wave] watched', err)); }, [cluesOpen, markWatched]);
  const atEnd = shown?.kind === 'summary';
  const firstTime = useRef<boolean | null>(null);
  if (atEnd && firstTime.current === null) firstTime.current = view.doc.finishedAt === undefined;
  const result = useFinish(session, atEnd ? summary : undefined, view);
  useEffect(() => { if (atEnd && over) markWatched().catch((err) => console.warn('[party-same-wave] watched', err)); }, [atEnd, over, markWatched]);

  // ---- who else is here
  const line = peek ?? (shown && 'line' in shown ? shown.line : undefined);
  const step: StepIndex = !buoy.clues ? 0 : 1;
  const link = useLiveLink(session.id, (shown && WHERE[shown.kind]) ?? 'other', line, facts.theirs.includes(step));

  const base: Shell = { title: 'Same Wave', me, partner: other, partnerState: link.state, onExit: () => nav.go('/', { replace: true }) };
  const give = myGiverLines(input);
  const guess = myGuessLines(input);
  const playable = playableLines(input);
  const widest = summary?.widest;
  const followUp = widest === undefined ? undefined : {
    line: widest, text: buoyFollowUp(session.seed, widest), ...later(widest, `What were you picturing with “${summary!.rows[widest]!.clue}”?`),
  };

  if (!shown || shown.kind === 'autoSeal') return <SessionShell {...base}><Skeleton variant="card" height="6rem" /><Skeleton variant="card" height="10rem" /></SessionShell>;

  if (shown.kind === 'clue') {
    const at = line!;
    const place = give.indexOf(at);
    const start = facts.draft.c[at];
    return (
      <ClueStep key={at} frame={{ shell: { ...base, step: place, steps: give.length }, line: lines[at]!, lift, host }}
        line={lines[at]!} target={buoy.targetOf(at)} ours={session.config.ours} start={start ?? ''} last={shown.last} revisiting={peek !== null}
        onBack={place > 0 ? () => setPeek(give[place - 1]!) : undefined}
        onAccept={(clue) => settle('clue', at, clue, shown.last)} onPass={() => settle('clue', at, null, shown.last)} />
    );
  }

  if (shown.kind === 'guess') {
    const at = line!;
    const among = live ? playable : guess;
    const place = among.indexOf(at);
    const queued = live && playable.some((i) => typeof facts.open[i] === 'number' && !watched.includes(i));
    return (
      <GuessStep key={at} frame={{ shell: { ...base, step: place, steps: among.length }, line: lines[at]!, lift, host, pill: queued && 'A buoy just came up' }}
        line={lines[at]!} clue={buoy.clues?.[at] ?? ''} ours={session.config.ours} me={me} giver={other} start={live ? undefined : facts.draft.m[at]} showNumber={showNumber}
        seals={!live && shown.last} revisiting={peek !== null}
        onMove={live ? (pos) => link.sendDrag(at, pos) : undefined}
        onBack={!live && place > 0 ? () => setPeek(guess[place - 1]!) : undefined}
        onLock={(pos) => settle('guess', at, pos, shown.last)} onPass={() => settle('guess', at, null, shown.last)} />
    );
  }

  if (shown.kind === 'watch') {
    const at = shown.line;
    return (
      <WatchStep key={at} frame={{ shell: { ...base, step: playable.indexOf(at), steps: playable.length }, line: lines[at]!, lift: 0, host }}
        line={lines[at]!} index={at} clue={buoy.clues?.[at] ?? ''} target={buoy.targetOf(at)} me={me} other={other} ghost={link.ghost} present={link.present}
        canSkipAhead={shown.canSkipAhead} onSkipAhead={() => { setAhead(true); again(); }} />
    );
  }

  if (shown.kind === 'reveal') {
    const at = shown.line;
    const row = buoy.rowAt(at);
    const scored = summary ? summary.rows.flatMap((r, i) => (isScored(r) ? [i] : [])) : playable;
    const rest = scored.filter((i) => i !== at && !watched.includes(i));
    const last = summary !== undefined && rest.length === 0;
    const next = (seen: number[]): void => { setPassed((l) => [...l, ...seen]); view.watch(seen); again(); };
    return (
      <SessionShell {...base} step={scored.indexOf(at)} steps={scored.length} footer={(
        <>
          <Button size="lg" block onClick={() => next([at])}>{last ? 'See the summary' : 'Next line'}</Button>
          {summary && !last ? <Button variant="ghost" block className="mt-1" onClick={() => next(scored)}>Skip to the summary</Button> : null}
        </>
      )}>
        {row && isScored(row) ? (
          <BuoyReveal key={at} row={row} index={at} seed={session.seed} pack={lines[at]!.pack} me={me} other={other} iGave={row.giver === mySeat} live={live}
            sealedAt={Math.max(markStep.mine?.sealedAt ?? 0, markStep.partner?.sealedAt ?? 0)} followUp={followUp?.line === at ? followUp : undefined}
            onSeen={() => view.watch([at])} />
        ) : <Skeleton variant="card" height="12rem" />}
      </SessionShell>
    );
  }

  if (shown.kind === 'cluesSealed' || shown.kind === 'marksSealed') {
    const s: StepIndex = shown.kind === 'cluesSealed' ? 0 : 1;
    const theirsIn = facts.theirs.includes(s);
    const headline = theirsIn ? (online ? 'Both in. Up they come.' : 'Sealed. It surfaces as soon as this phone is back online.')
      : s === 1 ? "Markers sealed. The buoys come up when you're both in."
        : live ? "Sealed. Line one starts when you're both in." : 'Clues sealed and floating.';
    const canChange = !live && !theirsIn && (s === 0 ? clueStep : markStep).canUnseal;
    return (
      <SessionShell {...base}>
        <div className="relative flex flex-col gap-4">
          <Lift n={lift} />
          <Waiting headline={headline} seed={session.id} both={theirsIn} short={live && s === 0 && partner !== null}
            change={canChange ? { label: s === 0 ? 'Change my clues' : 'Change my markers', onPress: () => void takeBack(s) } : undefined} />
        </div>
      </SessionShell>
    );
  }

  return (
    <SessionShell {...base}>
      {summary ? (
        <BuoySummaryView session={session} summary={summary} mySeat={mySeat} view={view} result={result} fresh={firstTime.current === true}
          canStart={canBank && !resumeOf('buoy')} followUp={followUp} />
      ) : <Skeleton variant="card" height="14rem" />}
    </SessionShell>
  );
}
