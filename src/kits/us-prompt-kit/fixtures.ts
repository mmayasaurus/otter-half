// Test fixtures shared by the pure unit tests: a 30-prompt pool with every depth, form and a few topics.
import type { AnswerForm, DealInput, Depth, Pack, Prompt, TopicTag } from './types';
import type { Pool } from './dealer';

export const DAY = 86_400_000;
export const NOW = Date.UTC(2026, 11, 25, 12);

export function prompt(id: string, over: Partial<Prompt> = {}): Prompt {
  const depth: Depth = over.depth ?? 1;
  return {
    id, text: `Question ${id}?`, depth, form: 'text', topics: [], pack: 'daily-splash', secs: 30,
    apartOk: true, sameRoomOk: true, askMore: ['Why?', 'And then?'], ...over,
  };
}

export const packs: Pack[] = [
  { id: 'daily-splash', kind: 'daily', title: 'S', blurb: '', emoji: '', depths: [1, 1], count: 8 },
  { id: 'daily-wade', kind: 'daily', title: 'W', blurb: '', emoji: '', depths: [2, 2], count: 5 },
  { id: 'daily-swim', kind: 'daily', title: 'D', blurb: '', emoji: '', depths: [3, 3], count: 3 },
  { id: 'deck-low-tide', kind: 'deck', title: 'L', blurb: '', emoji: '', depths: [1, 2], count: 4 },
  { id: 'deck-loose-change', kind: 'deck', title: 'M', blurb: '', emoji: '', depths: [2, 4], count: 10, needs: 'money' },
];

const forms: AnswerForm[] = ['text', 'pick-one', 'slider', 'emoji', 'finish'];
const pad = (n: number) => String(n).padStart(3, '0');

function build(pack: string, prefix: string, n: number, f: (i: number) => Partial<Prompt>): Prompt[] {
  return Array.from({ length: n }, (_, i) => prompt(`${prefix}-${pad(i + 1)}`, { pack, form: forms[i % forms.length], ...f(i) }));
}

const tags = (...t: TopicTag[]) => t;

export const prompts: Prompt[] = [
  ...build('daily-splash', 'ds', 8, (i) => ({ closer: i < 2, echoable: i < 4, ...(i === 7 ? { topics: tags('home') } : {}) })),
  ...build('daily-wade', 'dw', 5, (i) => ({ depth: 2, echoable: true, ...(i === 4 ? { topics: tags('family') } : {}) })),
  ...build('daily-swim', 'dm', 3, () => ({ depth: 3, form: 'text' })),
  ...build('deck-low-tide', 'lt', 4, (i) => ({ depth: (i % 2 + 1) as Depth, closer: true })),
  ...build('deck-loose-change', 'lc', 10, (i) => ({ depth: (i < 4 ? 2 : i < 7 ? 3 : 4) as Depth, topics: tags('money'), closer: i < 2 })),
];

export const pool: Pool = { packs, prompts };

export function input(over: Partial<DealInput> = {}): DealInput {
  return {
    now: NOW, today: '2026-12-25', spaceId: 'raft', effective: 2, topicsOn: ['work', 'future', 'home'], myMutes: [],
    seen: {}, retired: [], custom: [], diveAgreed: false, ...over,
  };
}
