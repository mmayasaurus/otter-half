// The Climb board: the same for a match and for a Moonpath room.
import { useEffect, useRef, useState } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useMe } from '@/core/sdk';
import { Button, TextField, cx } from '@/core/ui';
import { Meter, PartnerOtter, SummaryCard, partySfx, type Who } from '@/kits/party-stage-kit';
import { NOTE_MAX } from '../config';
import type { Bank } from '../hooks/useBank';
import { useClimbPlay, type ClimbTransport } from '../hooks/useClimb';
import type { Finish } from '../hooks/useFinish';
import { useLiveLink } from '../hooks/useLiveLink';
import { starsFor } from '../logic/climb';
import type { ClimbState, Seat } from '../logic/types';
import { Cliff, Ropes, cliffText, eventLine } from '../ui/Cliff';
import { LockBar } from '../ui/LockBar';
import { OptionList } from '../ui/OptionList';
import { PayoffPanel, wasLine } from '../ui/PayoffPanel';
import { QuestionCard } from '../ui/QuestionCard';
import '../ui/trivia.css';

function Tools({ state, people, helper, me }: { state: ClimbState; people: readonly [Who, Who]; helper: Seat; me: string }) {
  return (
    <ul className="flex flex-col gap-1.5" aria-label="Helping hands">
      {([0, 1] as const).map((seat) => (
        <li key={seat} className={cx('flex flex-wrap items-center gap-1.5 text-sm', seat !== helper && 'opacity-80')}>
          <span className="font-bold text-ink-2">{people[seat].id === me ? 'You hold' : `${people[seat].name} holds`}</span>
          {(['half', 'swap'] as const).map((tool) => {
            const held = state.tools[seat][tool];
            return (
              <span key={tool} data-tool={`${seat}-${tool}`} data-held={held}
                className={cx('rounded-full px-2.5 py-0.5 font-bold', held ? 'bg-tone-soft text-ink' : 'border border-dashed border-line-strong text-ink-3')}>
                {tool === 'half' ? 'Half and half' : 'Swap seats'}{held ? '' : ', used'}
              </span>
            );
          })}
        </li>
      ))}
    </ul>
  );
}

/**
 * Returns the board and, separately, what belongs in the thumb zone while it is my move. `status` says in one line what is
 * going on; with `banner` the shell shows it in its own turn banner, so the board leaves it out.
 */
