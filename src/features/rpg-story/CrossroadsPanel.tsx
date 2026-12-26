// Two sealed votes, and what comes of them (spec 3.6, 4.6). Nothing here says anything about a vote before both shells are shut.
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, cx } from '@/core/ui';
import { SealedPairPanel, sealStateOf } from '@/kits/rpg-ui';
import { rpgLinks, rpgMoments, sealCtx, useSealedPair } from '@/kits/rpg-save';
import { canHandoff, handoff, useUs } from '@/kits/us-common-kit';
import { tagOf } from './ChoicePanel';
import { HeroFace, LineFrame, Note, SwayChip, Vane, pickLine, t, useCalm, useIntoView, useStages } from './parts';
import type { LineLike } from './parts';
import { useSeen } from './local';
import { alike, crossMark, currentToss, nodsMissing, settleAlone, settleVotes, swayNow } from './rules/vote';
import type { Picks } from './rules/vote';
import { optionsFor, seatName } from './rules/walk';
import type { Gate, StepOf } from './rules/walk';
import type { SBeatOf } from './script';
import { COIN, IN_SYNC, SAME_WAY, SPLIT, STRINGS, SWAY_RECEIVED, SWAY_SPENT } from './strings';
import { visitKey } from './types';
import type { CrossMark, Id, MemberId, PageDoc, VoteState } from './types';
import { Waiting } from './Waiting';
import { book, useAct } from './useScene';
import type { Scene } from './useScene';

const SWAY_MS = [900, 700] as const;
const COIN_MS = [1400] as const;
const NONE_MS = [] as const;

function Coin({ scene, winner, turning }: { scene: Scene; winner: 0 | 1; turning: boolean }): JSX.Element {
  const [a, b] = scene.cast;
  return (
    <div className="relative mx-auto size-20" style={{ perspective: 400, '--turn': `${1440 + winner * 180}deg` } as React.CSSProperties} aria-hidden="true">
      <div className={cx('relative size-full', turning && 'story-coin')} style={turning ? undefined : { transformStyle: 'preserve-3d', transform: `rotateX(${winner * 180}deg)` }}>
        <span className="story-coin-side"><HeroFace scene={scene} hero={a} size={56} /></span>
        <span className="story-coin-side" data-back=""><HeroFace scene={scene} hero={b} size={56} /></span>
      </div>
    </div>
  );
}

/** What the open shells came to. Plays once on this phone; a tap finishes it. */
function Result({ scene, mark, k, sameWay, fresh, onDone }: { scene: Scene; mark: CrossMark; k: string; sameWay: boolean; fresh: boolean; onDone(): void }): JSX.Element {
  const { calm } = useCalm();
  const ms = mark.how === 'coin' ? COIN_MS : mark.how === 'sway' ? SWAY_MS : NONE_MS;
  const { stage, skip } = useStages(ms, true, calm || !fresh);
  const over = stage >= ms.length;
  const starts = useIntoView<HTMLDivElement>(fresh);
  const ends = useIntoView<HTMLParagraphElement>(fresh && over);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => { if (over) done.current(); }, [over]);
  useEffect(() => {
    if (!fresh) return;
    if (mark.how === 'in-sync') { sfx.play('success'); haptics.success(); }
    if (mark.how === 'coin') sfx.play('flip');
  }, [fresh, mark.how]);
  useEffect(() => {
    if (!fresh || !over) return;
    if (mark.how === 'sway') sfx.tone(1240, 0.08, { type: 'triangle', volume: 0.16 });
    if (mark.how === 'coin') { sfx.play('place'); haptics.medium(); }
  }, [fresh, over, mark.how]);

  const label = mark.labels[mark.plays] ?? mark.plays;
  const other = mark.swayTo;
  const winner = Object.keys(mark.picks).find((id) => id !== other) ?? scene.me;
  const names = { winner: scene.nameOf(winner), other: other ? scene.nameOf(other) : '', a: seatName(scene.cast, 'a'), b: seatName(scene.cast, 'b') };
  const heroOf = (id: MemberId | undefined): JSX.Element | null => {
    const h = scene.cast.find((x) => x.id === id);
    return h ? <HeroFace scene={scene} hero={h} size={44} /> : null;
  };
  return (
    <div ref={starts} className="story-rise flex scroll-mb-4 flex-col items-center gap-3 rounded-card bg-surface p-4 text-center shadow-card" onClick={over ? undefined : skip} data-testid="result" data-how={mark.how} aria-live="polite">
      {mark.how === 'in-sync' && (
        <>
          <p className="font-display text-2xl font-semibold">{STRINGS.inSync}</p>
          <p className="leading-snug">{sameWay ? SAME_WAY : t(pickLine(IN_SYNC, k), names)}</p>
          {scene.pips && <p className="story-slip rounded-pill bg-accent-soft px-3 py-1 text-sm font-bold">{STRINGS.tetherUp}</p>}
        </>
      )}
      {mark.how === 'sway' && (
        <>
          <div className="flex items-center gap-5">{heroOf(winner)}<Vane size={40} angle={stage < 1 ? 180 : 0} />{heroOf(other)}</div>
          <p className="leading-snug font-semibold">{t(pickLine(SWAY_SPENT, k), names)}</p>
          {stage >= 1 && <p className="story-rise leading-snug text-ink-2">{t(pickLine(SWAY_RECEIVED, k), names)}</p>}
        </>
      )}
      {mark.how === 'coin' && (
        <>
          <Coin scene={scene} winner={scene.cast[0].id === winner ? 0 : 1} turning={fresh && !over} />
          <p className={cx('leading-snug font-semibold', over && 'story-rise')}>{over ? t(pickLine(COIN, k), names) : STRINGS.flipping}</p>
        </>
      )}
      {mark.how === 'alone' && <p className="leading-snug">{t(STRINGS.frayVote, { partner: names.other || scene.partnerName })}</p>}
      {over && <p ref={ends} className="story-rise scroll-mb-32 font-display text-lg leading-snug font-semibold wrap-anywhere" data-testid="plays">{t(STRINGS.playing, { label })}</p>}
    </div>
  );
}

