// The kit's own page. Plain, it shows everything without signing in; signed in, the list at the top is a real
// shared one, which is what e2e.play.mjs drives on two phones. ?theme=dark, ?mode=item|todo|event and
// ?only=list|picker preset it; ?floating tries the bar that fixes itself, ?text=200 large text. Development only; the
// app never loads this file.
import { StrictMode, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Trash2, Undo2 } from 'lucide-react';
import { db, now, useCollection, useMe, usePartner, useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Button, Card, Chip, IconButton, Screen, Section, SegmentedControl, TextField, UiRoot } from '@/core/ui';
import {
  RepeatPicker, addDays, balanceOf, completeRepeat, describeRepeat, formatMoney, keyBetween, liveDocs, nameId, normalizeName,
  parseMoney, parseQuickAdd, patchKeepingPrev, restore, softDelete, sortByPos, splitShares, useLosingEdit, useRecentlyRemoved,
} from '..';
import type { QuickAddContext, QuickAddResult, RepeatRule } from '..';
import { AddBar } from '../QuickAddBar';

type Mode = QuickAddContext['mode'];

const query = new URLSearchParams(location.search);
const theme = query.get('theme');
if (theme) document.documentElement.dataset.theme = theme;
const text = Number(query.get('text'));
if (text > 0) document.documentElement.style.fontSize = `${text}%`;
const floating = query.get('floating') !== null;
const only = query.get('only');
const firstMode = query.get('mode');

const COLL = 'us-plan-kit.demo';
const LISTS = [{ id: 'gro', name: 'Groceries' }, { id: 'hw', name: 'Hardware' }, { id: 'trip', name: 'Lake trip' }];
const HISTORY = ['oat milk', 'oranges', 'olive oil', 'onions', 'lemons', 'leeks', 'coffee beans', 'dinner by the lake', 'dentist', 'tomatoes'];

interface Row {
  name: string;
  pos: string;
  detail: string;
  qtyBy?: Record<string, number>;
  addedBy: Record<string, number>;
  deletedAt?: number;
  deletedBy?: string;
}

const suggest = (prefix: string): { label: string; hint?: string }[] => {
  const p = normalizeName(prefix);
  return HISTORY.filter((h) => h !== p && normalizeName(h).startsWith(p)).map((label, i) => ({ label, ...(i === 0 ? { hint: 'often' } : {}) }));
};

/** What the chips turned into, in one line. */
function detailOf(r: QuickAddResult): string {
  return [
    r.qty !== undefined ? `${r.qty}${r.unit ? ` ${r.unit}` : '×'}` : '', r.day ?? '', r.time ?? '', r.minutes ? `${r.minutes} min` : '',
    r.repeat ? describeRepeat(r.repeat) : '', r.listHint ? `#${r.listHint}` : '', r.note ?? '',
  ].filter(Boolean).join(' · ');
}

function Bench({ me, partner, rows, onAdd, onRemove, extra }: {
  me: Member;
  partner: Member | null;
  rows: { id: string; name: string; detail: string }[];
  onAdd: (results: QuickAddResult[]) => void;
  onRemove: (id: string) => void;
  extra?: ReactNode;
}) {
  const [mode, setMode] = useState<Mode>(firstMode === 'todo' || firstMode === 'event' ? firstMode : 'item');
  const bar = (
    <AddBar
      key={mode} mode={mode} me={me} partner={partner} lists={LISTS} suggest={suggest} onAdd={onAdd} floating={floating}
      label="Add to the list"
    />
  );
  return (
    <Screen title="Plan Kit" footer={floating ? undefined : bar}>
      {floating && bar}
      <div className={floating ? 'flex flex-col gap-7 pb-36' : 'flex flex-col gap-7'}>
        {only !== 'picker' && (
          <Section title="Add bar">
            <SegmentedControl label="Mode" options={['item', 'todo', 'event'] as const} value={mode} onChange={setMode} />
            <Card>
              {rows.length === 0 && <p className="text-ink-2">Type below. What you add lands here.</p>}
              <ul aria-label="Rows">
                {rows.map((r) => (
                  <li key={r.id} data-row={r.id} className="flex items-center gap-2 border-b border-line py-1 last:border-0">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold" data-name="">{r.name}</span>
                      {r.detail && <span className="block text-sm text-ink-2">{r.detail}</span>}
                    </span>
                    <IconButton label={`Remove ${r.name}`} icon={Trash2} onClick={() => onRemove(r.id)} />
                  </li>
                ))}
              </ul>
            </Card>
            {extra}
          </Section>
        )}
        {only !== 'list' && <Pickers />}
        {only === null && <Maths />}
      </div>
    </Screen>
  );
}

function Pickers() {
  const today = useToday();
  const [routine, setRoutine] = useState<RepeatRule | undefined>(
    parseQuickAdd(query.get('rule') ?? 'every 2 weeks on mon, thu', { today, me: 'a', partner: null, mode: 'todo', weekStartsOn: 1 }).repeat,
  );
  return (
    <Section title="Repeat picker">
      <RepeatPicker value={routine} onChange={setRoutine} allowAfterDone />
      {routine && (
        <p className="px-1 text-sm text-ink-2">
          Done today, it comes back {completeRepeat(routine, today, today).next ?? 'never'}; done tomorrow,{' '}
          {completeRepeat(routine, today, addDays(today, 1)).next ?? 'never'}.
        </p>
      )}
    </Section>
  );
}

