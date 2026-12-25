import type { BasketApi, FirstQuestionApi } from './types';

export function useBasket(): BasketApi {
  return {
    basket: { tuckedCount: 0 }, canPack: false,
    saveDraft: async () => {}, tuck: async () => ({ ok: false, reason: 'empty' }), untuck: async () => false,
    open: async () => {},
  };
}
export function useFirstQuestion(): FirstQuestionApi {
  return {
    question: null, offered: [], theirsWaiting: false,
    choose: async (id) => ({ id, text: '' }),
    answer: async () => ({ grantId: '', shells: 0, pearls: 0, bondXp: 0, duplicate: false, resting: false }),
  };
}