export function useClimbBoard(transport: ClimbTransport, people: readonly [Who, Who], bank: Bank, banner = false) {
  const { state, mySeat, id } = transport;
  const me = useMe();
  const play = useClimbPlay(transport, bank);
  const helper: Seat = state.answerer === 0 ? 1 : 0;
  const amAnswerer = state.answerer === mySeat;
  const other = people[mySeat === 0 ? 1 : 0];
  const [note, setNote] = useState('');
  const { look, eye } = useLiveLink(id, play.outcome ? 'other' : 'question', false);
  const { outcome } = play;

  // One sound per event, also for the phone that is only watching.
  const heard = useRef(state.log.length);
  useEffect(() => {
    if (state.log.length === heard.current) return;
    heard.current = state.log.length;
    const event = state.last?.event;
    if (event === 'summit') { sfx.play('win'); celebrate('stars'); }
    else if (event === 'star') { sfx.play('levelup', { delay: 0.25 }); haptics.success(); }
    else if (event === 'fall' || event === 'rope') sfx.play('slide', { volume: 0.5 });
    else if (event === 'up' || event === 'ledge') sfx.play('pop', { delay: 0.2 });
  }, [state.log.length, state.last?.event]);

  const lookedAt = play.pick;
  useEffect(() => {
    if (amAnswerer && !outcome) look(lookedAt);
    return () => { if (amAnswerer) look(null); };
  }, [amAnswerer, outcome, lookedAt, look, state.t]);

  const asked = state.phase === 'asked';
  const helping = asked && !amAnswerer;
  const status = outcome ? eventLine(state)
    : state.phase === 'over' ? ''
      : amAnswerer ? (asked ? `Asked. Over to ${other.name}.` : 'Your question. Take your time.')
        : asked ? `${other.name} would like a hand.` : `It's ${other.name}'s to answer. They can ask you for a hand.`;
  const nextButton = <Button size="lg" block onClick={() => { setNote(''); play.next(); }}>Next</Button>;

  const hand = (t: 'half' | 'swap' | 'back'): void => {
    void play.move({ t, ...(note.trim() ? { note } : {}) }).then((ok) => {
      if (!ok) return;
      setNote('');
      if (t === 'half') sfx.play('splash');
      else partySfx.pop();
    });
  };
  const mine = state.tools[mySeat];
  let footer = null;
  if (outcome) footer = nextButton;
  else if (state.phase === 'question' && amAnswerer) {
    footer = (
      <LockBar ready={play.pick !== null && bank.status === 'ready'} busy={play.busy || bank.status === 'loading'} onLock={() => { partySfx.seal(); void play.lock(); }}
        {...(state.asked ? {} : { secondary: { label: `Ask ${other.name} for a hand`, onPress: () => void play.move({ t: 'ask' }) } })} />
    );
  } else if (helping) {
    footer = (
      <div className="flex w-full flex-col gap-2">
        <div className="flex gap-2">
          {mine.half ? <Button block variant="secondary" loading={play.busy} onClick={() => hand('half')}>Half and half</Button> : null}
          {mine.swap ? <Button block variant="secondary" loading={play.busy} onClick={() => hand('swap')}>Swap seats</Button> : null}
        </div>
        <Button size="lg" block loading={play.busy} onClick={() => hand('back')}>You've got this</Button>
      </div>
    );
  }

  const picks = outcome ? [{ who: people[outcome.by], me: outcome.by === mySeat, pick: outcome.pick }] : [];
  const lastHidden = outcome?.void === true;
  const eyeOn = !amAnswerer && !asked && eye !== null ? { opt: eye, name: other.name } : null;
  const body = (
    <div data-climb-step={state.step} data-climb-t={state.t} data-climb-ropes={state.ropes} data-climb-view={outcome ? 'outcome' : asked ? 'asked' : amAnswerer ? 'answer' : 'watch'}
      className="flex w-full items-start gap-3">
      <Cliff state={state} people={people} className="tt-cliff" />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="tt-cliff-line rounded-card bg-surface-2 px-3 py-2 text-sm font-bold text-ink">{cliffText(state)}</div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="font-display text-lg font-semibold text-ink">Step {outcome?.ok || state.phase === 'over' ? Math.max(state.best, 1) : state.step} <span className="text-sm text-ink-2">of {state.cfg.steps}</span></span>
          <Ropes left={state.ropes} of={state.cfg.ropes} />
        </div>
        {status && !banner ? <p role="status" data-climb-status="" className="text-base font-bold leading-snug text-ink">{status}</p> : null}
        {play.message ? <p role="alert" className="rounded-control bg-warn-soft px-3 py-2 text-sm font-semibold text-ink">{play.message}</p> : null}
        {outcome ? (
          lastHidden ? null : (
            <>
              <QuestionCard compact step={outcome.item}><OptionList step={outcome.item} reveal={{ fresh: true, picks }} /></QuestionCard>
              <PayoffPanel key={outcome.item.id} step={outcome.item} correct={outcome.ok}
                {...(outcome.by === mySeat ? {} : { headline: outcome.ok ? `${other.name} had it.` : `Not this time. ${wasLine(outcome.item)}` })} />
            </>
          )
        ) : state.phase === 'over' ? null : play.hiddenForMe ? (
          <p className="rounded-card bg-surface-2 p-4 text-base font-semibold text-ink-2">{play.myTurn ? 'That one washed out. Fresh question coming.' : `${other.name} has this one.`}</p>
        ) : (
          <>
            {state.note && state.phase === 'question' ? (
              <div className="flex items-end gap-2" data-climb-note="">
                <PartnerOtter who={people[state.note.from]} size={32} silent />
                <p className="min-w-0 rounded-card rounded-bl-sm bg-tone-soft px-3 py-2 text-base font-semibold leading-snug text-ink [overflow-wrap:anywhere]">{state.note.text}</p>
              </div>
            ) : null}
            <QuestionCard compact key={state.q.id} step={state.q}>
              <OptionList step={state.q} hidden={state.hidden} value={amAnswerer ? play.pick : null} eye={eyeOn}
                {...(amAnswerer ? { onChange: play.choose, disabled: asked || play.busy } : {})} />
            </QuestionCard>
            {helping ? <TextField label="A note, if you like" value={note} maxLength={NOTE_MAX} placeholder="a nudge, if you like" onChange={setNote} /> : null}
          </>
        )}
        {outcome && !play.myTurn ? nextButton : null}
        {state.phase === 'over' || outcome ? null : <Tools state={state} people={people} helper={helper} me={me.id} />}
      </div>
    </div>
  );
  return { body, footer, play, status };
}

export function ClimbResult({ state, finish, primary, secondary, short }: {
  state: ClimbState; finish: Finish; primary: { label: string; onPress: () => void }; secondary?: { label: string; onPress: () => void }; short?: boolean;
}) {
  const { best, cfg } = state;
  const answered = state.log.filter((row) => !row.void);
  const knew = answered.filter((row) => row.ok).length;
  const newBest = !short && finish.prevBest !== undefined && best > finish.prevBest && best >= 4;
  const { last } = state;
  return (
    <div data-result="climb" className="flex w-full flex-col gap-4">
      <SummaryCard
        title={state.end === 'summit' ? (short ? 'The top. Every step of it.' : 'The lighthouse. All twelve.') : best ? `You reached step ${best} of ${cfg.steps}.` : 'The first step held out this time.'}
        lines={[
          ...(answered.length ? [`${answered.length} ${answered.length === 1 ? 'question' : 'questions'} between you${knew ? `, ${knew} of them known` : ''}.`] : []),
          ...(newBest ? ['New best height.'] : []),
        ]}
        {...(finish.receipt ? { rewards: { shells: finish.receipt.shells, pearls: finish.receipt.pearls } } : {})}
        primary={primary} {...(secondary ? { secondary } : {})}
      >
        <Meter value={best} of={cfg.steps} label="steps cleared" stars={starsFor(cfg, best)} />
      </SummaryCard>
      {last && !last.void ? <PayoffPanel step={last.item} correct={null} sound={false} headline={`${last.item.q}`} extra={wasLine(last.item)} /> : null}
    </div>
  );
}
