// The ideas library: 120 small goals, so nobody starts from a blank field.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { link, useNav } from '@/core/nav';
import { Badge, Button, Card, Chip, EmptyState, ListRow, Screen, Sheet, Skeleton, Stack, TextField, toast } from '@/core/ui';
import { saveCareItem, useShareDefault } from '@/kits/pet-cove-kit';
import { NOT_SAVED, saveProblem } from '../actions';
import { AREAS, DEFAULT_ICON, areaOf, isAreaId } from '../content/areas';
import type { AreaId } from '../content/areas';
import type { GoalIdea } from '../content/ideas';
import { useIdeas, useInstalled, useMyGoals } from '../hooks';
import { draftFromIdea, filterIdeas, hasIdea } from '../logic/ideas';
import { launchLabel } from '../logic/launch';
import { launchById } from '../content/launches';
import { GOAL_LIMITS, anchorSentence, asSentence, itemInputFromDraft, scheduleSummary, scheduleTag } from '../logic/schedule';

export default function Ideas(): ReactNode {
  const nav = useNav();
  const { ideas, status, retry } = useIdeas();
  const { active, meId } = useMyGoals();
  const installed = useInstalled();
  const [share] = useShareDefault('goals');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<GoalIdea | null>(null);
  const [busy, setBusy] = useState(false);
  const asked = nav.query.get('area');
  const area = isAreaId(asked) ? asked : null;
  const low = nav.query.get('low') === '1';
  const titles = useMemo(() => active.map((i) => i.title), [active]);
  const found = useMemo(() => filterIdeas(ideas ?? [], { area, low, query }), [ideas, area, low, query]);

  const show = (next: { area?: AreaId; low?: boolean }): void =>
    nav.go(next.area ? `/ideas?area=${next.area}` : next.low ? '/ideas?low=1' : '/ideas', { replace: true });

  // Arriving by a link, the chosen filter may be far along the row: bring it to the middle.
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = chips.current;
    const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !chosen) return;
    const off = chosen.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - chosen.offsetWidth) / 2;
    row.scrollLeft += off;
  }, [area, low]);

  const add = async (idea: GoalIdea): Promise<void> => {
    if (active.length >= GOAL_LIMITS.activeGoals) {
      toast(`Your kelp bed is full at ${GOAL_LIMITS.activeGoals}. Tuck one away to plant another.`, { action: { label: 'See them', onClick: () => nav.go('/tucked') } });
      return;
    }
    setBusy(true);
    try {
      const saved = await saveCareItem(itemInputFromDraft(draftFromIdea(idea, share), { ownerId: meId, toLink: link, defaultIcon: DEFAULT_ICON }));
      setOpen(null);
      sfx.play('place');
      haptics.tap();
      toast('Planted.', { action: { label: 'Open', onClick: () => nav.go(`/goal/${encodeURIComponent(saved.id)}`) } });
    } catch (error) {
      console.warn('[pet-goals] an idea was not saved', error);
      toast(saveProblem(error, NOT_SAVED));
    } finally {
      setBusy(false);
    }
  };

  const taken = open !== null && hasIdea(titles, open);
  const target = launchById(open?.launchId);
  return (
    <Screen title="Goal ideas" headerExtra={
      <div>
        <TextField label="Search ideas" hideLabel placeholder="Search ideas" value={query} onChange={setQuery} leading={<Search size={18} aria-hidden="true" />} clearable type="search" />
        <div ref={chips} className="scrollbar-none -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Show">
          <Chip selected={!area && !low} onClick={() => show({})}>All</Chip>
          <Chip selected={low} icon="🪫" onClick={() => show(low ? {} : { low: true })}>Low battery</Chip>
          {AREAS.map((a) => <Chip key={a.id} selected={area === a.id} icon={a.emoji} onClick={() => show(area === a.id ? {} : { area: a.id })}>{a.name}</Chip>)}
        </div>
      </div>
    }>
      {area && <p className="mb-4 text-ink-2">{areaOf(area)?.blurb}</p>}
      {low && <p className="mb-4 text-ink-2">For days when the tank is nearly empty. All of these are gentle from the start.</p>}
      {status === 'loading' ? (
        <Stack gap={3}>{[0, 1, 2, 3, 4, 5].map((n) => <Skeleton key={n} variant="block" height={76} />)}</Stack>
      ) : status === 'error' ? (
        <EmptyState icon="📚" title="The library is out of reach" body="It needs a signal the first time. Your own goals don't." action={<Button onClick={retry}>Try again</Button>} />
      ) : found.length === 0 ? (
        <EmptyState icon="🔎" title="Nothing by that name." body="Write your own?" action={<Button onClick={() => nav.go(`/new?title=${encodeURIComponent(query.trim())}`)}>Write my own</Button>} />
      ) : (
        <Card padded={false}>
          {found.map((i) => (
            <ListRow key={i.id} leading={i.icon} title={i.title} clamp={false} subtitle={`Tiny: ${i.tiny}`} onClick={() => setOpen(i)}
              trailing={hasIdea(titles, i) ? <Badge tone="good">In your Forage</Badge> : <span className="max-w-20 text-right text-xs font-bold text-ink-2">{scheduleTag(i.schedule)}</span>} />
          ))}
        </Card>
      )}
      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open ? `${open.icon} ${open.title}` : undefined} label="Goal idea"
        footer={open && (taken ? <p className="py-2 text-center font-bold text-ink-2">In your Forage</p> : (
          <Stack gap={2}>
            <Button block loading={busy} onClick={() => void add(open)}>Add as is</Button>
            <Button block variant="secondary" disabled={busy} onClick={() => { const { id } = open; setOpen(null); nav.go(`/new?idea=${id}`); }}>Tweak first</Button>
          </Stack>
        ))}>
        {open && (
          <Stack gap={3}>
            <p className="text-ink"><span className="font-bold">Tiny:</span> {asSentence(open.tiny)} <span className="text-ink-2">Counts exactly the same.</span></p>
            {open.anchorCue && <p className="text-ink-2">{anchorSentence(open.anchorCue, open.title)}</p>}
            <div className="flex flex-wrap gap-2">
              <Badge>{scheduleSummary(open.schedule)}</Badge>
              <Badge>{areaOf(open.area)?.emoji} {areaOf(open.area)?.name}</Badge>
              {target && installed(target.module) && <Badge>Opens {launchLabel(link(target.module, target.path))}</Badge>}
            </div>
          </Stack>
        )}
      </Sheet>
    </Screen>
  );
}
