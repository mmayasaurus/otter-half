// useBasket and useFirstQuestion.
import { useCallback, useMemo } from 'react';
import { useBasketDocs, useCrew, useJourneyDoc } from './hooks';
import { basketOf, firstQuestionView, offeredQuestions } from './logic/basket';
import { answerFirst, chooseQuestion, openBasket, saveDraft, tuck, untuck } from './ops/basket';
import { useEnv } from './ports';
import { useSlots } from './slots';
import type { BasketApi, BasketKind, FirstQuestionApi } from './types';

export function useBasket(): BasketApi {
  const env = useEnv();
  const crew = useCrew();
  const { grantItem } = useSlots();
  const packer = crew?.raft.firstAboard;
  const { docs } = useBasketDocs(packer);
  const basket = useMemo(() => {
    const all = basketOf(docs);
    // Drafts are private documents, so a receiver never has them; this keeps it true in every environment.
    if (crew && crew.raft.me !== packer) {
      for (const kind of ['note', 'gift', 'answer'] as const) if (all[kind]?.state === 'draft') delete all[kind];
    }
    return all;
  }, [docs, crew, packer]);
  const canPack = Boolean(crew) && crew?.raft.me === packer && !crew?.partner && basket.openedAt === undefined;

  return {
    basket,
    ...(packer ? { from: packer } : null),
    canPack,
    saveDraft: useCallback(async (kind: BasketKind, value: unknown) => void (await saveDraft(env, kind, value)), [env]),
    tuck: useCallback((kind: BasketKind) => tuck(env, kind), [env]),
    untuck: useCallback((kind: BasketKind) => untuck(env, kind), [env]),
    open: useCallback(() => openBasket(env, grantItem), [env, grantItem]),
  };
}

export function useFirstQuestion(): FirstQuestionApi {
  const env = useEnv();
  const crew = useCrew();
  const { journey } = useJourneyDoc();
  const { firstq } = useBasketDocs(crew?.raft.firstAboard);
  const raftId = crew?.raft.id ?? '';
  const view = useMemo(() => firstQuestionView({
    chosenId: journey?.firstQuestionId,
    mine: firstq.find((d) => d.memberId === crew?.me.id),
    theirs: firstq.find((d) => d.memberId === crew?.partner?.id),
  }), [journey, firstq, crew]);
  const offered = useMemo(() => (view.question || !raftId ? [] : offeredQuestions(raftId)), [view.question, raftId]);
  return {
    ...view, offered,
    choose: useCallback((id: string) => chooseQuestion(env, id), [env]),
    answer: useCallback((text: string) => answerFirst(env, text), [env]),
  };
}
