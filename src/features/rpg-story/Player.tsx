// Reading one beat at a time (spec 3.3, 3.8 to 3.10). What happened comes from the page; this file only knows where the reader is.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { JSX, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button, IconButton } from '@/core/ui';
import { useItems, useReceipt } from '@/kits/rpg-save';
import { RewardSummary, RpgNotice, RpgScreen, namesFromContent } from '@/kits/rpg-ui';
import { CheckPanel } from './CheckPanel';
import { ChoicePanel, LoneCrossroads } from './ChoicePanel';
import { CrossroadsPanel } from './CrossroadsPanel';
import { KettleRow } from './Festival';
import { LineLit } from './LineLit';
import { markSeen, readPlace, savePlace, seen, useSeen } from './local';
import { Log } from './Log';
import { LineFrame, PartnerChip, PipsRow, speakerOf, t } from './parts';
import { useParty, useRewards } from './rewards';
import { optionFlags } from './rules/outcome';
import { readable } from './rules/walk';
import type { Gate, Step, StepOf } from './rules/walk';
import { StarCard } from './StarCard';
import { STRINGS } from './strings';
import { TieUp } from './TieUp';
import { ToastCard } from './ToastCard';
import { leaveTo } from './Waiting';
import { book } from './useScene';
import type { Scene } from './useScene';

const HOLD_MS = 350;
const FAST_MS = 125;
const PICKED_MS = 180;
const AWAY_MS = 30 * 60_000;
const RETRY_MS = 15_000;

/** A decision that is asked in the line before it. */
const asks = (k: string | undefined): boolean => k === 'choice' || k === 'crossroads' || k === 'cross' || k === 'check';

