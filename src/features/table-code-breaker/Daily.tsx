// The Tide's daily code: its door in the lobby, and its own screen (spec 3.2 and 3.9). One go a day, the same four for both.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { day as days, useMySetting, useToday } from '@/core/services';
import { Button, Card, Menu, Screen, Section, Skeleton, cx, formatDate } from '@/core/ui';
import { useComfort } from '@/kits/table-core-kit';
import { TideMark } from '@/kits/table-shell-kit';
import { DAILY, ILLEGAL, TEXT } from './content';
import { Legend, Palette, Plank, RoundCard, Stack, TrayRow, liftMs, playMarks, rowLabel } from './Crack';
import type { Lane } from './Crack';
import { DAILY_LIMIT, DAILY_SHAPE, isDone, marked, tideRows } from './daily';
import type { DailyDoc } from './daily';
import { digits, feedback, sameCode, spell } from './rules';
import type { Row } from './rules';
import { codesLeft, contradicted } from './solve';
import { LETTERS_KEY } from './settings';
import { Letters, Limpet } from './symbols';
import { codeOf, emptyTray, trayReducer } from './tray';
import type { TrayAction } from './tray';
import { finishDaily, keepDraft, useDaily, useSettlePairs, useTidyDaily } from './useDaily';
import type { DailyBook } from './useDaily';

const { slots: SLOTS, symbols: THINGS } = DAILY_SHAPE;
const score = (d: DailyDoc): string => (d.solved ? String(d.used) : DAILY.missed);
const noon = (key: string): number => new Date(`${key}T12:00:00`).getTime();

// ---- the door -------------------------------------------------------------------------------------------------------

export function DailyDoor({ unfinishedOnly = false }: { unfinishedOnly?: boolean }): ReactElement | null {
  const today = useToday();
  const nav = useNav();
  const book = useDaily(today);
  useSettlePairs(today);
  const { me, partner, mine, theirs, theyDid, rows, spaceId } = book;
  const tide = useMemo(() => (mine && theirs ? tideRows(spaceId, today).length : 0), [mine, theirs, spaceId, today]);
  if (!me || (unfinishedOnly && (book.loading || mine))) return null;
  const [title, line] = ((): [string, string] => {
    if (mine && theirs && partner) return [DAILY.bothTitle, DAILY.bothLine(me.name, score(mine), partner.name, score(theirs), tide)];
    if (mine) return [mine.solved ? DAILY.cracked(mine.used) : DAILY.kept, partner ? DAILY.theirsLater(partner.name) : DAILY.tomorrow];
    if (rows.length) return [DAILY.title, DAILY.doorProgress(rows.length)];
    if (theyDid && partner) return [DAILY.title, DAILY.theyDid(partner.name)];
    return [DAILY.title, partner ? DAILY.door : DAILY.doorAlone];
  })();
  return (
    <Card padded="sm" onClick={() => nav.go('/daily')} className="min-h-16 w-full shrink-0" data-daily-door={mine ? (theirs ? 'both' : 'mine') : theyDid ? 'theirs' : 'open'}>
      <span className="flex items-center gap-3">
        <span className="grid shrink-0 grid-cols-2 gap-0.5" aria-hidden="true">{[0, 1, 2, 3].map((i) => <Limpet key={i} size={20} />)}</span>
        <span className="min-w-0 flex-1 text-left">
          <span className="block text-base leading-5 font-bold text-pretty">{title}</span>
          <span className="block text-sm leading-5 text-pretty text-ink-2">{line}</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden="true" />
      </span>
    </Card>
  );
}

// ---- the screen -----------------------------------------------------------------------------------------------------

export function DailyScreen(): ReactElement {
  const today = useToday();
  const [day] = useState(today); // pinned: midnight never swaps the puzzle under anybody's thumbs
  const book = useDaily(day);
  useSettlePairs(day);
  useTidyDaily(day);
  const [letters, setLetters] = useMySetting(LETTERS_KEY, false);
  /** The last guess is still being marked; the result waits for it. */
  const [ending, setEnding] = useState<readonly Row[] | null>(null);
  const frame = {
    title: DAILY.title, subtitle: formatDate(noon(day)),
    actions: <Menu label="Options" items={[{ label: TEXT.letters, checked: letters, onSelect: () => void setLetters(!letters) }]} />,
  };
  if (book.loading) {
    return <Screen {...frame}><div className="flex justify-center pt-6"><Skeleton width={248} height={72} /></div></Screen>;
  }
  return (
    <Letters value={letters}>
      {book.mine && !ending ? <Screen {...frame}><Result book={book} mine={book.mine} day={day} /></Screen> : <Puzzle key={day} book={book} day={day} frame={frame} ending={ending} onEnding={setEnding} />}
    </Letters>
  );
}

