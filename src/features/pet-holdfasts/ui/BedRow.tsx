// One holdfast as a row: what it is, and the one thing to do about it now (spec 3.6). `Tend` is that one thing; the
// detail screen shows it at full width.
import { useRef } from 'react';
import type { ReactNode } from 'react';
import { PawPrint } from 'lucide-react';
import { haptics } from '@/core/fx';
import { Button, cx } from '@/core/ui';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { COPY, POOLS } from '../content/copy';
import { LONG_PRESS_MS } from '../logic/constants';
import { fill } from '../logic/text';
import type { Garden, Growing } from '../logic/useGarden';
import { LanternGlyph, ModeTag, Shell } from './Glyphs';
import type { Tending } from './useTending';

interface TendProps { g: Growing; garden: Garden; tending: Tending; onJoin(): void }

/** A press that is a tick, and a longer press that is the tiny version. */
function useHold(tick: (tiny: boolean) => void, hasTiny: boolean) {
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; fired: boolean }>({ fired: false });
  const lift = (): void => clearTimeout(press.current.timer);
  return {
    onPointerDown: () => {
      press.current.fired = false;
      if (hasTiny) press.current.timer = setTimeout(() => { press.current.fired = true; haptics.light(); tick(true); }, LONG_PRESS_MS);
    },
    onPointerUp: lift, onPointerLeave: lift, onPointerCancel: lift,
    onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
    onClick: () => { if (press.current.fired) press.current.fired = false; else tick(false); },
  };
}

function Undo({ g, tending }: { g: Growing; tending: Tending }): ReactNode {
  const id = g.bed.undo;
  if (!id) return null;
  return (
    <button type="button" disabled={tending.busy !== null} onClick={() => tending.undo(id)} aria-label={fill(COPY.undoFor, { title: g.item.title })} className="min-h-11 min-w-11 rounded-control px-2 text-sm font-bold text-primary">
      {COPY.undo}
    </button>
  );
}

/** Whoever else was here today. A present: when there is nobody, there is nothing. */
function Company({ g, garden }: { g: Growing; garden: Garden }): ReactNode {
  const { bed } = g;
  const who = bed.doneBy ?? (bed.partnerDone ? garden.partner?.id : undefined);
  if (!who) return null;
  const name = who === garden.me.id ? garden.myOtter : garden.partnerName;
  return (
    <span role="img" aria-label={fill(bed.doneBy ? COPY.byDone : COPY.byName, { name })} data-testid="company">
      <OtterAvatar memberId={who} size={32} ring />
    </span>
  );
}