/** Finishes the run when it is due; both phones may, and the first one counts. */
function useFinish(scene: Scene, due: boolean): string | null {
  const [failed, setFailed] = useState(false);
  const [turn, setTurn] = useState(0);
  const latest = useRef(scene);
  latest.current = scene;
  const { open, online } = scene;
  useEffect(() => {
    if (!due || !open || !online) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let live = true;
    const { ref, walk, inRun } = latest.current;
    book.finish(ref, { steps: walk.steps, present: inRun }).then(() => { if (live) setFailed(false); }, () => {
      if (!live) return;
      setFailed(true);
      timer = setTimeout(() => setTurn((n) => n + 1), turn === 0 ? 1500 : RETRY_MS);
    });
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [due, open, online, turn]);
  return due && open && (failed || !online) ? STRINGS.stamped : null;
}

/** What lies after the knot is handed over beat by beat as somebody reaches it. */
function useAfterKnot(scene: Scene, reached: Step[]): void {
  const { ref, runId, online } = scene;
  const due = reached.filter((s) => s.after && (s.k === 'parcel' || s.k === 'choice' || s.k === 'cross') && !seen(runId, `paid.${s.key}`));
  const key = due.map((s) => s.key).join(' ');
  const latest = useRef(due);
  latest.current = due;
  useEffect(() => {
    if (!key || !online) return;
    for (const s of latest.current) {
      void (async () => {
        if (s.k === 'parcel') await book.parcelAfter(ref, s.beat, s.bundle);
        if (s.k === 'choice' || s.k === 'cross') {
          await book.flagsAfter(ref, optionFlags(s));
          if (s.option?.give) await book.parcelAfter(ref, s.beat, s.option.give);
        }
        markSeen(runId, `paid.${s.key}`);
      })().catch(() => undefined); // asked again the next time this page is open
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, online, runId]);
}

function End({ scene, saving, onDone }: { scene: Scene; saving: string | null; onDone(): void }): JSX.Element {
  const receipt = useReceipt(`run.${scene.runId}`);
  const items = useItems();
  // a tie-up was paid when the line lit
  const paid = scene.walk.steps.some((s) => s.k === 'pull');
  if (saving) {
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center" data-testid="saving">
        <p role="status" className="max-w-xs font-display text-lg leading-snug font-semibold">{saving}</p>
        <Button size="lg" onClick={() => leaveTo(scene)}>{STRINGS.toMap}</Button>
      </div>
    );
  }
  if (!paid && !receipt && scene.open) return <RpgNotice kind="loading" compact />;
  return (
    <div className="flex flex-col gap-4 py-4" data-testid="end">
      {!paid && receipt
        ? <RewardSummary bundle={receipt} item={(uid) => items.find((i) => i.uid === uid)} forBoth={receipt.joint} doneLabel={STRINGS.onward} onDone={onDone} />
        : (
          <div className="flex flex-col gap-4 text-center">
            <p className="font-display text-xl font-semibold">{paid ? STRINGS.goodNight : STRINGS.nothing}</p>
            <Button block size="lg" onClick={onDone}>{STRINGS.onward}</Button>
          </div>
        )}
    </div>
  );
}

export function Player({ scene, onOver }: { scene: Scene; onOver(): void }): JSX.Element {
  const { runId, walk, live, partnerIn, index } = scene;
  const items = useMemo(() => readable(walk.steps), [walk.steps]);
  const place = useMemo(() => readPlace(runId), [runId]);
  const [view, setView] = useState(place?.i ?? 0);
  const furthest = useRef(place?.i ?? 0);
  const [log, setLog] = useState(false);
  const [held, setHeld] = useState(false);
  const [caption, setCaption] = useState<{ text: string; at: number } | null>(null);
  const [resumed, setResumed] = useState(() => (place && place.i > 0 && now() - place.at > AWAY_MS ? place.i : null));
  const stage = useRef<HTMLDivElement>(null);
  const names = useMemo(() => namesFromContent(index), [index]);

  const kindAt = (i: number): string | undefined => (i < items.length ? items[i]!.k : i === items.length ? walk.gate?.k : undefined);
  const from = Math.max(0, Math.min(view, items.length));
  const at = kindAt(from) === 'line' && asks(kindAt(from + 1)) ? from + 1 : from;
  const item = items[at];
  const gate: Gate | undefined = at === items.length ? walk.gate : undefined;
  const lineBefore = at > 0 && items[at - 1]!.k === 'line' ? items[at - 1] as StepOf<'line'> : null;
  const key = item?.key ?? gate?.key ?? 'end';
  const ending = !item && !gate;
  const isLine = item?.k === 'line';
  const start = asks(item?.k ?? gate?.k) && lineBefore ? at - 1 : at;

  const goTo = useCallback((i: number): void => {
    setResumed(null);
    setCaption((c) => (c && c.at !== i ? null : c));
    setView(i);
    if (i > furthest.current) furthest.current = i;
  }, []);
  const next = useCallback((): void => goTo(at + 1), [at, goTo]);
  const back = start > 0 ? (): void => goTo(start - 1) : undefined;
  useEffect(() => { savePlace(runId, { i: Math.max(furthest.current, start) }); }, [runId, start]);

  // ----- a choice made while I was looking at it moves on by itself, with a word about who made it
  const watching = useRef<string | null>(null);
  useEffect(() => {
    if (gate?.k === 'choice') watching.current = gate.key;
    if (item?.k !== 'choice' || watching.current !== item.key) return undefined;
    watching.current = null;
    const text = t(STRINGS.picked, { name: scene.nameOf(item.mark.by), label: item.mark.label });
    const timer = setTimeout(() => {
      goTo(at + 1);
      setCaption({ text, at: at + 1 });
    }, PICKED_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate?.key, item?.key, at]);

  // ----- telling my partner where I am
  const { send } = live;
  const gateBeat = gate?.beat.id;
  useEffect(() => { if (gateBeat && partnerIn) send({ t: 'at', beat: gateBeat }); }, [gateBeat, partnerIn, send]);

  // ----- the end of it
  const knot = walk.steps.some((s) => s.k === 'pull');
  const saving = useFinish(scene, knot || (ending && walk.ended));
  useRewards(scene);
  useAfterKnot(scene, items.slice(0, at + 1));
  const festival = useParty(scene, knot);

  // ----- holding: eight lines a second, and never past anything that is asked
  const now8 = useRef({ isLine, next });
  now8.current = { isLine, next };
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const swallow = useRef(false);
  useEffect(() => {
    if (!held) return undefined;
    const timer = setInterval(() => {
      if (now8.current.isLine) now8.current.next();
      else setHeld(false);
    }, FAST_MS);
    return () => clearInterval(timer);
  }, [held]);
  const letGo = (): void => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    setHeld(false);
    // the line that was held may be gone by now, and then no click follows that could be swallowed
    if (swallow.current) setTimeout(() => { swallow.current = false; }, 80);
  };
  useEffect(() => () => { if (press.current) clearTimeout(press.current.timer); }, []);
  const onPointerDown = (e: ReactPointerEvent): void => {
    swallow.current = false;
    if (!isLine || e.button !== 0 || (e.target as HTMLElement).closest('button, input, textarea, a')) return;
    press.current = {
      x: e.clientX, y: e.clientY,
      timer: setTimeout(() => {
        swallow.current = true;
        setHeld(true);
      }, HOLD_MS),
    };
  };
  const onPointerMove = (e: ReactPointerEvent): void => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) letGo();
  };
  const onClickCapture = (e: ReactMouseEvent): void => {
    if (!swallow.current) return;
    swallow.current = false;
    e.stopPropagation();
    e.preventDefault();
  };

  // ----- keys
  const backRef = useRef(back);
  backRef.current = back;
  useEffect(() => {
    if (log) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || el.closest('input, textarea, [role="dialog"]')) return;
      const root = stage.current;
      if (!root) return;
      if (e.key === 'ArrowLeft') backRef.current?.();
      else if (e.key === 'ArrowRight' || ((e.key === ' ' || e.key === 'Enter') && !el.closest('button, a'))) {
        const bubble = root.querySelector<HTMLElement>('[role="group"][data-voice]');
        if (!bubble) return;
        e.preventDefault();
        bubble.click();
      } else if (/^[1-4]$/.test(e.key)) {
        const marked = root.querySelector<HTMLElement>(`[data-choice="${e.key}"]`);
        const target = marked ?? root.querySelectorAll<HTMLElement>('.rpgu-choice')[Number(e.key) - 1];
        target?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [log]);

  // ----- focus follows the story to a decision; every new screen starts at its top
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    stage.current?.scrollIntoView({ block: 'start' });
    if (!isLine) stage.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const leave = (): void => leaveTo(scene);
  let body: ReactNode;
  if (gate?.k === 'newer') body = <RpgNotice kind="needs-update" onAction={() => window.location.reload()} />;
  else if (gate?.k === 'choice' || item?.k === 'choice') {
    body = <ChoicePanel key={key} scene={scene} line={lineBefore} onNext={next} {...(gate ? { gate } : {})} {...(item?.k === 'choice' ? { step: item } : {})} />;
  } else if (gate?.k === 'crossroads' && scene.stance(false).s === 'solo') body = <LoneCrossroads key={key} scene={scene} line={lineBefore} gate={gate} />;
  else if (gate?.k === 'crossroads' || item?.k === 'cross') {
    body = <CrossroadsPanel key={key} scene={scene} line={lineBefore} onNext={next} {...(gate ? { gate } : {})} {...(item?.k === 'cross' ? { step: item } : {})} />;
  } else if (gate?.k === 'check' || item?.k === 'check') {
    body = <CheckPanel key={key} scene={scene} line={lineBefore} onNext={next} {...(gate ? { gate } : {})} {...(item?.k === 'check' ? { step: item } : {})} />;
  } else if (gate?.k === 'pull') body = <TieUp key={key} scene={scene} gate={gate} />;
  else if (item?.k === 'pull') body = <Lit key={key} scene={scene} step={item} saving={saving} onNext={next} />;
  else if (item?.k === 'line') body = <LineFrame scene={scene} line={item} onNext={next} />;
  else if (item?.k === 'parcel') body = <Parcel key={key} scene={scene} step={item} onNext={next} />;
  else if (item?.k === 'toast' || item?.k === 'name') {
    body = (
      <div className="flex flex-col gap-4">
        {item.k === 'toast' ? <ToastCard scene={scene} f={festival} /> : <StarCard scene={scene} f={festival} slot={item.what === 'star' ? null : item.beat} what={item.what} />}
        <KettleRow runId={runId} />
        <Button block variant="secondary" onClick={next}>{STRINGS.next}</Button>
      </div>
    );
  } else {
    body = <End scene={scene} saving={saving} onDone={() => {
      savePlace(runId, { i: furthest.current, over: true });
      leave();
      onOver();
    }} />;
  }

  const nextAsked = items.findIndex((s, i) => i > at && s.k !== 'line');
  const skipTo = nextAsked < 0 ? items.length : nextAsked;
  const dim = resumed === from ? items.slice(0, start).filter((s): s is StepOf<'line'> => s.k === 'line').slice(-2) : [];
  const theirs = live.at === null ? 'here' : live.at === gateBeat ? 'deciding' : 'reading';
  const read = items.slice(0, isLine || item ? at + 1 : at);
  const small = ['crossroads', 'cross', 'check'].includes(item?.k ?? gate?.k ?? '');
  return (
    <RpgScreen
      title={scene.page.title} subtitle={scene.regionName} regionId={scene.page.regionId} party={scene.party} names={names} onBack={leave}
      actions={<IconButton label={STRINGS.log} onClick={() => setLog(true)}><LogGlyph /></IconButton>}
    >
      <div
        ref={stage} tabIndex={-1} className="story-stage flex min-h-full flex-col gap-3 pb-6 outline-none" data-testid="player" data-at={key} data-small={small || largeText() || undefined} data-held={held || undefined}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={letGo} onPointerCancel={letGo} onPointerLeave={letGo} onClickCapture={onClickCapture}
        onContextMenu={(e) => { if (held || press.current) e.preventDefault(); }}
      >
        {(scene.partnerIn || scene.pips || knot) && (
          <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1.5">
            <PartnerChip scene={scene} deciding={theirs} />
            <PipsRow scene={scene} />
            {knot && !ending && <Button size="sm" variant="ghost" onClick={leave}>{STRINGS.leave}</Button>}
          </div>
        )}
        {dim.length > 0 && (
          <div className="story-again flex flex-col gap-1.5 px-2 text-sm leading-snug" data-testid="before">
            {dim.map((s) => { const who = speakerOf(scene, s.who)?.name; return <p key={s.key}>{who && <b>{who}: </b>}{s.text}</p>; })}
          </div>
        )}
        {caption && caption.at === from && <p role="status" className="story-rise self-center rounded-pill bg-primary-soft px-4 py-1.5 text-center text-sm font-bold wrap-anywhere" data-testid="picked">{caption.text}</p>}
        {body}
        <p className="sr-only" aria-live="polite">{isLine && !held ? `${speakerOf(scene, item.who)?.name ?? ''} ${item.text}`.trim() : ''}</p>
        {held && <p className="pointer-events-none fixed inset-x-0 bottom-8 z-10 mx-auto w-fit rounded-pill bg-ink px-4 py-2 text-sm font-bold text-bg" role="status" data-testid="skipping">{STRINGS.skipping}</p>}
      </div>
      <Log
        scene={scene} steps={read} open={log} onClose={() => setLog(false)} onBack={back && (() => { setLog(false); back(); })}
        onSkip={isLine && skipTo > at ? () => { setLog(false); goTo(skipTo); } : undefined}
      />
    </RpgScreen>
  );
}

