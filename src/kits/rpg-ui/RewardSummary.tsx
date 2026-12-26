import { useEffect, useState, type CSSProperties, type JSX } from 'react';
import { celebrate, sfx } from '@/core/fx';
import { RewardChips } from '@/core/rewards';
import { Button, Currency, cx } from '@/core/ui';
import { HeroPortrait, MaterialIcon } from '@/kits/rpg-art';
import type { Unlock } from '@/kits/rpg-engine';
import { Tag } from './chips';
import { useRpgUi } from './context';
import { COPY, say, sayTitle } from './copy';
import { cleanName } from './fmt';
import { Keep, RopeEnd, SparkGlyph } from './glyphs';
import { ItemRow } from './ItemCard';
import { useMotionMode, useTimeline, type Beat } from './motion';
import { pct, whole } from './num';
import { isRewardView, rewardCount, rewardHeading, toRewardView } from './reward-view';
import { rpgHaptics, rpgSfx } from './sfx';
import { SkipButton } from './Skip';
import type { RewardHeroView, RewardReceiptLike, RewardSummaryProps } from './types';

const UNLOCK: Record<Unlock['kind'], string> = {
  skill: say(COPY.unlockSkill), path: say(COPY.unlockPath), trait: say(COPY.unlockTrait), knack: say(COPY.unlockKnack), capstone: say(COPY.unlockCapstone),
};
const LEVEL_AT = 700;
const ROWS_AT = 900;
const ROW_STEP = 120;
const COUNT_MS = 600;

type FullReceipt = Parameters<typeof RewardChips>[0]['receipt'];
const isFull = (r: RewardReceiptLike): r is FullReceipt => 'grantId' in r && typeof r.grantId === 'string';
const paid = (r?: RewardReceiptLike): r is RewardReceiptLike => r !== undefined && !r.duplicate && (r.shells > 0 || r.pearls > 0 || r.bondXp > 0 || Boolean(r.resting));

function CountUp({ to, run }: { to: number; run: boolean }): JSX.Element {
  const [n, setN] = useState(run ? 0 : to);
  useEffect(() => {
    if (!run) {
      setN(to);
      return undefined;
    }
    const started = performance.now();
    const timer = setInterval(() => {
      const f = Math.min(1, (performance.now() - started) / COUNT_MS);
      setN(Math.round(to * f));
      if (f === 1) clearInterval(timer);
    }, 30);
    return () => clearInterval(timer);
  }, [to, run]);
  return <>{say(COPY.xpForPair, { xp: n })}</>;
}

/** Row i of column c, popping in alternating columns. */
const orderOf = (c: number, i: number, columns: number): number => i * columns + c;

