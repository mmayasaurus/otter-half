import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useNav } from '@/core/nav';
import { haptics, sfx } from '@/core/fx';
import { Button, cx, EmptyState, toast } from '@/core/ui';
import type { ItemInstance } from '@/kits/rpg-engine';
import { ItemCard } from '@/kits/rpg-ui';
import { COPY, say } from '../copy';
import { useGear } from '../gear-context';
import { addCounts, listCounts, viewItem, yieldOf } from '../logic/adapt';
import { BATCH_MAX, canBreak, look, spares } from '../logic/bag';
import { Heading, RibbonGlyph } from '../parts/bits';
import { useBreakDown } from '../parts/BreakDown';
import { Frame } from '../parts/Frame';
import { withoutNote } from '../parts/UnwrapDialog';

export default function Tidy() {
  const g = useGear();
  const nav = useNav();
  const { progress, start } = useBreakDown();
  const { items, wornSet } = g.mine;
  const [suggested, rest] = useMemo(() => {
    if (!g.marksReady) return [[], []];
    const hints = new Set(spares(items, { worn: wornSet, seen: g.seen, pins: g.pins, c: g.c }).map((i) => i.uid));
    // a parcel that is still tied up is nobody's spare
    const parcels = new Set(g.tray.map((e) => e.key));
    const can = look(items, { sort: 'new', filters: [], pins: g.pins, c: g.c }).filter((i) => canBreak(i, wornSet, g.c) && !parcels.has(i.uid));
    return [can.filter((i) => hints.has(i.uid)), can.filter((i) => !hints.has(i.uid))];
  }, [items, wornSet, g.marksReady, g.seen, g.pins, g.c, g.tray]);

  // only what I changed is remembered: a suggestion starts ticked, everything else does not
  const [changed, setChanged] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState(false);
  const first = useMemo(() => new Set(suggested.slice(0, BATCH_MAX).map((i) => i.uid)), [suggested]);
  const ticked = [...suggested, ...rest].filter((i) => changed[i.uid] ?? first.has(i.uid)).slice(0, BATCH_MAX);
  const on = new Set(ticked.map((i) => i.uid));
  const toggle = (uid: string): void => {
    if (progress) return;
    if (!on.has(uid) && on.size >= BATCH_MAX) { toast(COPY.dozen, { key: 'rpg-gear.dozen' }); return; }
    // written out in full, so that a tick that goes never lets another one in by itself
    setChanged({ ...Object.fromEntries([...suggested, ...rest].map((i) => [i.uid, on.has(i.uid)])), [uid]: !on.has(uid) });
    sfx.play('tap', { pitch: on.has(uid) ? 0.8 : 1.25 });
    haptics.tap();
  };
  const gives = listCounts(addCounts(...ticked.map((i) => yieldOf(i, g.c, g.workbench))), g.c);

  const row = (i: ItemInstance) => (
    <li key={i.uid} className="flex flex-col gap-1">
      <ItemCard compact item={withoutNote(i)} base={viewItem(i, g.c).base} selected={on.has(i.uid)} onPress={() => toggle(i.uid)} />
      {i.giftedBy && <span className="flex items-center gap-1.5 px-3 text-xs font-bold text-accent"><RibbonGlyph />{say(COPY.giftFrom, { giver: g.name(i.giftedBy) })}</span>}
    </li>
  );
  const nothing = suggested.length + rest.length === 0;
  return (
    <Frame
      title={COPY.tidyTitle} back="/"
      footer={!nothing && (
        <div className="flex flex-col gap-2">
          <p className="nums text-center text-sm leading-snug font-semibold" data-testid="gives" aria-live="polite">{gives ? say(COPY.gives, { list: gives }) : COPY.givesNone}</p>
          <Button block disabled={!ticked.length || !g.online || progress !== null} loading={progress !== null} onClick={() => void start(ticked)}>{say(COPY.breakN, { n: ticked.length })}</Button>
          {progress && <p role="status" className="nums text-center text-sm font-bold">{say(COPY.progress, { i: progress.i, n: progress.n })}</p>}
        </div>
      )}
    >
      {nothing ? (
        <EmptyState icon="🧺" title={COPY.nothingSpare} action={<Button onClick={() => nav.go('/', { replace: true })}>{COPY.backToBag}</Button>} />
      ) : (
        <div className="flex flex-col gap-5 pb-4">
          <section className="flex flex-col gap-2.5" data-testid="suggested">
            <Heading>{COPY.suggested}</Heading>
            <p className="-mt-1.5 px-1 text-sm leading-snug text-ink-2">{suggested.length ? COPY.suggestedHint : COPY.noSuggested}</p>
            <ul className="flex flex-col gap-2">{suggested.map(row)}</ul>
          </section>
          {rest.length > 0 && (
            <section className="flex flex-col gap-2.5" data-testid="others">
              <button type="button" className="gear-row -mx-1 rounded-control font-display text-lg font-semibold" aria-expanded={open} onClick={() => setOpen(!open)}>
                <span className="flex-1">{COPY.others}</span><span className="nums text-sm text-ink-2">{rest.length}</span>
                <ChevronDown size={20} aria-hidden="true" className={cx('transition-transform', open && 'rotate-180')} />
              </button>
              {open && <ul className="flex flex-col gap-2">{rest.map(row)}</ul>}
            </section>
          )}
          <p className="px-1 text-sm leading-snug text-ink-2">{COPY.tidyFoot}</p>
        </div>
      )}
    </Frame>
  );
}
