// The garden: everything we are growing, and what one thumb can do about it (spec 3.1).
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { PawPrint, RotateCcw, Settings2 } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useSpace } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Card, Chip, Dialog, EmptyState, Menu, Screen, Section, Sheet, Skeleton, Spinner, toast } from '@/core/ui';
import { useLowTide } from '@/kits/pet-cove-kit';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { NEIGHBOURS, NeighbourArt, neighbourLine } from '@/kits/pet-world-kit';
import { COPY, POOLS } from '../content/copy';
import { QUICK_STARTS, template } from '../content/templates';
import { ID, MAX_LIVE } from '../logic/constants';
import { clearNote, plantedKey } from '../logic/effects';
import { fill } from '../logic/text';
import { bedsOf, useGarden } from '../logic/useGarden';
import type { Growing } from '../logic/useGarden';
import { isJoinFresh } from '../logic/window';
import { GardenScene } from '../scene/GardenScene';
import { BedRow } from '../ui/BedRow';
import { JoinSheet } from '../ui/JoinSheet';
import { Moments } from '../ui/Moments';
import { useJuice } from '../ui/useJuice';
import { usePull } from '../ui/usePull';
import { useQuery } from '../ui/useQuery';
import { useTending } from '../ui/useTending';

const NONE: string[] = [];
const NOTE_MS = 6000;

export function FullDialog({ open, onClose }: { open: boolean; onClose(): void }): ReactNode {
  return <Dialog open={open} onClose={onClose} icon="🌿" title={COPY.fullTitle} body={COPY.fullBody} actions={<Button block onClick={onClose}>{COPY.okay}</Button>} />;
}

/** Something that slides in and out of the page without pushing it about. */
function Drift({ children, id }: { children: ReactNode; id: string }): ReactNode {
  const reduced = useReducedMotion();
  return (
    <motion.li key={id} layout={reduced ? false : 'position'} initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }} transition={{ duration: 0.24 }}>
      {children}
    </motion.li>
  );
}

function Barnaby(): ReactNode {
  const space = useSpace();
  const here = NEIGHBOURS.some((n) => n.id === 'barnaby');
  return (
    <div className="flex items-end justify-center gap-2 px-4">
      {here && <NeighbourArt id="barnaby" pose="wave" size={92} />}
      <p className="mb-10 max-w-48 rounded-card rounded-bl-md border border-line bg-surface px-3 py-2 text-sm font-bold text-ink shadow-card">{here ? neighbourLine('barnaby', 'greet', space.id) : COPY.emptyTitle}</p>
    </div>
  );
}

