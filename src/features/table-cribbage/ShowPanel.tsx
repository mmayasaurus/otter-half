// The show: both hands and the crib on one screen, every point a chip that lifts the cards behind it (spec 3.4).
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, OtterAvatar, cx } from '@/core/ui';
import type { Comfort, Seat, SeatInfo } from '@/kits/table-core-kit';
import { PlayingCard, cardName, cardShort, sortHand, type CardId } from '@/kits/table-cards-kit';
import { RaceTrack, TideMark } from '@/kits/table-shell-kit';
import { SeatMark } from './art';
import { SHOW, ZERO_LINES, fill, possessive } from './content';
import type { Show, ShowPart } from './rules';
import { comboKey, groupCombos, showScore, type Combo } from './score';

export interface Found {
  hand: string[];
  crib: string[];
}

export interface ShowPanelProps {
  show: Show;
  me: Seat;
  names: [string, string];
  target: number;
  marks: number[];
  /** What I spotted in Count it yourself. */
  found: Found | null;
  /** The score that ended the match, if it ended here. */
  winner: Seat | null;
  speed: Comfort['speed'];
  /** Little room: the scores stand in the heading and the track is left out, so all three sets fit. */
  tight: boolean;
  /** Both sides at the foot of the panel, when there is room for them. */
  seats: readonly SeatInfo[] | null;
  /** Rows come in one by one; false shows the whole count at once. */
  arrive: boolean;
  nextLabel: string;
  onNext(): void;
  say(line: string): void;
}

const ROW_MS = 500;
const KINDS: { who(dealer: Seat): Seat; kind: 'hand' | 'crib' }[] = [
  { who: (d) => (d === 0 ? 1 : 0), kind: 'hand' }, { who: (d) => d, kind: 'hand' }, { who: (d) => d, kind: 'crib' },
];

export const titleOf = (who: Seat, kind: 'hand' | 'crib', me: Seat, names: [string, string]): string =>
  who === me ? (kind === 'hand' ? SHOW.yourHand : SHOW.yourCrib) : fill(SHOW[kind], { N: possessive(names[who]) });

/** Points the scores had reached once `rows` sets were counted. */
export function scoresAfter(show: Show, rows: number, target: number): [number, number] {
  const out: [number, number] = [...show.before];
  for (const part of show.parts.slice(0, rows)) out[part.who] = Math.min(target, out[part.who] + part.pts);
  return out;
}

export function speakCombo(c: Combo): string {
  const sorted = sortHand(c.cards, 'rank');
  const names = sorted.map(cardName);
  // the caption has two lines: four cards or more go in by their short names
  const list = names.length > 3 ? sorted.map(cardShort).join(' ') : names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]!;
  const text = fill(SHOW.speak[c.kind], { list, n: c.pts });
  return text[0]!.toUpperCase() + text.slice(1);
}

