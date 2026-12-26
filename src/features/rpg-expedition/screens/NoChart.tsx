// Nothing unrolled: set out on the next leg, or look at the old ones.
import { useState } from 'react';
import type { JSX } from 'react';
import { go, useNav } from '@/core/nav';
import { Button, Card, EmptyState, ListRow, Section } from '@/core/ui';
import { FrayMascot, RegionBackdrop } from '@/kits/rpg-art-world';
import { hasChapter, manifest, useContent } from '@/kits/rpg-content';
import { rpg, rpgLinks } from '@/kits/rpg-save';
import type { ExpeditionDoc } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { nextLeg, packExtras } from '../logic/adapt';
import { titlesOf } from '../road';
import type { Crew } from '../road';
import { say } from '../strings';
import { ChartIcon, Pair, tellError } from './bits';

export function NoChart({ crew, exps }: { crew: Crew; exps: readonly ExpeditionDoc[] }): JSX.Element {
  const { campaign, online, party } = crew;
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  const entry = manifest.chapters.find((c) => c.id === campaign.chapterId);
  const known = hasChapter(campaign.chapterId);
  const { index, status, retry } = useContent(known ? [campaign.chapterId] : undefined);
  const ch = packExtras(index, campaign.chapterId);
  const regionId = entry?.regionId ?? ch?.regionId ?? 'pebble-harbor';
  const leg = nextLeg(campaign, ch);
  const past = exps.filter((e) => e.status === 'done' && e.chapterId === campaign.chapterId).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const setOut = (): void => {
    if (!leg) return;
    setBusy(true);
    rpg.startExpedition({ chapterId: leg.chapterId, index: leg.index, kind: leg.kind }).then((id) => nav.go(`/e/${id}`, { replace: true }), tellError).finally(() => setBusy(false));
  };
  const hub = <Button size="lg" variant={leg ? 'secondary' : 'primary'} onClick={() => go(rpgLinks.hub())}>{say('hub')}</Button>;
  return (
    <RpgScreen title={say('title.none')} regionId={regionId} back={rpgLinks.hub()} steps={crew.steps} party={crew.view} padded={false}>
      <div className="relative h-40 overflow-hidden" aria-hidden="true"><div className="absolute inset-0"><RegionBackdrop regionId={regionId} variant="scene" decorative still /></div>{party.me && <div className="absolute inset-x-0 bottom-1 flex justify-center"><Pair crew={crew} size={120} /></div>}</div>
      <div className="p-4">
        {known && status === 'loading' ? <RpgNotice kind="loading" /> : known && status === 'missing' ? <RpgNotice kind="missing-chapter" onAction={retry} /> : !party.me ? (
          <EmptyState icon={<FrayMascot mood="bouncy" size={96} decorative />} title={say('hub.none.title')} body={say('hub.none.body')} action={hub} />
        ) : (
          <EmptyState
            icon={<FrayMascot mood={leg ? 'bouncy' : 'asleep'} size={96} decorative />} title={say('none.title')}
            body={leg ? `${say('leg', { n: leg.index + 1, total: leg.total })}: ${ch?.legTitles[leg.index] ?? ''}. ${say('none.body')}` : say(known && ch ? 'none.tied' : 'none.closed')}
            action={(
              <div className="flex flex-col items-center gap-2">
                {leg && <Button size="lg" loading={busy} disabled={!online} onClick={setOut}>{say('none.go')}</Button>}
                {leg && !online && <p className="text-sm text-ink-2">{say('offline.button')}</p>}
                {!leg && hub}
              </div>
            )}
          />
        )}
        {past.length > 0 && (
          <Section title={say('none.past')}>
            <Card padded={false}>
              {past.map((e) => {
                const t = titlesOf(e, ch);
                return <ListRow key={e.id} clamp={false} leading={<span className="text-adventure"><ChartIcon /></span>} title={t.title} subtitle={say('leg', { n: e.index + 1, total: Math.max(ch?.legs ?? 1, e.index + 1) })} onClick={() => nav.go(`/e/${e.id}/summary`)} />;
              })}
            </Card>
          </Section>
        )}
      </div>
    </RpgScreen>
  );
}
