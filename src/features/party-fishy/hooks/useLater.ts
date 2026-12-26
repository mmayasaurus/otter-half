// "Tell me later": one line on the shared story list (spec 4.6, 4.8).
import { useCallback } from 'react';
import { toast } from '@/core/ui';
import { PartyError, useStoryQueue } from '@/kits/party-play-kit';
import { LOG, MODULE_ID, STORY_LINE_MAX } from '../config';

export function clip(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('')}…`;
}

/** Resolves true when the line is on the list. */
export function useStoryLine(): (text: string, owedBy?: string) => Promise<boolean> {
  const { add } = useStoryQueue();
  return useCallback(async (text, owedBy) => {
    try {
      await add(clip(text, STORY_LINE_MAX), { moduleId: MODULE_ID, ...(owedBy ? { owedBy } : {}) });
      return true;
    } catch (err) {
      console.warn(LOG, 'tell me later', err);
      toast(err instanceof PartyError && err.code === 'queue-full' ? 'The list is full. Tell each other a story first.' : 'That did not stick. Try once more.', { tone: 'warn' });
      return false;
    }
  }, [add]);
}
