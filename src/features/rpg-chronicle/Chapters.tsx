// The list of chapters, newest first (spec 3.3). What lies beyond the current one is not mentioned, drawn or counted.
import { useMemo, type JSX } from 'react';
import { ChevronRight } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Card } from '@/core/ui';
import { RegionBackdrop } from '@/kits/rpg-art-world';
import { useCampaign, useYarn } from '@/kits/rpg-save';
import { cleanName } from '@/kits/rpg-ui';
import { day } from './bits';
import { say } from './content/strings';
import { chapterPath } from './logic/resolve';
import { chaptersSoFar, useBook } from './sources';

const EVERYTHING = 100_000;

export function Chapters(): JSX.Element {
  const nav = useNav();
  const { campaign, index } = useBook(useNewest());
  const entries = useYarn({ limit: EVERYTHING });
  const tiedAt = useMemo(() => new Map(entries.filter((e) => e.kind === 'line.tied').map((e) => [e.chapterId, e.at])), [entries]);
  const chapters = [...chaptersSoFar(campaign, index)].reverse();
  const fact = (id: string): string => {
    if (!campaign?.linesTied.includes(id)) return say('chapters.now');
    const star = campaign.stars.find((s) => s.chapterId === id);
    const at = tiedAt.get(id) ?? star?.at;
    if (at === undefined) return say('chapters.tied.plain');
    return star ? say('chapters.tied.star', { day: day(at), star: cleanName(star.name) }) : say('chapters.tied', { day: day(at) });
  };
  return (
    <div className="flex flex-col gap-4">
      <h2 className="sr-only">{say('tab.chapters')}</h2>
      <p className="chron-onward">{say('chapters.more')}</p>
      <ol className="flex flex-col gap-4" reversed data-testid="chapters">
        {chapters.map((c) => (
          <li key={c.id}>
            <Card padded={false} onClick={() => nav.go(chapterPath(c.id))} className="w-full overflow-hidden text-left">
              {c.regionId && <span className="chron-strip block"><RegionBackdrop regionId={c.regionId} variant="scene" decorative still /></span>}
              <span className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-ink-2">{say('chapters.number', { n: c.index })}</span>
                  {c.title && <span className="block font-display text-xl leading-tight font-semibold wrap-anywhere">{c.title}</span>}
                  <span className="mt-0.5 block text-sm wrap-anywhere">{fact(c.id)}</span>
                </span>
                <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-ink-3" />
              </span>
            </Card>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Only a chapter that is not in the manifest (the practice one) has to be loaded to know its title. */
function useNewest(): string[] {
  const { campaign } = useCampaign();
  return useMemo(() => (campaign ? [campaign.chapterId] : []), [campaign]);
}
