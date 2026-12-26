// Two clams side by side, one friendly line, the actions, and the opening ceremony (spec 3.2, section 8). It takes
// state and actions as props and keeps nothing but the ceremony, so it renders anywhere.
import { useEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Button, OtterAvatar, confirmDialog, cx, toast, type OtterMood } from '@/core/ui';
import { ClamArt, TeaserTag, type ClamState } from './Clam';
import { PAIR_ACTIONS } from './copy';
import { sealErrorMessage } from './errors';
import { juice } from './fx';
import { pairScene } from './pair-view-logic';
import { usePeople, type Person } from './people';
import { gateNow } from './platform';
import type { MemberId, PairState, SealedPair } from './types';
import { useTimeline } from './use-timeline';
import './seal.css';

export interface SealedPairViewProps<T> {
  state: PairState<T>;
  renderBody(body: T, by: MemberId): ReactNode;
  actions?: Pick<SealedPair<T>, 'sendMineNow' | 'unsend' | 'removeMine' | 'markSeen'>;
  onEdit?(): void;
  onWave?(): void;
  onRevealed?(): void;
  allowSendNow?: boolean;
  quiet?: boolean;
  /**
   * Starts the opening by itself this many ms after the pair becomes openable, exactly as a tap would, once per mount.
   * For the moment right after someone seals the second part. Default: wait for the tap.
   */
  openAfterMs?: number;
  labels?: { waiting?: string; sendNow?: string; open?: string };
}

/** Where the ceremony is: wobbling, lids up, my note out, both notes out. */
type Phase = 'wobble' | 'open' | 'mine' | 'both';

/** One view per pair: moving on to another pair starts afresh, so a finished ceremony never carries over to it. */
export function SealedPairView<T>(p: SealedPairViewProps<T>): JSX.Element {
  return <PairCard key={p.state.pairId ?? ''} {...p} />;
}

