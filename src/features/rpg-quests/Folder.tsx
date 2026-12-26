// What is settled, by island, newest first. "We" numbers only.
import type { ReactNode } from 'react';
import { go, useNav } from '@/core/nav';
import { Card, EmptyState, ListRow, Section } from '@/core/ui';
import { FrayMascot, islandFill } from '@/kits/rpg-art-world';
import type { SceneDef, YarnEntry } from '@/kits/rpg-engine';
import { rpgLinks, useYarn } from '@/kits/rpg-save';
import type { QuestDoc } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { closingOf } from './Errand';
import { handedBy } from './errands';
import { Giver, Pennant, TINT } from './parts';
import { useSlate } from './context';
import { T, say } from './strings';
import { parseVisitId, visitedBy } from './tending';

export function Folder(): ReactNode {
  const { quests, errands, index, packs, total, regionName, names, view, nameOf, meId, partnerId, has } = useSlate();
  const nav = useNav();
  const done = [...quests.values()].filter((q) => q.state === 'done').sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const yarn = useYarn({ since: Math.min(...done.map((q) => q.startedAt), Infinity) - 1, limit: done.length ? 5000 : 1 });
  const reads = has(rpgLinks.parse(rpgLinks.yarn('x'))?.moduleId ?? '');
  const open = (title: string, entry: YarnEntry | undefined): { onClick(): void; chevron: true; 'aria-label': string } | object =>
    (reads && entry ? { onClick: () => go(rpgLinks.yarn(entry.id)), chevron: true, 'aria-label': say(T.openYarn, { title }) } : {});
  const who = (q: QuestDoc): string => {
    const by = handedBy(q, meId);
    return by !== 'both' ? nameOf(by) : partnerId ? say(T.oneAnd, { a: nameOf(meId), b: nameOf(partnerId) }) : nameOf(meId);
  };

  const settled = done.flatMap((q) => { const e = errands.find((x) => x.id === q.questId); return e ? [{ q, e }] : []; });
  const chapters = [...new Map(settled.map(({ e }) => [e.chapterId, e])).values()].sort((a, b) => b.chapterIndex - a.chapterIndex);
  const visits = done.flatMap((q) => {
    const id = parseVisitId(q.questId);
    const title = id && index?.get<SceneDef>('scene', id.sceneId)?.title;
    return id && title ? [{ q, id, title }] : [];
  });
  const empty = !settled.length && !visits.length;
  return (
    <RpgScreen title={say(T.folder)} {...(total > 0 ? { subtitle: say(partnerId ? T.folderTotal : T.folderTotalAlone, { n: total }) } : {})} onBack={nav.back} regionId="pebble-harbor" tint={TINT} party={view} {...(names ? { names } : {})}>
      {empty && packs === 'loading' ? <RpgNotice kind="loading" /> : empty ? (
        <EmptyState icon={<FrayMascot mood="asleep" size={96} />} title={say(T.folderEmpty)} body={say(T.folderEmptyHint)} />
      ) : (
        <div className="pb-4">
          {chapters.map((c) => (
            <Section key={c.chapterId} title={regionName(c.regionId)}>
              <Card padded={false}>
                {settled.filter(({ e }) => e.chapterId === c.chapterId).map(({ q, e }) => (
                  <ListRow
                    key={q.questId} clamp={false} leading={<Giver id={e.giver} size={36} expression="pleased" />} title={e.title}
                    subtitle={<><span className="block">{closingOf(e)}</span><span className="mt-0.5 block font-semibold">{who(q)}</span></>}
                    {...open(e.title, yarn.find((y) => y.kind === 'errand' && y.data['questId'] === q.questId))}
                  />
                ))}
              </Card>
            </Section>
          ))}
          {visits.length > 0 && (
            <Section title={say(T.folderVisits)}>
              <Card padded={false}>
                {visits.map(({ q, id, title }) => (
                  <ListRow
                    key={q.questId} clamp={false} leading={<Pennant color={islandFill(id.regionId)} size={32} still />} title={title} subtitle={regionName(id.regionId)}
                    {...open(title, visitedBy(q, yarn))}
                  />
                ))}
              </Card>
            </Section>
          )}
        </div>
      )}
    </RpgScreen>
  );
}
