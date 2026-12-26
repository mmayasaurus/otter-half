import { useEffect, useRef, useState, type JSX } from 'react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useConnection } from '@/core/sdk';
import { Badge, Button, Card, cx } from '@/core/ui';
import { HeroPortrait } from '@/kits/rpg-art';
import { hash32, type Id } from '@/kits/rpg-engine';
import { rpg, RpgError, rpgLinks, rpgMoments, sealCtx, useSealedPair } from '@/kits/rpg-save';
import { SealedPairPanel, sealStateOf } from '@/kits/rpg-ui';
import { KNACK_OUTCOME, KNACKS, say } from '../../content/copy';
import { knackOf } from '../../core';
import type { KnackLevel } from '../../growth';
import { knackState, offerFor, settleKnack, type Settled } from '../../pair';
import { onRadioKeys, tabStop, Tick } from '../../parts/Tiles';
import { attempt, useIndex } from '../../saveReads';
import { goWithMine, knackTag, openKnack } from '../../settle';
import type { TabProps } from './types';

type How = Settled['how'] | 'split';

/** How a finished split went, as far as this phone can tell without having settled it itself. */
function howOf(a: Id | undefined, b: Id | undefined, mineToo: How | undefined): How | undefined {
  if (mineToo) return mineToo;
  if (a === undefined || b === undefined) return undefined;
  return a === b ? 'in-sync' : 'split';
}

function KnackCard({ id, tone, note, grown }: { id: Id; tone?: 'plain' | 'dim'; note?: string; grown?: boolean }): JSX.Element {
  const reduced = useReducedMotion();
  const k = knackOf(useIndex(), id);
  return (
    <motion.div
      initial={grown && !reduced ? { scale: 0.92, opacity: 0.4 } : false} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}
      className={cx('rounded-card border-2 p-3.5', tone === 'dim' ? 'border-dashed border-line-strong bg-transparent text-ink-2' : 'border-line bg-surface shadow-card')} data-knack={id}
    >
      <p className="font-display text-lg leading-tight font-semibold">{k?.name ?? id}</p>
      <p className="mt-1 text-sm leading-snug">{k?.desc}</p>
      {note && <p className="mt-2"><Badge tone="pearl">{note}</Badge></p>}
    </motion.div>
  );
}

function CoinShell(): JSX.Element {
  const reduced = useReducedMotion();
  return (
    <motion.svg
      aria-hidden viewBox="0 0 40 40" className="mx-auto size-12" initial={reduced ? { opacity: 0 } : { y: -46, rotateY: 0 }}
      animate={reduced ? { opacity: 1 } : { y: [0, -54, 0, -8, 0], rotateY: [0, 720, 1440, 1440, 1440] }} transition={{ duration: reduced ? 0.2 : 1.1, ease: 'easeInOut' }}
    >
      <path d="M20 35 5 17C5 9 12 5 20 5s15 4 15 12Z" fill="var(--oh-shell-soft)" stroke="var(--oh-shell)" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M20 35V6M20 35 11 8M20 35 29 8" stroke="var(--oh-shell)" strokeWidth="1.8" strokeLinecap="round" />
    </motion.svg>
  );
}

