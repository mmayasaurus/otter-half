// /new, /reply/:id, /idea/:id, /drop/:id — each makes one private draft and steps aside for the composer.
import { useEffect, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { useCollection } from '@/core/sdk';
import { settings } from '@/core/services';
import { Screen, Skeleton } from '@/core/ui';
import { useHandoff } from '@/kits/us-common-kit';
import { BUILT_IN_IDEAS } from './ideas';
import { clipTo, trimTo } from './logic';
import { LIMITS, USUAL_PAPER, routes, type BottleDraft, type PaperId } from './model';
import { paperOf } from './papers';
import { createDraft } from './store';
import { useIdeas } from './useIdeas';
import { useBottle, useCapsule, useNotesLoading, type Us } from './useNotes';

/** React may mount an entry twice; the second mount joins the first one's draft. */
let making: { key: string; draft: Promise<string> } | null = null;
function useEntry(key: string, seed: Partial<BottleDraft> | null | undefined, onStart?: () => void): void {
  const nav = useNav();
  const ready = seed !== undefined;
  useEffect(() => {
    if (!ready) return;
    if (seed === null) {
      nav.go(routes.bay, { replace: true });
      return;
    }
    let here = true;
    if (making?.key !== key) {
      making = { key, draft: createDraft({ paper: paperOf(settings.getMine<PaperId>(USUAL_PAPER, 'sand')).id, ...seed }) };
      onStart?.();
    }
    const mine = making;
    void mine.draft.then((id) => {
      if (!here) return;
      if (making === mine) making = null;
      nav.go(routes.draft(id), { replace: true });
    });
    return () => {
      here = false;
      // Left before the draft was ready: the next visit starts its own.
      setTimeout(() => { if (making === mine) making = null; }, 1000);
    };
    // One draft per visit: later changes to the seed must not make another.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);
}
const Wait = (): ReactElement => <Screen title="A bottle"><Skeleton variant="card" height={300} /></Screen>;

export function NewEntry(): ReactElement {
  const handoff = useHandoff('new-note');
  // On a cold start the kit's drafts take a moment to load: a blank sheet made now would lose what was handed over.
  const { loading } = useCollection('us-common-kit.handoffs');
  const d = handoff?.draft;
  useEntry('new', d ? { text: clipTo(d.text ?? '', LIMITS.text), ...(d.label ? { label: trimTo(d.label, LIMITS.label) } : {}), ...(d.from ? { from: d.from } : {}) } : loading ? undefined : {}, () => handoff?.done());
  return <Wait />;
}
export function ReplyEntry({ id }: { id: string }): ReactElement {
  const e = useBottle(id);
  const loading = useNotesLoading();
  useEntry(`reply:${id}`, e ? { re: { id: e.id, label: e.label } } : loading ? undefined : null);
  return <Wait />;
}
export function IdeaEntry({ id, us }: { id: string; us: Us }): ReactElement {
  const { couple, loading } = useIdeas(us.me.id);
  const idea = BUILT_IN_IDEAS.find((i) => i.id === id) ?? [...couple.wishes, ...couple.own].find((i) => i.id === id);
  useEntry(`idea:${id}`, idea ? { idea: { id: idea.id, cond: idea.text, ...(idea.starter ? { starter: idea.starter } : {}) } } : loading ? undefined : null);
  return <Wait />;
}
export function DropEntry({ id, us }: { id: string; us: Us }): ReactElement {
  const { capsule, loading } = useCapsule(id);
  useEntry(`drop:${id}`, capsule && capsule.kind === 'custom' && us.today < capsule.openDay ? { cap: id, paper: 'sand' } : loading ? undefined : null);
  return <Wait />;
}
