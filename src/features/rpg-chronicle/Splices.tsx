// The Splice Journal: a scrapbook of the moves only these two can do (spec 3.6).
import { useEffect, useMemo, useRef, useState, type JSX, type KeyboardEvent } from 'react';
import { Spline, Volume2 } from 'lucide-react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Card, cx, Sheet, Skeleton, toast } from '@/core/ui';
import { CallingCrest } from '@/kits/rpg-art';
import { FrayMascot } from '@/kits/rpg-art-world';
import { explainEffects } from '@/kits/rpg-content';
import type { CallingId } from '@/kits/rpg-engine';
import { useCodex, useStations } from '@/kits/rpg-save';
import { CALLING_LABEL, cleanName, rpgSfx } from '@/kits/rpg-ui';
import { day, Margin } from './bits';
import { SPLICE_MARGIN } from './content/margins';
import { say } from './content/strings';
import { callingName } from './logic/names';
import { splicePath } from './logic/resolve';
import { CALLINGS, mine, parseSplice, spliceIdOf, step, type SpliceKey } from './logic/splices';
import { useBook, type Book } from './sources';
import { markShown, useStill, wasShown } from './visit';

const NONE: readonly string[] = [];
interface Tied { firstAt: number; count: number }

export function Splices({ open }: { open?: string | undefined }): JSX.Element {
  const nav = useNav();
  const book = useBook(NONE);
  const codex = useCodex('splice');
  const hearth = useStations().hearth?.level ?? 1;
  const { me, partner } = book.party;
  const own = useMemo(() => mine(me?.calling, partner?.calling), [me?.calling, partner?.calling]);
  const asked = open === undefined ? undefined : parseSplice(open);
  useEffect(() => { if (open !== undefined && !asked) nav.go('/splices', { replace: true }); }, [open, asked, nav]);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h2 className="px-1 font-display text-xl font-semibold">{say('splices.mine')}</h2>
        {own.length === 0 && (
          <Card variant="outline" className="flex flex-col items-center gap-2 py-6 text-center" data-testid="splice-two">
            <FrayMascot mood="holding" size={72} decorative />
            <p className="font-display text-lg font-semibold">{say('splices.two')}</p>
            <p className="max-w-[16rem] text-sm text-ink-2">{say('splices.two.body')}</p>
          </Card>
        )}
        {own.map((id) => <Card key={id} padded="lg" className="chron-page" data-testid={`splice-${id}`} data-found={codex[id] !== undefined}><Leaf id={id} book={book} found={codex[id]} margin={hearth >= 3} /></Card>)}
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="px-1 font-display text-xl font-semibold">{say('splices.others')}</h2>
        <p className="px-1 text-sm leading-snug text-ink-2">{say('splices.caption')}</p>
        <Table own={own} found={codex} book={book} onOpen={(id) => nav.go(splicePath(id))} />
      </section>
      <Sheet open={asked !== undefined} onClose={nav.back} label={say('tab.splices')}>
        {asked && open !== undefined && <div className="pb-4" data-testid="splice-sheet"><Leaf id={open} book={book} found={codex[open]} margin={hearth >= 3} foreign={!own.includes(open)} /></div>}
      </Sheet>
    </div>
  );
}

const nameOf = (book: Book, id: CallingId): string => callingName(book.index, id) ?? CALLING_LABEL[id];

/** One Splice, large. Who opens follows from the Callings; nothing about it is stored. */
function Leaf({ id, book, found, margin, foreign = false }: { id: string; book: Book; found: Tied | undefined; margin: boolean; foreign?: boolean }): JSX.Element | null {
  const key = parseSplice(id);
  const still = useStill();
  const name = book.names.splice(id);
  const [first] = useState(() => found !== undefined && !wasShown(`splice.${id}`));
  useEffect(() => { if (found) markShown(`splice.${id}`); }, [found, id]);
  if (!key) return null;
  const swing = first && !still;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="flex items-center justify-center gap-2" data-outline={!found || undefined}>
        <span className={cx('chron-crest', swing && 'chron-from-left')}><CallingCrest calling={key.opener} size={64} title={nameOf(book, key.opener)} /></span>
        <Spline size={28} aria-hidden="true" className={found ? 'text-tone' : 'text-ink-3'} />
        <span className={cx('chron-crest', swing && 'chron-from-right')}><CallingCrest calling={key.finisher} size={64} title={nameOf(book, key.finisher)} /></span>
      </div>
      {found ? <Named k={key} name={name} book={book} found={found} margin={margin} swing={swing} foreign={foreign} /> : (
        <>
          <p className="font-display text-xl leading-tight font-semibold text-ink-2">{say('splices.unnamed')}</p>
          <p className="text-sm font-semibold">{foreign ? say('splices.theirs', { open: nameOf(book, key.opener), finish: nameOf(book, key.finisher) }) : who(key, book)}</p>
          {!foreign && <p className="max-w-[18rem] text-sm leading-snug text-ink-2">{say('splices.how')}</p>}
        </>
      )}
    </div>
  );
}

