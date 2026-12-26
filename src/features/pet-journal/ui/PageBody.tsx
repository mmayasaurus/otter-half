// A page as it is read. The owner, the preview and the partner all see this one component, which is what keeps the
// preview honest: the partner's variant gets nothing but the fields of the shown copy.
import type { ReactNode } from 'react';
import { now } from '@/core/sdk';
import { formatDay } from '@/core/ui';
import { usePrompts } from '../content/load';
import { shelfInfo } from '../content/shelves';
import { shelfOfPrompt } from '../logic/pick';
import type { ShownPage } from '../types';
import { PageMark } from './ShelfGlyph';
import './reeds.css';

type Readable = Pick<ShownPage, 'kind' | 'day' | 'promptId' | 'ask' | 'lines' | 'title' | 'body'>;
const KIND_NAME = { prompt: 'A question', free: 'A free page', one: 'One good tide', rinse: 'Rinse' } as const;
const text = 'whitespace-pre-wrap wrap-anywhere text-lg leading-relaxed text-ink';

export function PageBody({ page, tags = [] }: { page: Readable; tags?: readonly string[] }): ReactNode {
  const { prompts } = usePrompts();
  const shelf = shelfOfPrompt(page.promptId);
  const lines = page.lines ?? [];
  const prompt = prompts?.find((p) => p.id === page.promptId);
  // A two-part answer needs its two openings to make sense; a single line speaks for itself.
  const leads = prompt && prompt.lines > 1 && lines.length <= prompt.lines ? prompt.leads : [];
  return (
    <article className="oh-card rn-page grid gap-4 py-5 pr-5" data-variant="raised">
      <header className="flex items-center gap-3">
        <PageMark kind={page.kind} shelf={shelf} size={40} />
        <div className="min-w-0">
          <p className="font-bold text-ink">{formatDay(page.day, now())}</p>
          <p className="text-sm text-ink-2">{shelf ? shelfInfo(shelf).name : KIND_NAME[page.kind]}</p>
        </div>
      </header>
      {(page.ask || page.title) && <h2 className="wrap-anywhere font-display text-xl font-semibold leading-snug text-ink">{page.ask ?? page.title}</h2>}
      {lines.map((line, i) => line && (
        <div key={i}>
          {page.kind === 'one' ? i === 1 && <p className="text-sm font-bold text-ink-2">Because…</p> : leads[i] && <p className="text-sm font-bold text-ink-2">{leads[i]}</p>}
          <p className={text}>{line}</p>
        </div>
      ))}
      {page.body && <p className={text}>{page.body}</p>}
      {tags.length > 0 && (
        <ul aria-label="Tags" className="flex flex-wrap gap-1.5">{tags.map((t) => <li key={t} className="rounded-pill bg-surface-2 px-2.5 py-0.5 text-sm font-semibold text-ink-2">{t}</li>)}</ul>
      )}
    </article>
  );
}