function Puzzle({ book, day, frame, ending, onEnding }: {
  book: DailyBook; day: string; frame: { title: string; subtitle: string; actions: ReactElement }; ending: readonly Row[] | null; onEnding(rows: readonly Row[] | null): void;
}): ReactElement {
  const { me, partner, code, theyDid } = book;
  const [comfort] = useComfort();
  const still = useReducedMotion() || comfort.speed === 'off';
  const pace = still || comfort.speed === 'off' ? 0 : 1 / comfort.speed;
  const [tray, setTray] = useState(() => emptyTray(SLOTS));
  const [fresh, setFresh] = useState(-1);
  const [line, setLine] = useState('');
  const [told, setTold] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const leave = useRef(onEnding);
  leave.current = onEnding;
  useEffect(() => () => {
    clearTimeout(timer.current);
    leave.current(null);
  }, []);

  const rows = ending ?? book.rows;
  const last = rows.at(-1);
  const solved = ending !== null && last?.e === SLOTS;
  const guess = codeOf(tray);
  const act = (a: TrayAction): void => {
    const next = trayReducer(tray, a);
    setTray(next);
    const full = codeOf(next);
    const against = full && comfort.learnerHints !== 'off' ? contradicted(rows, full) : 0;
    setLine(against ? TEXT.rulesOut(against) : '');
  };
  const place = (sym: number): void => {
    if (!tray.slots.includes(null)) {
      setLine(TEXT.trayFull);
      return;
    }
    sfx.play('tap');
    haptics.tap();
    act({ t: 'place', sym });
  };
  const lock = (): void => {
    if (!guess || !me || ending) return;
    const before = rows.findIndex((row) => sameCode(row.c, guess));
    if (before >= 0) {
      setLine(ILLEGAL.again(before + 1));
      sfx.play('tap', { pitch: 0.8 });
      haptics.light();
      return;
    }
    const row: Row = { c: guess, ...feedback(code, guess) };
    const all = [...rows, row];
    setTray(emptyTray(SLOTS));
    setFresh(all.length - 1);
    setLine('');
    setTold(rowLabel(all.length - 1, row));
    const ms = playMarks(row, SLOTS, pace);
    if (!isDone(all)) {
      keepDraft(me, day, all.map((r) => digits(r.c)));
      return;
    }
    onEnding(all);
    finishDaily(book, day, all);
    const cracked = row.e === SLOTS;
    if (cracked) {
      sfx.play('success', { delay: ms / 1000 });
      haptics.success();
      if (all.length <= 3) celebrate('stars');
    }
    timer.current = setTimeout(() => onEnding(null), ms + (cracked ? liftMs(SLOTS, false, pace) : 300) + 500);
  };

  const intro = theyDid && partner ? DAILY.theyFinished(partner.name) : DAILY.fresh(partner?.name ?? null);
  return (
    <Screen
      {...frame} scroll={false}
      footer={(
        <div className="flex gap-2">
          <Button variant="secondary" disabled={ending !== null || tray.slots.every((x) => x === null)} onClick={() => act({ t: 'clear' })}>{DAILY.undo}</Button>
          <Button className="flex-1" disabled={!guess || ending !== null} onClick={lock}>{DAILY.lock}</Button>
        </div>
      )}
    >
      <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col gap-2" data-daily="play">
        <div className="flex min-h-11 shrink-0 items-center gap-2">
          <TideMark size={32} />
          <Plank slots={SLOTS} size={24} code={solved ? code : null} open={solved} tremble={fresh >= 0 && !solved ? (last?.e ?? 0) : 0} beat={rows.length} pace={pace} bare />
          <span className="nums ml-auto text-sm font-bold text-ink-2" data-counter>{TEXT.counter(Math.min(DAILY_LIMIT, ending ? rows.length : rows.length + 1), DAILY_LIMIT)}</span>
        </div>
        {(rows.length === 0 || (theyDid && rows.length <= 4)) && <p className="shrink-0 text-center text-sm text-pretty text-ink-2" data-daily-line>{intro}</p>}
        <Stack rows={rows} slots={SLOTS} label="Your guesses" fresh={fresh} pace={pace} onCopy={ending ? undefined : (c) => {
          sfx.play('tap');
          act({ t: 'fill', code: c });
        }}>
          {rows.length === 0 && <Legend />}
        </Stack>
        <p className="min-h-5 shrink-0 text-center text-sm leading-5 text-pretty text-ink-2" role="status" data-daily-say>{line}</p>
        <TrayRow
          tray={tray} size={48} disabled={ending !== null} leftHanded={comfort.leftHanded} onBack={() => act({ t: 'back' })}
          onTap={(slot) => {
            haptics.tap();
            act({ t: 'tap', slot });
          }}
        />
        <Palette symbols={THINGS} disabled={ending !== null} onPick={place} />
        <p className="sr-only" aria-live="polite">{told}</p>
      </div>
    </Screen>
  );
}