const largeText = (): boolean => parseFloat(getComputedStyle(document.documentElement).fontSize) > 20.8; // 130% of 16 px

function Lit({ scene, step, saving, onNext }: { scene: Scene; step: StepOf<'pull'>; saving: string | null; onNext(): void }): JSX.Element {
  const [was, mark] = useSeen(scene.runId, 'lit');
  const [fresh] = useState(!was);
  return <LineLit scene={scene} step={step} fresh={fresh} saving={saving} onSeen={mark} onNext={onNext} />;
}

function Parcel({ scene, step, onNext }: { scene: Scene; step: StepOf<'parcel'>; onNext(): void }): JSX.Element {
  useEffect(() => { sfx.play('pop'); }, []);
  const names = scene.cast.map((h) => scene.nameOf(h.id));
  return (
    <LineFrame scene={scene} line={{ key: step.key, who: 'narrator', text: STRINGS.parcel }} onNext={onNext}>
      <div className="story-rise flex flex-col items-center gap-2 rounded-card bg-surface p-5 text-center shadow-card">
        <svg width="72" height="64" viewBox="0 0 72 64" aria-hidden="true">
          <path d="M8 22l28-10 28 10v28L36 60 8 50z" fill="var(--oh-shell-soft)" stroke="var(--oh-ink)" strokeWidth="2.500" strokeLinejoin="round" />
          <path d="M8 22l28 10 28-10M36 32v28" fill="none" stroke="var(--oh-ink)" strokeWidth="2.500" strokeLinejoin="round" />
          <path d="M22 17l28 10v28M50 17L22 27v28" fill="none" stroke="var(--oh-accent)" strokeWidth="3" strokeLinejoin="round" /><path d="M36 12c-12-12-18 0 0 6 18-6 12-18 0-6z" fill="var(--oh-accent)" stroke="var(--oh-ink)" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        <p className="font-semibold text-ink-2">{names.join(' · ')}</p>
      </div>
    </LineFrame>
  );
}

const LogGlyph = (): JSX.Element => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4" /><path d="M9 8h6M9 12h6M9 16h3" />
  </svg>
);
