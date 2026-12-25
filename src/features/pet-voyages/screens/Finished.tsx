// The told trip: story, find, satchel, replies, postcard. Also the page behind every row of the log.
import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Card, Screen, Section, cx, formatDate } from '@/core/ui';
import { useWorldPack } from '@/kits/pet-world-kit';
import { COPY, fill } from '../content/copy';
import { discoveryOf, placeOf } from '../data/places';
import { useOtters } from '../data/store';
import { LENGTHS } from '../logic/config';
import { repliesView } from '../logic/reveal';
import type { ReplyView, Voyage } from '../types';
import { CrewChips } from '../parts/Crew';
import { DiscoveryCard } from '../parts/DiscoveryCard';
import { LootList } from '../parts/LootList';
import { PlaceArt } from '../parts/PlaceArt';
import { PostcardPreview } from '../parts/PostcardPreview';
import { RepliesBlock } from '../parts/RepliesBlock';
import { StoryBeats } from '../parts/StoryBeats';

export function Finished({ voyage, replies, justSent, onAnswer }: {
  voyage: Voyage; replies: readonly ReplyView[]; justSent: boolean; onAnswer: () => void;
}): ReactNode {
  const { data: v } = voyage;
  const nav = useNav();
  const me = useMe()?.id;
  const otters = useOtters();
  const pack = useWorldPack();
  const reduced = useReducedMotion();
  const place = placeOf(v.destinationId);
  const found = discoveryOf(v.story?.discoveryId, pack);
  const view = useMemo(() => repliesView(v, replies, me), [v, replies, me]);
  const crew = Boolean(me && v.crew[me]);

  const block = useRef<HTMLElement>(null);
  useEffect(() => { if (justSent) block.current?.scrollIntoView({ block: 'start' }); }, [justSent]);

  return (
    <Screen tone="cove" title={place.name} subtitle={`${formatDate(v.returnsAt)} · ${LENGTHS[v.length].name}`} back={justSent ? () => nav.go('/', { replace: true }) : true}>
      <div className={cx('flex flex-col gap-6 pb-8', reduced && 'pvy-still')} data-testid="finished">
        <PlaceArt id={v.destinationId} height={200} timeOfDay={v.sky.timeOfDay} tide={v.sky.tide} className="-mx-4 -mt-4" />
        <CrewChips voyage={v} named={otters.named} />
        {!v.story ? (
          <Card variant="flat" className="text-ink" data-testid="outside-ashore">{fill(COPY.outsideAshore, undefined, { place: place.inText })}</Card>
        ) : (
          <>
            <Section title={COPY.story}><Card><StoryBeats voyage={v} otters={otters} /></Card></Section>
            <DiscoveryCard voyage={v} otters={otters} />
            <Section title={COPY.cameHome}><LootList voyage={v} /></Section>
            {view.state !== 'outside-none' && (
              <Section ref={block} title={COPY.replies} className="scroll-mt-2" data-testid="replies" data-state={view.state}>
                <RepliesBlock voyage={voyage} view={view} replies={replies} found={found} otters={otters} me={me} justSent={justSent} onAnswer={onAnswer} />
              </Section>
            )}
            {(v.reveal || crew) && (
              <Section title={COPY.postcard}>
                {v.reveal ? (
                  <>
                    <PostcardPreview voyage={voyage} view={view} otters={otters} />
                    {v.postcard?.ownedId && <p className="mt-3 text-center text-sm text-ink-2">{crewSize(v.crew) > 1 ? COPY.postcardKept : COPY.postcardKeptSolo}</p>}
                  </>
                ) : <p className="text-ink-2">{COPY.postcardLater}</p>}
              </Section>
            )}
          </>
        )}
      </div>
    </Screen>
  );
}
const crewSize = (crew: Voyage['data']['crew']): number => Object.values(crew).filter(Boolean).length;