function Maths() {
  const [typed, setTyped] = useState('42.50');
  const amount = parseMoney(typed, 'EUR');
  const share = splitShares(amount ?? 0, 'usual', { usualPayerPct: 60 });
  return (
    <Section title="Money">
      <Card>
        <TextField label="Amount" inputMode="decimal" value={typed} onChange={setTyped} error={amount === null ? 'That is not an amount yet.' : undefined} />
        <p className="mt-3 nums">
          60 / 40: {formatMoney(share.payer, 'EUR')} and {formatMoney(share.other, 'EUR')}. Balance{' '}
          {formatMoney(balanceOf([{ paidBy: 'a', otherShare: share.other, kind: 'expense' }], 'a'), 'EUR', { sign: 'always' })}.
        </p>
      </Card>
    </Section>
  );
}

/** Signed in: the documented recipes on a real shared collection. */
function Shared() {
  const me = useMe();
  const partner = usePartner();
  const { docs } = useCollection<Row>(COLL);
  const rows = useMemo(() => sortByPos(liveDocs(docs).filter((d) => typeof d.data.pos === 'string').map((d) => ({ id: d.id, ...d.data }))), [docs]);
  const removed = useRecentlyRemoved<Row>(COLL);
  const add = (results: QuickAddResult[]): void => {
    let last = rows.at(-1)?.pos ?? null;
    const waiting = new Set(rows.map((r) => r.id));
    for (const r of results) {
      const id = nameId('demo', r.title);
      const place = waiting.has(id) ? {} : { pos: (last = keyBetween(last, null)) }; // already waiting: stays put
      waiting.add(id);
      void db.merge(COLL, id, {
        name: r.title, ...place, detail: detailOf(r), addedBy: { [me.id]: now() }, deletedAt: null, deletedBy: null,
        ...(r.qty === undefined ? {} : { qtyBy: { [me.id]: r.qty } }),
      });
    }
  };
  return (
    <Bench
      me={me}
      partner={partner}
      rows={rows.map((r) => ({ ...r, detail: [r.detail, Object.keys(r.addedBy).length > 1 ? 'great minds' : ''].filter(Boolean).join(' · ') }))}
      onAdd={add}
      onRemove={(id) => void softDelete(COLL, id, me.id)}
      extra={
        <>
          <Heading />
          {removed.length > 0 && (
            <Card>
              <p className="text-sm font-bold text-ink-2">Recently removed</p>
              {removed.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2">
                  <span className="truncate">{r.data.name} <span className="text-sm text-ink-2">{r.daysLeft} days left</span></span>
                  <IconButton label={`Bring back ${r.data.name}`} icon={Undo2} onClick={() => void restore(COLL, r.id)} />
                </div>
              ))}
            </Card>
          )}
        </>
      }
    />
  );
}

/** One shared title with the "restore theirs" chip. */
function Heading() {
  const me = useMe();
  const partner = usePartner();
  const { docs } = useCollection<{ title?: string }>('us-plan-kit.demo-title');
  const title = docs.find((d) => d.id === 'one')?.data?.title ?? '';
  const [draft, setDraft] = useState<string | null>(null);
  const { losing, restore: bringBack } = useLosingEdit('us-plan-kit.demo-title', 'one', 'title');
  return (
    <Card>
      <div className="flex items-end gap-2">
        <TextField label="Shared title" value={draft ?? title} onChange={setDraft} />
        <Button
          onClick={() => {
            if (draft !== null) void patchKeepingPrev<{ title: string }>('us-plan-kit.demo-title', 'one', 'title', draft, me.id);
            setDraft(null);
          }}
        >
          Save
        </Button>
      </div>
      <p className="mt-2 text-sm text-ink-2" data-title="">{title}</p>
      {losing && (
        <Chip className="mt-2" onClick={() => void bringBack()}>
          {losing.mine ? 'Yours was' : `${partner?.name ?? 'They'} wrote`}: “{losing.text}” · Restore
        </Chip>
      )}
    </Card>
  );
}

const LOOK = { color: '#e0785a', joinedAt: 0, otter: { fur: '#a9745b', belly: '#f0d9bf' } };
const PEBBLE: Member = { ...LOOK, id: 'demo-a', name: 'Pebble' };
const MARLOW: Member = { ...LOOK, id: 'demo-b', name: 'Marlow', color: '#3f8fb0' };

function SignedOut() {
  const [rows, setRows] = useState<{ id: string; name: string; detail: string }[]>([]);
  return (
    <Bench
      me={PEBBLE}
      partner={query.get('alone') === null ? MARLOW : null}
      rows={rows}
      onAdd={(results) => setRows((old) => [...old, ...results.map((r, i) => ({ id: `${old.length + i}`, name: r.title, detail: detailOf(r) }))])}
      onRemove={(id) => setRows((old) => old.filter((r) => r.id !== id))}
    />
  );
}

function Demo() {
  const session = useSession();
  if (session.status === 'loading') return <p data-oh-loading="" className="p-6">Loading</p>;
  return session.me ? <Shared /> : <SignedOut />;
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<StrictMode><Demo /><UiRoot /></StrictMode>);
