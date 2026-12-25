// One line per card in the content files: this turns the short form into a deck-kit card.
import type { Depth, Heat, Mood, Setting, Topic } from '@/kits/party-deck-kit';
import type { AreaId, KyCard } from '../types';

export type Four = [string, string, string, string];
export interface Extra {
  topics?: Topic[];
  heat?: Heat;
  setting?: Setting;
  /** Needs a past together. */
  history?: true;
  /** One short spoken prompt for after the reveal. */
  ask?: string;
}

const pad = (n: number): string => String(n).padStart(4, '0');

function tags(e: Extra): Partial<KyCard> {
  return {
    ...(e.topics ? { topics: e.topics } : {}),
    ...(e.setting ? { setting: e.setting } : {}),
    ...(e.history ? { needs: ['shared-history'] } : {}),
    ...(e.ask ? { followUps: [e.ask] } : {}),
  };
}

export type MeRow = [n: number, depth: Depth, text: string, options: Four, reef: string, mood: Mood | [Mood, Mood], extra?: Extra];
export function meCards(area: Exclude<AreaId, 'us'>, rows: MeRow[]): KyCard[] {
  return rows.map(([n, depth, text, options, reef, mood, extra = {}]) => ({
    id: `kym-${pad(n)}`, family: 'me', text, reef, options, category: area, depth, heat: extra.heat ?? 0,
    mood: Array.isArray(mood) ? mood : [mood], minutes: 1, ...tags(extra),
  }));
}

export type UsRow = [n: number, depth: Depth, text: string, options: Four | 'who', reef: string, mood: Mood | [Mood, Mood], extra?: Extra];
export function usCards(rows: UsRow[]): KyCard[] {
  return rows.map(([n, depth, text, options, reef, mood, extra = {}]) => ({
    id: `kyu-${pad(n)}`, family: 'us', text, reef, options, category: 'us', depth, heat: extra.heat ?? 0,
    mood: Array.isArray(mood) ? mood : [mood], minutes: 1, ...tags(extra),
  }));
}
