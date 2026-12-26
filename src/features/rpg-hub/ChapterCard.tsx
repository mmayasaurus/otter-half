// Where the story is (spec 4.3): four beats and one line, in glyphs and words as well as in color.
import { Card, Skeleton, cx } from '@/core/ui';
import { RegionBackdrop } from '@/kits/rpg-art-world';
import { rpgLinks } from '@/kits/rpg-save';
import { useGoTo } from './actions';
import type { BeatState } from './derive';
import type { Hub } from './input';
import { BEATS, S, say } from './strings';

function BeatGlyph({ state }: { state: BeatState }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="flex-none" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {/* a loop of rope pulled into a check; a held end; an empty ring */}
      {state === 'done' && <path d="M2 8.6c1.6-2.4 3.6-1.6 3.4.4-.1 1.6-2 1.4-1.6-.2M5.4 9l2 3L14 4" />}
      {state === 'now' && <><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="2.6" fill="currentColor" stroke="none" /></>}
      {state === 'ahead' && <circle cx="8" cy="8" r="4.4" />}
    </svg>
  );
}

export function ChapterCard({ hub }: { hub: Hub }) {
  const goTo = useGoTo();
  const { chapter, progress, content } = hub;
  const body = (
    <>
      <div className="relative h-14 overflow-hidden" aria-hidden="true"><RegionBackdrop regionId={chapter.regionId} variant="map" decorative still /></div>
      <div className="flex flex-col gap-3 p-4">
        <div>
          <h2 className="font-display text-xl leading-tight font-semibold">{chapter.title}</h2>
          <p className="text-sm font-semibold text-ink-2">{chapter.regionName}</p>
        </div>
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(4.6rem,1fr))] gap-1.5">
          {BEATS.map((beat, k) => {
            const state = progress.beats[k]!;
            return (
              <li
                key={beat} data-state={state}
                className={cx(
                  'flex min-h-9 items-center justify-center gap-1 rounded-control px-1 text-center text-xs leading-tight font-bold',
                  state === 'done' ? 'bg-good-soft text-good-ink' : state === 'now' ? 'bg-adventure-soft text-adventure-ink' : 'bg-surface-2 text-ink-2',
                )}
              >
                <BeatGlyph state={state} /><span>{beat}</span><span className="oh-sr">, {S[`beat.${state}`]}</span>
              </li>
            );
          })}
        </ul>
        {content.status === 'loading' ? <Skeleton variant="text" lines={1} /> : <p className="nums text-sm leading-snug font-semibold">{chapter.line}</p>}
      </div>
    </>
  );
  if (!hub.onALeg) return <Card as="section" padded={false} aria-label={chapter.title}>{body}</Card>;
  return (
    <Card padded={false} onClick={() => goTo(rpgLinks.expedition())} aria-label={`${say('chapter.open', { n: chapter.index, title: chapter.title })} ${chapter.line}`}>
      {body}
    </Card>
  );
}