function PairCard<T>(p: SealedPairViewProps<T>): JSX.Element {
  const { state, actions, quiet } = p;
  const { me, partner } = usePeople();
  const still = useReducedMotion();
  const play = useTimeline();
  const [phase, setPhase] = useState<Phase | null>(null);
  const [slid, setSlid] = useState(false);
  const [busy, setBusy] = useState(false);
  const fx = juice(quiet);

  // The callbacks used late in the ceremony must be the current ones.
  const late = useRef({ onRevealed: p.onRevealed, markSeen: actions?.markSeen });
  useEffect(() => {
    late.current = { onRevealed: p.onRevealed, markSeen: actions?.markSeen };
  });

  const scene = pairScene(state, { name: partner.name, now: gateNow(), quiet, waiting: p.labels?.waiting });
  const arrivals = useArrivals(state, fx);

  const openTogether = (): void => {
    if (phase) return;
    fx.touch('light');
    const seen = { at: still ? 0 : 250, always: true, run: () => { late.current.markSeen?.(); setPhase(still ? 'both' : 'open'); } };
    const notes = [
      { at: still ? 0 : 400, run: () => { fx.tone(523.25, 0.18); fx.touch('success'); } },
      { at: still ? 90 : 490, run: () => fx.tone(783.99, 0.22) },
    ];
    const end = { at: still ? 200 : 1000, always: true, run: () => late.current.onRevealed?.() };
    if (still) {
      play([{ at: 0, run: () => fx.sound('pop') }, seen, ...notes, end]);
      return;
    }
    setPhase('wobble');
    play([
      { at: 250, run: () => fx.sound('pop') }, seen, ...notes,
      { at: 600, run: () => setPhase('mine') }, { at: 680, run: () => setPhase('both') }, end,
    ]);
  };
  useAutoOpen(scene.open === 'together' && !!actions && !phase ? p.openAfterMs : undefined, openTogether);
  const openLetter = (): void => {
    fx.sound('flip');
    fx.touch('light');
    setSlid(true);
    actions?.markSeen();
  };
  const attempt = async (work: () => Promise<void>, done?: string): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
      if (done) toast(done);
    } catch (e) {
      toast(sealErrorMessage(e), { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };
  const sendNow = (): Promise<void> => attempt(async () => {
    const sure = await confirmDialog({
      title: PAIR_ACTIONS.sendNowTitle, body: PAIR_ACTIONS.sendNowBody,
      confirmLabel: PAIR_ACTIONS.sendNowConfirm, cancelLabel: PAIR_ACTIONS.notYet,
    });
    if (sure) await actions?.sendMineNow();
  });
  const remove = (): Promise<void> => attempt(async () => {
    const sure = await confirmDialog({
      title: PAIR_ACTIONS.removeTitle, body: PAIR_ACTIONS.removeBody, danger: true,
      confirmLabel: PAIR_ACTIONS.removeConfirm, cancelLabel: PAIR_ACTIONS.keep,
    });
    if (sure) await actions?.removeMine();
  });

  const lidsUp = phase !== null && phase !== 'wobble';
  const running = phase !== null && phase !== 'both';
  const mineClam: ClamState = lidsUp ? 'open' : phase === 'wobble' ? 'sealed' : scene.mine;
  const theirClam: ClamState = lidsUp ? 'open' : phase === 'wobble' ? 'sealed' : scene.theirs;
  const showMine = state.mine?.body !== undefined && (phase ? phase === 'mine' || phase === 'both' : scene.showMyBody);
  const showTheirs = state.theirs?.body !== undefined && (phase ? phase === 'both' : scene.showTheirBody);
  const tags = !lidsUp && state.status !== 'revealed';
  const tagRow = tags && !!(state.mine?.teaser || state.theirs?.teaser); // keeps both clams level when only one has a word
  const enter = phase ? 'sk-unroll' : undefined;
  const line = running ? '' : scene.line;
  const bothOpen = state.status === 'revealed' && !state.mine?.removed && !state.theirs?.removed;

  const minor: ReactNode[] = [];
  if (!phase && scene.canChange && p.onEdit) minor.push(<Button key="edit" size="sm" variant="ghost" onClick={p.onEdit}>{PAIR_ACTIONS.edit}</Button>);
  if (!phase && scene.canChange && actions) {
    minor.push(<Button key="unsend" size="sm" variant="ghost" disabled={busy} onClick={() => void attempt(actions.unsend, PAIR_ACTIONS.unsent)}>{PAIR_ACTIONS.unsend}</Button>);
  }
  if (!phase && scene.canSendNow && actions && p.allowSendNow !== false) {
    minor.push(<Button key="now" size="sm" variant="ghost" disabled={busy} onClick={() => void sendNow()}>{p.labels?.sendNow ?? PAIR_ACTIONS.sendNow}</Button>);
  }

  return (
    <section className="overflow-hidden rounded-card bg-surface shadow-card" data-still={still ? '' : undefined} data-pair-status={state.status}>
      <div className="relative overflow-hidden bg-cove-soft px-2 pt-3 pb-7">
        <Water />
        <div className="relative flex flex-wrap items-end justify-center gap-x-1 gap-y-3">
          <Side person={me} name="You" clam={mineClam} glow={scene.glowMine && !phase} sealed={!!state.mine && !state.mine.removed}
            idle={!quiet && !phase && state.status === 'mine-only' ? 'breathe' : undefined} wobble={phase === 'wobble'} lean={phase !== null}
            teaser={tags ? state.mine?.teaser : undefined} tagRow={tagRow} removed={state.mine?.removed}
            mood={phase || bothOpen ? 'happy' : 'calm'} emptied={showMine} />
          <Side key={arrivals} person={partner} name={partner.name} clam={theirClam} mirror glow={scene.glowTheirs && !phase} sealed={!!state.theirs && !state.theirs.removed}
            idle={!quiet && state.status === 'mine-only' ? 'bob' : undefined} wobble={phase === 'wobble'} lean={phase !== null} drop={arrivals > 0}
            teaser={tags ? state.theirs?.teaser : undefined} tagRow={tagRow} removed={state.theirs?.removed}
            mood={state.status === 'mine-only' ? 'sleepy' : phase || bothOpen ? 'happy' : 'calm'} emptied={showTheirs} />
        </div>
      </div>

      <div className="flex flex-col gap-3 px-4 pt-3 pb-4">
        <p className="sr-only" role="status" aria-live="polite">{state.ready ? scene.spoken : ''}</p>
        {line && <p aria-hidden="true" className="text-center font-display text-lg leading-snug text-balance text-ink">{line}</p>}
        {scene.hint && !phase && <p className="text-center text-sm text-balance text-ink-2">{scene.hint}</p>}

        {scene.open === 'together' && actions && !phase && (
          <Button block size="lg" variant="accent" onClick={openTogether}>{p.labels?.open ?? PAIR_ACTIONS.open}</Button>
        )}
        {scene.open === 'letter' && actions && <Button block onClick={openLetter}>{PAIR_ACTIONS.openLetter}</Button>}

        {showMine && (
          <Note person={me} title="You" className={enter}>
            {p.renderBody(state.mine?.body as T, me.id)}
            {scene.canRemove && actions && (
              <div className="-mb-1 mt-1 flex justify-end">
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => void remove()}>{PAIR_ACTIONS.remove}</Button>
              </div>
            )}
          </Note>
        )}
        {showTheirs && (
          <Note person={partner} title={partner.name} className={enter ?? (slid ? 'sk-slide' : undefined)}>
            {p.renderBody(state.theirs?.body as T, partner.id)}
          </Note>
        )}

        {(minor.length > 0 || (state.status === 'mine-only' && p.onWave)) && (
          <div className="flex flex-wrap justify-center gap-x-1 gap-y-2">
            {state.status === 'mine-only' && p.onWave && (
              <Button size="sm" variant="secondary" icon="👋" onClick={p.onWave}>{PAIR_ACTIONS.wave}</Button>
            )}
            {minor}
          </div>
        )}
      </div>
    </section>
  );
}