export function BedRow({ g, garden, tending, onJoin, onOpen }: TendProps & { onOpen(): void }): ReactNode {
  const { item, bed } = g;
  const busy = tending.busy === item.id;
  const quiet = bed.state === 'done' || bed.state === 'lit' || bed.state === 'marked';
  const showTiny = bed.tiny && bed.state === 'open';
  const hold = useHold((tiny) => tending.tick(g, tiny), Boolean(bed.tiny));
  return (
    <div className={cx('flex flex-wrap items-center gap-x-1 gap-y-0 py-1.5 pr-2 pl-3', busy && 'opacity-60')} data-bed={item.id} data-state={bed.state}>
      <button type="button" onClick={onOpen} aria-label={fill(COPY.openFor, { title: item.title })} className="flex min-h-12 min-w-36 flex-1 items-center gap-3 rounded-control py-1 text-left">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-control bg-tone-soft text-xl">{item.icon}</span>
        <span className="min-w-0 flex-1">
          <span className={cx('block font-bold break-words', quiet ? 'text-ink-2' : 'text-ink')}>{item.title}</span>
          <ModeTag mode={g.live.mode} className="text-xs text-ink-2" />
          {bed.tiny && !quiet && <span className="block text-xs break-words text-ink-2">{bed.tiny}</span>}
          {bed.pips && !quiet && (
            <span className="mt-1 flex gap-1" role="img" aria-label={fill(COPY.pips, { n: bed.pips.done, target: bed.pips.target })}>
              {Array.from({ length: bed.pips.target }, (_, i) => <span key={i} className={cx('size-2 rounded-full border', i < bed.pips!.done ? 'border-shell bg-shell' : 'border-line-strong')} />)}
            </span>
          )}
        </span>
      </button>
      <span className="ml-auto flex items-center gap-1">
        <Company g={g} garden={garden} />
        <Undo g={g} tending={tending} />
        {showTiny && (
          <button type="button" disabled={tending.busy !== null} onClick={() => tending.tick(g, true)} aria-label={fill(COPY.tickTiny, { title: item.title })} className="grid min-h-11 min-w-11 place-items-center">
            <span className="rounded-pill bg-shell-soft px-2 py-0.5 text-xs font-bold text-shell">{COPY.tiny}</span>
          </button>
        )}
        {bed.state === 'join' && <Button size="sm" variant="secondary" onClick={onJoin} aria-label={fill(COPY.joinFor, { title: item.title })}>{COPY.joinIn}</Button>}
        {bed.state === 'open' && (
          <button type="button" disabled={tending.busy !== null} aria-label={fill(COPY.tick, { title: item.title })} className="hg-pad grid size-11 shrink-0 place-items-center rounded-full transition-transform active:scale-90" {...hold}><Shell filled={false} /></button>
        )}
        {bed.state === 'done' && <span className="grid size-11 shrink-0 place-items-center" role="img" aria-label={COPY.doneToday}><Shell filled /></span>}
        {bed.state === 'mark' && <Button size="sm" variant="secondary" disabled={tending.busy !== null} onClick={() => tending.tick(g)} aria-label={fill(COPY.weDidItFor, { title: item.title })}><TwoPaws />{COPY.weDidIt}</Button>}
        {bed.state === 'marked' && <span className="flex min-h-11 items-center gap-1 pr-1 text-sm font-bold text-ink-2"><LanternGlyph state="half" />{COPY.marked}</span>}
        {bed.state === 'paw' && <Button size="sm" variant="primary" disabled={tending.busy !== null} icon={PawPrint} onClick={() => tending.paw(g)} aria-label={fill(COPY.addPawFor, { title: item.title })}>{COPY.addPaw}</Button>}
        {bed.state === 'lit' && <span className="grid size-11 shrink-0 place-items-center" role="img" aria-label={COPY.litToday}><LanternGlyph state="lit" /></span>}
      </span>
    </div>
  );
}

const TwoPaws = (): ReactNode => (
  <span className="flex" aria-hidden="true"><PawPrint size={15} className="-rotate-12 fill-current" /><PawPrint size={15} className="rotate-12 fill-current" /></span>
);

/** The same control at full width, for the detail screen. */
export function TendWide({ g, garden, tending, onJoin }: TendProps): ReactNode {
  const { bed } = g;
  const off = tending.busy !== null;
  const settled = (glyph: ReactNode, text: string): ReactNode => (
    <div className="flex min-h-14 items-center gap-2 rounded-card border border-line bg-surface py-1.5 pr-2 pl-4 shadow-card">
      {glyph}<span className="min-w-0 flex-1 font-bold text-ink">{text}</span><Company g={g} garden={garden} /><Undo g={g} tending={tending} />
    </div>
  );
  switch (bed.state) {
    case 'join': return <Button block size="lg" onClick={onJoin}>{COPY.joinIn}</Button>;
    case 'paw': return <Button block size="lg" icon={PawPrint} disabled={off} onClick={() => tending.paw(g)}>{COPY.addPaw}</Button>;
    case 'mark': return <Button block size="lg" disabled={off} onClick={() => tending.tick(g)}><TwoPaws />{COPY.weDidIt}</Button>;
    case 'open': return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Button block size="lg" disabled={off} onClick={() => tending.tick(g)}>{COPY.didIt}</Button>
          <Company g={g} garden={garden} /><Undo g={g} tending={tending} />
        </div>
        {bed.tiny && <Button block variant="secondary" disabled={off} onClick={() => tending.tick(g, true)}>{COPY.didTiny}</Button>}
        {bed.pips && <p className="text-center text-sm text-ink-2">{fill(COPY.pips, { n: bed.pips.done, target: bed.pips.target })}</p>}
      </div>
    );
    case 'done': return settled(<Shell filled />, COPY.doneToday);
    case 'marked': return settled(<LanternGlyph state="half" />, garden.partner ? fill(POOLS.marked[0], { partner: garden.partnerName }) : COPY.markedAlone);
    case 'lit': return settled(<LanternGlyph state="lit" />, COPY.litToday);
  }
}
