// One entry. Whose view it is comes from the data: mine, my partner's shared copy, or nothing at all (spec 3.4).
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, Screen, Section, Skeleton, Stack, confirmDialog, cx, formatDay } from '@/core/ui';
import { ShareDial } from '@/kits/pet-cove-kit';
import { clock } from '../ui/clock';
import { STATES } from '../content/states';
import { wordLabel } from '../content/words';
import { depth, depthPhrase } from '../pad';
import { seenOn } from '../seen';
import { buildShared } from '../share';
import { clearInboxFor, deleteEntry, setShare, takeBack, useMyEntries, useMyEntry, useReactions, useSeen, useShared } from '../store';
import type { Who } from '../store';
import type { EntryRow, ReactionRow, SharedRow } from '../types';
import { NothingHere } from '../ui/NothingHere';
import { KeptList, ReactionList } from '../ui/ReactionList';
import { ReactionTray } from '../ui/ReactionTray';
import { SeaBadge } from '../ui/SeaGlyph';
import { IntentLine, Note, SharedCard, TagRow } from '../ui/SharedCard';
import { EditSheet } from './EditSheet';

const when = (at: number): string => `${formatDay(at, now())}, ${clock(at)}`;

function OwnerView({ who, entry, reactions }: { who: Who; entry: EntryRow; reactions: ReactionRow[] }): ReactNode {
  const nav = useNav();
  const { entries } = useMyEntries();
  const [seen, setSeen] = useSeen();
  const [since] = useState(() => seenOn(seen, entry.id)); // what was new when I arrived stays new until I leave
  const [editing, setEditing] = useState(false);
  const name = who.partner?.name;
  const newest = reactions.reduce((n, r) => Math.max(n, r.at), 0);
  useEffect(() => {
    if (!newest) return;
    setSeen({ entryId: entry.id, at: newest });
    clearInboxFor(entry.id, 'owner');
  }, [newest, entry.id, setSeen]);

  const remove = async (): Promise<void> => {
    const ok = await confirmDialog({ title: 'Delete this entry?', body: entry.share === 'full' && name ? `It goes from your notebook, and from ${name}'s side too.` : 'It goes from your notebook for good.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    nav.back();
    await deleteEntry(who, entry);
  };
  return (
    <Screen title={when(entry.at)} actions={<Button size="sm" variant="secondary" onClick={() => setEditing(true)}>Edit</Button>}>
      <Stack gap={6}>
        <Card>
          <div className="flex items-center gap-4">
            <SeaBadge state={entry.state} size={72} />
            <div className="min-w-0">
              <p className={cx('font-display text-2xl font-semibold leading-tight', STATES[entry.state].text)}>{depthPhrase(entry.state, depth(entry.x, entry.y))}</p>
              {entry.word && <p className="wrap-anywhere text-lg font-bold text-ink">{wordLabel(entry.word, entry.wordCustom)}</p>}
            </div>
          </div>
          {(entry.note || entry.tags.length > 0 || entry.intent) && <div className="mt-4 grid gap-3">{entry.note && <Note text={entry.note} />}<TagRow tags={entry.tags} /><IntentLine intent={entry.intent} /></div>}
        </Card>

        {name && reactions.length > 0 && <ReactionList who={who} reactions={reactions} name={name} since={since} />}

        {name && (
          <Section className="mt-0" title="Who sees this">
            <ShareDial value={entry.share} category="checkin" onChange={(share) => { if (share !== entry.share) void setShare(who, entry, { share }); }} />
            {entry.share === 'full' && (
              <div className="mt-4">
                <h3 className="mb-2 font-bold text-ink">What {name} sees</h3>
                <SharedCard shared={buildShared(entry, who.me.id)} name={who.me.name} label={`What ${name} sees`} />
                <Button variant="ghost" className="-ml-2 mt-2" onClick={() => void takeBack(who, entry)}>Take it back</Button>
              </div>
            )}
          </Section>
        )}
        {entry.kept && <KeptList kept={entry.kept} />}
        <Button variant="ghost" className="mx-auto text-bad" onClick={() => void remove()}>Delete this entry</Button>
      </Stack>
      <EditSheet open={editing} onClose={() => setEditing(false)} who={who} entry={entry} entries={entries} />
    </Screen>
  );
}

function PartnerView({ who, shared, reactions, name }: { who: Who; shared: SharedRow; reactions: ReactionRow[]; name: string }): ReactNode {
  const [, setSeen] = useSeen();
  const replies = reactions.filter((r) => r.reply).length;
  useEffect(() => {
    setSeen({ shareId: shared.id });
    clearInboxFor(shared.id, 'partner');
  }, [shared.id, replies, setSeen]);
  return (
    <Screen title={`From ${name}`} subtitle={when(shared.at)}>
      <Stack gap={6}>
        <SharedCard shared={shared} name={name} />
        <ReactionTray who={who} shared={shared} sent={reactions} name={name} />
      </Stack>
    </Screen>
  );
}

export default function EntryDetail({ id, who }: { id: string; who: Who }): ReactNode {
  const nav = useNav();
  const { shared, loading: sharedLoading } = useShared();
  const theirs = who.partner ? shared.find((s) => s.id === id && s.by === who.partner?.id) : undefined;
  const { entry, loading } = useMyEntry(id, nav.query.get('m'));
  const reactions = useReactions().filter((r) => r.entryId === id);
  if (entry) return <OwnerView key={id} who={who} entry={entry} reactions={reactions.filter((r) => r.from !== who.me.id)} />;
  if (theirs && who.partner) return <PartnerView key={id} who={who} shared={theirs} reactions={reactions.filter((r) => r.from === who.me.id)} name={who.partner.name} />;
  if (loading || sharedLoading) return <Screen title="Fluff-Up"><Skeleton className="h-40 rounded-card" /></Screen>;
  return <NothingHere />;
}
