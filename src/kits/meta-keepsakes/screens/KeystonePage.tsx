// One Keystone: its stones, what each brings, and the way there (spec 4.16).
import { useState } from 'react';
import { Check } from 'lucide-react';
import { go } from '@/core/nav';
import { Badge, Button, Card, Currency, ProgressBar, Screen, Section, Stack, toast } from '@/core/ui';
import { Medallion } from '../art';
import { tierWord } from '../components';
import { PAIR_PEARLS, TIER_SHELLS } from '../config';
import { useLogbook, useWorld } from '../context';
import { needsBoth } from '../evaluate';
import { t } from '../strings';
import type { KeystoneView, TierKey } from '../types';
import { MissingPage, amount, progressText, useDateOf, waitsForTwo } from './bits';

function TierRow({ view, index }: { view: KeystoneView; index: number }) {
  const date = useDateOf();
  const { def } = view;
  const tier = (index + 1) as 1 | 2 | 3;
  const k = String(tier) as TierKey;
  const target = def.tiers[index]!;
  const raised = view.tier >= tier;
  const current = view.tier === index;
  const mirrorTop = 'mirror' in def.source && tier === 3;
  const pearls = tier === 3 && def.tiers.length === 3 && needsBoth(def);
  const at = view.raisedAt[index];
  return (
    <Card variant={raised ? 'raised' : 'flat'} padded="sm" as="li">
      <div className="flex items-center gap-3">
        <Medallion id={def.id} icon={def.icon} tier={raised ? tier : 0} of={tier} size={52} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="font-display text-lg leading-tight font-semibold text-ink">{tierWord(tier)}</span>
            <span className="text-sm font-bold text-ink-2">
              {mirrorTop ? t('keystone.each', { a: Math.min(target, current ? view.progress : raised ? target : 0), b: amount(def, target) }) : amount(def, target)}
            </span>
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2">
            <Currency kind="shells" amount={TIER_SHELLS[k]} size="sm" />
            {def.scope === 'raft' && <span>{t('keystone.reward.each')}</span>}
            {pearls && <Badge tone="pearl">{t('keystone.reward.pearls', { n: PAIR_PEARLS })}</Badge>}
          </p>
          {raised && at && (
            <p className="mt-1 flex items-center gap-1 text-sm font-bold text-good">
              <Check size={16} strokeWidth={3} aria-hidden="true" />{t('keystone.raised', { date: date(at) })}
            </p>
          )}
          {current && view.next !== undefined && (
            <div className="mt-2"><ProgressBar value={view.fraction} label={progressText(view)} showValue={progressText(view)} /></div>
          )}
        </div>
      </div>
    </Card>
  );
}

export function KeystonePage({ id }: { id: string }) {
  const world = useWorld();
  const { core, core: { registry }, keepsakes } = useLogbook();
  const [busy, setBusy] = useState(false);
  const def = registry.keystone(id);
  if (!world) return null;
  const view = def && world.keystoneView(def);
  if (!def || !view || view.secret) return <MissingPage />;
  const partner = world.who.members.find((m) => m !== world.who.me);
  const shown = view.tier > 0 && world.keystoneState(def)?.shown?.[String(view.tier) as TierKey];
  // Once any of its stones was shown, "only you" is no longer true.
  const told = Object.keys(world.keystoneState(def)?.shown ?? {}).length > 0;
  const mirror = 'mirror' in def.source;
  const show = (): void => {
    setBusy(true);
    keepsakes.showPartner(def.id)
      .then(() => toast(t('keystone.shown'), { icon: '🌊' }), (error: unknown) => core.ports.report('showing a stone', error))
      .finally(() => setBusy(false));
  };
  return (
    <Screen
      title={def.title}
      footer={<Button block onClick={() => go(def.link ?? `/f/${def.moduleId}`)}>{t('keystone.go')}</Button>}
    >
      <Stack gap={5}>
        <div className="flex flex-col items-center gap-2 pt-1 text-center">
          <Medallion id={def.id} icon={def.icon} tier={view.tier} of={def.tiers.length} size={148} label={view.tier ? `${def.title}, ${tierWord(view.tier)}` : def.title} />
          <p className="max-w-80 text-[1.05rem] leading-snug text-balance text-ink">{def.blurb}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Badge tone={def.scope === 'raft' ? 'together' : 'neutral'}>{t(def.scope === 'raft' ? 'keystone.kind.raft' : told ? 'keystone.kind.member.shown' : 'keystone.kind.member')}</Badge>
            {def.hidden && <Badge tone="pearl">{t('keystone.surprise')}</Badge>}
          </div>
        </div>
        {waitsForTwo(def, world.who.members.length) && <Card variant="inset"><p className="text-center text-ink-2">{t('keystone.takestwo')}</p></Card>}
        {mirror && def.roles && (
          <Section title={t('keystone.roles')}>
            <Card>
              <div className="grid grid-cols-2 gap-3 text-center">
                {def.roles.map((role) => <p key={role} className="rounded-control bg-surface-2 px-2 py-3 font-bold text-ink">{role}</p>)}
              </div>
              {def.tiers.length === 3 && <p className="mt-3 text-center text-sm text-ink-2">{t('keystone.mirror', { n: def.tiers[2]! })}</p>}
            </Card>
          </Section>
        )}
        <Section title={t('keystone.tiers')}>
          <ul className="flex flex-col gap-3">{def.tiers.map((_, i) => <TierRow key={i} view={view} index={i} />)}</ul>
        </Section>
        {def.scope === 'member' && view.tier > 0 && partner && (
          shown
            ? <p className="text-center text-sm font-bold text-good">{t('keystone.shown')}</p>
            : <Button variant="secondary" block loading={busy} onClick={show}>{t('keystone.show', { partner: world.who.names[partner] ?? '' })}</Button>
        )}
      </Stack>
    </Screen>
  );
}
