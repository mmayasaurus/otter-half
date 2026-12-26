// "Tell me later" (spec 4.4): one line on the shared story list per card, whichever of us puts it there.
import { useCallback, useRef } from 'react';
import { db } from '@/core/sdk';
import { toast } from '@/core/ui';
import { PartyError, useStoryQueue } from '@/kits/party-play-kit';
import { partySfx } from '@/kits/party-stage-kit';
import { MODULE_ID, TALLIES, TALLIES_ID } from '../config';
import type { SessionNotes } from './useViews';

export interface Later { onTellMeLater: () => void; done: boolean }

export function useLater(notes: SessionNotes): (index: number, text: string, owedBy?: string) => Later {
  const { add } = useStoryQueue();
  const sending = useRef(new Set<number>());
  return useCallback((index, text, owedBy) => {
    const list = notes.mine.later ?? [];
    const done = list.includes(index) || notes.theirLater.includes(index);
    return {
      done,
      onTellMeLater: () => {
        if (done || sending.current.has(index)) return;
        sending.current.add(index);
        partySfx.pageTurn();
        const save = async (): Promise<void> => {
          await add(text, { moduleId: MODULE_ID, ...(owedBy ? { owedBy } : {}) });
          await notes.patch({ later: [...list, index] });
          await db.inc(TALLIES, TALLIES_ID, 'stories', 1);
        };
        save().catch((err) => {
          console.warn('[party-confessions] tell me later', err);
          toast(err instanceof PartyError && err.code === 'queue-full' ? 'The list is full. Tell each other a story first.' : 'That did not stick. Try once more.', { tone: 'warn' });
        }).finally(() => sending.current.delete(index));
      },
    };
  }, [add, notes]);
}