/** Runs `open` once, `after` ms from when it became possible. A tap, or leaving, makes `after` undefined and cancels it. */
function useAutoOpen(after: number | undefined, open: () => void): void {
  const latest = useRef(open);
  const done = useRef(false);
  useEffect(() => {
    latest.current = open;
  });
  useEffect(() => {
    if (after === undefined || done.current) return;
    const timer = setTimeout(() => {
      if (document.visibilityState === 'hidden') return; // nobody is looking: the button is still there
      done.current = true;
      latest.current();
    }, after);
    return () => clearTimeout(timer);
  }, [after]);
}

/** Counts how often the partner's part has turned up while this view was on screen, and plays both seal sounds. */
function useArrivals(state: PairState<unknown>, fx: ReturnType<typeof juice>): number {
  const [count, setCount] = useState(0);
  const mine = !!state.mine;
  const theirs = !!state.theirs;
  const before = useRef<{ mine: boolean; theirs: boolean } | null>(null);
  const sounds = useRef(fx);
  useEffect(() => {
    sounds.current = fx;
  });
  useEffect(() => {
    if (!state.ready) return;
    const was = before.current;
    before.current = { mine, theirs };
    if (!was) return;
    if (mine && !was.mine) {
      sounds.current.sound('place');
      sounds.current.touch('light');
    }
    if (theirs && !was.theirs) {
      setCount((n) => n + 1);
      sounds.current.sound('pop', { volume: 0.5 });
      sounds.current.touch('tap');
    }
  }, [state.ready, mine, theirs]);
  return count;
}

const CLAM_W = 134;
const OTTER_W = 46;

