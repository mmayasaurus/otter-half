import type { RefObject } from 'react';
import { LetterTile } from '@/kits/word-play-kit';
import { tileValue } from '@/kits/word-tiles-kit';
import type { TileRules } from '@/kits/word-tiles-kit';
import { shownRack } from '../game/draft';
import type { Draft } from '../game/draft';

export interface RackProps {
  rack: readonly string[];
  draft: Draft;
  rules: TileRules;
  bounce: boolean;
  onTile(index: number): void;
  rackRef: RefObject<HTMLDivElement | null>;
}

const spoken = (ch: string, rules: TileRules): string => (ch === '?' ? 'Blank tile' : `${ch.toUpperCase()}, worth ${tileValue(ch, false, rules)}`);

/** My seven slots. Tiles keep their rack index as `data-rack`, whatever order they are shown in. */
export function Rack({ rack, draft, rules, bounce, onTile, rackRef }: RackProps) {
  const shown = shownRack(draft);
  return (
    <div ref={rackRef} className="rt-rack" role="group" aria-label="Your rack" data-slots={Math.max(1, shown.length)} data-testid="rack">
      {shown.map((index) => {
        const ch = rack[index]!;
        const blank = ch === '?';
        const picked = draft.picked === index;
        return (
          <span key={index} className={`rt-slot ${bounce ? 'rt-bounce' : ''}`} data-rack={index} data-blank={blank ? 'true' : undefined}>
            <LetterTile
              letter={blank ? '' : ch} size="md" index={index} value={blank ? undefined : tileValue(ch, false, rules)}
              state={picked ? 'picked' : 'idle'} onPress={() => onTile(index)} label={`${spoken(ch, rules)}${picked ? ', lifted' : ''}`}
            />
          </span>
        );
      })}
    </div>
  );
}

/** Build only: my partner's tiles, face up and out of reach. */
export function PartnerRack({ rack, name, rules }: { rack: readonly string[]; name: string; rules: TileRules }) {
  return (
    <div
      className="flex h-7 items-center justify-center gap-1.5" role="img" data-testid="partner-rack"
      aria-label={`${name}'s rack: ${rack.map((ch) => spoken(ch, rules)).join('; ') || 'empty'}`}
    >
      <span className="mr-1 max-w-24 truncate text-xs font-bold text-ink-2" aria-hidden="true">{`${name}'s rack`}</span>
      {rack.map((ch, i) => (
        <span key={i} className="relative inline-grid h-[22px] w-[22px] place-items-center rounded-md border border-b-2 border-line-strong bg-surface font-display text-xs font-semibold text-ink" aria-hidden="true">
          {ch === '?' ? '' : ch.toUpperCase()}
        </span>
      ))}
    </div>
  );
}