function Options({ scene, gate, picked, onPick }: { scene: Scene; gate: Gate; picked: Id | null; onPick(id: Id): void }): JSX.Element {
  const beat = gate.beat as SBeatOf<'crossroads'>;
  const shown = optionsFor(beat.options, gate.facts, scene.page.chapterId, scene.cast, scene.seat);
  return (
    <div role="radiogroup" aria-label={STRINGS.crossTitle} className="flex flex-col gap-2">
      {shown.map((o, i) => {
        const on = picked === o.option.id;
        const { tag } = tagOf(scene, o);
        return (
          <button
            key={o.option.id} type="button" role="radio" aria-checked={on} data-choice={i + 1} onClick={() => onPick(o.option.id)}
            className={cx('flex min-h-12 w-full items-center gap-3 rounded-control px-3 py-2.5 text-left leading-snug font-bold transition-transform active:scale-[0.98]', on ? 'bg-primary-soft' : 'bg-surface-2')}
            style={{ boxShadow: on ? 'inset 0 0 0 2.5px var(--oh-primary)' : 'inset 0 0 0 1.5px var(--oh-line)' }}
          >
            <span className="grid size-5 shrink-0 place-items-center rounded-full" style={{ boxShadow: 'inset 0 0 0 2px var(--oh-ink-2)' }} aria-hidden="true">{on && <span className="size-2.5 rounded-full bg-primary" />}</span>
            <span className="min-w-0 flex-1 wrap-anywhere">{o.option.label}{tag && <span className="block text-xs font-semibold text-ink-2">{tag}</span>}</span>
          </button>
        );
      })}
    </div>
  );
}

const Answer = ({ label }: { label: string }): JSX.Element => <p className="font-display text-lg leading-snug font-semibold wrap-anywhere">{label}</p>;

