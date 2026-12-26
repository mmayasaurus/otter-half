// All Keystones: the cairn, the nearest one, everything on the way, everything settled (spec 4.16).
import { useState } from 'react';
import { X } from 'lucide-react';
import { Badge, Card, Chip, IconButton, Row, Screen, Section, SegmentedControl, Stack } from '@/core/ui';
import { Cairn, Medallion } from '../art';
import { tierWord } from '../components';
import { useLogbook, useWorld } from '../context';
import { nearestOf, useKeystones } from '../hooks';
import { t } from '../strings';
import type { KeystoneView, TierKey } from '../types';
import { KeystoneBar, Reward, openKeystone, useDateOf, waitsForTwo } from './bits';
import { PILLARS, pillarName, pillarOf, type Pillar } from './pillars';
import { useCairn } from './useCairn';

const lastRaised = (view: KeystoneView): number => Math.max(0, ...view.raisedAt.map((at) => at ?? 0));

function KeystoneRow({ view, big }: { view: KeystoneView; big?: boolean }) {
  const world = useWorld();
  const date = useDateOf();
  const { def, tier } = view;
  const done = view.next === undefined;
  const waiting = waitsForTwo(def, world?.who.members.length ?? 1);
  return (
    <Card onClick={() => openKeystone(def.id)} className="w-full text-left" {...(big ? { tone: 'shell' as const } : {})}>
      <span className="flex w-full items-start gap-3.5">
        <Medallion id={def.id} icon={def.icon} tier={tier} of={def.tiers.length} size={big ? 74 : 62} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
            <span className="font-display text-lg leading-tight font-semibold text-ink">{def.title}</span>
            {def.hidden ? <Badge tone="pearl">{t('keystone.surprise')}</Badge> : !done && !waiting && <Reward k={String(tier + 1) as TierKey} />}
          </span>
          <span className="mt-0.5 block text-sm leading-snug text-ink-2">{waiting ? t('keystone.takestwo') : def.blurb}</span>
          {done ? (
            <span className="mt-1.5 block text-sm font-bold text-good">
              {tierWord(tier)} · {t('keystone.raised', { date: date(lastRaised(view)) })}
            </span>
          ) : !waiting && <span className="mt-2 block"><KeystoneBar view={view} /></span>}
        </span>
      </span>
    </Card>
  );
}

function RevealBanner() {
  const world = useWorld();
  const { core, remember } = useLogbook();
  if (!world) return null;
  const { revealCount: ours = 0, revealOwn: own = 0, revealShells: shells = 0, keystonesBannerAt } = world.seen;
  if (ours + own === 0 || keystonesBannerAt !== undefined) return null;
  // The first sentence is the same on both phones; what is in my own pocket is said apart from it.
  const text = [
    ours > 0 && t(ours === 1 ? 'banner.one' : 'banner.text', { n: ours }),
    own > 0 && t(own === 1 ? 'banner.own.one' : 'banner.own', { n: own }),
    shells > 0 && t('banner.shells', { n: shells }),
  ].filter(Boolean).join(' ');
  return (
    <Card tone="good" padded="sm">
      <div className="flex items-start gap-2">
        <p className="flex-1 py-1.5 pl-1 text-[0.95rem] text-ink">{text}</p>
        <IconButton label={t('dismiss.aria')} icon={X} size="sm" onClick={() => remember({ keystonesBannerAt: core.ports.now() })} />
      </div>
    </Card>
  );
}

