// "One thing for today?" (spec 4.11, 6.8): a direction for the day, never a task. Nothing ever checks on it.
export interface IntentDef { id: string; icon: string; label: string }

export const INTENTS: IntentDef[] = [
  { id: 'gently', icon: '🐚', label: 'Go gently' },
  { id: 'one-done', icon: '✅', label: 'One thing done' },
  { id: 'move', icon: '🤸', label: 'Move a bit' },
  { id: 'reach-out', icon: '💬', label: 'Reach out' },
  { id: 'rest', icon: '🛋', label: 'Rest properly' },
  { id: 'play', icon: '🎲', label: 'Play' },
  { id: 'outside', icon: '🌤', label: 'Be outside' },
  { id: 'listen', icon: '👂', label: 'Listen well' },
  { id: 'make', icon: '🎨', label: 'Make something' },
  { id: 'tidy', icon: '🧹', label: 'Clear a corner' },
  { id: 'say-no', icon: '⚓', label: 'Say no kindly' },
  { id: 'notice', icon: '🔭', label: 'Notice small joys' },
];
export const INTENT_BY_ID: Record<string, IntentDef> = Object.fromEntries(INTENTS.map((i) => [i.id, i]));
