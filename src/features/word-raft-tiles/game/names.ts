import { ADJECTIVES, NOUNS } from '../data/names';

export const NAME_COUNT = ADJECTIVES.length * NOUNS.length;

/** The same number always names the same raft. */
export function raftName(n: number): string {
  const i = ((Math.floor(n) % NAME_COUNT) + NAME_COUNT) % NAME_COUNT;
  return `The ${ADJECTIVES[i % ADJECTIVES.length]} ${NOUNS[Math.floor(i / ADJECTIVES.length) % NOUNS.length]}`;
}

/** A fresh raft name, never the one on screen. Cosmetic, so plain randomness is fine. */
export function anotherName(current?: string): string {
  let name = raftName(Math.random() * NAME_COUNT);
  while (name === current) name = raftName(Math.random() * NAME_COUNT);
  return name;
}
