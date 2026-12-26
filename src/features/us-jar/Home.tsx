// The jar on its shelf, what is in it for me, and the way into everything (spec 3.1).
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { Settings2 } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useConnection } from '@/core/sdk';
import { notify } from '@/core/services';
import {
  Avatar, Badge, Button, Card, Chip, EmptyState, IconButton, ListRow, OtterAvatar, PartnerGate, Row, Screen, Section, Sheet, Skeleton, Stack,
} from '@/core/ui';
import { openThanks, SyncWave, useReactions, type ThanksView } from '@/kits/us-common-kit';
import { memberOf, useJar, type JarState } from './context';
import { COPY } from './content/copy';
import { Glass } from './Glass';
import { toneOf } from './glass';
import { currentPourDay, isJarDay, WEEKDAYS } from './jarDays';
import { JarVessel } from './JarVessel';
import { orderOf, panesOf } from './mosaic';
import { Pane } from './Pane';
import { background, pieceLabel, RevealCard } from './PieceCard';
import { flat, inJar, justLanded, mineOf, pourOffered, trayOf, yoursInJar } from './pieces';
import { CHIMES } from './pour';
import { noteRef } from './refs';
import { SettingsSheet } from './SettingsSheet';

const clink = (mine: boolean): void => {
  sfx.play('place');
  sfx.tone(1568, 0.07, { volume: 0.4, delay: 0.04 });
  if (mine) haptics.light();
};

