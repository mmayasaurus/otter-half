// The three ways to write a page (spec 3.3, 3.4), and changing one later.
import { useCallback, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useToday } from '@/core/services';
import { Button, EmptyState, Screen } from '@/core/ui';
import { useLowTide, useWarmth } from '@/kits/pet-cove-kit';
import { FREE_OPENERS } from '../content/lines';
import { usePrompts } from '../content/load';
import { handOver, useDraft } from '../drafts';
import { draftOf, emptyDraft, answeredIn, hasText } from '../logic/pages';
import type { Draft } from '../logic/pages';
import { another, moveLines } from '../logic/pick';
import { diffDays } from '../logic/weeks';
import { useLaunch } from '../query';
import { saveEdit, savePage, useMyPage, useRecentPages } from '../store';
import type { NewPage, Who } from '../store';
import type { PageRow, Prompt } from '../types';
import { Composer } from '../ui/Composer';
import { Nothing, Waiting } from '../ui/Nothing';
import { markPressed } from '../ui/pressed';

/** Saves and turns this screen into the page it made. */
function usePress(done: () => void): (page: NewPage) => Promise<void> {
  const nav = useNav();
  const { item, carry } = useLaunch();
  const low = useLowTide().on;
  const { gentleDay } = useWarmth();
  return async (page) => {
    const saved = await savePage({ ...page, ...(item ? { item } : {}), quietDay: low || gentleDay });
    if (!saved) return;
    done();
    markPressed(saved.id);
    nav.go(carry(`/page/${saved.id}?saved=1&m=${saved.month}`), { replace: true });
  };
}

function Answer({ who, prompt, prompts }: { who: Who; prompt: Prompt; prompts: Prompt[] }): ReactNode {
  const nav = useNav();
  const { carry } = useLaunch();
  const { pages } = useRecentPages();
  const box = useDraft<Draft>(who.me.id, prompt.id, emptyDraft(prompt.lines), hasText);
  const press = usePress(box.done);
  const swap = (): void => {
    const next = another(prompts, prompt, answeredIn(pages), Math.random());
    if (hasText(box.value) || box.value.tags.length) {
      box.done();
      handOver(who.me.id, prompt.id, next.id, { ...box.value, ...moveLines(box.value.lines, box.value.more, next.lines) });
    }
    nav.go(carry(`/write/${next.id}`), { replace: true });
  };
  return (
    <Composer title="A question" form={{ kind: 'prompt', ask: prompt.text, shelf: prompt.shelf, leads: prompt.leads }} box={box}
      saveLabel="Press the page" onSave={(draft) => press({ kind: 'prompt', draft, prompt })} onAnother={swap} />
  );
}

export function Write({ who, promptId }: { who: Who; promptId: string }): ReactNode {
  const nav = useNav();
  const { prompts, failed, retry } = usePrompts();
  if (failed) return <Screen title="A question"><EmptyState icon="🌾" title="The questions are out of reach" body="They need a moment of connection the first time." action={<Button onClick={retry}>Try again</Button>} /></Screen>;
  if (!prompts) return <Waiting title="A question" />;
  const prompt = prompts.find((p) => p.id === promptId);
  if (!prompt) {
    return <Screen title="A question"><EmptyState icon="🌾" title="That question has drifted off." action={<Button onClick={() => nav.go('/', { replace: true })}>Pick another</Button>} /></Screen>;
  }
  return <Answer key={prompt.id} who={who} prompt={prompt} prompts={prompts} />;
}

export function Free({ who }: { who: Who }): ReactNode {
  const today = useToday();
  const box = useDraft<Draft>(who.me.id, 'free', emptyDraft(), hasText);
  const press = usePress(box.done);
  const opener = FREE_OPENERS[diffDays('2026-01-01', today) % FREE_OPENERS.length] ?? FREE_OPENERS[0];
  return <Composer title="A free page" form={{ kind: 'free', opener }} box={box} saveLabel="Press the page" onSave={(draft) => press({ kind: 'free', draft })} />;
}

export function One({ who }: { who: Who }): ReactNode {
  const box = useDraft<Draft>(who.me.id, 'one', emptyDraft(2), hasText);
  const press = usePress(box.done);
  return <Composer title="One good tide" form={{ kind: 'one' }} box={box} saveLabel="Keep it" onSave={(draft) => press({ kind: 'one', draft })} />;
}

function EditPage({ who, page }: { who: Who; page: PageRow }): ReactNode {
  const nav = useNav();
  const { prompts } = usePrompts();
  const prompt = prompts?.find((p) => p.id === page.promptId);
  const start = useMemo(() => draftOf(page, page.kind === 'one' ? 2 : page.kind === 'prompt' ? prompt?.lines ?? 1 : 0), [page, prompt]);
  const changed = useCallback((d: Draft) => hasText(d) && JSON.stringify(d) !== JSON.stringify(start), [start]);
  const box = useDraft<Draft>(who.me.id, `edit.${page.id}`, start, changed);
  const form = page.kind === 'free' ? { kind: 'free' as const, opener: '' } : page.kind === 'one' ? { kind: 'one' as const } : { kind: 'prompt' as const, ask: page.ask ?? prompt?.text ?? '', shelf: page.shelf, leads: prompt?.leads ?? [] };
  return (
    <Composer title="Edit" form={form} box={box} saveLabel="Save the changes" onSave={async (draft) => {
      if (!(await saveEdit(who, page, draft))) throw new Error('the page is gone');
      box.done();
      nav.back();
    }} />
  );
}
export function Edit({ who, id }: { who: Who; id: string }): ReactNode {
  const nav = useNav();
  const { page, loading } = useMyPage(id, nav.query.get('m'));
  const { prompts, failed } = usePrompts();
  if (loading || (page?.kind === 'prompt' && !prompts && !failed)) return <Waiting title="Edit" />;
  return page ? <EditPage key={id} who={who} page={page} /> : <Nothing />;
}
