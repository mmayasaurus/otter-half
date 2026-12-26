import type { WeatherDef } from '@/kits/rpg-engine';

export const weathers: WeatherDef[] = [
  { id: 'drizzle', name: 'Drizzle', desc: 'Soaked never fades. Warmed lasts 1 round less.', rules: [{ k: 'markNoFade', mark: 'soaked' }, { k: 'markTurns', mark: 'warmed', plus: -1 }] },
  { id: 'gusts', name: 'Gusts', desc: 'Too windy to hurry. Your Swift skills land as Steady ones.', rules: [{ k: 'heroSpeed', from: 'swift', to: 'steady' }] },
  { id: 'chill', name: 'Chill', desc: 'Steadying works 25 percent less. Warmed lasts 1 round longer.', rules: [{ k: 'steadyPct', pct: -25 }, { k: 'markTurns', mark: 'warmed', plus: 1 }] },
  { id: 'downpour', name: 'Downpour', desc: 'Every Loose End ends the round Soaked. Hits rattle 15 percent more.', rules: [{ k: 'roundEndMark', mark: 'soaked', turns: 1 }, { k: 'heroHitTakenPct', pct: 15 }] },
];