export function Home(): ReactElement {
  const jar = useJar();
  const { me, partner, profile, today, all, ready, partnerPour, dropped, setDropped } = jar;
  const nav = useNav();
  const [settings, setSettings] = useState(false);
  const [yours, setYours] = useState(false);
  const [reveal, setReveal] = useState<{ id: string; open: boolean; turned: boolean } | null>(null);
  const [flying, setFlying] = useState<ThanksView | null>(null);
  const [mountedAt] = useState(now);
  const mosaicCard = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const read = (): void => {
      if (document.visibilityState === 'visible') background('marking the inbox read', notify.markAllRead('us-jar'));
    };
    read();
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, []);

  const pieces = useMemo(() => inJar(all), [all]);
  const mine = useMemo(() => mineOf(all, me.id, today), [all, me.id, today]);
  const tray = useMemo(() => trayOf(mine), [mine]);
  const landed = useMemo(() => justLanded(all, now()), [all]);
  const given = useMemo(() => yoursInJar(all, me.id), [all, me.id]);
  const ordered = useMemo(() => orderOf(all), [all]);
  const progress = useMemo(() => panesOf(ordered).at(-1), [ordered]);
  const drops = useMemo(() => (dropped ? [dropped] : []), [dropped]);

  const jarDay = isJarDay(today, profile.jarDay);
  const offered = pourOffered(mine, today, profile.jarDay);
  const joining = partner !== null && partnerPour !== null;
  const shown = reveal ? all.find((t) => t.id === reveal.id) : undefined;

  const turn = (t: ThanksView): void => {
    if (t.openedAt) return;
    setReveal((r) => (r ? { ...r, turned: true } : r));
    background('turning over a piece', openThanks(t.id));
    sfx.tone(CHIMES[0], 0.6, { volume: 0.5 });
    haptics.tap();
  };
  const closeReveal = (): void => {
    if (reveal?.open && reveal.turned && shown) setFlying(shown);
    setReveal((r) => (r ? { ...r, open: false } : r));
  };

  return (
    <Screen
      title={COPY.title}
      actions={<IconButton label={COPY.settings} icon={Settings2} onClick={() => setSettings(true)} />}
      footer={<PartnerGate compact>{<Button variant="primary" size="lg" block icon="🫙" onClick={() => nav.go('/new')}>{COPY.dropIn}</Button>}</PartnerGate>}
    >
      <Stack gap={5}>
        <div className="flex flex-col items-center gap-2">
          <JarVessel
            pieces={pieces}
            open={jarDay || joining}
            rocking={jarDay && offered}
            dropIds={drops}
            onLand={(ids) => {
              // Glass that was only slow to load falls in without a sound; what has just been given clinks.
              const heard = all.filter((t) => ids.includes(t.id) && (t.id === dropped || t.at >= mountedAt));
              if (heard.length) clink(heard.some((t) => t.from === me.id));
              if (dropped && ids.includes(dropped)) setDropped(null);
            }}
          />
          <button type="button" className="inline-flex min-h-11 items-center" onClick={() => setSettings(true)}>
            <Chip icon="🌊">{jarDay ? COPY.itsJarDay : COPY.jarDayIs(WEEKDAYS[profile.jarDay])}</Chip>
          </button>
          {ready && partner && all.length === 0 ? <p className="text-center text-ink-2">{COPY.empty}</p> : null}
        </div>

        {!ready ? (
          <Stack gap={3} aria-hidden="true">
            <Skeleton height={64} />
            <Skeleton height={64} />
          </Stack>
        ) : (
          <>
            {!partner ? <EmptyState compact icon="🫙" title={COPY.unpairedTitle} body={COPY.unpairedBody} /> : null}

            {joining ? (
              <Card tone="accent" className="usj-in">
                <Row gap={3}>
                  <span className="flex shrink-0">
                    <OtterAvatar look={me.otter} size={52} mood="happy" />
                    <span className="-ml-3"><OtterAvatar look={partner.otter} size={52} mood="excited" /></span>
                  </span>
                  <p className="min-w-0 flex-1 font-display text-lg leading-tight text-ink">{COPY.atTheJar(partner.name)}</p>
                  <Button onClick={() => nav.go(`/pour/${partnerPour}`)}>{COPY.join}</Button>
                </Row>
              </Card>
            ) : offered ? (
              <Card tone="primary" className="usj-in">
                <Stack gap={3}>
                  <p className="font-display text-xl text-ink">{COPY.ready}</p>
                  <Button variant="primary" block onClick={() => nav.go(`/pour/${currentPourDay(today, profile.jarDay, all) ?? today}`)}>{COPY.tipOut}</Button>
                </Stack>
              </Card>
            ) : jarDay && partner ? (
              <Card variant="flat">
                <Row justify="between">
                  <p className="font-display text-lg text-ink">{COPY.itsJarDay}</p>
                  <Button variant="ghost" onClick={() => nav.go('/new?hold=1')}>{COPY.dropOne}</Button>
                </Row>
              </Card>
            ) : null}

            {tray.length ? (
              <Section title="For you" className="mt-1">
                <div className="flex flex-wrap items-center gap-2" data-tray>
                  {tray.map((t) => (
                    <button key={t.id} type="button" className="grid min-h-11 min-w-11 place-items-center active:scale-95" aria-label={`Turn over a ${t.kind === 'stamp' ? 'chip' : 'piece'} from ${memberOf(jar, t.from)?.name ?? 'your partner'}`} onClick={() => setReveal({ id: t.id, open: true, turned: false })}>
                      <Glass seed={t.id} size={t.kind === 'stamp' ? 34 : 56} frosted className="usj-breathe" />
                    </button>
                  ))}
                </div>
              </Section>
            ) : null}

            {mine.held.length ? <p className="text-center text-ink-2">{COPY.tucked}</p> : null}

            {landed.length ? (
              <Section title="Just landed" className="mt-1">
                <div className="flex flex-wrap gap-3">
                  {landed.map((t) => <Landed key={t.id} t={t} jar={jar} onOpen={() => nav.go(`/note/${t.id}`)} />)}
                </div>
              </Section>
            ) : null}

            <div ref={mosaicCard}>
              <Card onClick={() => nav.go('/mosaic')}>
                <Row gap={4}>
                  {progress ? <span className="block w-24 shrink-0" aria-hidden="true"><Pane template={progress.template} pieces={progress.pieces} kept={jar.kept} label="" /></span> : null}
                  <span className="min-w-0 flex-1 text-left">
                    {ordered.length ? (
                      <>
                        <span className="block text-ink-2">{COPY.mosaic}</span>
                        <span className="block font-display text-2xl text-ink">{ordered.length} {ordered.length === 1 ? 'piece' : 'pieces'}</span>
                      </>
                    ) : (
                      <span className="block text-ink-2">{COPY.mosaicEmpty}</span>
                    )}
                  </span>
                </Row>
              </Card>
            </div>

            {given.length ? <YoursRow onOpen={() => setYours(true)} /> : null}
          </>
        )}
      </Stack>

      <Sheet open={reveal?.open === true && shown !== undefined} onClose={closeReveal} label="A piece of sea glass">
        {shown ? <RevealCard t={shown} onTurn={() => turn(shown)} /> : null}
      </Sheet>
      <Sheet open={yours && given.length > 0} onClose={() => setYours(false)} title={COPY.yours} description={partner ? COPY.yoursHeader(partner.name) : undefined}>
        <ul className="flex flex-col gap-4 pb-2">
          {given.map((t) => (
            <li key={t.id} className="flex gap-3">
              <Glass seed={t.id} tone={toneOf(t)} size={36} />
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{flat(t)}</p>
                {t.holdForJarDay ? <Badge tone="cove" className="mt-1">{COPY.forJarDay}</Badge> : null}
              </div>
            </li>
          ))}
        </ul>
      </Sheet>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
      {flying ? <Flight t={flying} to={mosaicCard.current} onDone={() => setFlying(null)} /> : null}
    </Screen>
  );
}

