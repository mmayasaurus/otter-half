// Everything that looks right without a signed-in session.
import type { ReactNode } from 'react';
import { CATALOG, ItemArt, ItemCard, PriceTag, RarityDot, dailyStall, playItemSound } from '../index';
import type { Rarity } from '../index';
import { Parcel } from '../ui/Parcel';

const H = ({ children }: { children: ReactNode }): ReactNode => <h2 className="mt-6 mb-2 text-lg">{children}</h2>;

export function CardBench(): ReactNode {
  const slots = dailyStall('2026-03-10', 'demo-raft');
  return (
    <>
      <H>A stall</H>
      <div className="grid grid-cols-2 gap-3">
        {slots.map((s) => (
          <ItemCard key={s.slot} itemId={s.itemId} {...(s.variant ? { variant: s.variant } : {})} onPress={() => playItemSound(s.itemId)}
            footer={<PriceTag price={s.price} affordable={s.slot % 3 !== 0} />} wished={s.slot === 2} owned={s.slot === 4}
            badge={s.role === 'again' ? <span className="rounded-pill bg-shell-soft px-2 py-0.5 text-xs font-bold">Back again</span> : undefined} />
        ))}
      </div>
      <H>Rows</H>
      <div className="flex flex-col gap-2">
        <ItemCard layout="row" itemId="keep-jar-of-glimmer" owned="From you" />
        <ItemCard layout="row" itemId="postcard-tall-green" variant="dusk" onPress={() => undefined} />
        <ItemCard layout="row" itemId="blanket-loom" meta={{ seed: 'demo', day: '2026-03-07', rows: 9 }} wished />
        <ItemCard layout="row" itemId="nobody-knows" />
      </div>
      <H>Rarity</H>
      <div className="flex flex-wrap gap-4">{(['common', 'uncommon', 'rare', 'treasure'] as Rarity[]).map((r) => <RarityDot key={r} rarity={r} label size={16} />)}</div>
      <H>Parcels</H>
      <div className="flex flex-wrap gap-2">{Object.values(CATALOG).filter((d) => d.kind === 'wrap').map((w) => <span key={w.id} className="flex flex-col gap-2"><Parcel wrap={w.id} size={88} /><Parcel wrap={w.id} size={88} open /><Parcel wrap={w.id} size={24} /></span>)}</div>
      <H>In a room, cropped to its cells</H>
      <div className="flex flex-wrap items-end gap-3">{['decor-bulb-lantern', 'decor-reed-mat', 'decor-driftwood-shelf', 'duo-tandem-float'].map((id) => <ItemArt key={id} itemId={id} size={(CATALOG[id]?.decor?.w ?? 1) * 44} fit="cells" animate />)}</div>
    </>
  );
}