function who(k: SpliceKey, book: Book): string {
  const { me, partner } = book.party;
  if (!me || !partner || k.opener === k.finisher) return say('splices.either');
  const [a, b] = me.calling === k.opener ? [me, partner] : [partner, me];
  return say('splices.opens', { a: cleanName(a.name), b: cleanName(b.name) });
}

function Named({ k, name, book, found, margin, swing, foreign }: { k: SpliceKey; name: string | undefined; book: Book; found: Tied; margin: boolean; swing: boolean; foreign: boolean }): JSX.Element {
  const c = book.index;
  const half = (calling: CallingId, which: 'open' | 'finish'): JSX.Element | null => {
    const says = c ? explainEffects(c, c.spliceHalf(calling, which).effects) : [];
    return says.length === 0 ? null : (
      <div className="rounded-control bg-surface-2 px-3 py-2 text-left">
        <h3 className="text-sm font-bold">{say(which === 'open' ? 'splices.half.open' : 'splices.half.finish', { name: nameOf(book, calling) })}</h3>
        <p className="text-sm leading-snug">{says.join(' ')}</p>
      </div>
    );
  };
  return (
    <>
      {name ? (
        <button type="button" className={cx('chron-name', swing && 'chron-write')} onClick={() => { rpgSfx.splice(); haptics.success(); }}>
          <span>{name}</span><Volume2 size={18} aria-label={say('splices.hear')} className="shrink-0 text-ink-3" />
        </button>
      ) : book.settled ? <p className="font-display text-xl font-semibold">{say('splices.unnamed')}</p> : <Skeleton variant="text" width="60%" />}
      <p className="font-semibold">{foreign ? say('splices.cell', { open: nameOf(book, k.opener), finish: nameOf(book, k.finisher) }) : who(k, book)}</p>
      <div className="flex w-full flex-col gap-2">{half(k.opener, 'open')}{half(k.finisher, 'finish')}</div>
      <p className="text-sm font-semibold text-ink-2">{[say('splices.first', { day: day(found.firstAt) }), ...(found.count > 1 ? [say('splices.count', { n: found.count })] : [])].join(' · ')}</p>
      {margin && <Margin>{SPLICE_MARGIN[k.opener]}</Margin>}
    </>
  );
}

function Table({ own, found, book, onOpen }: { own: readonly string[]; found: Readonly<Record<string, Tied>>; book: Book; onOpen(id: string): void }): JSX.Element {
  const [[row, col], setAt] = useState<[number, number]>([0, 0]);
  const root = useRef<HTMLTableElement>(null);
  const onKeyDown = (e: KeyboardEvent): void => {
    const to = step(e.key, row, col);
    if (!to) return;
    e.preventDefault();
    setAt(to);
    root.current?.querySelector<HTMLElement>(`[data-cell="${to[0]}-${to[1]}"]`)?.focus();
  };
  return (
    <div className="chron-table" data-testid="grid">
      <table ref={root} onKeyDown={onKeyDown}>
        <caption className="sr-only">{say('splices.corner')}</caption>
        <thead>
          <tr><td />{CALLINGS.map((f) => <th key={f} scope="col"><CallingCrest calling={f} size={28} title={nameOf(book, f)} /></th>)}</tr>
        </thead>
        <tbody>
          {CALLINGS.map((o, r) => (
            <tr key={o}>
              <th scope="row"><CallingCrest calling={o} size={28} title={nameOf(book, o)} /></th>
              {CALLINGS.map((f, c) => {
                const id = spliceIdOf(o, f);
                const vars = { open: nameOf(book, o), finish: nameOf(book, f) };
                const yours = own.includes(id);
                const name = found[id] ? book.names.splice(id) : undefined;
                return (
                  <td key={f}>
                    <button
                      type="button" className="chron-cell" data-cell={`${r}-${c}`} data-found={found[id] !== undefined || undefined} data-own={yours || undefined} tabIndex={r === row && c === col ? 0 : -1}
                      aria-label={name ? say('splices.cell.found', { name, ...vars }) : say(yours ? 'splices.cell.yours' : 'splices.cell', vars)} onFocus={() => setAt([r, c])}
                      onClick={() => { if (yours || found[id]) onOpen(id); else toast(say('splices.theirs', vars), { key: 'yarn-splice' }); }}
                    >
                      <CallingCrest calling={o} size={20} /><CallingCrest calling={f} size={20} />
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