function YoursRow({ onOpen }: { onOpen(): void }): ReactElement {
  const { pendingWrites } = useConnection();
  return <ListRow title={COPY.yours} trailing={<SyncWave pending={pendingWrites > 0} size={20} />} chevron onClick={onOpen} />;
}

function Landed({ t, jar, onOpen }: { t: ThanksView; jar: JarState; onOpen(): void }): ReactElement {
  const { mine, theirs } = useReactions(noteRef(t.id));
  const emoji = t.to === jar.me.id ? mine : theirs;
  return (
    <button type="button" className="relative grid size-18 place-items-center active:scale-95" aria-label={`${pieceLabel(jar, t)}${emoji ? `, reaction ${emoji}` : ''}`} onClick={onOpen}>
      <Glass seed={t.id} tone={toneOf(t)} size={60} chip={t.kind === 'stamp'} />
      <span className="absolute bottom-0 left-0"><Avatar member={memberOf(jar, t.from)} size={20} decorative /></span>
      {emoji ? <span aria-hidden="true" className="absolute top-0 right-0 grid size-7 place-items-center rounded-pill bg-surface text-base shadow-card">{emoji}</span> : null}
    </button>
  );
}

/** A turned piece leaves my hands for the mosaic card. */
function Flight({ t, to, onDone }: { t: ThanksView; to: HTMLElement | null; onDone(): void }): ReactElement | null {
  const reduced = useReducedMotion();
  const done = useRef(onDone);
  useEffect(() => {
    if (reduced || !to) done.current();
  }, [reduced, to]);
  if (reduced || !to) return null;
  const r = to.getBoundingClientRect();
  const start = { x: window.innerWidth / 2 - 48, y: window.innerHeight * 0.55 };
  const endY = Math.min(Math.max(r.top + r.height / 2 - 48, 0), window.innerHeight - 96);
  return (
    <motion.span
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-50"
      initial={{ x: start.x, y: start.y, scale: 1, opacity: 1 }}
      animate={{ x: r.left + 16, y: endY, scale: 0.2, opacity: 0.6 }}
      transition={{ duration: 0.4, ease: 'easeInOut' }}
      onAnimationComplete={onDone}
    >
      <Glass seed={t.id} tone={toneOf(t)} size={96} chip={t.kind === 'stamp'} />
    </motion.span>
  );
}
