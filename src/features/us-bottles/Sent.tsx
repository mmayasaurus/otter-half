// /sent — my drafts and everything I set adrift. One list, no counts, no "opened yet?" split.
import { useMemo, useState, type ReactElement } from 'react';
import { ChevronRight, Trash2 } from 'lucide-react';
import { blobs } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, ListRow, Menu, Screen, Section, Skeleton, TimeAgo, confirmDialog } from '@/core/ui';
import { EnvelopeCard } from '@/kits/us-seal-kit';
import { snippet } from './logic';
import { LIMITS, routes } from './model';
import { MainTabs, Swatch } from './Paper';
import { deleteDraft, quietly } from './store';
import { useDrafts, useNotesLoading, useSent, useTick, type DraftRow, type Us } from './useNotes';

async function askToDelete(d: DraftRow): Promise<void> {
  if (!(await confirmDialog({ title: 'Delete this draft?', body: "It can't be brought back.", confirmLabel: 'Delete', cancelLabel: 'Keep it', danger: true }))) return;
  if (d.data.photo && !d.data.photoSealed) quietly(blobs.remove(d.data.photo.id));
  await deleteDraft(d.id);
}

export function Sent({ us }: { us: Us }): ReactElement {
  const nav = useNav();
  const sent = useSent();
  const drafts = useDrafts();
  const loading = useNotesLoading();
  const [pages, setPages] = useState(1);
  useTick();
  const shown = useMemo(() => sent.slice(0, pages * LIMITS.pageSize), [sent, pages]);
  return (
    <Screen title="Bottle Notes" headerExtra={<MainTabs value="/sent" />} footer={<Button block onClick={() => nav.go(routes.fresh)}>Write a bottle</Button>}>
      <div className="flex flex-col gap-3">
        {loading && <Skeleton variant="card" height={180} />}
        {drafts.length > 0 && (
          <Section title="Drafts">
            <Card padded={false}>
              {drafts.map((d) => (
                <div key={d.id} className="flex items-center border-b border-line pr-2 last:border-b-0" data-draft={d.id}>
                  <div className="min-w-0 flex-1">
                    <ListRow title={snippet(d.data, 50)} subtitle={<TimeAgo ts={d.data.touchedAt} />} leading={<Swatch paper={d.data.paper} sticker={d.data.sticker} />} chevron={false} onClick={() => nav.go(routes.draft(d.id))} />
                  </div>
                  <Menu label="Draft options" items={[{ label: 'Delete', icon: Trash2, danger: true, onSelect: () => void askToDelete(d) }]} />
                </div>
              ))}
            </Card>
          </Section>
        )}
        {shown.length > 0 && (
          <Section title="Set adrift">
            <div className="flex flex-col gap-2">
              {shown.map((e) => (
                <div key={e.id} data-sent-note={e.id}><EnvelopeCard envelope={e} look="bottle" size="row" onOpen={() => nav.go(routes.note(e.id))} onPress={() => nav.go(routes.note(e.id))} /></div>
              ))}
              {sent.length > shown.length && <Button variant="ghost" onClick={() => setPages((p) => p + 1)}>Show more</Button>}
            </div>
          </Section>
        )}
        {!loading && sent.length === 0 && (
          <EmptyState icon="💌" title="Nothing set adrift yet" body={`Write ${us.name} something for now, for Friday, or for a day you can't see coming.`} />
        )}
        <Card padded={false}><ListRow title="Open-when stash" clamp={false} subtitle="Letters for moments you can't be there for" leading="🧺" trailing={<ChevronRight size={18} aria-hidden="true" />} onClick={() => nav.go(routes.stash)} /></Card>
      </div>
    </Screen>
  );
}