function Result({ book, mine, day }: { book: DailyBook; mine: DailyDoc; day: string }): ReactElement {
  const { me, partner, code, rows, theirs, spaceId } = book;
  const tide = useMemo(() => tideRows(spaceId, day).length, [spaceId, day]);
  // turned over in front of me, not every time I come back to look
  const [before] = useState(theirs !== null);
  const lanes = useMemo((): [Lane, Lane] | null => {
    if (!theirs || !partner || !me) return null;
    const lane = (who: typeof me, got: DailyDoc, marks: Row[]): Lane => ({ name: who.name, otter: who.otter, code, rows: marks, held: !got.solved, left: codesLeft(DAILY_SHAPE, marks) });
    return [lane(me, mine, rows), lane(partner, theirs, marked(code, theirs.rows))];
  }, [theirs, partner, me, mine, rows, code]);
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 pt-1 pb-4" data-daily={lanes ? 'both' : 'mine'}>
      {lanes && theirs && me && partner ? (
        <>
          <RoundCard flow deal={!before} title={DAILY.headline(me.name, score(mine), partner.name, score(theirs))} lanes={lanes} />
          <p className="flex items-center justify-center gap-2 text-base font-bold" data-tide><TideMark size={28} />{DAILY.tide(tide)}</p>
        </>
      ) : (
        <div className="flex flex-col items-center gap-3 text-center">
          <span role="img" aria-label={`The code: ${spell(code)}`}><Plank code={code} slots={SLOTS} size={52} open pace={0} /></span>
          <h2 className="text-xl leading-7" data-daily-result>{mine.solved ? DAILY.solvedLine(mine.used, tide) : DAILY.keptLine(tide)}</h2>
          {partner && <p className="text-sm text-pretty text-ink-2">{DAILY.theirsLater(partner.name)}</p>}
          <div className="flex w-full" style={{ height: rows.length * 36 }}><Stack rows={rows} slots={SLOTS} label="Your guesses" /></div>
        </div>
      )}
      <Week book={book} day={day} />
      <p className="text-center text-sm text-ink-3">{DAILY.tomorrow}</p>
    </div>
  );
}

/** Seven days side by side. Only days we both finished show both numbers, and nothing is said about the others. */
function Week({ book, day }: { book: DailyBook; day: string }): ReactElement {
  const { me, partner, resultOf } = book;
  return (
    <Section title={DAILY.week}>
      <ol className="grid grid-cols-7 gap-1" data-week>
        {[6, 5, 4, 3, 2, 1, 0].map((back) => {
          const on = days.add(day, -back);
          const [a, b] = [resultOf(on, me), resultOf(on, partner)];
          const [mine, theirs] = [a ? score(a) : DAILY.empty, a && b ? score(b) : DAILY.empty];
          const said = (d: DailyDoc | null): string => (d ? (d.solved ? `cracked in ${d.used}` : TEXT.notCracked) : 'nothing to show');
          const label = `${formatDate(noon(on))}: ${me?.name ?? ''} ${said(a)}${partner ? `, ${partner.name} ${said(a && b)}` : ''}`;
          return (
            <li key={on} className={cx('flex min-w-0 flex-col items-center gap-1 rounded-xl py-2', back === 0 ? 'bg-tone-soft' : 'bg-surface')}>
              <span className="text-xs text-ink-2" aria-hidden="true">{new Date(noon(on)).toLocaleDateString('en', { weekday: 'short' }).slice(0, 2)}</span>
              <span className="nums text-xs font-bold whitespace-nowrap" role="img" aria-label={label}>{partner ? (a || b ? `${mine} · ${theirs}` : DAILY.empty) : mine}</span>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
