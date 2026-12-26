// The menu: something that fits how long I have and what I want from it, in one or two taps.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Settings2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useReducedMotion } from '@/core/fx';
import { rng } from '@/core/gamekit';
import { now, useConnection, useMe } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Button, Card, Chip, EmptyState, IconButton, ListRow, Screen, SegmentedControl } from '@/core/ui';
import { useWarmth } from '@/kits/pet-cove-kit';
import { Otter } from '@/kits/pet-otter-kit';
import { useInstalled, useQuery } from '../bridge';
import { COPY, HERO_LINES, LEE_COPY } from '../content/lines';
import { entryRoute } from '../logic/links';
import { ENTRIES, variantOf, visibleEntries } from '../logic/menu';
import { OPENED_HERE, carry, parseFrom, withQuery } from '../logic/params';
import { drainOutbox, useOutboxCount, useRecents, useUiPrefs } from '../store';
import type { BucketFilter, IntentFilter } from '../types';
import { LeeGlyph } from '../ui/LeeGlyph';
import { LeeShelf } from '../ui/LeeShelf';
import { ToolRow } from '../ui/ToolRow';
import { WaterLine } from '../ui/WaterLine';
import { SettingsSheet } from './SettingsSheet';

const INTENTS: { value: IntentFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'settle', label: 'Settle' },
  { value: 'focus', label: 'Focus' },
  { value: 'sleep', label: 'Sleep' },
  { value: 'lift', label: 'Lift' },
];
const BUCKETS: { value: BucketFilter; label: ReactNode; ariaLabel?: string }[] = [
  { value: 'any', label: 'Any' },
  { value: 'quick', label: <span className="block leading-tight whitespace-normal">Up to a minute</span>, ariaLabel: 'Up to a minute' },
  { value: 'mid', label: '2 to 3 min' },
  { value: 'long', label: '5 min' },
];
const isIntent = (v: string | undefined): v is IntentFilter => INTENTS.some((i) => i.value === v);

export function Menu() {
  const nav = useNav();
  const query = useQuery();
  const me = useMe();
  const today = useToday();
  const reduced = useReducedMotion();
  const { online } = useConnection();
  const { gentleDay } = useWarmth();
  const recents = useRecents();
  const waiting = useOutboxCount();
  const [ui] = useUiPrefs();

  const [intent, setIntent] = useState<IntentFilter>(() => (isIntent(query.intent) ? query.intent : 'all'));
  const [bucket, setBucket] = useState<BucketFilter>('any');
  const [settings, setSettings] = useState(false);
  const [leeOpen, setLeeOpen] = useState(false);
  const [nowMs] = useState(now);

  // Rows slide in on the first paint only, never when a filter changes.
  const [fresh, setFresh] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setFresh(false), 700);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (online) void drainOutbox();
  }, [online]);

  const kept = carry(query);
  delete kept.lee; // only the shelf's own links carry it
  delete kept.via;
  const pinned = query.shelf === 'lee' || gentleDay || ui.leePinned;
  const lee = useRef<HTMLDivElement>(null);
  const [reveal, setReveal] = useState(0);
  useEffect(() => {
    if (reveal === 0) return;
    lee.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    lee.current?.focus({ preventScroll: true });
  }, [reveal, reduced]);
  const showLee = () => {
    setLeeOpen(true);
    setReveal((n) => n + 1);
  };

  const origin = parseFrom(kept.from);
  const originHere = useInstalled(origin?.module);
  // In place of this menu, not on top of it: Back over there must not lead here again.
  const back = origin && originHere ? () => nav.open(origin.module, origin.path, { replace: true }) : true;

  const entries = visibleEntries(ENTRIES, { intent, bucket, recents, nowMs });
  const openFromLee = (route: string) => {
    // Whoever comes back from the Lee finds the shelf open, also when it was opened here at the end of the list.
    if (!pinned) nav.go(withQuery('/', { shelf: 'lee', ...kept }), { replace: true });
    nav.go(route);
  };
  const shelf = <LeeShelf kept={{ ...kept, ...OPENED_HERE }} onOpen={openFromLee} />;

  return (
    <Screen
      title="Still Water"
      subtitle={<span className="pcl-subtitle">{COPY.subtitle}</span>}
      back={back}
      actions={
        <>
          <IconButton className="pcl-head-key" label={LEE_COPY.title} icon={<LeeGlyph />} onClick={showLee} />
          <IconButton className="pcl-head-key" label="Settings" icon={Settings2} onClick={() => setSettings(true)} />
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-4" data-still={reduced ? 'true' : undefined}>
        {pinned && <div ref={lee} tabIndex={-1} className="scroll-mt-4 outline-none">{shelf}</div>}

        <div className="relative -mx-4 overflow-hidden">
          {/* The water covers the last 24 px: the otter floats in it, the words stay clear of it at any text size. */}
          <div className="relative z-1 flex items-end gap-3 px-4">
            <div className="shrink-0"><Otter memberId={me.id} pose="float" face="calm" size={120} className="-mx-3 -mt-3" animate /></div>
            <p className="min-w-0 self-center pb-[28px] font-display text-lg leading-snug text-balance text-ink">{HERO_LINES[rng(today + me.id).int(0, HERO_LINES.length - 1)]}</p>
          </div>
          <WaterLine className="-mt-[24px]" />
        </div>
        {waiting > 0 && <p role="status" className="-mt-1 text-center text-sm text-ink-2">{COPY.kept}</p>}

        <div className="flex flex-col gap-3">
          <div role="group" aria-label="What for" className="flex flex-wrap gap-x-1.5 gap-y-2">
            {INTENTS.map((i) => (
              <Chip key={i.value} className="px-2.75!" selected={intent === i.value} onClick={() => setIntent(i.value)}>{i.label}</Chip>
            ))}
          </div>
          <SegmentedControl label="How long" size="sm" options={BUCKETS} value={bucket} onChange={setBucket} />
        </div>

        {entries.length === 0 ? (
          <EmptyState
            icon="🌊"
            title={COPY.emptyTitle}
            body={COPY.emptyBody}
            action={<Button variant="secondary" onClick={() => { setIntent('all'); setBucket('any'); }}>{COPY.emptyAction}</Button>}
          />
        ) : (
          <Card padded={false}>
            <ul aria-label="Ways to settle" className="divide-y divide-line">
              {entries.map((entry, i) => (
                <li key={entry.id} data-entry={entry.id} className={fresh ? 'pcl-row-in' : undefined} style={fresh ? { animationDelay: `${i * 20}ms` } : undefined}>
                  <ToolRow
                    entry={entry}
                    recent={recents.find((r) => r.entry === entry.id)}
                    onOpen={() => nav.go(entryRoute(entry, variantOf(recents, entry.id), { ...kept, ...OPENED_HERE }))}
                  />
                </li>
              ))}
            </ul>
          </Card>
        )}

        {!pinned && (
          <div ref={lee} tabIndex={-1} className="scroll-mt-4 outline-none">
            {leeOpen ? shelf : (
              <Card padded={false}>
                <ListRow
                  leading={<span className="text-tone"><LeeGlyph size={28} /></span>}
                  title={LEE_COPY.title}
                  subtitle={LEE_COPY.rowSub}
                  clamp={false}
                  trailing={<ChevronDown size={20} className="text-ink-3" aria-hidden="true" />}
                  onClick={() => setLeeOpen(true)}
                />
              </Card>
            )}
          </div>
        )}

        <div className="flex justify-center">
          <Button variant="ghost" onClick={() => nav.go(withQuery('/breath', kept))}>All breathing patterns</Button>
        </div>
      </div>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Screen>
  );
}