function Column({ hero, c, columns, two, t, lively }: { hero: RewardHeroView; c: number; columns: number; two: boolean; t: number; lively: boolean }): JSX.Element {
  const name = cleanName(hero.name) || say(COPY.tender);
  const known = name !== say(COPY.tender); // "in Tender's Kitbag" would name nobody
  const rows = [
    ...hero.items.map((x) => <ItemRow key={x.item.uid} item={x.item} name={x.name} art={x.art} tight />),
    ...hero.mats.map((m) => (
      <span key={m.id} className="flex min-h-10 items-center gap-2 text-sm leading-tight font-semibold"><Keep><MaterialIcon id={m.id} size={28} /></Keep><span className="min-w-0 wrap-anywhere">{sayTitle(COPY.matCount, { n: m.n, name: m.name })}</span></span>
    )),
    ...(hero.wrapped ? [<span key="wrapped" className="flex min-h-10 items-center gap-2 text-sm font-semibold"><Parcel />{say(COPY.wrapped)}</span>] : []),
  ];
  return (
    <div className="min-w-[min(100%,10.3125rem)] flex-[1_1_10.3125rem] rounded-card bg-surface p-3 shadow-card" data-testid="reward-column">
      <div className="mb-1.5 flex items-center gap-2">
        {hero.look && <Keep><HeroPortrait look={hero.look} size={32} expression="grin" title={name} /></Keep>}
        <span className="min-w-0 font-display leading-tight font-semibold wrap-break-word">{name}</span>
      </div>
      {((two && (hero.me || known)) || hero.heldByFray) && (
        <div className="mb-1.5 flex flex-wrap gap-1">
          {two && hero.me && <Tag tone="me">{say(COPY.you)}</Tag>}
          {two && !hero.me && known && <Tag tone="partner" wrap>{say(COPY.inKitbag, { name: hero.name })}</Tag>}
          {hero.heldByFray && <Tag><RopeEnd size={14} />{say(COPY.heldByFray)}</Tag>}
        </div>
      )}
      {rows.length === 0 ? <p className="text-sm leading-snug text-ink-2">{say(COPY.nothingLoose)}</p> : (
        <ul className="flex flex-col gap-1">
          {rows.map((row, i) => {
            const shown = t >= ROWS_AT + orderOf(c, i, columns) * ROW_STEP;
            return <li key={row.key} className={cx(shown && lively && 'rpgu-a-pop')} style={shown ? undefined : { visibility: 'hidden' }}>{row}</li>;
          })}
        </ul>
      )}
    </div>
  );
}
function Parcel(): JSX.Element {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{ flex: 'none' }}>
      <path d="M4 9.5c6-1 14-1 20 0V23c-6 1.2-14 1.2-20 0z" fill="var(--oh-shell-soft)" stroke="var(--oh-line-strong)" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M14 9v15M4 15.5h20M14 9c-2-6-8-4-6-1 1 1.5 4 1 6 1zM14 9c2-6 8-4 6-1-1 1.5-4 1-6 1z" fill="none" stroke="var(--oh-accent)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function Chips({ receipt }: { receipt: RewardReceiptLike }): JSX.Element {
  return (
    <div className="flex flex-col items-center gap-1.5 text-center" data-testid="platform-chips">
      {isFull(receipt) ? <RewardChips receipt={receipt} anchor="inline" /> : (
        <span className="flex flex-wrap justify-center gap-2">
          {receipt.shells > 0 && <Currency kind="shells" amount={receipt.shells} signed pill />}
          {receipt.pearls > 0 && <Currency kind="pearls" amount={receipt.pearls} signed pill />}
          {receipt.bondXp > 0 && <span className="rpgu-tag" data-tone="both" style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}>{say(COPY.bond, { n: receipt.bondXp })}</span>}
        </span>
      )}
      {receipt.resting && <p className="text-sm leading-snug text-ink-2">{say(COPY.jarResting)}</p>}
    </div>
  );
}

