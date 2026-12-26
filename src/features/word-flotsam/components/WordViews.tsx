// Words on result pages: the whole ones, the ones that got away, the rare ones and the ones still in question.
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { motion, useInView } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useMe, useMembers, usePartner } from '@/core/sdk';
import { Badge, Button, Card, cx, formatClock, OtterAvatar, Section } from '@/core/ui';
import { TRACE_SCORE, useFinds, useLexicon, type Dictionary } from '@/kits/word-kit';
import { LetterTile, VouchInbox } from '@/kits/word-play-kit';
import { FIRST_MISSED, ID } from '../config';
import { fill, GOT_AWAY, GOT_AWAY_BOTH, pickLine, VERDICT } from '../data/copy';
import { sortWords, type CatchRow } from '../logic/score';
import { CatchFlag } from './art';

const STEP_MS = 130;

/** Seven tiles in a row. `gather` lets them come together one by one with a rising tone, once they are on screen. */
export function BigWord({ word, gather = false, className }: { word: string; gather?: boolean; className?: string }) {
  const still = useReducedMotion();
  const run = gather && !still;
  const [shown, setShown] = useState(run ? 0 : 99);
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, amount: 0.6 });
  useEffect(() => {
    if (!run || !seen) return;
    let step = 0;
    const timer = setInterval(() => {
      step++;
      sfx.tone(260 * 2 ** (step / 7), 0.07, { volume: 0.25 });
      setShown(step);
      if (step >= word.length) clearInterval(timer);
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [run, seen, word]);
  return (
    <div ref={box} className={cx('mx-auto grid w-full max-w-xs grid-cols-7 gap-1', className)} role="img" aria-label={word} data-word={word}>
      {[...word].map((ch, i) => (
        <motion.span key={i} className="block" initial={false} animate={i < shown ? { opacity: 1, y: 0, rotate: 0 } : { opacity: 0.25, y: 14, rotate: i % 2 ? 14 : -12 }} transition={{ duration: 0.2 }}>
          <LetterTile letter={i < shown ? ch : ''} size="fill" index={i} />
        </motion.span>
      ))}
    </div>
  );
}

/** Both, one, or neither of us saw it whole. */
export function CatchCard({ rows, name, seed }: { rows: readonly CatchRow[]; name: string; seed: string }) {
  const me = useMe();
  const partner = usePartner();
  const shared = rows.some((r) => r.mine) && rows.some((r) => r.theirs);
  const nobody = !rows.some((r) => r.mine || r.theirs);
  const lead = nobody ? rows.find((r) => r.word === name) ?? rows[0] : rows[0];
  if (!lead || !partner) return null;
  const at = (ms: number | null): string => (ms === null ? '' : ` at ${formatClock(ms)}`);
  const who = (r: CatchRow): string =>
    r.mine && r.theirs ? `Both of you. You${at(r.mineAt)}, ${partner.name}${at(r.theirsAt)}.` : r.mine ? `You${at(r.mineAt)}.` : r.theirs ? `${partner.name}${at(r.theirsAt)}.` : 'Still out there.';
  const others = rows.filter((r) => r !== lead);
  const word = lead.word.toUpperCase();
  return (
    <Card tone={shared ? 'accent' : undefined} data-testid="catch-card" data-caught={shared ? 'both' : nobody ? 'none' : rows.some((r) => r.mine) ? 'me' : 'partner'}>
      <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-bold"><CatchFlag filled={!nobody} size={20} /> The catch</h2>
      {shared ? (
        <div className="flex items-end justify-center gap-1">
          <OtterAvatar look={me.otter} size={52} mood="love" />
          <BigWord word={lead.word} className="mb-3" />
          <OtterAvatar look={partner.otter} size={52} mood="love" />
        </div>
      ) : <BigWord word={lead.word} gather={nobody} />}
      <p className="mt-3 text-center font-bold">{nobody ? GOT_AWAY_BOTH : who(lead)}</p>
      <p className="mt-1 text-center text-ink-2 text-balance">
        {shared ? pickLine(VERDICT.sharedCatch, `catch.${seed}`, { word }) : nobody ? pickLine(VERDICT.missedCatch, `catch.${seed}`, { word }) : null}
      </p>
      {others.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 border-t border-line pt-3">
          {others.map((r) => <li key={r.word} className="flex flex-wrap items-baseline justify-between gap-x-3"><b>{r.word.toUpperCase()}</b><span className="text-sm text-ink-2">{who(r)}</span></li>)}
        </ul>
      )}
    </Card>
  );
}

/** After a Solo rack or a banked one: the whole word nobody lifted. */
export function MissedCatch({ word, seed }: { word: string; seed: string }) {
  return (
    <div className="text-center" data-testid="missed-catch">
      <BigWord word={word} gather />
      <p className="mt-3 font-display text-lg font-bold">{fill(GOT_AWAY[seed.length % GOT_AWAY.length], { word: word.toUpperCase() })}</p>
    </div>
  );
}

function Pile({ words, points = true }: { words: readonly string[]; points?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {words.map((w) => (
        <li key={w} className="inline-flex min-h-8 items-center gap-1.5 rounded-pill border-2 border-line bg-surface px-3 font-bold">
          {w}{points && <span className="nums text-sm font-normal text-ink-2">{TRACE_SCORE(w.length)}</span>}
        </li>
      ))}
    </ul>
  );
}

export function GotAway({ common, rest, first = FIRST_MISSED }: { common: readonly string[]; rest: readonly string[]; first?: number }) {
  const [all, setAll] = useState(false);
  const [deep, setDeep] = useState(false);
  return (
    <Section title="The ones that got away" description={common.length > 0 ? undefined : 'Not one everyday word was left on the sand. Extraordinary.'}>
      <div className="flex flex-col items-start gap-2" data-testid="got-away">
        <Pile words={all ? common : common.slice(0, first)} />
        {!all && common.length > first && <Button size="sm" variant="ghost" onClick={() => setAll(true)}>Show all {common.length}</Button>}
        {rest.length > 0 && (
          <Button size="sm" variant="ghost" aria-expanded={deep} iconRight={<ChevronDown size={18} className={deep ? 'rotate-180' : ''} />} onClick={() => setDeep((d) => !d)}>
            Small fry and deep water ({rest.length})
          </Button>
        )}
        {deep && <Pile words={rest} points={false} />}
      </div>
    </Section>
  );
}

export function DeepFinds({ dict, mine, theirs = [] }: { dict: Dictionary; mine: readonly string[]; theirs?: readonly string[] }) {
  const me = useMe();
  const partner = usePartner();
  const members = useMembers();
  const finds = useFinds();
  const deep = sortWords(new Set([...mine, ...theirs].filter((w) => dict.isDeepFind(w))));
  if (deep.length === 0) return null;
  return (
    <Section title="Deep finds" description="Rare ones. The otters tuck them into the pocket.">
      <ul className="flex flex-col gap-1.5" data-testid="deep-finds">
        {deep.map((w) => {
          const names = [mine.includes(w) && 'you', theirs.includes(w) && partner?.name].filter(Boolean).join(' and ');
          const first = finds.find((f) => f.word === w && f.foundIn === ID && members.some((m) => m.id === f.foundBy) && (f.foundBy === me.id ? mine : theirs).includes(w));
          return <li key={w} className="flex flex-wrap items-center gap-x-2"><b>{w}</b><span className="text-sm text-ink-2">{names}</span>{first && <Badge tone="accent">First on the Raft</Badge>}</li>;
        })}
      </ul>
    </Section>
  );
}

const ASK_STATE = { asked: 'Waiting', vouched: 'Vouched', declined: 'Not this time' } as const;
/** Words I asked my partner to vouch for while this round ran, and whatever waits for my own say. */
export function AskedWords({ from, to }: { from: number; to: number }) {
  const me = useMe();
  const { entries } = useLexicon();
  const asked = entries.filter((e) => e.askedBy === me.id && e.askedIn === ID && e.askedAt >= from && e.askedAt <= to + 5000);
  return (
    <>
      {asked.length > 0 && (
        <Section title="Words you asked for">
          <Card padded="sm">
            <ul className="flex flex-col gap-2">
              {asked.map((e) => (
                <li key={e.word} className="flex flex-wrap items-center justify-between gap-2">
                  <b>{e.word}</b>
                  <span className="flex items-center gap-2 text-sm text-ink-2">{e.status === 'vouched' && `Worth ${TRACE_SCORE(e.word.length)} next time.`}<Badge tone={e.status === 'vouched' ? 'good' : 'neutral'}>{ASK_STATE[e.status]}</Badge></span>
                </li>
              ))}
            </ul>
          </Card>
        </Section>
      )}
      <VouchInbox />
    </>
  );
}

/** A score that counts up to its value. */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(still ? value : 0);
  useEffect(() => {
    if (still || value === 0) {
      setShown(value);
      return;
    }
    let step = 0;
    const timer = setInterval(() => {
      step++;
      setShown(Math.round((value * step) / 12));
      sfx.play('coin', { volume: 0.15 });
      if (step >= 12) clearInterval(timer);
    }, 70);
    return () => clearInterval(timer);
  }, [value, still]);
  return <span className={className} role="img" aria-label={String(value)}>{shown}</span>;
}
