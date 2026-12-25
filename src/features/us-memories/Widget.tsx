// The home card (spec 3.10). Light: no sealed sides, no outbox, no forms.
import { useEffect, useMemo, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { blobs, useCollection } from '@/core/sdk';
import { Button } from '@/core/ui';
import { useKeepsakes, useUs } from '@/kits/us-common-kit';
import { RESURFACE_HEADERS } from './copy';
import { laughTitle, widgetState } from './logic';
import { COLL, ID, kindInfo, type KeepsakeMeta } from './model';
import { markResurfaced } from './resurface';
import { useSwitches, useVault, useWashed } from './washed';

export default function Widget(): ReactElement {
  const nav = useNav();
  const { today } = useUs();
  const list = useKeepsakes();
  const { laughs } = useVault();
  const { docs } = useCollection<KeepsakeMeta>(COLL.meta);
  const washed = useWashed(list, laughs, today);
  const on = useSwitches();
  const state = useMemo(() => widgetState({ ...washed, total: list.length, showEchoes: on.echoes, showLaughs: on.laughs }), [washed, list.length, on]);
  const laugh = state.row === 'laugh' ? state.laugh : null;
  useEffect(() => { if (laugh) markResurfaced(laugh, today); }, [laugh, today]);
  const open = (path: string) => () => nav.open(ID, path);

  if (state.row === 'echo') {
    const { k, label } = state.echo;
    const photo = k.photos?.[0];
    const thumb = photo ? docs.find((d) => d.id === k.id)?.data?.photos?.[photo]?.t ?? photo : null;
    return (
      <button type="button" onClick={open('/today')} className="flex min-h-14 w-full items-center gap-3 text-left" data-widget-row="echo">
        <span aria-hidden="true" className="grid size-14 flex-none place-items-center overflow-hidden rounded-control bg-surface-2 text-3xl">
          {thumb ? <img src={blobs.url(thumb)} alt="" loading="lazy" decoding="async" className="size-full object-cover" /> : kindInfo(k.kind).emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.8125rem] font-bold text-tone">{label}</span>
          <span className="line-clamp-2 font-semibold leading-snug text-ink">{k.title}</span>
        </span>
      </button>
    );
  }
  if (state.row === 'laugh') {
    return (
      <button type="button" onClick={open(`/laugh/${state.laugh.id}`)} className="block min-h-14 w-full rounded-control bg-shell-soft px-3.5 py-2.5 text-left" data-widget-row="laugh">
        <span className="block text-[0.8125rem] font-bold text-shell">{RESURFACE_HEADERS[0]}</span>
        <span className="line-clamp-2 font-semibold leading-snug text-ink">{laughTitle(state.laugh)}</span>
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2" data-widget-row="add">
      <Button variant="secondary" icon="🪵" onClick={open('/new')}>Keep a memory</Button>
      <p className="min-w-0 flex-1 basis-32 text-sm text-ink-2">{state.total === 0 ? 'The first one starts the pile' : state.total === 1 ? '1 keepsake so far' : `${state.total} keepsakes so far`}</p>
    </div>
  );
}
