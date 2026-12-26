// While you were ashore: three cards for the one who is back, a gift, and one button that ends it. The screen never
// says how long it was; only a screen reader hears the section's name.
import { useEffect, useRef, useState } from 'react';
import { floatText, haptics, prefersReducedMotion, sfx } from '@/core/fx';
import { go } from '@/core/nav';
import { LABEL } from '@/core/copy';
import { Button, Card } from '@/core/ui';
import type { ReportCard } from '../types';
import { hash32 } from '../logic/hash';
import { useAshoreCards, useStore } from '../hooks';
import type { Receipt } from '../port';
import { bank, num, text } from '../strings';
import { Scene } from './Scenes';
import { useParts } from './parts';

function CompactCard({ card }: { card: ReportCard }) {
  const inner = (
    <>
      <Scene scene={card.scene} compact n={5} />
      <span className="flex flex-col gap-1 p-4">
        <span className="font-display text-lg leading-tight font-semibold text-ink">{card.title}</span>
        <span className="leading-snug text-ink-2">{card.line}</span>
      </span>
    </>
  );
  const { link } = card;
  // The row scrolls sideways; above about 150% text it stands up as a column instead.
  const box = 'flex w-[17rem] shrink-0 snap-start flex-col justify-start overflow-hidden text-left @max-[15em]:w-full';
  return link ? (
    <Card padded={false} onClick={() => go(link)} className={box}>{inner}</Card>
  ) : (
    <Card padded={false} className={box}>{inner}</Card>
  );
}

function Clam({ open }: { open: boolean }) {
  return (
    <svg width="60" height="52" viewBox="0 0 60 52" aria-hidden="true" className="shrink-0 overflow-visible">
      <g className="origin-[30px_36px] transition-transform duration-300 ease-squish" style={{ transform: open ? 'rotate(-32deg)' : 'none' }}>
        <path d="M4 34Q6 8 30 8t26 26Z" className="fill-pearl-soft stroke-pearl" strokeWidth="3" strokeLinejoin="round" />
        <path d="M30 32V12M19 32 14 16M41 32l5-16" className="stroke-pearl" strokeWidth="2" strokeLinecap="round" opacity=".6" />
      </g>
      {open && <circle cx="30" cy="33" r="7" className="fill-shell stroke-surface" strokeWidth="2" />}
      <path d="M4 36h52q-4 13-26 13T4 36Z" className="fill-pearl-soft stroke-pearl" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

function GiftRow({ line, offered, receipt, onOpen }: { line: string; offered: boolean; receipt: Receipt | null; onOpen(): Promise<Receipt | null> }) {
  const { RewardChips } = useParts();
  const box = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div ref={box} className="oh-card flex items-center gap-3" data-variant="flat" data-pad="md" data-tone="pearl">
      <Clam open={!offered} />
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ink">{offered ? text('ashore.gift.title') : line}</p>
        {receipt && <RewardChips receipt={receipt} anchor="inline" />}
      </div>
      {offered && (
        <Button
          variant="accent"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const got = await onOpen();
              sfx.play('coin');
              haptics.success();
              if (got && got.shells > 0) floatText(`+${num(got.shells)}`, box.current);
            } finally {
              setBusy(false);
            }
          }}
        >
          {LABEL.open}
        </Button>
      )}
    </div>
  );
}

export function AshoreCards() {
  const cards = useAshoreCards();
  const { store } = useStore();
  const { RewardChips } = useParts();
  const row = useRef<HTMLDivElement>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const shown = cards !== null;
  useEffect(() => {
    if (!shown || prefersReducedMotion()) return;
    [...(row.current?.children ?? [])].forEach((el, i) =>
      el.animate([{ opacity: 0, translate: '48px 0' }, { opacity: 1, translate: '0 0' }], {
        duration: 320, delay: i * 90, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards',
      }));
  }, [shown]);

  // A gift that was handed over on the way out still says what it was.
  if (!cards) return receipt ? <RewardChips receipt={receipt} /> : null;
  const gift = store.ashoreView()?.gift ?? 'none';
  const seed = hash32(`${store.who()?.me}|${store.today()}`);
  const headers = bank('ashore.header');
  const gifts = bank('ashore.gift');
  return (
    <section aria-label={text('ashore.region.aria')} className="@container flex flex-col gap-3">
      <h2 className="font-display text-xl leading-tight font-semibold text-balance text-ink">{headers[seed % headers.length]}</h2>
      <div ref={row} className="scrollbar-none -mx-4 flex snap-x scroll-px-4 items-stretch gap-3 overflow-x-auto px-4 py-1 @max-[15em]:flex-col">
        {cards.map((card) => <CompactCard key={card.slot} card={card} />)}
      </div>
      {gift !== 'none' && (
        <GiftRow
          line={gifts[seed % gifts.length]}
          offered={gift === 'offered'}
          receipt={receipt}
          onOpen={async () => {
            const got = await store.openGift();
            setReceipt(got);
            return got;
          }}
        />
      )}
      <Button variant="ghost" className="self-center" onClick={() => void store.closeAshore().then((got) => setReceipt(got))}>
        {LABEL.gotIt}
      </Button>
    </section>
  );
}
