// One list (spec 3.3): the rows by kind, the done block, the run card, and everything that happens on a tap.
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BookmarkPlus, EllipsisVertical, Flag, RotateCcw, Send, Settings2 } from 'lucide-react';
import { celebrate, haptics, pulse, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Card, Chip, EmptyState, Menu, Screen, Skeleton, Stack, promptDialog, toast } from '@/core/ui';
import { ThreadButton, WhoDot, canHandoff, handoff } from '@/kits/us-common-kit';
import type { Who } from '@/kits/us-common-kit';
import type { QuickAddResult } from '@/kits/us-plan-kit';
import { countableRate, flushDigests, sharedTurns } from '../actions';
import { AddBar, useSuggest } from '../components/AddBar';
import { BasketBlock, DoneTodos } from '../components/BasketBlock';
import { BlockHead, OfflineLine } from '../components/bits';
import { FlareSheet, sayFlare } from '../components/FlareSheet';
import { ItemRow } from '../components/ItemRow';
import { ItemSheet } from '../components/ItemSheet';
import { PackedCard, PackingHead, paneOf } from '../components/Packing';
import { LandedCard, RunCard } from '../components/RunCard';
import { Snackbar, useSnacks } from '../components/Snackbar';
import { SortableRows } from '../components/SortableRows';
import type { Entry } from '../components/SortableRows';
import { tickSound, untickSound } from '../components/juice';
import { flyToBasket } from '../components/toBasket';
import { useKeepPlace } from '../components/keepPlace';
import { SETTING, SETTLE_MS, TWIN_FRESH_MS } from '../constants';
import { COPY, EMPTY, GREAT_MINDS, count, nice, pick } from '../content/copy';
import { useHistory, useList, useListItems, useListsApp, useRun, useRunRows, useTemplates } from '../hooks';
import type { ListRowData } from '../hooks';
import { holderOf, isHeld } from '../logic/dibs';
import { basketRows, isOpen } from '../logic/itemState';
import type { ItemRow as Row } from '../logic/itemState';
import { bestTrip } from '../logic/packing';
import { isLastCallItem, progressQuarter, runProgress } from '../logic/run';
import { SECTION_META, isSectionId, mergeSectionOrder } from '../logic/sections';
import { instantiate } from '../logic/templates';
import { TODO_GROUPS, doerOf, dueLabel, groupTodos } from '../logic/todo';
import { listRef, routes } from '../refs';
import type { SectionId } from '../types';

export function ListScreen({ listId, itemId }: { listId: string; itemId?: string }) {
  const { act, me } = useListsApp();
  const nav = useNav();
  const { list, loading } = useList(listId);
  if (!list || list.data.deletedAt != null) {
    if (!list && loading) return <Screen title="Lists"><Stack gap={3}><Skeleton height={56} /><Skeleton height={56} /><Skeleton height={56} /></Stack></Screen>;
    const back = list && (!list.isPrivate || list.data.deletedBy === me.id);
    return (
      <Screen title="Lists">
        <EmptyState
          icon="🌊" title="This list has drifted off" body={back ? 'It rests in Recently removed for 30 days.' : 'It isn’t here any more.'}
          action={
            <Stack gap={2}>
              {back && <Button onClick={() => act.restoreList(listId)}>Bring it back</Button>}
              <Button variant={back ? 'ghost' : 'primary'} onClick={() => nav.go(routes.home, { replace: true })}>All lists</Button>
            </Stack>
          }
        />
      </Screen>
    );
  }
  return <Body list={list} itemId={itemId} />;
}

/** A row on its way out: struck through where it stood, until the list settles. */
interface Held { before: Row; undo(): void }
/** Great minds, once per row and pair of adds on this phone. */
const greeted = new Set<string>();
const NO_HELD: ReadonlyMap<string, Held> = new Map();
const NO_FRESH: ReadonlyMap<string, number> = new Map();

