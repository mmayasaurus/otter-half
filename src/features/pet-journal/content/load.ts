// The question bank is the one large file, so it arrives on its own. Everybody who needs it shares one request.
import { useEffect, useState } from 'react';
import type { Prompt } from '../types';

let bank: Prompt[] | null = null;
let loading: Promise<Prompt[]> | null = null;
export function loadPrompts(): Promise<Prompt[]> {
  loading ??= import('./prompts').then((m) => (bank = m.PROMPTS), (error: unknown) => {
    loading = null; // let the next try start afresh
    throw error;
  });
  return loading;
}
export interface PromptBank { prompts: Prompt[] | null; failed: boolean; retry(): void }
export function usePrompts(): PromptBank {
  const [prompts, setPrompts] = useState(bank);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (prompts) return undefined;
    let alive = true;
    loadPrompts().then((p) => alive && setPrompts(p), () => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [prompts, attempt]);
  return { prompts, failed: failed && !prompts, retry: () => { setFailed(false); setAttempt((n) => n + 1); } };
}