function Side(p: {
  person: Person; name: string; clam: ClamState; mirror?: boolean; glow: boolean; sealed: boolean; removed?: boolean; teaser?: string; tagRow: boolean;
  idle?: 'breathe' | 'bob'; wobble: boolean; lean: boolean; drop?: boolean; mood: OtterMood; emptied: boolean;
}): JSX.Element {
  const closed = p.clam === 'sealed' && p.sealed;
  const side = p.mirror ? 1 : -1;
  // On the lid while it is shut; once it has swung away, down behind the rim, leaning in during the ceremony.
  const perch = p.clam === 'open' ? `translate(0, 33px) rotate(${p.lean ? 7 * side : 0}deg)`
    : p.lean ? `translate(${5 * side}px, 5px) rotate(${7 * side}deg)` : undefined;
  return (
    <div className="flex min-w-[134px] max-w-full flex-1 flex-col items-center" aria-hidden="true">
      <div className={cx('relative', p.drop && 'sk-drop')} style={{ width: CLAM_W, height: (CLAM_W * 100) / 120 + 24, maxWidth: '100%' }}>
        <div className="absolute transition-transform duration-300 ease-squish"
          style={{
            top: 0, width: OTTER_W, [p.mirror ? 'left' : 'right']: 12,
            transform: perch,
          }}>
          <OtterAvatar look={p.person.otter} size={OTTER_W} mood={p.mood} />
        </div>
        <div className={cx('absolute inset-x-0 bottom-0', p.wobble && 'sk-wobble', p.idle === 'breathe' && 'sk-breathe', p.idle === 'bob' && 'sk-bob')}>
          <ClamArt color={p.person.color} state={p.clam} size={CLAM_W} mirror={p.mirror} glow={p.glow} empty={p.emptied || p.removed} />
        </div>
      </div>
      {p.tagRow && <span className="-mt-2 mb-1 flex h-8 max-w-full items-center">{p.teaser && <TeaserTag word={p.teaser} className="relative" />}</span>}
      <p className="flex max-w-full flex-wrap items-center justify-center gap-x-1.5 text-sm font-bold text-ink">
        <span className="size-2.5 shrink-0 rounded-pill" style={{ background: p.person.color }} />
        <span className="min-w-0 truncate">{p.name}</span>
        {closed && <span className="font-semibold text-ink-2">{PAIR_ACTIONS.sealedWord}</span>}
      </p>
    </div>
  );
}

function Note({ person, title, className, children }: { person: Person; title: string; className?: string; children: ReactNode }): JSX.Element {
  return (
    <article className={cx('rounded-card border border-line bg-bg px-4 py-3', className)} style={{ borderLeft: `5px solid ${person.color}` }}>
      <h3 className="mb-1.5 flex items-center gap-2 text-sm font-bold text-ink-2">
        <OtterAvatar look={person.otter} size={26} animated={false} />
        {title}
      </h3>
      <div className="min-w-0 break-words text-ink">{children}</div>
    </article>
  );
}

/** Two slow lines of water under the clams. */
export function Water(): JSX.Element {
  const wave = 'M0 10 Q10 2 20 10 T40 10 T60 10 T80 10 T100 10 T120 10 T140 10 T160 10 T180 10 T200 10 T220 10 T240 10 T260 10 T280 10 T300 10 T320 10 T340 10 T360 10 T380 10 T400 10 T420 10 T440 10 T460 10 T480 10 T500 10 T520 10 T540 10 T560 10 T580 10 T600 10 T620 10 T640 10';
  return (
    <svg aria-hidden="true" className="absolute inset-x-0 bottom-0 h-16 w-[720px]" viewBox="0 0 720 64" preserveAspectRatio="xMinYMax slice">
      <g className="sk-waves">
        <path d={`${wave} V64 H0 Z`} transform="translate(0 14) scale(1.25 1)" fill="var(--oh-cove)" opacity="0.16" />
        <path d={`${wave} V64 H0 Z`} transform="translate(-26 34) scale(1.25 1)" fill="var(--oh-cove)" opacity="0.22" />
      </g>
    </svg>
  );
}
