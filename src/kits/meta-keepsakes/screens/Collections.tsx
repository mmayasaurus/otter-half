// All collections, with everything that is ready to join on top (spec 4.16).
import { useMemo } from 'react';
import { useFeatures } from '@/core/registry';
import { Card, Screen, Section, Stack } from '@/core/ui';
import { SetProgress } from '../components';
import { useLogbook, useWorld } from '../context';
import { joinablePairs } from '../sets';
import { t } from '../strings';
import type { SetDef } from '../types';
import { JoinPair } from './join';
import { PILLARS, pillarName, pillarOf } from './pillars';

export function Collections() {
  const world = useWorld();
  const { core: { registry } } = useLogbook();
  const { features } = useFeatures();
  const defs = registry.sets();
  const groups = useMemo(() => {
    const byModule = new Map<string, SetDef[]>();
    for (const def of defs) byModule.set(def.moduleId, [...(byModule.get(def.moduleId) ?? []), def]);
    return [...byModule]
      .map(([id, sets]) => ({ id, sets, title: features.find((f) => f.id === id)?.title ?? pillarName(pillarOf(id)), rank: PILLARS.indexOf(pillarOf(id)) }))
      .sort((a, b) => b.rank - a.rank || (a.title < b.title ? -1 : 1));
  }, [defs, features]);
  if (!world) return null;
  const pairs = defs.flatMap((def) => joinablePairs(def, world.item));
  const any = defs.some((def) => {
    const view = world.setView(def);
    return view.have.length + view.pool.length > 0;
  });
  return (
    <Screen title={t('sets.title')}>
      <Stack gap={6}>
        {pairs.length > 0 && (
          <Section title={t('sets.pool')}>
            <Card tone="cove"><Stack gap={3}>{pairs.map(([left, right]) => <JoinPair key={left.id} left={left} right={right} />)}</Stack></Card>
          </Section>
        )}
        {!any && <Card variant="inset"><p className="text-center text-ink-2">{t('sets.empty')}</p></Card>}
        {groups.map((group) => (
          <Section key={group.id} title={group.title}>
            <Stack gap={3}>{group.sets.map((def) => <SetProgress key={def.id} setId={def.id} />)}</Stack>
          </Section>
        ))}
      </Stack>
    </Screen>
  );
}
