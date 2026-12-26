// One station: what it does now, what comes next, the pile, and putting something in.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { haptics, prefersReducedMotion, sfx } from '@/core/fx';
import { go, link, useNav } from '@/core/nav';
import { useFeature } from '@/core/registry';
import { Button, Chip, ProgressBar, Sheet, Stepper, confirmDialog, toast } from '@/core/ui';
import { RpgError, rpgErrorLine, rpgLinks } from '@/kits/rpg-save';
import type { StationId } from '@/kits/rpg-save';
import { ItemGlyph, Pips } from './bits';
import { hopItems } from './hop';
import { useLodge } from './lodge';
import { clampPart, limitsOf, partTotal } from './model';
import type { CostRow, Part, StationView } from './model';
import { PlaqueBlock } from './Plaque';
import { T, itemLabel, say } from './strings';
import type { Line } from './strings';

const SHELL_STEP = 10;
const STUCK_MS = 3000;

const USE: Record<StationId, { feature: string; line: Line; path(): string; galley?: true }> = {
  'workbench': { feature: 'rpg-gear', line: T.useWorkbench, path: () => link('rpg-gear', '/bench') },
  'galley': { feature: 'rpg-galley', line: T.useGalley, path: () => rpgLinks.galley(), galley: true },
  'chart-table': { feature: 'rpg-expedition', line: T.useChart, path: () => rpgLinks.expedition() },
  'glasshouse': { feature: 'rpg-galley', line: T.useGlasshouse, path: () => link('rpg-galley', '/plots'), galley: true },
  'bunkroom': { feature: 'rpg-hero', line: T.useBunkroom, path: () => rpgLinks.hero(undefined, 'orders') },
  'hearth': { feature: 'rpg-chronicle', line: T.useHearth, path: () => rpgLinks.yarn() },
};
/** Where a station matters; nothing while that part of the Adventure is not there. The stove and the plots open with chapter 2. */
export function UseIt({ id, onLeave }: { id: StationId; onLeave?(): void }): ReactNode {
  const { campaign } = useLodge();
  const use = USE[id];
  const { feature } = useFeature(use.feature);
  if (!feature || (use.galley && !campaign.linesTied.includes('ch2'))) return null;
  return <Button block variant="secondary" onClick={() => { onLeave?.(); go(use.path()); }}>{say(use.line)}</Button>;
}

function PileRow({ row }: { row: CostRow }): ReactNode {
  const count = say(T.ofNeed, { have: row.have, need: row.need });
  return (
    <li className="flex items-center gap-3" data-pile={row.id}>
      <ItemGlyph id={row.id} size={30} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm font-bold">
          <span>{itemLabel(row.id)}</span>
          <span className="nums flex items-center gap-1 text-ink-2">{count}{row.left === 0 && <span className="flex items-center gap-0.5 text-good-ink"><Check size={16} strokeWidth={3.2} aria-hidden="true" />{say(T.covered)}</span>}</span>
        </div>
        <ProgressBar size="sm" value={row.have} max={row.need} label={itemLabel(row.id)} showValue={false} />
      </div>
    </li>
  );
}

