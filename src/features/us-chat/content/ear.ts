// Ear Mode: the five modes and the listener's reply starters. The complete, fixed set (spec 6.2).
// Starters are first person, short, never advice in "listen", never minimising. They only ever fill the
// composer; nothing is sent for anyone.
import type { EarMode } from '../model';

export interface EarModeDef {
  id: EarMode;
  label: string;
  emoji: string;
  /** the speaker's card */
  ask: string;
  /** the listener's job line */
  job: string;
  starters: string[];
}

export const EAR_MODE_DEFS: readonly EarModeDef[] = [
  {
    id: 'listen', label: 'just listen', emoji: '👂',
    ask: 'I need to get it out. No fixing.',
    job: 'Your job: listen. No fixing, no silver linings.',
    starters: [
      "I'm here. Take your time.",
      'That sounds really heavy.',
      "Keep going, I'm listening.",
      "I'm not going anywhere. Tell me all of it.",
    ],
  },
  {
    id: 'think', label: 'help me think', emoji: '🧭',
    ask: 'Think it through with me.',
    job: 'Your job: think alongside. Questions before answers.',
    starters: [
      'What part is the knottiest?',
      "What would 'sorted' look like?",
      'Walk me through it from the start?',
      'Which bit do you keep circling back to?',
    ],
  },
  {
    id: 'distract', label: 'distract me', emoji: '🪁',
    ask: 'Take my mind somewhere else.',
    job: 'Your job: change the channel. Silly is welcome.',
    starters: [
      'Right. Important question: which sea creature would win a bake-off?',
      'Tell me the best thing you ate this week.',
      'Quick: name three things you can see that are blue.',
      'New topic. If our otters had jobs, what would they be?',
    ],
  },
  {
    id: 'cheer', label: 'cheer me on', emoji: '📣',
    ask: 'I need someone loudly on my side.',
    job: 'Your job: be their loudest fan.',
    starters: [
      'You have got this, and I have got you.',
      "Reminder: you've done harder things than this.",
      "I'm in your corner, making a lot of noise.",
      'Whatever happens next, I am proud of you already.',
    ],
  },
  {
    id: 'hug', label: 'a hug, no words', emoji: '🫂',
    ask: 'Nothing to say. Just be near.',
    job: 'Your job: one hug. No words needed.',
    starters: [],
  },
];

const BY_ID = new Map<string, EarModeDef>(EAR_MODE_DEFS.map((m) => [m.id, m]));
export const earMode = (id: string | null | undefined): EarModeDef | undefined => (id ? BY_ID.get(id) : undefined);
export const earLabel = (id: string | null | undefined): string => earMode(id)?.label ?? 'an ear';

/** Three of a mode's starters, rotated by a seed so the banner changes from day to day. */
export function startersFor(id: EarMode, seed: number): string[] {
  const all = earMode(id)?.starters ?? [];
  if (all.length <= 3) return [...all];
  const from = ((Math.floor(seed) % all.length) + all.length) % all.length;
  return [0, 1, 2].map((i) => all[(from + i) % all.length]!);
}