export function GardenScreen(): ReactNode {
  const nav = useNav();
  const query = useQuery();
  const garden = useGarden();
  const { live, partner, partnerName, me, at, loading, ready } = garden;
  const moodRef = useRef<() => void>(() => undefined);
  const tending = useTending(garden, useCallback(() => moodRef.current(), []));
  const { note, say } = tending;
  const juice = useJuice(garden, say, { since: true });
  moodRef.current = () => juice.setMood('side-by-side', 2000);

  const [setAside, putAside] = useMySetting<string[]>(`${ID}.setAside`, NONE);
  const resting = useLowTide().on;
  const [anyway, setAnyway] = useState(false);
  const [full, setFull] = useState(false);
  const [settings, setSettings] = useState(false);
  const [joining, setJoining] = useState<string | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const { pull, busy } = usePull(body, garden.refresh);

  // The planting moment plays once: the address is tidied as soon as it has.
  const asked = nav.path === '/' ? query.get('planted') : null;
  const [planting] = useState(asked);
  const planted = planting ? garden.find(planting) : undefined;
  const [shell, setShell] = useState(false);
  const onPlanted = useCallback(() => {
    if (planted) {
      // The very first one: Barnaby has been watching from under his shell.
      const first = live.length === 1 && planted.view.spans === 0 && garden.canopyCount === 0;
      setShell(first);
      say(`${fill(COPY.planted, { title: planted.item.title })}${first ? ` ${COPY.barnabyShy}` : ''}`);
    }
    nav.go('/', { replace: true });
  }, [planted, live.length, garden.canopyCount, say, nav]);
  useEffect(() => {
    if (!shell) return;
    const timer = setTimeout(() => setShell(false), NOTE_MS);
    return () => clearTimeout(timer);
  }, [shell]);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => say(null), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note, say]);

  const plant = (to = '/plant'): void => { if (live.length >= MAX_LIVE) setFull(true); else nav.go(to); };
  const open = (id: string): void => nav.go(`/stalk/${encodeURIComponent(id)}`);
  const empty = !loading && live.length === 0;
  const paws = live.filter((g) => g.bed.state === 'paw');
  const joins = partner ? live.filter((g) => g.bed.state === 'join' && isJoinFresh(g.item, g.live, me.id, setAside, at)) : [];
  const cards = paws.length > 0 || joins.length > 0;

  const row = (g: Growing): ReactNode => (
    <Drift key={g.item.id} id={g.item.id}>
      <BedRow g={g} garden={garden} tending={tending} onJoin={() => setJoining(g.item.id)} onOpen={() => open(g.item.id)} />
    </Drift>
  );

  return (
    <Screen
      title={COPY.title} tone="cove" padded={false} bodyRef={body}
      actions={<Menu label={COPY.menu} items={[{ label: COPY.settings, icon: Settings2, onSelect: () => setSettings(true) }]} />}
      footer={<Button variant="primary" block onClick={() => plant()}>{COPY.plant}</Button>}
    >
      {(pull > 0 || busy) && <div className="flex h-10 items-center justify-center" style={busy ? undefined : { opacity: pull }}><Spinner size={20} label={COPY.title} /></div>}
      <div className="relative">
        <GardenScene growing={loading ? [] : live} canopyCount={garden.canopyCount} me={me.id} paired={partner !== null} mood={juice.mood} fresh={juice.fresh} ripple={juice.ripple}
          planting={planted ? planting ?? undefined : undefined} onPlanted={onPlanted} onOpen={open}>
          {empty && ready ? <Barnaby /> : shell ? <div className="pointer-events-none flex justify-end pr-3" aria-hidden="true"><NeighbourArt id="barnaby" pose="gift" size={84} /></div> : null}
        </GardenScene>
        <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-4 bottom-3 flex justify-center">
          <AnimatePresence>
            {note && (
              <motion.p key={note} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="rounded-card border border-line bg-surface px-3.5 py-2 text-center text-sm font-bold text-ink shadow-card">
                {note}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="px-4 pt-4 pb-6">
        {juice.since && juice.since.length > 0 && <Moments moments={juice.since} titleOf={(id) => garden.find(id)?.item.title} onCanopy={juice.cheer} />}

        {cards && (
          <ul className="mb-4 flex flex-col gap-3" aria-live="polite">
            <AnimatePresence initial={false}>
              {paws.map((g) => (
                <Drift key={`paw-${g.item.id}`} id={`paw-${g.item.id}`}>
                  <Card tone="together">
                    <div className="flex items-center gap-3">
                      {partner && <OtterAvatar memberId={partner.id} size={56} ring />}
                      <p className="min-w-0 flex-1 font-bold break-words text-ink">{fill(COPY.pawCard, { partner: partnerName, title: g.item.title })}</p>
                    </div>
                    <Button block className="mt-3" icon={PawPrint} loading={tending.busy === g.item.id} onClick={() => tending.paw(g)}>{COPY.addPaw}</Button>
                  </Card>
                </Drift>
              ))}
              {joins.map((g) => (
                <Drift key={`join-${g.item.id}`} id={`join-${g.item.id}`}>
                  <Card>
                    <div className="flex items-center gap-3">
                      {partner && <OtterAvatar memberId={partner.id} size={56} ring />}
                      <p className="min-w-0 flex-1 break-words text-ink">{fill(g.live.mode === 'parallel' ? COPY.joinCard : COPY.joinCardShared, { partner: partnerName, title: g.item.title })}</p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button className="flex-1" variant="secondary" onClick={() => setJoining(g.item.id)}>{COPY.joinIn}</Button>
                      <Button variant="ghost" onClick={() => { void putAside([...setAside, g.item.id].slice(-50)); clearNote(plantedKey(g.item.id)); }}>{COPY.notNow}</Button>
                    </div>
                  </Card>
                </Drift>
              ))}
            </AnimatePresence>
          </ul>
        )}

        {loading ? (
          <div className="flex flex-col gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} variant="card" height={64} />)}</div>
        ) : empty ? (
          <>
            <EmptyState compact title={COPY.emptyTitle} body={COPY.emptyBody} action={<Button variant="secondary" onClick={() => plant()}>{COPY.plant}</Button>} />
            <div className="flex flex-wrap justify-center gap-2 pb-4">
              {QUICK_STARTS.map((id) => {
                const t = template(id);
                return t && <Chip key={id} icon={t.icon} onClick={() => plant(`/plant/new?t=${id}`)}>{t.title}</Chip>;
              })}
            </div>
          </>
        ) : resting && !anyway ? (
          <Card>
            <p className="text-center font-bold text-ink">{POOLS.resting[0]}</p>
            <Button block variant="ghost" className="mt-2" onClick={() => setAnyway(true)}>{COPY.showBeds}</Button>
          </Card>
        ) : (
          <Section title={COPY.beds}>
            <Card padded={false}>
              <ul className="divide-y divide-line">{bedsOf(live).map(row)}</ul>
            </Card>
          </Section>
        )}
      </div>

      <JoinSheet g={joining ? garden.find(joining) : undefined} tending={tending} onClose={() => setJoining(null)} />
      <FullDialog open={full} onClose={() => setFull(false)} />
      <Sheet open={settings} onClose={() => setSettings(false)} title={COPY.settings}>
        <p className="mb-3 text-sm text-ink-2">{COPY.bringBackHelp}</p>
        <Button block variant="secondary" icon={RotateCcw} disabled={setAside.length === 0} onClick={() => { void putAside([]); setSettings(false); toast(COPY.broughtBack); }}>{COPY.bringBack}</Button>
      </Sheet>
      {tending.toastNode}
    </Screen>
  );
}
