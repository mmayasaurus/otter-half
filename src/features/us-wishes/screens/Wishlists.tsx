// Wishlists (spec 3.7): mine to fill, theirs to read. Reading one, "I'm on it" is a secret between me and my stash.
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { Check, Eye, Gift, Pencil, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { notify, useMySetting } from '@/core/services';
import { Avatar, Badge, Button, Card, EmptyState, IconButton, Menu, SegmentedControl, Sheet, Skeleton, TextField, WaitingForPartner, confirmDialog, cx } from '@/core/ui';
import { SyncWave } from '@/kits/us-common-kit';
import { Fold, SortableList, moveItems, undoToast } from '../components/common';
import { WishSheet } from '../components/WishSheet';
import { KEY } from '../constants';
import { WISH_PLACEHOLDERS } from '../content/placeholders';
import { BAND, COPY, possessive } from '../copy';
import { usePick, useWishesApp, useWishlist } from '../hooks';
import { digestKey } from '../logic/digest';
import { forReader, hinted, type WishRow } from '../logic/wishes';
import { dropMark, markWish, useMarks } from '../private/store';
import { routes } from '../refs';
import { addWishes, background, editWish, gotItMyself, moveWish, removeWish, restoreWish, setHint, titlesFrom, wantAgain, type WishInput } from '../store';
import { TabScreen } from './Tabs';

export function Wishlists({ side }: { side: 'mine' | 'theirs' }): ReactElement {
  const { partner, name } = useWishesApp();
  const { go } = useNav();
  return (
    <TabScreen tab="lists">
      <div className="flex flex-col gap-4 pb-8">
        <SegmentedControl label="Whose list" options={[{ value: 'mine', label: 'Mine' }, { value: 'theirs', label: partner ? possessive(partner.name) : 'Theirs' }]} value={side} onChange={(s) => go(s === 'mine' ? routes.mine : routes.theirs, { replace: true })} />
        {side === 'mine' ? <Mine /> : partner ? <Theirs /> : <WaitingForPartner title="Their list goes here" body={`When ${name} joins, you can read what they would love.`} />}
      </div>
    </TabScreen>
  );
}

function WishBody({ row, hint }: { row: WishRow; hint: boolean }): ReactElement {
  const { note, band, where, title } = row.data;
  return (
    <span className="min-w-0 flex-1">
      <span className="flex items-start gap-1.5 font-bold break-words text-ink">{hint && <Eye role="img" aria-label="Hint hint" className="mt-1 size-4 shrink-0 text-accent" strokeWidth={2.6} />}<span className="min-w-0">{title}</span></span>
      {note && <span className="block truncate text-sm text-ink-2">{note}</span>}
      {(band || where) && (
        <span className="mt-1 flex flex-wrap gap-1.5">
          {band && <Badge tone="shell">{BAND[band]}</Badge>}
          {where && <Badge tone="neutral"><span className="max-w-48 truncate">📍 {where}</span></Badge>}
        </span>
      )}
    </span>
  );
}

function CameTrue({ rows, again }: { rows: readonly WishRow[]; again?(r: WishRow): void }): ReactElement {
  return (
    <Fold title="Came true" count={rows.length}>
      {rows.map((r) => (
        <Card key={r.id} variant="flat" padded="sm" className="flex items-center gap-3">
          <span aria-hidden="true">{r.data.got?.how === 'gift' ? '🎁' : '✨'}</span>
          <span className="min-w-0 flex-1 font-semibold break-words text-ink-2">{r.data.title}</span>
          {again && r.data.got?.how === 'self' && <IconButton label={`Put ${r.data.title} back on the list`} icon={RotateCcw} onClick={() => again(r)} />}
        </Card>
      ))}
    </Fold>
  );
}

function Mine(): ReactElement {
  const { me, partner, name } = useWishesApp();
  const { open, true: cameTrue, loading } = useWishlist(me.id);
  const [text, setText] = useState('');
  const [sheet, setSheet] = useState<{ row?: WishRow } | null>(null);
  const [swapFor, setSwapFor] = useState<string | null>(null);
  const [looked, setLooked] = useState<string | null>(null);
  const placeholder = usePick(WISH_PLACEHOLDERS);
  const add = (): void => {
    const titles = titlesFrom(text);
    if (titles.length === 0) return;
    addWishes(me.id, titles.map((title) => ({ title })));
    sfx.play('pop');
    haptics.light();
    setText('');
  };
  const hint = (id: string, on: boolean, insteadOf?: string): void => {
    if (!setHint(me.id, id, on, insteadOf)) return setSwapFor(id);
    setSwapFor(null);
    if (!on) return;
    setLooked(id);
    haptics.light();
  };
  const save = (w: WishInput, wantHint: boolean): void => {
    const row = sheet?.row;
    const id = row?.id ?? addWishes(me.id, [w])[0];
    if (row) background(editWish(me.id, row.id, w));
    else setText('');
    if (wantHint !== (row?.data.hintAt !== undefined)) hint(id, wantHint);
  };
  const got = async (r: WishRow): Promise<void> => {
    // The same words whatever is true on the other phone: asking must never tell.
    if (await confirmDialog({ title: COPY.lists.gotTitle(name), confirmLabel: COPY.lists.gotYes, cancelLabel: COPY.lists.gotNo })) background(gotItMyself(me.id, r.id));
  };
  const remove = (r: WishRow): void => {
    background(removeWish(me.id, r.id));
    undoToast('Taken off your list', () => background(restoreWish(me.id, r.id)));
  };
  return (
    <>
      <p className="text-center text-sm font-semibold text-ink-2">{partner ? COPY.lists.canRead(name) : COPY.lists.canReadLater}</p>
      <div className="flex items-center gap-2">
        <TextField
          className="min-w-0 flex-1" label="Add a wish" hideLabel value={text} placeholder={placeholder} enterKeyHint="done" onChange={setText} onSubmit={add}
          onPaste={(e) => {
            const titles = titlesFrom(e.clipboardData.getData('text'));
            if (titles.length < 2) return;
            e.preventDefault();
            addWishes(me.id, titles.map((title) => ({ title })));
          }}
        />
        <Button disabled={!text.trim()} onClick={add}>Add</Button>
        <IconButton label="More options" icon={SlidersHorizontal} variant="soft" onClick={() => setSheet({})} />
      </div>
      {loading && open.length === 0 && [0, 1].map((i) => <Skeleton key={i} height={64} />)}
      {!loading && open.length === 0 && <EmptyState icon={<Avatar member={me} size={84} mood="happy" decorative />} title="Your list" body={<>{COPY.lists.emptyMine(name)}<span className="mt-3 block text-sm">{WISH_PLACEHOLDERS.slice(0, 3).join(' · ')}</span></>} />}
      {open.length > 0 && (
        <SortableList
          label="My wishes" rows={open} onMove={(id, to) => moveWish(me.id, open, id, to)}
          render={(r, i, grip) => {
            const on = r.data.hintAt !== undefined;
            return (
              <Card variant="flat" padded={false} className="flex items-center pr-2">
                <button type="button" onClick={() => setSheet({ row: r })} aria-label={`Edit ${r.data.title}`} className="flex min-h-16 min-w-0 flex-1 items-center gap-2 py-2.5 pl-4 text-left active:opacity-70">
                  <WishBody row={r} hint={false} /><SyncWave pending={r.pending} />
                </button>
                <button type="button" aria-pressed={on} aria-label={`Hint hint: ${r.data.title}`} onClick={() => hint(r.id, !on)} className={cx('flex size-11 shrink-0 items-center justify-center rounded-pill active:scale-90', on ? 'bg-accent-soft text-accent' : 'text-ink-3')}>
                  <Eye aria-hidden="true" className={cx('size-5', looked === r.id && on && 'usw-look')} strokeWidth={on ? 2.8 : 2} />
                </button>
                <Menu label={`More for ${r.data.title}`} items={[
                  { label: 'Edit', icon: Pencil, onSelect: () => setSheet({ row: r }) },
                  ...moveItems(i, open.length, (to) => moveWish(me.id, open, r.id, to)),
                  { label: 'Got it myself', icon: Check, onSelect: () => void got(r) },
                  { label: 'Remove', icon: Trash2, danger: true, onSelect: () => remove(r) },
                ]} />
                {grip}
              </Card>
            );
          }}
        />
      )}
      <CameTrue rows={cameTrue} again={(r) => background(wantAgain(me.id, r.id))} />
      {sheet && <WishSheet editing={sheet.row} initialTitle={text} onClose={() => setSheet(null)} onSave={save} />}
      <Sheet open={swapFor !== null} onClose={() => setSwapFor(null)} title={COPY.lists.hints}>
        <div className="flex flex-col gap-2">
          {hinted(open).map((r) => (
            <Card key={r.id} variant="flat" padded="sm" className="flex items-center gap-3">
              <Eye aria-hidden="true" className="size-5 shrink-0 text-accent" />
              <span className="min-w-0 flex-1 font-bold break-words text-ink">{r.data.title}</span>
              <Button size="sm" variant="secondary" aria-label={`Swap out ${r.data.title}`} onClick={() => swapFor && hint(swapFor, true, r.id)}>Swap</Button>
            </Card>
          ))}
        </div>
      </Sheet>
    </>
  );
}

function Theirs(): ReactElement {
  const { me, partner, name } = useWishesApp();
  const { go } = useNav();
  const { open, true: cameTrue, loading } = useWishlist(partner?.id);
  const { marks } = useMarks();
  const [introDone, setIntroDone] = useMySetting<boolean>(KEY.onitIntro, false);
  const [intro, setIntro] = useState(false);
  const partnerId = partner?.id;
  useEffect(() => {
    if (partnerId) background(notify.clear(digestKey('hints', partnerId), { who: 'me' }));
  }, [partnerId]);
  const toggle = async (r: WishRow, on: boolean): Promise<void> => {
    if (on) await dropMark(r.id);
    else if (await markWish(me.id, partnerId ?? null, r) === 'marked' && !introDone) setIntro(true);
  };
  if (loading && open.length === 0) return <>{[0, 1].map((i) => <Skeleton key={i} height={96} />)}</>;
  const row = (r: WishRow): ReactNode => {
    const mark = marks.find((m) => m.id === r.id);
    const hint = r.data.hintAt !== undefined;
    return (
      <li key={r.id} data-wish={r.id} className={cx(hint && 'usw-wobble')}>
        <Card variant="flat" padded="sm" className="flex flex-col gap-2">
          <div className="flex items-start gap-2"><WishBody row={r} hint={hint} /><SyncWave pending={r.pending} /></div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant={mark ? 'ghost' : 'secondary'} icon={mark ? Check : undefined} aria-pressed={mark !== undefined} onClick={() => void toggle(r, mark !== undefined)}>{mark ? COPY.onIt.on : "I'm on it"}</Button>
            {mark && <Button size="sm" variant="secondary" icon={Gift} onClick={() => go(mark.data.stashId ? routes.stashItem(mark.data.stashId) : `${routes.stashNew}?wish=${encodeURIComponent(r.id)}`)}>{mark.data.stashId ? 'See the plan' : 'Make a plan'}</Button>}
          </div>
        </Card>
      </li>
    );
  };
  return (
    <>
      {open.length === 0
        ? <EmptyState icon={<Avatar member={partner} size={84} decorative />} title={COPY.lists.emptyTheirs(name)} />
        : <ul aria-label={`${possessive(name)} wishes`} className="flex flex-col gap-2">{forReader(open).map(row)}</ul>}
      <CameTrue rows={cameTrue} />
      <Sheet open={intro} onClose={() => { setIntro(false); background(setIntroDone(true)); }} title={COPY.onIt.title} footer={<Button block onClick={() => { setIntro(false); background(setIntroDone(true)); }}>{COPY.onIt.ok}</Button>}>
        <p className="text-lg text-ink-2">{COPY.onIt.body(name)}</p>
      </Sheet>
    </>
  );
}
