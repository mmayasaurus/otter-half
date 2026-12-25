// Every picture in the catalog. `?only=keepsake` narrows it to a kind, `?size=40` changes the size.
import { CATALOG, ItemArt } from '../index';

export function ArtGallery({ kind, size = 76, animate = false }: { kind?: string; size?: number; animate?: boolean }) {
  const q = new URLSearchParams(location.search);
  const only = kind ?? q.get('only');
  const px = Number(q.get('size')) || size;
  const items = Object.values(CATALOG).filter((d) => !only || only.split(',').includes(d.kind) || d.id.startsWith(only));
  return (
    <div className="flex flex-wrap gap-2">
      {items.flatMap((d) => [undefined, ...(d.variants ?? []).map((v) => v.id)].map((v) => (
        <figure key={`${d.id}#${v ?? ''}`} className="m-0 rounded-control bg-surface p-1.5 text-center" style={{ width: px + 12 }}>
          <ItemArt itemId={d.id} size={px} animate={animate} {...(v ? { variant: v } : {})} />
          <figcaption className="truncate text-[9px] text-ink-3">{d.id.replace(/^(decor|keep|postcard|stone|blanket|wrap)-/, '')}{v ? ` ${v}` : ''}</figcaption>
        </figure>
      )))}
    </div>
  );
}
