// The Discovery Reef: everything found out so far, as one picture and as a list.
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Card, ListRow, Screen, SegmentedControl, Skeleton, cx } from '@/core/ui';
import { HostLine, SealedBubble } from '@/kits/party-stage-kit';
import { AREAS, stageName } from '../areas';
import { CoralGlyph } from '../components/Coral';
import { ReefScene } from '../components/ReefScene';
import { freshPieces } from '../reef';
import { justWatched, useReef } from '../useReef';

export function Reef(): JSX.Element {
  const nav = useNav();
  const reef = useReef();
  const [listFirst] = useMySetting<boolean>('party-know-you.reefList', false);
  const [picked, setPicked] = useState<'scene' | 'list' | null>(null);
  const shown = picked ?? (listFirst ? 'list' : 'scene');
  const [at] = useState(now);
  const fresh = freshPieces(reef.rows, at, justWatched);
  const sprouting = !reef.loading && Object.keys(fresh).length > 0;
  const heard = useRef(false);
  useEffect(() => {
    if (!sprouting || heard.current || shown !== 'scene') return;
    heard.current = true;
    sfx.play('pop', { delay: 0.35 });
  }, [sprouting, shown]);
  const { pieces, inSync, discoveries, areas } = reef.totals;

  if (reef.loading) return <Screen title="Discovery Reef"><Skeleton height={480} /></Screen>;
  return (
    <Screen title="Discovery Reef">
      <div className="flex flex-col gap-4">
        {reef.oldest ? (
          <Card padded={false}><ListRow leading={<SealedBubble state="both" size="sm" />} title="Bubbles are waiting to pop" onClick={() => nav.go(`/s/${reef.oldest}`)} /></Card>
        ) : null}
        <p className="nums text-center font-semibold text-ink-2" data-reef-totals="">
          {`${pieces} ${pieces === 1 ? 'piece' : 'pieces'} · ${inSync} in sync · ${discoveries} new ${discoveries === 1 ? 'discovery' : 'discoveries'}`}
        </p>
        {pieces === 0 ? (
          <>
            <HostLine text="Nothing here yet. One round and the first coral takes root." />
            <Button block onClick={() => nav.go('/')}>Start a round</Button>
          </>
        ) : null}
        <SegmentedControl label="Show the reef as" value={shown} onChange={setPicked} options={[{ value: 'scene', label: 'Scene' }, { value: 'list', label: 'List' }]} />
        {shown === 'scene' ? <ReefScene areas={areas} fresh={fresh} colors={reef.colors} onOpen={(a) => nav.go(`/reef/${a}`)} /> : null}
        <div className={cx(shown === 'scene' && 'oh-sr')} data-reef-list="">
          <Card padded={false}>
            {AREAS.map((a) => (
              <ListRow key={a.id} leading={<CoralGlyph area={a.id} colors={reef.colors} />} title={a.title}
                subtitle={`${areas[a.id]} ${areas[a.id] === 1 ? 'piece' : 'pieces'} · ${stageName(areas[a.id])}`} onClick={() => nav.go(`/reef/${a.id}`)} />
            ))}
          </Card>
        </div>
      </div>
    </Screen>
  );
}