function PutIn({ view, rows }: { view: StationView; rows: CostRow[] }): ReactNode {
  const { mine, online, put } = useLodge();
  const [draft, setDraft] = useState<Part>({});
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const limits = limitsOf(rows, mine);
  const part = clampPart(draft, limits);
  const total = partTotal(part);
  const open = rows.filter((r) => r.left > 0);

  const putNow = async (): Promise<void> => {
    if (!total) { toast(say(T.alreadyIn), { key: 'rpg-lodge.put' }); return; }
    const salt = part['ember-salt'] ?? 0;
    if (salt && !(await confirmDialog({ title: say(T.salt, { n: salt }), confirmLabel: say(T.saltYes), cancelLabel: say(T.saltNo) }))) return;
    setBusy(true);
    if (box.current && !prefersReducedMotion()) hopItems(box.current, part);
    const r = await put(view.id, part);
    setBusy(false);
    if (r.k !== 'in') return;
    haptics.light();
    setDraft({});
  };
  const nothing = open.every((r) => !limits[r.id]);
  return (
    <section className="flex flex-col gap-3" ref={box}>
      <h3 className="font-display text-base font-semibold">{say(T.putInTitle)}</h3>
      {nothing ? <p className="text-sm leading-snug text-ink-2">{say(T.nothingToPut)}</p> : open.filter((r) => limits[r.id]).map((r) => {
        const limit = limits[r.id]!;
        const set = (n: number): void => setDraft((d) => ({ ...d, [r.id]: n }));
        return (
          <div key={r.id} data-hop-from={r.id} className="flex flex-col gap-1">
            <Stepper
              label={say(T.putInItem, { item: itemLabel(r.id) })} hint={say(T.youHave, { n: mine[r.id] ?? 0 })} value={part[r.id] ?? 0} max={limit}
              step={r.id === 'shells' ? SHELL_STEP : 1} onChange={set} disabled={busy || !online}
            />
            {limit > 2 && <div className="self-end"><Chip size="sm" selected={(part[r.id] ?? 0) === limit} disabled={busy || !online} onClick={() => set(limit)}>{say(limit === r.left ? T.allNeeded : T.allIHave)}</Chip></div>}
          </div>
        );
      })}
      {!online && <p className="text-sm font-semibold text-ink-2" role="status">{say(T.offline)}</p>}
      {!nothing && <Button block size="lg" loading={busy} disabled={!online || (!total && partTotal(draft) === 0)} onClick={() => void putNow()}>{say(T.putIn)}</Button>}
    </section>
  );
}

/** A full pile that did not level for a while: the phone that filled it vanished half-way. */
function SetInPlace({ view, next }: { view: StationView; next: number }): ReactNode {
  const { settle, online } = useLodge();
  const [waited, setWaited] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), STUCK_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!waited) return <p className="text-center text-sm text-ink-2" role="status">{say(T.allIn)}</p>;
  const run = async (): Promise<void> => {
    setBusy(true);
    try { await settle(view.id, next); } catch (err) {
      if (!(err instanceof RpgError)) throw err;
      toast(rpgErrorLine(err.reason), { key: 'rpg-lodge.put' });
    } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-ink-2">{say(T.settleBody)}</p>
      <Button block size="lg" loading={busy} disabled={!online} onClick={() => void run()}>{say(T.settle)}</Button>
    </div>
  );
}

function Body({ view }: { view: StationView }): ReactNode {
  const { next } = view;
  return (
    <div className="flex flex-col gap-5 pb-3">
      <section>
        <p className="flex items-center gap-2 font-bold"><Pips level={view.level} />{say(T.levelOf, { n: view.level })}</p>
        <p className="mt-1 leading-snug"><span className="font-bold">{say(T.now)}. </span>{view.gives}</p>
        <p className="mt-2 leading-snug">{next ? <><span className="font-bold">{say(T.next, { n: next.level })}. </span>{next.gives}</> : say(T.top)}</p>
      </section>
      {next && (
        <section>
          <h3 className="mb-2 font-display text-base font-semibold">{say(T.pile)}</h3>
          <ul className="flex flex-col gap-2.5">{next.rows.map((r) => <PileRow key={r.id} row={r} />)}</ul>
        </section>
      )}
      {next && (next.stuck ? <SetInPlace key={next.level} view={view} next={next.level} /> : <PutIn key={next.level} view={view} rows={next.rows} />)}
      <PlaqueBlock view={view} />
      <UseIt id={view.id} />
    </div>
  );
}

export function StationSheet({ id }: { id: StationId | null }): ReactNode {
  const nav = useNav();
  const { stations, levels } = useLodge();
  // the sheet keeps its words while it slides away
  const last = useRef<StationId | null>(id);
  if (id) last.current = id;
  const shown = last.current;
  const view = stations?.find((s) => s.id === shown);
  return (
    <Sheet open={id !== null} onClose={nav.back} title={view?.name ?? say(T.title)} tone="adventure">
      {view ? <Body key={view.id} view={view} /> : (
        <div className="flex flex-col gap-2 pb-4">
          {shown && <p className="flex items-center gap-2 font-bold"><Pips level={levels[shown]} />{say(T.levelOf, { n: levels[shown] })}</p>}
          <p className="text-ink-2">{say(T.noPlans)}</p>
        </div>
      )}
    </Sheet>
  );
}
