// Time-of-day greeting for Home. Pure: the hour and a seed come in, words come out.

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night';

export function dayPart(hour: number): DayPart {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

const LINES: Record<DayPart, string[]> = {
  morning: ['Good morning, {name}', 'Morning, {name}', 'Rise and float, {name}'],
  afternoon: ['Good afternoon, {name}', 'Hello, {name}', 'Afternoon, {name}'],
  evening: ['Good evening, {name}', 'Evening, {name}', 'Welcome back, {name}'],
  night: ['Still up, {name}?', 'Quiet waters, {name}', 'Good night, {name}'],
};

const ASIDES: Record<DayPart, string[]> = {
  morning: ['The tide is in and the kettle is on.', 'A fresh day on the Raft.', 'The water is calm this morning.'],
  afternoon: ['A good hour for something small.', 'The sun is warm on the Raft.', 'Drifting along nicely.'],
  evening: ['The lanterns are lit.', 'Time to float for a while.', 'The water has gone golden.'],
  night: ['The stars are out over the Cove.', 'The otters are getting sleepy.', 'Soft waves tonight.'],
};

/** Small stable hash so the same day shows the same line on every render. */
export function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function greeting(hour: number, name: string, seed: string): { part: DayPart; title: string; aside: string } {
  const part = dayPart(hour);
  const h = hashSeed(`${seed}:${part}`);
  const first = name.trim().split(/\s+/)[0] || 'friend';
  return {
    part,
    title: LINES[part][h % LINES[part].length].replace('{name}', first),
    aside: ASIDES[part][(h >>> 3) % ASIDES[part].length],
  };
}