export function ShowPanel(p: ShowPanelProps): ReactElement {
  const { show, me, names, target } = p;
  const reduced = useReducedMotion();
  const still = reduced || p.speed === 'off';
  const total = show.parts.length;
  const [rows, setRows] = useState(p.arrive && !still ? 0 : total);
  const [lit, setLit] = useState<{ row: number; chip: string; at: number } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // one row after another, each with its own little tune
  const pace = p.speed === 'off' ? 1 : 1 / p.speed;
  useEffect(() => {
    if (rows >= total) return;
    const timer = setTimeout(() => setRows((n) => n + 1), rows === 0 ? 60 : ROW_MS * pace);
    return () => clearTimeout(timer);
  }, [rows, total, pace]);
  const heard = useRef(p.arrive ? 0 : total);
  useEffect(() => {
    for (; heard.current < rows; heard.current++) greet(show.parts[heard.current]!, show, me);
  }, [rows, show, me]);

  // the panel says its totals once and takes the focus
  const summary = show.parts.map((x) => `${titleOf(x.who, x.kind, me, names)}, ${x.pts}.`).join(' ');
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  const scores = scoresAfter(show, rows, target);
  const found = p.found && countFound(show, me, p.found);
  const missedAny = found !== null && found.pts < show.max[me];
  const best = show.parts.some((x) => x.pts === 29);
  return (
    <section
      aria-labelledby="crib-show" data-testid="show-panel"
      className={cx('crib-in absolute inset-0 z-[60] flex flex-col rounded-card bg-surface shadow-card', best && 'ring-4 ring-pearl ring-inset')}
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-1.5 flex flex-col *:shrink-0">
        <div className="flex items-center justify-between gap-2">
          <h2 id="crib-show" ref={heading} tabIndex={-1} className="font-display text-lg leading-tight outline-none">
            {found ? foundLine(found.pts, show.max[me]) : best ? SHOW.best : SHOW.title}
            <span className="sr-only">{` ${summary}`}</span>
          </h2>
          <span className="nums flex shrink-0 items-center gap-1 text-sm font-semibold">
            {p.tight && <><SeatMark seat={0} />{scores[0]}<span className="sr-only">{` ${names[0]}`}</span><SeatMark seat={1} className="ml-1.5" />{scores[1]}<span className="sr-only">{` ${names[1]}`}</span></>}
            <span className="ml-1.5 text-ink-2">{fill(SHOW.deal, { n: show.dealNo })}</span>
          </span>
        </div>
        {missedAny && (
          <p className="flex items-center gap-1.5 text-sm text-ink-2"><span aria-hidden="true" className="inline-block h-4 w-7 rounded-pill border-2 border-dashed border-shell" />{SHOW.otter}</p>
        )}
        {!p.tight && <div className="flex justify-center"><RaceTrack target={target} scores={scores} previous={show.before} marks={p.marks} names={names} /></div>}
        <div className="flex flex-col divide-y divide-line">
          {KINDS.map(({ who, kind }, i) => {
            const part = show.parts[i];
            const title = titleOf(who(show.dealer), kind, me, names);
            if (!part) {
              return p.winner === null ? null : (
                <p key={i} className="flex items-center gap-2 py-2 text-sm text-ink-2">
                  <SeatMark seat={who(show.dealer)} /><b className="text-ink">{title}</b>
                  {p.winner === me ? SHOW.skippedMine : fill(SHOW.skipped, { N: names[p.winner] })}
                </p>
              );
            }
            return (
              <Block
                key={i} part={part} show={show} title={title} shown={i < rows} still={still}
                found={part.who === me && p.found ? p.found[part.kind] : null}
                lit={lit?.row === i ? lit : null}
                onChip={(chip, combos) => {
                  const at = lit?.row === i && lit.chip === chip ? (lit.at + 1) % combos.length : 0;
                  setLit({ row: i, chip, at });
                  haptics.tap();
                  sfx.play('tap', { pitch: 1 + at * 0.05 });
                  p.say(speakCombo(combos[at]!));
                }}
              />
            );
          })}
        </div>
        {p.seats && <Company seats={p.seats} gained={gained(show)} shown={rows >= total} />}
      </div>
      <div className="flex shrink-0 items-center gap-3 border-t border-line px-3 py-1.5">
        <p className="min-w-0 flex-1 text-sm leading-tight text-ink-2">
          {SHOW.pegging}
          <b className="nums flex items-center gap-1 text-ink">
            <SeatMark seat={0} />{show.pegged[0]}<span className="sr-only">{` ${names[0]}`}</span>
            <SeatMark seat={1} className="ml-2" />{show.pegged[1]}<span className="sr-only">{` ${names[1]}`}</span>
          </b>
        </p>
        <Button onClick={p.onNext}>{p.nextLabel}</Button>
      </div>
    </section>
  );
}

/** Everything a deal brought each side. */
export function gained(show: Show): [number, number] {
  const out: [number, number] = [...show.pegged];
  for (const part of show.parts) out[part.who] += part.pts;
  return out;
}

function Company({ seats, gained: got, shown }: { seats: readonly SeatInfo[]; gained: [number, number]; shown: boolean }): ReactElement {
  return (
    <div className="my-auto flex justify-around py-3" data-testid="company">
      {([0, 1] as const).map((seat) => {
        const mood = !shown ? 'calm' : got[seat] >= got[seat === 0 ? 1 : 0] ? 'happy' : 'calm';
        const who = seats[seat]!;
        return (
          <div key={seat} className="flex items-center gap-2">
            {who.who === 'tide' ? <TideMark size={52} /> : <OtterAvatar look={who.otter} size={56} mood={mood} />}
            <p className={cx('text-sm leading-tight text-ink-2', shown ? 'crib-pop' : 'invisible')}><b className="nums block font-display text-xl text-ink">{`+${got[seat]}`}</b>{SHOW.thisDeal}</p>
          </div>
        );
      })}
    </div>
  );
}

const foundLine = (n: number, of: number): string =>
  of === 0 ? SHOW.foundNone : n >= of ? fill(SHOW.foundAll, { k: of }) : fill(SHOW.found, { n, k: of });

/** What my claims were worth in this show. */
export function countFound(show: Show, me: Seat, found: Found): { pts: number } {
  let pts = 0;
  for (const part of show.parts) {
    if (part.who !== me) continue;
    for (const c of showScore(part.cards, show.cut, part.kind === 'crib').combos) if (found[part.kind].includes(comboKey(c))) pts += c.pts;
  }
  return { pts };
}

function greet(part: ShowPart, show: Show, me: Seat): void {
  const combos = showScore(part.cards, show.cut, part.kind === 'crib').combos.length;
  if (part.pts === 0) sfx.play('pop', { pitch: 0.6, volume: 0.6 });
  for (let i = 0; i < Math.min(8, combos); i++) sfx.play('tick', { delay: i * 0.05, pitch: 1 + i * 0.06 });
  if (part.pts >= 20 && part.who === me) haptics.success();
  if (part.pts >= 24) {
    sfx.play('win', { delay: 0.25 });
    if (part.pts === 29) {
      celebrate('confetti');
      if (part.who !== me) haptics.success();
    } else celebrate('stars');
  }
}