export function Keystones() {
  const world = useWorld();
  const { core: { registry } } = useLogbook();
  const date = useDateOf();
  const [whose, setWhose] = useState<'raft' | 'mine'>('raft');
  const [corner, setCorner] = useState<Pillar | 'all'>('all');
  const all = useKeystones({ scope: whose });
  const stones = useCairn(whose === 'mine');
  if (!world) return null;

  const corners = PILLARS.filter((p) => all.some((v) => pillarOf(v.def.moduleId) === p));
  const picked = corner !== 'all' && corners.includes(corner) ? corner : 'all';
  const shown = all.filter((v) => picked === 'all' || pillarOf(v.def.moduleId) === picked);
  const near = nearestOf(shown);
  const waits = (v: KeystoneView): number => (waitsForTwo(v.def, world.who.members.length) ? 1 : 0);
  const going = shown.filter((v) => v.next !== undefined && v !== near)
    .sort((a, b) => waits(a) - waits(b) || b.fraction - a.fraction || (a.def.title < b.def.title ? -1 : 1));
  const done = shown.filter((v) => v.next === undefined).sort((a, b) => lastRaised(b) - lastRaised(a));
  const earlier = world.states.filter((s) => s.mine === (whose === 'mine') && !registry.keystone(s.id) && s.state.at);
  const out = registry.keystones()
    .filter((def) => (def.scope === 'member') === (whose === 'mine') && world.keystoneView(def).secret).length;
  const n = stones.length;
  const line = whose === 'raft'
    ? n === 0 ? t('keystones.cairn.zero') : n === 1 ? t('keystones.cairn.one') : t('keystones.cairn', { n })
    : n === 0 ? t('keystones.pocket.zero') : n === 1 ? t('keystones.pocket.one') : t('keystones.pocket', { n });

  return (
    <Screen
      title={t('keystones.title')}
      headerExtra={(
        <SegmentedControl
          label={t('keystones.view.aria')} value={whose} onChange={setWhose}
          options={[{ value: 'raft', label: t('keystones.ours') }, { value: 'mine', label: t('keystones.mine') }]}
        />
      )}
    >
      <Stack gap={5}>
        <div className="flex flex-col items-center text-center">
          <Cairn stones={stones} height={150} />
          <p className="font-display text-xl font-semibold text-ink">{line}</p>
          {whose === 'mine' && <p className="text-sm text-ink-2">{t('keystones.private')}</p>}
        </div>
        <RevealBanner />
        {corners.length > 1 && (
          <Row gap={2} wrap role="group" aria-label={t('keystones.pillar.aria')}>
            <Chip selected={picked === 'all'} onClick={() => setCorner('all')}>{t('all')}</Chip>
            {corners.map((p) => <Chip key={p} selected={picked === p} onClick={() => setCorner(p)}>{pillarName(p)}</Chip>)}
          </Row>
        )}
        {all.length === 0 && <p className="py-6 text-center text-ink-2">{t(whose === 'mine' ? 'keystones.mine.empty' : 'keystones.none')}</p>}
        {near && <Section title={t('keystones.near')}><KeystoneRow view={near} big /></Section>}
        {going.length > 0 && (
          <Section title={t('keystones.going')}><Stack gap={3}>{going.map((v) => <KeystoneRow key={v.def.id} view={v} />)}</Stack></Section>
        )}
        {done.length > 0 && (
          <Section title={t('keystones.done')}><Stack gap={3}>{done.map((v) => <KeystoneRow key={v.def.id} view={v} />)}</Stack></Section>
        )}
        {picked === 'all' && earlier.length > 0 && (
          <Section title={t('keystones.earlier')} description={t('keystones.earlier.sub')}>
            <Card padded="sm">
              <Stack gap={2}>
                {earlier.map((s) => {
                  const keys = Object.keys(s.state.at ?? {}).sort();
                  const tier = Number(keys.at(-1) ?? 1) as 1 | 2 | 3;
                  return (
                    <div key={s.docId} className="flex items-center gap-3">
                      <Medallion id={s.id} icon="🪨" tier={tier} size={44} />
                      <span className="min-w-0 flex-1 font-bold text-ink">{s.state.title}</span>
                      <span className="text-sm text-ink-2">{date(s.state.at![String(tier) as TierKey]!)}</span>
                    </div>
                  );
                })}
              </Stack>
            </Card>
          </Section>
        )}
        {out > 0 && (
          <p className="pb-2 text-center text-sm text-ink-2 italic">{out === 1 ? t('keystones.surprise.one') : t('keystones.surprise', { n: out })}</p>
        )}
      </Stack>
    </Screen>
  );
}