function Tier({ level, ...p }: TabProps & { level: KnackLevel }): JSX.Element {
  const { w, mine, seen, markSeen } = p;
  const { c, camp, party, me, partner, partnerName, myHero, theirHero } = w;
  const tier = (level / 8) as 1 | 2 | 3;
  const online = useConnection().online;
  const pair = useSealedPair<{ knackId: Id }>(sealCtx('knack', level));
  const [busy, setBusy] = useState(false);
  const [settledHow, setSettledHow] = useState<Settled['how']>();
  const working = useRef(false);

  const filled = camp?.knacks ?? [];
  const chosen = filled[tier - 1];
  const hasPair = myHero !== undefined && theirHero !== undefined && partner !== null;
  const shown = seen.knacks.includes(level);
  const state = knackState({ level: party.level, tier, hasPair, filled, seal: { status: pair.status }, revealed: shown });
  const myPick = pair.mine?.payload?.knackId;
  const theirPick = pair.bothLocked ? pair.theirs?.knackId : undefined;
  const seatA = camp?.seats.a;
  const [pickA, pickB] = seatA === me.id ? [myPick, theirPick] : [theirPick, myPick];

  // both are in and nothing is written: whoever looks first settles it, and doing it twice changes nothing
  const settleNow = state === 'reveal' && chosen === undefined && online && camp !== null && pickA !== undefined && pickB !== undefined;
  useEffect(() => {
    if (!settleNow || working.current || !camp || !pickA || !pickB) return;
    working.current = true;
    // known before anything is written, so the line under the card never changes its story
    if (camp.seats.b) setSettledHow(settleKnack({ a: pickA, b: pickB, seatA: camp.seats.a, seatB: camp.seats.b, sway: camp.swayHeldBy, seed: camp.seed, tier }).how);
    openKnack({ rpg, moments: rpgMoments, index: c }, camp, level, { a: pickA, b: pickB })
      .then((r) => { if (r === 'elsewhere') setSettledHow(undefined); })
      .catch((err: unknown) => { if (!(err instanceof RpgError && err.reason === 'offline')) console.warn('[rpg-hero] the envelopes wait', err); })
      .finally(() => { working.current = false; });
    // the campaign document is a new object after every write; the picks say when there is something to do
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c, level, pickA, pickB, settleNow, tier]);

  const how = howOf(myPick, theirPick, settledHow);
  const told = useRef(shown);
  useEffect(() => {
    if (chosen === undefined || told.current || !shown || !how) return;
    told.current = true;
    if (how === 'in-sync') celebrate('pearls');
    else sfx.play(how === 'coin' ? 'coin' : 'success');
    haptics.medium();
  }, [chosen, how, shown]);

  const head = (
    <h3 className="mb-2 flex flex-wrap items-center gap-2 font-display text-lg font-semibold">{say(KNACKS.tierName, { n: tier })}<Badge variant="outline">{say(KNACKS.ahead, { n: level })}</Badge></h3>
  );
  const shell = (children: JSX.Element): JSX.Element => <section data-tier={tier} data-state={state}>{head}{children}</section>;
  if (state === 'no-pair' || !myHero || !theirHero || !camp || !partner) {
    return shell(chosen ? <KnackCard id={chosen} note={say(KNACKS.bothHave)} /> : (
      <Card variant="outline"><p className="font-bold">{say(KNACKS.noPair)}</p>{tier === 1 && <p className="mt-1 text-sm text-ink-2">{say(KNACKS.noPairBody)}</p>}</Card>
    ));
  }
  const offer = offerFor(c, { id: me.id, calling: myHero.calling }, { id: partner.id, calling: theirHero.calling }, tier, camp.seed);

  const swayName = camp.swayHeldBy === me.id ? myHero.name : camp.swayHeldBy === partner.id ? theirHero.name : null;
  const alone = pair.status === 'mine-sealed' || pair.status === 'theirs-sealed';
  const outcome = (): string | undefined => {
    if (chosen && alone && !pair.bothLocked) return pair.status === 'mine-sealed' ? say(KNACKS.iPicked, { partner: partnerName }) : say(KNACKS.theyPicked, { hero: theirHero.name });
    if (!how) return undefined;
    // who holds Sway now belongs to the latest split only
    if (how === 'split' && filled.length !== tier) return undefined;
    if (how === 'split') return say(KNACKS.split, { hero: swayName ?? theirHero.name });
    return say(KNACK_OUTCOME[how][hash32(`${camp.seed}|${level}`) % 4]!, { hero: swayName ?? theirHero.name });
  };

  if (state === 'chosen' && chosen) {
    return shell(
      <div className="flex flex-col gap-2">
        {shown && how === 'coin' && settledHow && <CoinShell />}
        <KnackCard id={chosen} note={say(KNACKS.bothHave)} grown={shown && settledHow !== undefined} />
        {outcome() && <p className="text-sm text-ink-2" aria-live="polite" data-testid="outcome">{outcome()}</p>}
      </div>,
    );
  }
  if (state === 'ahead' || state === 'queued') {
    return shell(
      <div className="flex flex-col gap-2">
        {state === 'queued' && <p className="text-sm font-bold">{say(KNACKS.queued)}</p>}
        {offer.map((id) => <KnackCard key={id} id={id} tone="dim" />)}
      </div>,
    );
  }
  // on the other half's sheet only the shared facts are shown; choosing happens on mine
  if (!mine) return shell(<div className="flex flex-col gap-2">{offer.map((id) => <KnackCard key={id} id={id} />)}</div>);

  const seal = async (): Promise<void> => {
    if (!myPick || busy) return;
    const first = !pair.theirsLocked;
    setBusy(true);
    const ok = await attempt(() => pair.lock({ knackId: myPick }));
    setBusy(false);
    if (ok && first) void rpgMoments.waiting('together', knackTag(level), rpgLinks.hero(undefined, 'knacks')).catch(() => undefined);
  };
  const alongside = pair.status === 'mine-sealed' && !party.waitsForPartner;
  const picked = pair.mine?.locked;
  return shell(
    <div className="flex flex-col gap-3">
      {!picked && state !== 'reveal' && (
        <>
          <p className="text-sm text-ink-2">{say(KNACKS.open)} {say(KNACKS.choose)}</p>
          <div role="radiogroup" aria-label={say(KNACKS.tierName, { n: tier })} onKeyDown={onRadioKeys} className="flex flex-col gap-2.5">
            {offer.map((id, i) => {
              const on = myPick === id;
              const k = knackOf(c, id);
              return (
                <button
                  key={id} type="button" role="radio" aria-checked={on} tabIndex={tabStop(on, !myPick, i)} data-offer={id}
                  onClick={() => { pair.draft({ knackId: id }); sfx.play('pop', { volume: 0.5 }); }}
                  className={cx('relative rounded-card border-2 p-3.5 text-left shadow-card transition-[border-color,background-color,scale] active:scale-[.985]', on ? 'border-primary bg-primary-soft' : 'border-line bg-surface')}
                >
                  <span className="block pr-6 font-display text-lg leading-tight font-semibold">{k?.name ?? id}</span>
                  <span className="mt-1 block text-sm leading-snug">{k?.desc}</span>
                  {on && <Tick className="absolute top-3 right-3" />}
                </button>
              );
            })}
          </div>
        </>
      )}
      <SealedPairPanel
        what="pick" revealStyle="envelope" partnerName={partnerName} state={sealStateOf(pair)} revealKey={`knack-${level}`}
        mine={myPick ? <KnackCard id={myPick} /> : undefined} theirs={theirPick ? <KnackCard id={theirPick} /> : undefined}
        canSeal={myPick !== undefined && !busy} sealHint={say(KNACKS.choose)} onSeal={() => void seal()} onUnseal={() => void attempt(() => pair.unlock())}
        partnerActive={party.partnerHere} offline={!online} revealed={shown}
        onRevealed={() => { if (!seen.knacks.includes(level)) markSeen({ knacks: [...seen.knacks, level] }); }}
      />
      {state === 'reveal' && chosen === undefined && <p className="text-center text-sm text-ink-2" role="status">{say(online ? KNACKS.settling : KNACKS.waitingLine)}</p>}
      {alongside && (
        <Card variant="inset" padded="sm">
          <p className="text-sm">{say(KNACKS.goWithMineHint, { partner: partnerName })}</p>
          <Button className="mt-2" size="sm" variant="secondary" loading={busy} onClick={() => {
            if (!myPick) return;
            setBusy(true);
            void attempt(() => goWithMine({ rpg, moments: rpgMoments }, level, myPick, partner.id)).then((ok) => { if (ok) sfx.play('success'); }).finally(() => setBusy(false));
          }}>{say(KNACKS.goWithMine)}</Button>
        </Card>
      )}
    </div>,
  );
}

export function KnacksTab(p: TabProps): JSX.Element {
  const { camp, me, partner, partnerName, myHero, theirHero } = p.w;
  const sway = camp?.swayHeldBy;
  return (
    <div className="flex flex-col gap-6 *:mt-0">
      {sway && theirHero && (sway === me.id || sway === partner?.id) && (
        <div className="flex items-center gap-3 rounded-card bg-pearl-soft px-3.5 py-2.5" data-testid="sway">
          <HeroPortrait look={(sway === me.id ? myHero : theirHero)?.look ?? theirHero.look} size={36} />
          <p className="min-w-0 text-sm"><strong className="block">{sway === me.id ? say(KNACKS.swayMine) : say(KNACKS.swayTheirs, { partner: partnerName })}</strong>{say(KNACKS.swayInfo)}</p>
        </div>
      )}
      {([8, 16, 24] as const).map((level) => <Tier key={level} {...p} level={level} />)}
    </div>
  );
}
