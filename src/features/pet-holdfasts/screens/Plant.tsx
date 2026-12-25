// Forty ideas and a blank page (spec 3.2).
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { PenLine } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Card, Chip, EmptyState, Screen } from '@/core/ui';
import { COPY } from '../content/copy';
import { GROUPS, TEMPLATES } from '../content/templates';
import type { TemplateGroup } from '../content/templates';
import { MAX_LIVE } from '../logic/constants';
import { useGarden } from '../logic/useGarden';
import { ModeTag } from '../ui/Glyphs';
import { FullDialog } from './Garden';

export function Plant(): ReactNode {
  const nav = useNav();
  const { live, loading } = useGarden();
  const [group, setGroup] = useState<TemplateGroup | null>(null);
  const [apart, setApart] = useState(false);
  const growing = useMemo(() => new Set(live.map((g) => g.item.title.trim().toLowerCase())), [live]);
  const shown = TEMPLATES.filter((t) => (!group || t.group === group) && (!apart || t.far));
  const full = !loading && live.length >= MAX_LIVE;
  const own = <Button icon={PenLine} variant="secondary" onClick={() => nav.go('/plant/new')}>{COPY.writeOwn}</Button>;

  return (
    <Screen title={COPY.plant} tone="cove">
      <Card tone="cove" onClick={() => nav.go('/plant/new')}>
        <span className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-control bg-surface text-tone" aria-hidden="true"><PenLine size={22} /></span>
          <span className="min-w-0"><span className="block font-bold text-ink">{COPY.writeOwn}</span><span className="block text-sm text-ink-2">{COPY.writeOwnBody}</span></span>
        </span>
      </Card>
      <div className="my-4 flex flex-wrap gap-2" role="group" aria-label={COPY.plant}>
        {GROUPS.map((g) => <Chip key={g.id} icon={g.icon} selected={group === g.id} onClick={() => setGroup(group === g.id ? null : g.id)}>{g.name}</Chip>)}
        <Chip icon="🛰️" tone="together" selected={apart} onClick={() => setApart(!apart)}>{COPY.worksApart}</Chip>
      </div>
      {shown.length === 0 ? <EmptyState title={COPY.nothingHere} action={own} /> : (
        <ul className="grid grid-cols-2 gap-3 pb-6" data-testid="templates">
          {shown.map((t) => (
            <li key={t.id} className="flex">
              <Card padded="sm" className="w-full" onClick={() => nav.go(`/plant/new?t=${t.id}`)}>
                <span className="flex h-full flex-col gap-1 text-left">
                  <span className="flex items-start justify-between gap-1">
                    <span className="text-2xl" aria-hidden="true">{t.icon}</span>
                    {growing.has(t.title.toLowerCase()) && <span className="rounded-pill bg-good-soft px-2 py-0.5 text-xs font-bold text-good">🌿 {COPY.growing}</span>}
                  </span>
                  <span className="font-bold break-words text-ink">{t.title}</span>
                  <span className="text-sm break-words text-ink-2">{t.blurb}</span>
                  <ModeTag mode={t.mode} className="mt-auto pt-1 text-xs font-bold text-tone" />
                </span>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <FullDialog open={full} onClose={() => nav.go('/', { replace: true })} />
    </Screen>
  );
}