export function CrossroadsPanel({ scene, line, gate, step, onNext }: {
  scene: Scene; line: LineLike | null; gate?: Gate; step?: StepOf<'cross'>; onNext(): void;
}): JSX.Element {
  useUs(); // lets the chat handoff know who we are
  const nav = useNav();
  const act = useAct();
  const at = (step ?? gate)!;
  const beat = scene.script && (gate?.beat ?? Object.values(scene.script.sections).flat().find((b) => b.id === step?.beat)) as SBeatOf<'crossroads'>;
  const beatId = step?.beat ?? gate!.beat.id;
  const { visit, key } = at;
  const options = beat?.options ?? [];
  const labelOf = (id: Id | undefined): string => step?.mark.labels[id ?? ''] ?? options.find((o) => o.id === id)?.label ?? '';
  const voteOf = (p: PageDoc): VoteState => p.votes?.[visitKey(beatId, visit)] ?? { round: 0 };
  const vote = voteOf(scene.page);
  const { me, partner, partnerName } = scene;

  const seal = useSealedPair<{ optionId: Id }>(sealCtx('vote', scene.runId, beatId, visit), { runId: scene.runId, epoch: vote.round });
  const [chosen, setChosen] = useState<Id | null>(null);
  const picked = seal.mine?.payload.optionId ?? chosen;
  const [seenIt, markSeen] = useSeen(scene.runId, `x.${key}`);
  const [fresh] = useState(!seenIt);
  const [opened, setOpened] = useState(!fresh);
  const [over, setOver] = useState(!fresh);
  const revealKey = `${key}/${vote.round}`;
  const opening = useRef(revealKey);
  useEffect(() => {
    if (opening.current === revealKey) return; // a new round shuts the shells again
    opening.current = revealKey;
    setOpened(false);
    setChosen(null);
  }, [revealKey]);

  // ----- settling: whichever phone sees both votes first writes what they mean
  const order: [MemberId, MemberId] | null = partner && scene.seat ? (scene.seat === 'a' ? [me, partner] : [partner, me]) : null;
  const sealed: Picks | null = seal.bothLocked && seal.mine && seal.theirs && partner ? { [me]: seal.mine.payload.optionId, [partner]: seal.theirs.optionId } : null;
  const settle = (p: PageDoc, picks: Picks, round: number, current: boolean): CrossMark | undefined => {
    const camp = book.campaign();
    if (!order || !camp) return undefined;
    const r = settleVotes({
      pair: order, picks, options, holder: swayNow(camp.swayHeldBy, p.marks, p.pull), toss: currentToss(camp.seed, scene.runId, round, beat.ord), current,
    });
    return r ? crossMark(picks, options, r) : undefined;
  };
  const gateOpen = gate !== undefined && !step;
  const verdict = gateOpen && sealed ? settle(scene.page, sealed, vote.round, false) : undefined;
  const { go } = act;
  const writing = useRef<string | null>(null);
  const settleRef = useRef(settle);
  settleRef.current = settle;
  const record = (picks: Picks, round: number, current: boolean): void => go('settle', () =>
    book.cross(scene.ref, beatId, visit, (p) => (voteOf(p).round === vote.round ? settleRef.current(p, picks, round, current) : undefined)));
  const verdictKey = verdict ? `${revealKey}/${JSON.stringify(sealed)}` : null;
  useEffect(() => {
    if (!verdictKey || !sealed || !scene.online || writing.current === verdictKey) return;
    writing.current = verdictKey;
    record(sealed, vote.round, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verdictKey, scene.online]);

  // both nods in: the current decides, on whichever phone sees it first
  const split = gateOpen && sealed !== null && verdict === undefined;
  const reopened = gateOpen && vote.round > 0 && !sealed;
  const current: Picks | null = split ? sealed : reopened && vote.before && partner && vote.before[partner] && vote.before[me] ? vote.before : null;
  const currentRound = split ? vote.round : vote.round - 1;
  const splitAt = useIntoView<HTMLDivElement>(split && opened);
  const missing = nodsMissing(scene.inRun, vote.nods);
  const flowing = current !== null && (vote.nods?.length ?? 0) > 0 && missing.length === 0;
  const flowKey = flowing ? `${revealKey}/current` : null;
  useEffect(() => {
    if (!flowKey || !current || !scene.online || writing.current === flowKey) return;
    writing.current = flowKey;
    record(current, currentRound, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flowKey, scene.online]);
  useEffect(() => { if (act.note) writing.current = null; }, [act.note]);

  // ----- garnish and notices
  const { send } = scene.live;
  const stance = scene.stance(beat?.together ?? false);
  const mineIn = gateOpen && seal.mine?.locked === true && !seal.theirsLocked;
  useEffect(() => {
    if (!mineIn || scene.partnerIn || !partner || !scene.run || scene.run.together) return; // a run for two has sent its own already
    void rpgMoments.waiting('vote', scene.runId, rpgLinks.run(scene.run)).catch(() => undefined);
  }, [mineIn, scene.partnerIn, partner, scene.run, scene.runId]);

  const alone = (): void => {
    if (!picked) return;
    act.go('alone', () => book.cross(scene.ref, beatId, visit, () => (
      crossMark({ [me]: picked }, options, settleAlone({ mine: picked, partner, together: stance.s !== 'open' })))));
  };
  const talk = (): void => {
    if (!sealed || !partner) return;
    const text = t(STRINGS.chat, { mine: labelOf(sealed[me]), theirs: labelOf(sealed[partner]) });
    act.go('talk', async () => {
      await book.talk(scene.ref, beatId, visit, vote.round, sealed);
      if (canHandoff('us-chat', 'compose')) handoff({ to: 'us-chat', action: 'compose', draft: { text } });
      else nav.open('us-chat', '/');
    });
  };

  // ----- one voter
  if (step && Object.keys(step.mark.picks).length < 2) {
    return (
      <LineFrame scene={scene} line={line} onNext={onNext}>
        <Result scene={scene} mark={step.mark} k={key} sameWay={false} fresh={false} onDone={() => { if (!seenIt) markSeen(); }} />
      </LineFrame>
    );
  }

  const theirs = step ? step.mark.picks[partner ?? Object.keys(step.mark.picks).find((id) => id !== me) ?? ''] : sealed && partner ? sealed[partner] : undefined;
  const mine = step ? step.mark.picks[me] : seal.mine?.payload.optionId;
  const locked = step !== undefined || seal.mine?.locked === true;
  const before = vote.before && partner ? vote.before : null;
  const nodded = vote.nods?.includes(me) ?? false;
  const holder = step ? (opened && over ? scene.sway : null) : scene.sway;
  const twoButtons = (
    <div className="flex flex-col gap-2">
      {split && <Button block size="lg" variant="secondary" loading={act.busy === 'talk'} onClick={talk}>{STRINGS.talk}</Button>}
      <Button
        block size="lg" variant={split ? 'primary' : 'ghost'} disabled={nodded} loading={act.busy === 'nod' || act.busy === 'settle'}
        onClick={() => act.go('nod', () => book.nod(scene.ref, beatId, visit, me))}
      >{STRINGS.current}</Button>
      {nodded && missing.length > 0 && <p role="status" className="text-center text-sm font-semibold text-ink-2">{t(STRINGS.nodded, { partner: partnerName })}</p>}
      {!nodded && partner && vote.nods?.includes(partner) && <p role="status" className="text-center text-sm font-semibold text-ink-2">{t(STRINGS.theirNod, { partner: partnerName })}</p>}
    </div>
  );
  return (
    <LineFrame scene={scene} line={line} {...(step && over ? { onNext } : {})}>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-semibold">{STRINGS.crossTitle}</h2>
          <SwayChip scene={scene} holder={holder} />
        </div>
        {before && gateOpen && (
          <div className="flex flex-col gap-1 rounded-card bg-surface-2 px-3 py-2 text-sm leading-snug">
            <p>{t(STRINGS.before, { a: scene.nameOf(me), one: labelOf(before[me]), b: partnerName, two: labelOf(before[partner!]) })}</p>
            {!sealed && <p className="text-ink-2">{STRINGS.reopened}</p>}
          </div>
        )}
        <SealedPairPanel
          state={step ? 'both' : sealStateOf(seal)} what="vote" revealStyle="shell" partnerName={partnerName} revealKey={revealKey} revealed={opened} offline={!scene.online}
          onRevealed={() => setOpened(true)} partnerActive={scene.partnerIn && scene.live.busy === beatId}
          mine={locked || !gate ? <Answer label={labelOf(mine)} /> : (
            <Options scene={scene} gate={gate} picked={picked} onPick={(id) => {
              setChosen(id);
              haptics.tap();
              seal.draft({ optionId: id });
              if (scene.partnerIn) send({ t: 'busy', beat: beatId });
            }} />
          )}
          theirs={<Answer label={labelOf(theirs)} />}
          canSeal={picked !== null} sealHint={STRINGS.pickFirst}
          onSeal={() => { if (picked) act.go('seal', () => seal.lock({ optionId: picked })); }}
          onUnseal={() => act.go('unseal', () => seal.unlock())}
          {...(split && opened ? {
            footer: (
              <div ref={splitAt} className="story-rise flex scroll-mb-6 flex-col gap-3" data-testid="split">
                <p className="text-center font-display text-lg font-semibold">{STRINGS.split}</p>
                <p className="text-center leading-snug text-ink-2">{pickLine(SPLIT, revealKey)}</p>
                {twoButtons}
              </div>
            ),
          } : {})}
        />
        {reopened && current && twoButtons}
        {step && opened && (
          <Result
            scene={scene} mark={step.mark} k={key} fresh={fresh} onDone={() => { setOver(true); markSeen(); }}
            sameWay={mine !== theirs && mine !== undefined && theirs !== undefined && alike(mine, theirs, options)}
          />
        )}
        <Note text={act.note} />
        {mineIn && stance.s === 'waiting' && <Waiting scene={scene} what={STRINGS.crossWhat} line="crossroads" until={stance.until} onFray={alone} />}
        {mineIn && stance.s === 'released' && <Waiting scene={scene} what={STRINGS.crossWhat} line="crossroads" onFray={alone} />}
        {mineIn && stance.s === 'open' && (
          <div className="flex flex-col gap-2 rounded-card bg-surface p-4 text-center shadow-card">
            <p className="leading-snug text-ink-2">{t(STRINGS.leftAlone, { partner: partnerName })}</p>
            <Button block size="lg" loading={act.busy === 'alone'} onClick={alone}>{STRINGS.goWithMine}</Button>
          </div>
        )}
      </div>
    </LineFrame>
  );
}
