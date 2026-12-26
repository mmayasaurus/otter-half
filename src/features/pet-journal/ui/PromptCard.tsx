import type { ReactNode } from 'react';
import { Card } from '@/core/ui';
import { shelfInfo } from '../content/shelves';
import type { Prompt } from '../types';
import { ShelfMark } from './ShelfGlyph';

const LENGTH = { 1: 'one line', 2: 'two short lines', 3: 'three short lines' } as const;
export function PromptCard({ prompt, onClick }: { prompt: Prompt; onClick(): void }): ReactNode {
  return (
    <Card onClick={onClick} className="w-full text-left">
      <span className="flex items-start gap-3.5">
        <ShelfMark shelf={prompt.shelf} />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg font-semibold leading-snug text-ink">{prompt.text}</span>
          <span className="mt-1.5 block text-sm text-ink-2">{shelfInfo(prompt.shelf).name} · {LENGTH[prompt.lines]}</span>
        </span>
      </span>
    </Card>
  );
}