function Block({ part, show, title, shown, still, found, lit, onChip }: {
  part: ShowPart; show: Show; title: string; shown: boolean; still: boolean; found: string[] | null;
  lit: { chip: string; at: number } | null; onChip(key: string, combos: Combo[]): void;
}): ReactElement {
  const { cards, combos } = useMemo(
    () => ({ cards: sortHand(part.cards, 'rank'), combos: showScore(part.cards, show.cut, part.kind === 'crib').combos }), [part, show],
  );
  const pts = useCountUp(part.pts, shown && !still);
  const mine = combos.filter((c) => !found || found.includes(comboKey(c)));
  const missed = found ? combos.filter((c) => !found.includes(comboKey(c))) : [];
  const chips = [...groupCombos(mine).map((g) => ({ ...g, missed: false })), ...groupCombos(missed).map((g) => ({ ...g, key: `missed-${g.key}`, missed: true }))];
  const active = lit && chips.find((c) => c.key === lit.chip);
  const up = active ? active.combos[lit.at]!.cards : [];
  const joke = part.pts === 0 && part.kind === 'hand' ? ZERO_LINES[(show.dealNo + part.who) % ZERO_LINES.length] : null;

  const face = (c: CardId, i: number): ReactElement => (
    <span
      key={c} data-lifted={up.includes(c) || undefined}
      className={cx('transition-[transform,opacity] duration-150', !still && shown && part.pts >= 20 && 'crib-wave', !still && shown && part.pts === 0 && i < 4 && 'crib-away')}
      style={{
        transform: up.includes(c) ? 'translateY(-6px)' : undefined, opacity: up.length && !up.includes(c) ? 0.5 : 1, animationDelay: part.pts >= 20 ? `${i * 70}ms` : undefined,
        ['--crib-turn' as string]: i < 2 ? '-6deg' : '6deg',
      }}
    >
      <PlayingCard id={c} size="sm" glow={up.includes(c)} />
    </span>
  );
  return (
    <div className={cx('py-1', shown ? !still && 'crib-in' : 'invisible')} data-testid="show-block" data-points={shown ? part.pts : undefined}>
      <div className="flex items-end gap-1">
        <div className="flex gap-0.5 pt-1.5">{cards.map(face)}</div>
        <span aria-hidden="true" className="self-center text-lg font-bold text-ink-2">+</span>
        {face(show.cut, 4)}
        <div className="flex min-w-0 flex-1 flex-col items-end self-stretch pl-1 text-right">
          <span className="line-clamp-2 max-w-full text-sm leading-tight font-bold break-words"><SeatMark seat={part.who} className="mr-1 inline-block align-[-1px]" />{title}</span>
          <span className="nums mt-auto font-display text-3xl leading-none" data-testid="show-points">{pts}</span>
        </div>
      </div>
      {chips.length > 0 ? (
        <div className="mt-1 flex flex-wrap gap-x-1.5 gap-y-1">
          {chips.map((g) => {
            const on = active === g;
            const [single, many] = SHOW.chip[g.kind]!;
            const word = fill(g.combos.length === 1 ? single : many, { k: g.size });
            return (
              <button
                key={g.key} type="button" data-chip={g.key} aria-pressed={on} onClick={() => onChip(g.key, g.combos)}
                aria-label={`${g.combos.length === 1 ? word : `${g.combos.length} ${word}`}, ${g.pts}${g.missed ? `, ${SHOW.otter}` : ''}`}
                className={cx(
                  'relative inline-flex h-8 items-center gap-1 rounded-pill px-2.5 text-sm font-semibold whitespace-nowrap after:absolute after:-inset-y-1.5 after:inset-x-0',
                  on ? 'bg-primary text-primary-ink' : 'bg-primary-soft text-ink', g.missed && 'border-2 border-dashed border-shell', g.missed && !on && 'bg-shell-soft',
                )}
              >
                {word}{g.combos.length > 1 && <span className="nums">{on ? fill(SHOW.of, { i: lit!.at + 1, n: g.combos.length }) : `×${g.combos.length}`}</span>}
                <b className="nums">{`· ${g.pts}`}</b>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-1 text-sm leading-snug text-ink-2">{joke ?? SHOW.nothing}</p>
      )}
    </div>
  );
}

/** Rolls up to `to` over a third of a second when it comes into view. */
function useCountUp(to: number, roll: boolean): number {
  const [at, setAt] = useState(to);
  const started = useRef(false);
  useEffect(() => {
    if (!roll || started.current || to === 0) {
      if (!roll) setAt(to);
      return;
    }
    started.current = true;
    const begin = performance.now();
    let frame = 0;
    const tick = (now: number): void => {
      const part = Math.min(1, (now - begin) / 350);
      setAt(Math.round(to * part));
      if (part < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, roll]);
  return at;
}