export function RewardSummary(p: RewardSummaryProps): JSX.Element {
  const { bundle, item, receipt, forBoth, onDone, title, instant = false, doneLabel } = p;
  const ui = useRpgUi();
  const quiet = p.quiet ?? ui.quiet;
  const mode = useMotionMode();
  const base = isRewardView(bundle) ? bundle : toRewardView(bundle, { party: ui.party, names: ui.names, item, together: forBoth, level: p.level, unlocks: p.unlocks });
  const together = Boolean(base.together || forBoth);
  const level = p.level ?? base.level;
  const unlocks = p.unlocks ?? base.unlocks ?? [];
  const heroes = [...base.heroes].sort((a, b) => Number(b.me) - Number(a.me));
  const xp = whole(base.xp);
  const count = rewardCount(base);
  const leveled = level !== undefined && level.to > level.from;
  const chips = paid(receipt);
  const nothing = xp === 0 && count === 0 && !chips && !base.shared?.length && !unlocks.length;

  const lively = mode === 'normal' && !instant;
  const deepest = Math.max(0, ...heroes.map((h, c) => {
    const n = h.items.length + h.mats.length + Number(Boolean(h.wrapped));
    return n === 0 ? 0 : orderOf(c, n - 1, heroes.length) + 1;
  }));
  const chipsAt = ROWS_AT + deepest * ROW_STEP + 200;
  const levelUp = (): void => {
    if (!leveled) return;
    if (!quiet) rpgSfx.levelUp();
    if (!quiet) rpgHaptics.levelUp();
    if (lively) celebrate('stars');
  };
  const beats: Beat[] = [];
  if (!instant && !lively) beats.push({ at: 0, run: levelUp });
  if (lively) {
    if (leveled) beats.push({ at: LEVEL_AT, run: levelUp });
    heroes.forEach((h, c) => {
      const n = h.items.length + h.mats.length + Number(Boolean(h.wrapped));
      for (let i = 0; i < n; i++) beats.push({ at: ROWS_AT + orderOf(c, i, heroes.length) * ROW_STEP, run: () => { if (!quiet) sfx.play('pop'); } });
    });
    beats.sort((a, b) => a.at - b.at);
    if (chips) beats.push({ at: chipsAt });
  }
  // Armed once per mount: finds that arrive late from the cache simply appear.
  const line = useTimeline({ armKey: 'rewards', beats, end: lively ? chipsAt + 100 : 200, instant: instant || mode === 'quick' });
  const t = lively ? line.t : Infinity;
  const showLevel = level !== undefined && level.toNext > 0;

  return (
    <div className={cx('relative flex flex-col gap-4', mode === 'calm' && line.playing && 'rpgu-fade')} onClick={line.playing ? line.skip : undefined}>
      <h2 className="text-center font-display text-2xl leading-tight font-semibold wrap-anywhere">{title ?? rewardHeading(base)}</h2>
      {nothing ? <p className="text-center leading-snug text-ink-2">{say(COPY.quietOne)}</p> : xp > 0 && (
        <p className="flex flex-wrap items-center justify-center gap-2 text-lg font-bold">
          <span className="nums" data-testid="xp"><CountUp to={xp} run={lively && line.playing} /></span>{together && <Tag tone="both">{say(COPY.togetherBonus)}</Tag>}
        </p>
      )}
      {level && (showLevel || leveled) && (
        <div className="flex flex-col gap-1.5">
          <span className="flex items-center justify-center gap-1.5 font-display font-semibold">{leveled && <SparkGlyph size={16} className="text-shell" />}{say(COPY.levelWord, { n: level.to })}</span>
          {showLevel && (
            <span role="img" aria-label={say(COPY.xpToNext, { into: level.into, next: level.toNext })} className="rpgu-track block w-full" data-size="md" style={{ flex: 'none' }}>
              <span
                className={cx('rpgu-fill bg-adventure', lively && line.playing && 'rpgu-a-fill')}
                style={{ '--from': `${leveled ? 0 : Math.min(100, pct(Math.max(0, level.into - xp), level.toNext))}%`, 'width': `${Math.min(100, pct(level.into, level.toNext))}%` } as CSSProperties}
              >
                {leveled && lively && t >= LEVEL_AT && <span className="rpgu-glow rpgu-a-glow" />}
              </span>
            </span>
          )}
        </div>
      )}
      {unlocks.length > 0 && <ul className="flex flex-wrap justify-center gap-2">{unlocks.map((u) => <li key={`${u.level}-${u.kind}-${u.n ?? 0}`} className="rpgu-tag" data-tone="shell"><SparkGlyph size={12} />{UNLOCK[u.kind]}</li>)}</ul>}
      {base.shared && base.shared.length > 0 && (
        <div className="flex flex-col gap-1 rounded-card bg-pearl-soft p-3">
          <span className="text-sm font-bold text-ink-2">{say(COPY.forThePair)}</span>
          {base.shared.map((s) => <span key={s.label} className="flex min-h-8 items-center gap-2 font-semibold">{s.icon}{s.label}</span>)}
        </div>
      )}
      <div className="flex flex-wrap items-stretch gap-2.5">
        {heroes.map((h, c) => <Column key={h.memberId || c} hero={h} c={c} columns={heroes.length} two={heroes.length > 1} t={t} lively={lively} />)}
      </div>
      {chips && <div className={cx(lively && t >= chipsAt && 'rpgu-a-pop')} style={t >= chipsAt ? undefined : { visibility: 'hidden' }}><Chips receipt={receipt} /></div>}
      <div className="relative">
        <Button block size="lg" onClick={(e) => { e.stopPropagation(); onDone(); }}>{doneLabel ?? say(COPY.onward)}</Button>
      </div>
      {lively && line.playing && <SkipButton onSkip={line.skip} className="top-0 bottom-auto" />}
    </div>
  );
}
