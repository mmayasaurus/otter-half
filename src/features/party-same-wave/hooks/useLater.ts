// "Tell me later" (spec 3.8): one line on the shared story list per line or seed, remembered in my view document.
import { useCallback } from 'react';
import { toast } from '@/core/ui';
import { PartyError, useStoryQueue } from '@/kits/party-play-kit';
import { MODULE_ID } from '../config';
import { usePair } from './usePair';
import type { MyView } from './useViews';

const TEXT_MAX = 100;
export interface Later { done: boolean; onTellMeLater: () => void }

export function useLater(view: MyView): (index: number, text: string) => Later {
  const { add } = useStoryQueue();
  const { partner } = usePair();
  return useCallback((index, text) => {
    const list = view.doc.later ?? [];
    return {
      done: list.includes(index),
      onTellMeLater: () => {
        if (list.includes(index)) return;
        const chars = Array.from(text);
        const line = chars.length <= TEXT_MAX ? text : `${chars.slice(0, TEXT_MAX - 1).join('')}…`;
        const save = async (): Promise<void> => {
          await add(line, { moduleId: MODULE_ID, ...(partner ? { owedBy: partner.id } : {}) });
          await view.patch({ later: [...list, index] });
        };
        save().catch((err) => {
          console.warn('[party-same-wave] tell me later', err);
          toast(err instanceof PartyError && err.code === 'queue-full' ? 'The list is full. Tell each other a story first.' : 'That did not stick. Try once more.', { tone: 'warn' });
        });
      },
    };
  }, [add, partner, view]);
}