function Body({ list, itemId }: { list: ListRowData; itemId?: string }) {
  const { act, me, partner, today, large } = useListsApp();
  const nav = useNav();
  const { rows, loading } = useListItems(list.id);
  const { active, landed, all: runs } = useRun(list);
  const runRows = useRunRows(list.id, active);
  const { kind } = list.data;
  const paired = partner !== null && !list.isPrivate;
  const [style] = useMySetting<'basket' | 'in-place'>(SETTING.checkStyle, 'basket');
  // Packing always keeps its rows in place; finished to-dos always move to their own Done block.
  const inPlace = kind === 'packing' || (kind !== 'todo' && style === 'in-place');

  const [held, setHeld] = useState<ReadonlyMap<string, Held>>(NO_HELD);
  const [fresh, setFresh] = useState<ReadonlyMap<string, number>>(NO_FRESH);
  const [bubble, setBubble] = useState<{ id: string; line: string } | null>(null);
  const [said, say] = useState('');
  const [flaring, setFlaring] = useState(false);
  const [pane, setPane] = useState<Who>(me.id);
  const [sheet, setSheet] = useState<{ id: string; open: boolean } | null>(null);
  const [allIn, setAllIn] = useState(false);
  const snacks = useSnacks();
  const suggest = useSuggest(list, rows);
  const body = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useKeepPlace(body, content);

  // ---- settling: struck rows wait for a still moment, then leave together ------------------------------------
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fingers = useRef(0);
  const settling = useRef(false);
  const armSettle = useCallback(() => {
    clearTimeout(settleTimer.current);
    if (fingers.current > 0) return;
    settleTimer.current = setTimeout(() => {
      settling.current = true;
      setHeld(NO_HELD);
    }, SETTLE_MS);
  }, []);
  useEffect(() => {
    const down = (): void => {
      fingers.current = 1;
      clearTimeout(settleTimer.current);
    };
    const up = (): void => {
      fingers.current = 0;
      armSettle();
    };
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      clearTimeout(settleTimer.current);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [armSettle]);

  // The rows are still on screen, folding, when this runs: each sends its item over to the basket.
  const wasHeld = useRef(held);
  const settled = useEffectEvent((before: ReadonlyMap<string, Held>) => {
    if (!body.current || !content.current) return;
    const leaving = [...before.values()].flatMap(({ before: row }) => {
      const from = content.current?.querySelector(`[data-anchor="${CSS.escape(row.id)}"]`);
      return from ? [{ from, emoji: kind === 'groceries' ? SECTION_META[sectionOf(row)].emoji : list.data.emoji }] : [];
    });
    flyToBasket(leaving, () => content.current?.querySelector('[data-basket]') ?? null, body.current);
  });
  useEffect(() => {
    const before = wasHeld.current;
    wasHeld.current = held;
    if (settling.current && held.size === 0 && before.size > 0) settled(before);
    settling.current = false;
  }, [held]);

  // ---- arriving and leaving ----------------------------------------------------------------------------------
  const arrive = useEffectEvent(() => {
    act.autoSweep(list);
    act.finishShare(list).catch(() => undefined); // offline: the next open tries again
  });
  useEffect(() => {
    if (!loading) arrive();
  }, [loading]);
  useEffect(() => () => flushDigests(), []);
  const repair = useEffectEvent(() => act.repairRuns(list, runs));
  useEffect(() => repair(), [runs, list.data.runId]);

  // A link to one row opens the list with that row's sheet. The sheet keeps its own place in the history.
  const openLinked = useEffectEvent((id: string) => {
    setSheet({ id, open: true });
    nav.go(routes.list(list.id), { replace: true });
  });
  useEffect(() => {
    if (itemId) openLinked(itemId);
  }, [itemId]);

  // ---- things the partner does ---------------------------------------------------------------------------------
  const noticeRows = useEffectEvent(() => {
    for (const r of rows) {
      if (paired && act.lostClaim(r)) toast(`${partner.name} got there first. It’s theirs.`, { icon: '🦦' });
      if (kind !== 'groceries' || !paired || !r.view.twin || r.data.done || now() - r.view.lastAdd > TWIN_FRESH_MS) continue;
      const key = `${r.id}:${r.view.lastAdd}`;
      if (greeted.has(key)) continue;
      greeted.add(key);
      const line = pick(GREAT_MINDS, key);
      setBubble({ id: r.id, line });
      say(`${line} You both added ${nice(r.data.title)}.`);
      sfx.play('match');
      haptics.light();
    }
  });
  useEffect(() => noticeRows(), [rows]);
  useEffect(() => {
    if (!bubble) return;
    const t = setTimeout(() => setBubble(null), 2500);
    return () => clearTimeout(t);
  }, [bubble]);
  const history = useHistory();
  useEffect(() => {
    if (!partner) return;
    for (const d of history) {
      if (!sharedTurns.has(d.id) || d.data?.kind !== 'done' || Object.keys(d.data.by).length < 2) continue;
      sharedTurns.delete(d.id);
      if (doerOf(d.data)?.by !== me.id) toast(`Already done by ${partner.name}. Nice timing.`, { icon: '🦦' });
    }
  }, [history, partner, me.id]);

  const progress = active ? runProgress(runRows, active.data) : null;
  const quarter = progress ? progressQuarter(progress) : 0;
  useEffect(() => {
    if (quarter > 0) say(quarter === 4 ? 'Everything is in the basket.' : `The run is ${quarter * 25}% there.`);
  }, [quarter]);
  const calls = active ? rows.filter((r) => isOpen(r) && isLastCallItem(r, active.data)) : [];
  const callCount = calls.length;
  const callsSeen = useRef(callCount);
  const newCall = useEffectEvent(() => {
    if (callCount > callsSeen.current && !loading) {
      sfx.play('splash');
      say(`Last call: ${nice(calls[callCount - 1].data.title)}.`);
    }
    callsSeen.current = callCount;
  });
  useEffect(() => newCall(), [callCount]);

  // ---- ticking -------------------------------------------------------------------------------------------------
  const groceries = kind === 'groceries';
  const basketText = (title: string) => (n: number): string => {
    if (kind === 'todo') return n === 1 ? `Done: ${title}` : `${n} things done`;
    if (!groceries) return n === 1 ? `${title}: done` : `${n} things done`;
    return n === 1 ? `${title} is in the basket` : `${n} things in the basket`;
  };
  // Undo closures outlive the render they were made in, so this must not look at `held` itself.
  const release = (id: string): void => setHeld((m) => (m.has(id) ? new Map([...m].filter(([k]) => k !== id)) : m));
  const toggle = (row: Row): void => {
    const title = nice(row.data.title);
    const waiting = held.get(row.id);
    if (waiting || row.data.done) {
      untickSound();
      release(row.id);
      if (waiting) {
        waiting.undo();
        snacks.drop('tick', waiting.undo, basketText(title));
      } else act.untick(row);
      say(`${title} is back on the list.`);
      armSettle();
      return;
    }
    tickSound();
    if (groceries && rows.filter(isOpen).length === 1) setAllIn(true);
    const undoTick = kind === 'todo' ? act.complete(list, row).undo : act.tick(list, row);
    if (inPlace) {
      say(`${title}, ticked.`);
      if (kind === 'packing' && rows.every((r) => r.id === row.id || r.data.done)) packedParty();
      return;
    }
    const undo = (): void => {
      undoTick();
      release(row.id);
    };
    setHeld((m) => new Map(m).set(row.id, { before: row, undo }));
    snacks.push('tick', basketText(title), undo);
    say(`${title} ${groceries ? 'is in the basket' : 'is done'}. Undo available.`);
    armSettle();
  };
  const packedParty = (): void => {
    const others = rows.some((r) => r.data.doneBy === partner?.id);
    sfx.play('success');
    if (paired && others) celebrate('pearls');
  };
  const clear = (): void => {
    const done = basketRows(rows);
    if (!done.length) return;
    sfx.play('whoosh');
    haptics.medium();
    snacks.push('sweep', () => (groceries ? 'Basket emptied' : `${count(done.length, 'thing')} cleared`), act.sweep(list, done));
    say(groceries ? 'Basket emptied. Undo available.' : 'Cleared. Undo available.');
  };
  const remove = (row: Row): void => {
    setSheet((s) => (s ? { ...s, open: false } : s));
    haptics.light();
    snacks.push('remove', (n) => (n === 1 ? `${nice(row.data.title)} removed` : `${n} things removed`), act.removeItem(row));
  };
  const dibs = async (row: Row): Promise<void> => {
    if (isHeld(row.data.dibs, now()) && row.data.dibs?.by === me.id) {
      haptics.tap();
      act.letGo(row);
      return;
    }
    sfx.play('pop', { pitch: 1.2 });
    haptics.light();
    if (await act.claim(list, row) === 'taken' && partner) toast(`${partner.name} already has this one 🦦`);
  };
  const flareRow = (row: Row): void => {
    setSheet((s) => (s ? { ...s, open: false } : s));
    if (partner) sayFlare(act.flare(list, row), partner.name);
  };

  // ---- adding --------------------------------------------------------------------------------------------------
  const add = (results: QuickAddResult[]): void => {
    const { here, elsewhere } = act.quickAdd(list, results, kind === 'packing' ? (paired ? pane : me.id) : undefined);
    setAllIn(false);
    setFresh(new Map(here.filter((o) => o.feedback === 'new' || o.feedback === 'returned').map((o, i) => [o.id, i])));
    const known = here.find((o) => o.feedback === 'already');
    const noted = here.find((o) => o.feedback === 'noted');
    for (const o of here) if (o.feedback === 'already' || o.feedback === 'bumped' || o.feedback === 'noted') pulse(content.current?.querySelector(`[data-anchor="${CSS.escape(o.id)}"]`));
    if (known) toast(here.length === 1 ? `${nice(known.title)} is already on the list` : COPY.alreadyOn, { key: 'us-lists.already' });
    if (noted) toast(`Note added to ${nice(noted.title)}`, { icon: '📝', key: 'us-lists.noted' });
    for (const e of elsewhere) toast(`Added to ${e.list.data.title}`, { icon: e.list.data.emoji, action: { label: 'Open', onClick: () => nav.go(routes.list(e.list.id)) } });
  };

  // ---- rows ----------------------------------------------------------------------------------------------------
  const shown = useMemo(() => {
    const out: Row[] = [];
    for (const r of rows) {
      const h = held.get(r.id);
      // A held repeat has already moved on to its next day; it keeps its old place until the list settles.
      // The same goes for a flare, which the tick has answered: the row stays up top until then.
      if (h) out.push({ ...r, data: { ...r.data, flare: h.before.data.flare, ...(kind === 'todo' ? { due: h.before.data.due, time: h.before.data.time, done: false } : {}) } });
      else if (inPlace || !r.data.done) out.push(r);
    }
    return out;
  }, [rows, held, inPlace, kind]);
  const checkedOf = (r: Row): boolean => (kind === 'todo' ? held.has(r.id) : r.data.done);

  const dibsChip = (row: Row, label: string): ReactNode => {
    if (!paired || checkedOf(row)) return null;
    const holder = holderOf(row.data.dibs, now());
    if (holder && holder !== me.id) return null;
    return <Chip size="sm" className="before:inset-y-[-0.6rem]!" selected={holder === me.id} onClick={() => void dibs(row)}>{holder ? 'Yours' : label}</Chip>;
  };
  const metaOf = (row: Row): ReactNode => {
    if (kind === 'packing') return row.data.col === 'both' ? dibsChip(row, 'I’ll bring it') : null;
    if (kind !== 'todo') return null;
    const { due, time, repeat, who } = row.data;
    const label = due ? dueLabel(due, today) : null;
    const chip = who === me.id ? null : dibsChip(row, 'I’ve got this');
    if (!label && !repeat && !chip && !(who && partner)) return null;
    return (
      <>
        {who && partner && <span className="inline-flex min-w-0 text-sm font-bold text-ink-2"><WhoDot who={who} label /></span>}
        {label && <span className="text-sm font-bold text-ink-2">{label.text}{time ? ` ${time}` : ''}</span>}
        {repeat && <span role="img" aria-label="Repeats" className="text-sm text-ink-2">🔁</span>}
        {chip}
      </>
    );
  };
  const entry = (row: Row, tag?: string): Entry => ({
    type: 'row', row, delay: fresh.get(row.id),
    node: (
      <ItemRow
        row={row} checked={checkedOf(row)} onToggle={() => toggle(row)} onMore={() => setSheet({ id: row.id, open: true })}
        onRemove={() => remove(row)} meta={metaOf(row)} tag={tag} paws={paired && kind !== 'packing' && kind !== 'todo'}
        bubble={bubble?.id === row.id ? bubble.line : undefined}
      />
    ),
  });

  const { entries, groupOf } = useGroups(list, shown, held, callCount > 0 && active ? active.data : null, pane, paired, today);
  const flat: Entry[] = entries.flatMap(({ id, head, items }) => [
    ...(head ? [{ type: 'head' as const, id, node: head }] : []),
    ...items.map((r) => entry(r, id === 'top' && active && isLastCallItem(r, active.data) ? 'last call' : undefined)),
  ]);
  const drop = (row: Row, head: string | null, group: Row[], index: number): void => {
    if (head === 'top') return;
    if (groceries && isSectionId(head)) act.place(list, row, group, index, { section: head });
    else if (kind === 'todo') {
      if (head === 'whenever' && !row.data.due) act.place(list, row, group, index);
    } else act.place(list, row, group, index);
  };

  const basket = inPlace ? [] : basketRows(rows).filter((r) => !held.has(r.id));
  const ticked = rows.filter((r) => r.data.done);
  const anyOpen = rows.some(isOpen);
  const packed = kind === 'packing' && rows.length > 0 && ticked.length === rows.length;
  const quietCall = active !== null && active.data.by === me.id && !active.data.pingSent && paired;
  const sheetRow = sheet ? rows.find((r) => r.id === sheet.id) : undefined;
  const lastSheetRow = useRef<Row | undefined>(undefined);
  useEffect(() => {
    if (sheetRow) lastSheetRow.current = sheetRow;
  }, [sheetRow]);

  const headOut = (): void => {
    if (!active) {
      act.startRun(list, runs);
      sfx.play('splash');
      haptics.success();
    }
    nav.go(routes.run(list.id));
  };
  const saveTemplate = async (): Promise<void> => {
    const title = await promptDialog({ title: 'Save as template', label: 'Name', initialValue: list.data.title, maxLength: 40, confirmLabel: 'Save' });
    if (title === null) return;
    act.saveTemplate(list, title);
    toast('Saved to Templates', { icon: '📎' });
  };

  const shortcuts = groceries ? (
    <>
      {anyOpen && <Chip icon="🛶" onClick={headOut}>{!active ? 'Heading out' : active.data.by === me.id ? 'Back to the run' : 'Join the run'}</Chip>}
      <span className="flex-1" />
      {inPlace && !active && ticked.length > 0 && <Chip onClick={clear}>Clear ticked</Chip>}
      <Chip icon="⭐" onClick={() => nav.go(routes.staples(list.id))}>Staples</Chip>
    </>
  ) : inPlace && kind === 'checklist' && ticked.length > 0 ? <Chip onClick={clear}>Clear ticked</Chip> : undefined;

  return (
    <Screen
      title={<span className="flex items-center gap-2">{!large && <span aria-hidden="true">{list.data.emoji}</span>}<span className="truncate">{list.data.title}</span></span>}
      subtitle={list.isPrivate ? '🔒 Just you' : undefined}
      bodyRef={body}
      actions={
        <>
          {paired && <ThreadButton target={listRef(list.id, list.data.title, list.data.emoji)} compact />}
          <Menu
            label="List options" icon={<EllipsisVertical />}
            items={[
              paired && kind !== 'packing' && { label: 'Send a flare', icon: <Flag />, onSelect: () => setFlaring(true) },
              { label: 'Save as template', icon: <BookmarkPlus />, disabled: rows.length === 0, onSelect: () => void saveTemplate() },
              paired && canHandoff('us-chat') && {
                label: 'Share to Chat', icon: <Send />,
                onSelect: () => handoff({ to: 'us-chat', action: 'compose', draft: { share: listRef(list.id, list.data.title, list.data.emoji) } }),
              },
              (kind === 'checklist' || kind === 'packing') && {
                label: 'Uncheck all', icon: <RotateCcw />, disabled: ticked.length === 0,
                onSelect: () => snacks.push('uncheck', () => 'All unticked', act.uncheckAll(ticked)),
              },
              'divider',
              { label: 'List settings', icon: <Settings2 />, onSelect: () => nav.go(routes.settings(list.id)) },
            ]}
          />
        </>
      }
      footer={
        <div className="relative">
          <Snackbar snacks={snacks} />
          <AddBar list={list} rows={rows} onAdd={add} shortcuts={shortcuts} />
        </div>
      }
    >
      <div ref={content} data-list={list.id}>
        <p aria-live="polite" className="sr-only">{said}</p>
        <OfflineLine />
        {active && <RunCard run={active} rows={runRows} shared={paired} quiet={quietCall} onJoin={() => nav.go(routes.run(list.id))} />}
        {!active && landed && <LandedCard list={list} run={landed} rows={rows} />}
        {packed && (
          <PackedCard
            onArchive={() => {
              act.archive(list);
              toast('Archived. Next time starts from here.', { icon: '🧳' });
              nav.go(routes.home, { replace: true });
            }}
          />
        )}
        {kind === 'packing' && <PackingHead list={list} rows={rows} pane={pane} onPane={setPane} panes={paired} />}
        {loading && rows.length === 0 ? (
          <Stack gap={2}><Skeleton height={56} /><Skeleton height={56} /><Skeleton height={56} /></Stack>
        ) : flat.length > 0 ? (
          <SortableRows entries={flat} onHold={(r) => setSheet({ id: r.id, open: true })} onDrop={drop} />
        ) : groceries && allIn ? (
          <Card tone="good" className="text-center"><p className="font-display text-xl font-semibold text-ink">All in 🧺</p></Card>
        ) : (
          <Nothing list={list} rows={rows} pane={pane} paired={paired} />
        )}
        {kind === 'todo' ? <DoneTodos list={list} /> : (
          <BasketBlock
            groceries={groceries} rows={basket} onUntick={toggle} onMore={(r) => setSheet({ id: r.id, open: true })} onRemove={remove} onClear={active ? undefined : clear}
          />
        )}
      </div>
      {sheet && (sheetRow ?? lastSheetRow.current) && (
        <ItemSheet
          key={sheet.id} list={list} row={(sheetRow ?? lastSheetRow.current)!} open={sheet.open && sheetRow !== undefined}
          group={sheetRow ? groupOf(sheetRow) : []}
          onClose={() => setSheet((s) => (s ? { ...s, open: false } : s))}
          onRemove={remove} onFlare={flareRow} onDibs={(r) => void dibs(r)} onMoved={(id) => setSheet((s) => (s?.open ? { id, open: true } : s))}
        />
      )}
      {paired && kind !== 'packing' && <FlareSheet list={list} open={flaring} onClose={() => setFlaring(false)} suggest={suggest} />}
    </Screen>
  );
}

interface Group { id: string; head?: ReactNode; items: Row[] }

/** The rows under their headings, by kind, and the neighbours a row can be moved among. */
function useGroups(
  list: ListRowData, shown: readonly Row[], held: ReadonlyMap<string, Held>, call: Parameters<typeof isLastCallItem>[1] | null, pane: Who, paired: boolean, today: string,
): { entries: Group[]; groupOf(row: Row): Row[] } {
  const { me, partner } = useListsApp();
  const { kind } = list.data;
  const entries: Group[] = [];
  if (kind === 'groceries') {
    const onTop = (r: Row): boolean => (!r.data.done || held.has(r.id)) && (r.data.flare != null || held.get(r.id)?.before.data.flare != null || (call !== null && isLastCallItem(r, call)));
    const flares = shown.filter((r) => onTop(r) && r.data.flare);
    const top = [...flares, ...shown.filter((r) => onTop(r) && !r.data.flare)];
    if (top.length) entries.push({ id: 'top', head: <BlockHead emoji="🚩" count={top.length}>Up top</BlockHead>, items: top });
    for (const id of mergeSectionOrder(list.data.sectionOrder)) {
      const items = shown.filter((r) => !top.includes(r) && sectionOf(r) === id);
      if (!items.length) continue;
      const ticked = items.filter((r) => r.data.done).length;
      entries.push({
        id, items,
        head: <BlockHead emoji={SECTION_META[id].emoji} count={ticked ? `${items.length} · ${ticked} ticked` : items.length}>{SECTION_META[id].label}</BlockHead>,
      });
    }
  } else if (kind === 'todo') {
    const top = shown.filter((r) => r.data.flare);
    if (top.length) entries.push({ id: 'top', head: <BlockHead emoji="🚩" count={top.length}>Up top</BlockHead>, items: top });
    const groups = groupTodos(shown.filter((r) => !r.data.flare), today);
    for (const g of TODO_GROUPS) {
      if (groups[g.id].length) entries.push({ id: g.id, head: <BlockHead count={groups[g.id].length}>{g.label}</BlockHead>, items: groups[g.id] });
    }
  } else if (kind === 'packing') {
    const items = paired ? shown.filter((r) => paneOf(r, me.id, partner?.id) === pane) : [...shown];
    if (items.length) entries.push({ id: 'pane', items });
  } else if (shown.length) {
    const top = shown.filter((r) => r.data.flare);
    entries.push({ id: 'all', items: [...top, ...shown.filter((r) => !r.data.flare)] });
  }
  const groupOf = (row: Row): Row[] => {
    if (kind === 'groceries') return shown.filter((r) => sectionOf(r) === sectionOf(row));
    if (kind === 'todo') return row.data.due ? [] : shown.filter((r) => !r.data.due);
    if (kind === 'packing') return shown.filter((r) => paneOf(r, me.id, partner?.id) === paneOf(row, me.id, partner?.id));
    return [...shown];
  };
  return { entries, groupOf };
}
const sectionOf = (r: Row): SectionId => (isSectionId(r.data.section) ? r.data.section : 'other');

function Nothing({ list, rows, pane, paired }: { list: ListRowData; rows: readonly Row[]; pane: Who; paired: boolean }) {
  const { act, me, partner } = useListsApp();
  const { templates } = useTemplates();
  const { kind, trip } = list.data;
  const { icon, title, body } = EMPTY[kind];
  const last = kind === 'packing' && rows.length === 0 && trip ? bestTrip(templates, trip.tags) : null;
  if (kind === 'packing' && rows.length > 0) {
    return <EmptyState compact icon="🫧" title={pane === partner?.id ? `Nothing in ${partner.name}’s bag yet` : 'Nothing here yet'} body="Whatever you add below lands in this pane." />;
  }
  return (
    <EmptyState
      icon={icon} title={title} body={kind === 'packing' && !paired ? 'Add things below, or paste a whole list.' : body}
      action={last && trip ? (
        <Button
          onClick={() => act.add(list, instantiate(last.data, { me: me.id, partner: paired ? partner?.id ?? null : null, nights: trip.nights, countableRate }), { digest: false })}
        >
          Start from last time
        </Button>
      ) : undefined}
    />
  );
}
