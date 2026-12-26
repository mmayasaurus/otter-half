// One line in, structured things out. The bar shows live what it understood as chips, every chip can be edited or
// turned back into plain text, and nothing is stored here: onAdd gets the results and the feature writes them.
import { useEffect, useRef, useState } from 'react';
import type { ClipboardEvent, KeyboardEvent, ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarDays, Clock, List, Plus, Repeat, StickyNote, UserRound, X } from 'lucide-react';
import { haptics, sfx, shake, useReducedMotion } from '@/core/fx';
import { now, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Avatar, AvatarPair, Button, Sheet, cx, formatClock, toast, useKeyboardInset } from '@/core/ui';
import { ChipEditor } from './ChipEditors';
import { MAX_TITLE, clip, dayLabel, endOf, ghostKinds, listLabel, qtyLabel, readPiece, spokenDay, spokenRepeat } from './barModel';
import type { ChipValues, Overrides, Reading } from './barModel';
import { BAR, GHOST_LABELS, GHOST_SHORT, PLACEHOLDERS } from './copy';
import { localInstant } from './days';
import { describeRepeat } from './describe';
import { countQuickAdd, splitQuickAdd } from './parse/split';
import type { LocalDay, QuickAddContext, QuickAddKind, QuickAddResult, QuickAddToken, Who } from './types';

export interface QuickAddBarProps {
  mode: QuickAddContext['mode'];
  onAdd(results: QuickAddResult[]): void | Promise<void>;
  /** default: one hint line for the mode */
  placeholder?: string;
  /** default true: keep focus and keyboard after each add */
  stayOpen?: boolean;
  /** caller ranks: own history first, starters second */
  suggest?(prefix: string): { label: string; hint?: string }[];
  /** makes '#gro…' resolvable and powers the list chip editor */
  lists?: { id: string; name: string }[];
  /** pre-set chips; typed words for the same kind win over them */
  defaults?: { who?: Who; day?: LocalDay };
  weekStartsOn?: 0 | 1;
  /** true: fixes itself above the keyboard instead of sitting in a Screen footer */
  floating?: boolean;
  autoFocus?: boolean;
  /** accessible name of the input */
  label?: string;
}

const MAX_TYPED = 280;
const ASK_ABOVE = 12;
const MAX_SUGGESTIONS = 5;
/** Long enough for the click that follows a touch to land first. */
const FOLD_MS = 120;
const NO_LISTS: { id: string; name: string }[] = [];

const KIND_ICON = { day: CalendarDays, time: Clock, repeat: Repeat, who: UserRound, list: List, note: StickyNote, qty: X } as const;
/** Behind the words in the box and on the chips, so the two read as the same thing. */
const TINT: Readonly<Record<QuickAddKind, string>> = {
  day: 'bg-primary-soft', time: 'bg-primary-soft', repeat: 'bg-together-soft', list: 'bg-accent-soft', who: 'bg-surface-2',
  qty: 'bg-surface-2', note: 'bg-surface-2',
};
const EDGE: Readonly<Record<QuickAddKind, string>> = {
  day: 'border-transparent', time: 'border-transparent', repeat: 'border-transparent', list: 'border-transparent',
  who: 'border-line', qty: 'border-line', note: 'border-line',
};
const CHIP = 'oh-chip shrink-0 text-ink';

