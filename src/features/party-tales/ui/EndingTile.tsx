import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { KeepsakeTile } from '@/kits/party-stage-kit';
import { useSeenEndings } from '../hooks/useEndings';
import type { FoundEnding } from '../hooks/useEndings';

export function EndingTile({ found, solo = false }: { found: FoundEnding; solo?: boolean }): JSX.Element {
  const nav = useNav();
  const { isNew } = useSeenEndings();
  return (
    <KeepsakeTile kind="ending" title={found.ending.title} subtitle={found.card.title} isNew={!solo && isNew(found.key)}
      preview={<span className="text-[2.5rem] leading-none">{found.ending.glyph}</span>}
      onOpen={() => nav.go(`/ending/${found.key}${solo ? '?mine=1' : ''}`)} />
  );
}