function clockNow(): string {
  const d = new Date(now());
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** What a chip says and how it sounds. */
function wording(kind: QuickAddKind, r: QuickAddResult, x: { today: LocalDay; me: Member; partner: Member | null; lists: { id: string; name: string }[] }) {
  switch (kind) {
    case 'qty': {
      const label = qtyLabel(r.qty ?? 1, r.unit);
      return { label, spoken: BAR.spoken.qty(r.unit ? label : String(r.qty ?? 1)) };
    }
    case 'day': {
      const d = r.day ?? x.today;
      return { label: dayLabel(d, x.today), spoken: BAR.spoken.day(spokenDay(d)) };
    }
    case 'time': {
      const at = (t: string): string => formatClock(localInstant(r.day ?? x.today, t));
      const start = r.time ?? '00:00';
      if (r.minutes === undefined) return { label: at(start), spoken: BAR.spoken.time(at(start)) };
      const end = at(endOf(start, r.minutes));
      return { label: `${at(start)} – ${end}`, spoken: BAR.spoken.time(BAR.to(at(start), end)) };
    }
    case 'repeat':
      return r.repeat ? { label: describeRepeat(r.repeat), spoken: BAR.spoken.repeat(spokenRepeat(r.repeat)) } : { label: '', spoken: '' };
    case 'who': {
      if (r.who === 'both') return { label: BAR.us, spoken: BAR.spoken.who(BAR.spoken.us) };
      if (r.who === x.me.id) return { label: BAR.me, spoken: BAR.spoken.who(BAR.spoken.me) };
      const name = x.partner?.name ?? '';
      return { label: name, spoken: BAR.spoken.who(name) };
    }
    case 'list': {
      const label = listLabel(r.listHint ?? '', x.lists);
      return { label, spoken: BAR.spoken.list(label) };
    }
    case 'note':
      return { label: clip(r.note ?? '', 24), spoken: BAR.spoken.note(r.note ?? '') };
  }
}

function Dot({ color }: { color: string }) {
  return <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

/** The typed text again, invisible, with a tint behind each recognised range. */
function Mirror({ text, tokens, fade }: { text: string; tokens: QuickAddToken[]; fade: boolean }) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const t of tokens) {
    parts.push(text.slice(at, t.start));
    parts.push(
      <motion.span
        key={t.kind}
        data-token={t.kind}
        className={cx('rounded-sm', TINT[t.kind], EDGE[t.kind] === 'border-line' && 'shadow-[0_0_0_1px_var(--oh-line-strong)]')}
        initial={fade ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
      >
        {t.text}
      </motion.span>,
    );
    at = t.end;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}

/** What an add was made from, so a failed one can go back into the box. */
interface Source {
  pieces: string[];
  typed: boolean;
  /** more than the 100 that fit in one go */
  over: boolean;
  /** the chips set by hand belong to this add and are used up by it */
  ownsChips: boolean;
}

interface Editing {
  kind: QuickAddKind;
  /** a new number remounts the editor with fresh fields */
  no: number;
  open: boolean;
  /** what the line meant when the editor opened; stays put while the sheet slides away */
  reading: Reading;
}

export function QuickAddBar(p: QuickAddBarProps) {
  const me = useMe();
  const partner = usePartner();
  return <AddBar {...p} me={me} partner={partner} />;
}

/** The bar with its two people passed in; the demo page uses it signed out. */
export function AddBar({
  mode, onAdd, placeholder, stayOpen = true, suggest, lists = NO_LISTS, defaults, weekStartsOn = 1, floating = false,
  autoFocus = false, label = BAR.label, me, partner,
}: QuickAddBarProps & { me: Member; partner: Member | null }) {
  const today = useToday();
  const reduced = useReducedMotion();
  const keyboard = useKeyboardInset();
  const [text, setText] = useState('');
  const [set, setOverrides] = useState<Overrides>({});
  const [literal, setLiteral] = useState<string[]>([]);
  const [focused, setFocused] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [asking, setAsking] = useState<(Source & { results: QuickAddResult[] }) | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [leaving, setLeaving] = useState<{ no: number; text: string } | null>(null);
  const [counting, setCounting] = useState(0);
  const [hint] = useState(() => PLACEHOLDERS[mode][Math.floor(Math.random() * PLACEHOLDERS[mode].length)]);
  const input = useRef<HTMLInputElement>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLDivElement>(null);
  const serial = useRef(0);

  const commas = mode !== 'event';
  const pieces = splitQuickAdd(text, { commas });
  const many = pieces.length > 1;
  const ctx: QuickAddContext = {
    today, me: me.id, partner: partner?.id ?? null, mode, weekStartsOn, nowTime: clockNow(), literal,
    names: partner ? { me: me.name, partner: partner.name } : { me: me.name },
  };
  const base: Overrides = { who: defaults?.who, day: defaults?.day };
  // A single piece is read exactly as typed, so token offsets line up with the box.
  const reading = readPiece(many ? '' : text, ctx, set, base);
  const words = { today, me, partner, lists };
  const chipsOf = (r: Reading) => r.chips.map((c) => ({ ...c, ...wording(c.kind, r.result, words) }));
  const chips = many ? [] : chipsOf(reading);
  const ghosts = many ? [] : ghostKinds(mode, chips.map((c) => c.kind), lists.length);
  const offers = !many && suggest && reading.result.title !== '' ? suggest(reading.result.title).slice(0, MAX_SUGGESTIONS) : [];

  const syncScroll = (): void => {
    if (mirror.current && input.current) mirror.current.scrollLeft = input.current.scrollLeft;
  };
  useEffect(syncScroll);

  // New chips: a light tick straight away (at most every 400 ms), the spoken name once typing pauses.
  const typedKinds = chips.filter((c) => c.typed).map((c) => c.kind).join(' ');
  const spoken = chips.map((c) => c.spoken);
  const latestSpoken = useRef(spoken);
  const said = useRef<string[]>(spoken);
  const knownKinds = useRef(typedKinds);
  const lastTick = useRef(-Infinity);
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    latestSpoken.current = spoken;
  });
  useEffect(() => {
    const before = knownKinds.current.split(' ');
    knownKinds.current = typedKinds;
    if (!typedKinds.split(' ').some((k) => k !== '' && !before.includes(k))) return;
    const t = performance.now();
    if (t - lastTick.current < 400) return;
    lastTick.current = t;
    haptics.light();
  }, [typedKinds]);
  const spokenKey = spoken.join('\n');
  useEffect(() => {
    const timer = setTimeout(() => {
      const fresh = latestSpoken.current.filter((s) => !said.current.includes(s));
      said.current = latestSpoken.current;
      setAnnouncement(fresh.join('. ')); // empty when nothing is new, so the same words can be said again later
    }, 600);
    return () => clearTimeout(timer);
  }, [spokenKey]);

  // A big batch: the badge runs down to nothing.
  useEffect(() => {
    if (counting <= 0) return;
    const timer = setTimeout(() => setCounting((n) => Math.floor(n * 0.7)), 60);
    return () => clearTimeout(timer);
  }, [counting]);

  // Pressing something in the page takes the focus away. The chip row may only fold once that press is over:
  // folding at once would move the page under the finger and the tap would miss.
  const pressing = useRef(false);
  const foldLater = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wantsFold = useRef(false);
  useEffect(() => {
    if (!focused) return;
    const down = (): void => {
      pressing.current = true;
    };
    const up = (): void => {
      pressing.current = false;
      if (wantsFold.current) foldSoon();
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      clearTimeout(foldLater.current);
      pressing.current = false;
    };
  }, [focused]);
  const foldSoon = (): void => {
    clearTimeout(foldLater.current);
    foldLater.current = setTimeout(() => {
      if (wantsFold.current) setFocused(false);
    }, FOLD_MS);
  };

  const type = (value: string): void => {
    setText(value);
    if (value === '') setLiteral([]);
  };

  /** The next line starts clean: only the defaults stay, and every other chip is announced again when it returns. */
  const resetChips = (): void => {
    setOverrides({});
    said.current = chipsOf(readPiece('', { ...ctx, literal: [] }, {}, base)).map((c) => c.spoken);
    setAnnouncement('');
  };

  const readAll = (from: string[], ownsChips: boolean): QuickAddResult[] =>
    from.map((piece) => readPiece(piece, ownsChips ? ctx : { ...ctx, literal: [] }, ownsChips ? set : {}, base).result)
      .filter((r) => r.title !== '')
      .map((r) => ({ ...r, title: clip(r.title, MAX_TITLE) }));

  const commit = (results: QuickAddResult[], source: Source): void => {
    const failed = (): void => {
      // A tab separates pieces in every mode and survives in a one-line box.
      const back = source.typed ? text : source.pieces.join('\t');
      setText((current) => (current === back || (!source.typed && current.includes(back)) ? current : [back, current].filter(Boolean).join('\t')));
      if (source.ownsChips) {
        setOverrides((o) => ({ ...set, ...o }));
        setLiteral((l) => [...new Set([...literal, ...l])]);
      }
      toast(BAR.failed, { tone: 'warn', key: 'us-plan-kit.failed' });
    };
    let saving: void | Promise<void>;
    try {
      saving = onAdd(results);
    } catch {
      failed();
      return;
    }
    if (source.typed) {
      if (!reduced) setLeaving({ no: ++serial.current, text });
      type('');
    }
    if (source.ownsChips) resetChips();
    sfx.play('pop');
    haptics.tap();
    if (results.length >= 5) {
      setTimeout(() => sfx.play('pop'), 90);
      if (!reduced) setCounting(results.length);
    }
    if (source.over) toast(BAR.bigHaul, { key: 'us-plan-kit.haul' });
    if (stayOpen) input.current?.focus();
    else input.current?.blur();
    if (saving instanceof Promise) saving.catch(failed);
  };

  const submit = (from: string, typed: boolean): void => {
    const all = splitQuickAdd(from, { commas });
    // A block pasted while a line is half typed leaves that line and its chips alone.
    const ownsChips = typed || text.trim() === '';
    const results = readAll(all, ownsChips);
    if (results.length === 0) {
      shake(pill.current, { intensity: 4 });
      return;
    }
    const source: Source = { pieces: all, typed, ownsChips, over: countQuickAdd(from, { commas }) > all.length };
    if (results.length > ASK_ABOVE) {
      setAsking({ results, ...source });
      setAskOpen(true);
    } else commit(results, source);
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>): void => {
    const pasted = event.clipboardData.getData('text');
    if (!/[\n\r\t]/.test(pasted.trim())) return;
    event.preventDefault();
    submit(pasted, false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      submit(text, true);
    } else if (event.key === 'Escape' && text !== '') {
      event.preventDefault();
      event.stopPropagation();
      type('');
    }
  };

  const openEditor = (kind: QuickAddKind): void => setEditing({ kind, no: ++serial.current, open: true, reading });
  const closeEditor = (): void => setEditing((e) => (e ? { ...e, open: false } : e));
  const editedChip = editing?.reading.chips.find((c) => c.kind === editing.kind);
  const setChip = <K extends QuickAddKind>(kind: K, value: ChipValues[K]): void => {
    setOverrides((o) => ({ ...o, [kind]: value }));
    closeEditor();
  };
  const dropChip = (): void => {
    if (!editing) return;
    const { kind } = editing;
    if (editedChip?.text !== undefined) {
      const word = editedChip.text.toLowerCase();
      setLiteral((l) => (l.includes(word) ? l : [...l, word]));
      setOverrides((o) => ({ ...o, [kind]: undefined }));
    } else setOverrides((o) => ({ ...o, [kind]: null }));
    closeEditor();
  };

  const badge = many ? pieces.length : counting;
  const pop = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.12 } }
    : { initial: { opacity: 0, scale: 0.9 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.9 },
        transition: { duration: 0.14, ease: [0.34, 1.56, 0.64, 1] as const, opacity: { duration: 0.1 } } };
  // Tapping a button above the box must not close the keyboard.
  const keepFocus = (event: { preventDefault(): void }): void => event.preventDefault();
  const rowStyle = '-mx-4 flex gap-2 overflow-x-auto overscroll-x-contain px-4 py-1.5 scrollbar-none';

  return (
    <>
      <div
        className={cx('min-w-0', floating && 'fixed inset-x-0 z-20 border-t border-line bg-bg px-4 pt-2')}
        style={floating ? { bottom: keyboard, paddingBottom: keyboard > 0 ? '0.5rem' : 'max(env(safe-area-inset-bottom, 0px), 0.75rem)' } : undefined}
        onFocus={() => {
          wantsFold.current = false;
          setFocused(true);
        }}
        onBlur={(event) => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          wantsFold.current = true;
          if (!pressing.current) foldSoon();
        }}
      >
        {offers.length > 0 && (
          <div role="group" aria-label={BAR.suggestions} className={rowStyle} onMouseDown={keepFocus}>
            {offers.map((o, i) => (
              <motion.button
                key={o.label}
                type="button"
                className="oh-chip shrink-0"
                initial={reduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
                animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
                transition={{ duration: 0.18, delay: i * 0.03 }}
                onClick={() => commit([{ ...reading.result, title: clip(o.label, MAX_TITLE) }], { pieces: [text], typed: true, over: false, ownsChips: true })}
              >
                <span className="min-w-0 truncate text-ink">{o.label}</span>
                {o.hint && <span className="shrink-0 text-xs font-semibold text-ink-2">{o.hint}</span>}
              </motion.button>
            ))}
          </div>
        )}

        {many ? (
          <p className="px-1 py-3 text-sm font-extrabold text-ink-2" role="status">{BAR.adds(pieces.length)}</p>
        ) : (chips.length > 0 || focused) && (
          <div className="@container">
            {/* With large text the row wraps instead, two rows high, and the rest scrolls. */}
            <div
              role="group"
              aria-label={BAR.details}
              className={cx(rowStyle, '@max-[16rem]:max-h-[5.75rem] @max-[16rem]:flex-wrap @max-[16rem]:overflow-y-auto @max-[16rem]:overscroll-y-contain')}
              onMouseDown={keepFocus}
            >
              <AnimatePresence initial={false} mode="popLayout">
                {chips.map((c) => {
                  const Icon = KIND_ICON[c.kind];
                  const who = reading.result.who;
                  const person = who === me.id ? me : partner;
                  return (
                    <motion.button
                      key={c.kind}
                      type="button"
                      {...pop}
                      data-chip={c.kind}
                      aria-label={BAR.change(c.spoken)}
                      className={cx(CHIP, TINT[c.kind], EDGE[c.kind])}
                      onClick={() => openEditor(c.kind)}
                    >
                      {c.kind === 'who' ? (
                        <>
                          {who === 'both' ? <AvatarPair members={[me, partner]} size={20} /> : <Avatar member={person} size={22} decorative />}
                          {(who === 'both' ? [me, partner] : [person]).map((m) => m && <Dot key={m.id} color={m.color} />)}
                        </>
                      ) : c.kind !== 'qty' && <Icon aria-hidden="true" className="size-4 shrink-0" />}
                      <span className="max-w-56 truncate">{c.label}</span>
                    </motion.button>
                  );
                })}
              </AnimatePresence>
              {ghosts.map((kind) => {
                const Icon = KIND_ICON[kind];
                return (
                  <button
                    key={kind}
                    type="button"
                    aria-label={GHOST_LABELS[kind]}
                    className="oh-chip shrink-0 border-dashed bg-transparent"
                    onClick={() => openEditor(kind)}
                  >
                    {kind !== 'qty' && <Icon aria-hidden="true" className="size-4 shrink-0" />}
                    {GHOST_SHORT[kind]}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <div
            ref={pill}
            className="relative min-h-12 min-w-0 flex-1 rounded-full border-[1.5px] border-line-strong bg-surface text-base font-semibold focus-within:border-primary focus-within:shadow-[0_0_0_3px_var(--oh-primary-soft)]"
          >
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center px-4">
              <div ref={mirror} data-mirror="" className="w-full overflow-hidden px-1 py-1 whitespace-pre text-transparent">
                <Mirror text={text} tokens={many ? [] : reading.result.tokens} fade={!reduced} />
                <span className="inline-block w-0.5" />
              </div>
            </div>
            {leaving && (
              <motion.div
                key={leaving.no}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center overflow-hidden rounded-full px-5"
                initial={{ opacity: 1, y: 0 }}
                animate={{ opacity: 0, y: -22 }}
                transition={{ duration: 0.12 }}
                onAnimationComplete={() => setLeaving(null)}
              >
                <span className="truncate whitespace-pre text-ink">{leaving.text}</span>
              </motion.div>
            )}
            <input
              ref={input}
              type="text"
              aria-label={label}
              value={text}
              maxLength={MAX_TYPED}
              placeholder={leaving ? '' : (placeholder ?? hint)}
              autoFocus={autoFocus}
              autoCapitalize="sentences"
              autoCorrect="on"
              autoComplete="off"
              enterKeyHint="done"
              className="relative block min-h-[2.8125rem] w-full appearance-none rounded-full bg-transparent px-5 text-ink outline-none placeholder:text-ink-3"
              onChange={(event) => type(event.target.value)}
              onScroll={syncScroll}
              onInput={syncScroll}
              onSelect={syncScroll}
              onPaste={onPaste}
              onKeyDown={onKeyDown}
            />
          </div>
          <div className="relative shrink-0">
            <button
              type="button"
              aria-label={BAR.addButton}
              className="grid size-12 place-items-center rounded-full bg-primary text-primary-ink shadow-card transition-transform duration-150 ease-squish active:scale-x-110 active:scale-y-85 motion-reduce:transition-none motion-reduce:active:scale-100"
              onMouseDown={keepFocus}
              onClick={() => submit(text, true)}
            >
              <Plus aria-hidden="true" className="size-6" strokeWidth={2.75} />
            </button>
            {badge > 0 && (
              <span aria-hidden="true" className="nums pointer-events-none absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-extrabold text-accent-ink">
                {badge}
              </span>
            )}
          </div>
        </div>
        <p aria-live="polite" className="sr-only">{announcement}</p>
      </div>

      {editing && (
        <ChipEditor
          key={editing.no}
          open={editing.open}
          kind={editing.kind}
          mode={mode}
          result={editing.reading.result}
          start={editing.reading.start}
          today={today}
          weekStartsOn={weekStartsOn}
          lists={lists}
          me={me}
          partner={partner}
          typed={editedChip?.typed ?? false}
          present={editedChip !== undefined}
          onSet={setChip}
          onDrop={dropChip}
          onClose={closeEditor}
        />
      )}

      <Sheet
        open={askOpen}
        onClose={() => setAskOpen(false)}
        title={BAR.addAllTitle(asking?.results.length ?? 0)}
        footer={
          <div className="flex flex-wrap gap-3">
            <Button variant="ghost" className="shrink-0 whitespace-nowrap" onClick={() => setAskOpen(false)}>{BAR.notNow}</Button>
            <Button
              className="min-w-28 flex-1"
              onClick={() => {
                setAskOpen(false);
                if (asking) commit(asking.results, asking);
              }}
            >
              {BAR.addAll}
            </Button>
          </div>
        }
      >
        <ul className="flex flex-col divide-y divide-line">
          {asking?.results.map((r, i) => (
            <li key={i} className="py-2 font-semibold break-words text-ink">{r.title}</li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
