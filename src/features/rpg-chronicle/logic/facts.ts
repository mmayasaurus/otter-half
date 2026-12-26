// The only code that reads the data of a Yarn entry (spec 4.1). Anything absent or of another type is simply not there.
import type { CheckBand, Id, MemberId, YarnEntry } from '@/kits/rpg-engine';

export interface Facts {
  id: string; at: number; kind: Id; chapterId: Id; by: MemberId | 'both' | 'fray';
  runId?: string; defId?: Id; result?: string;
  /** Fray held an end in that run. */
  fray: boolean;
  rounds?: number;
  /** A Splice id, `<opener>-<finisher>`. */
  splice?: Id;
  closest?: number; best?: number;
  /** Labels as they stood on the screen, never ids. */
  band?: CheckBand; pick?: string; other?: string; how?: string;
  total?: number; trait?: Id; setbackLine?: string;
  frayFor?: MemberId; frayRule?: number; fraySkill?: Id;
  name?: string; to?: MemberId; level?: number; baseId?: Id; stationId?: Id; knackId?: Id; index?: number;
  title?: string; fish?: string; spot?: string;
}

const BANDS: readonly string[] = ['setback', 'mixed', 'clean', 'flourish'] satisfies CheckBand[];
const isBand = (s: string | undefined): s is CheckBand => s !== undefined && BANDS.includes(s);

export function facts(e: YarnEntry): Facts {
  const d: Record<string, unknown> = typeof e.data === 'object' && e.data !== null ? e.data : {};
  const text = (k: string): string | undefined => {
    const v = d[k];
    return typeof v === 'string' && v.trim() !== '' ? v : undefined;
  };
  const num = (k: string): number | undefined => {
    const v = d[k];
    return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
  };
  const band = text('band');
  const all: Record<Exclude<keyof Facts, 'id' | 'at' | 'kind' | 'chapterId' | 'by' | 'fray'>, unknown> = {
    runId: text('runId'), defId: text('defId'), result: text('result'), rounds: num('rounds'), closest: num('closest'), best: num('best'),
    splice: e.kind === 'splice.first' ? text('name') : text('splice'),
    band: isBand(band) ? band : undefined, pick: text('pick'), other: text('other'), how: text('how'),
    total: num('total'), trait: text('trait'), setbackLine: text('line'),
    frayFor: text('frayFor'), frayRule: num('frayRule'), fraySkill: text('fraySkill'),
    name: e.kind === 'splice.first' ? undefined : text('name'),
    to: e.kind === 'gift.given' ? text('to') : undefined,
    level: e.kind === 'level.up' ? num('to') : num('level'),
    baseId: text('baseId'), stationId: text('station'), knackId: text('knack'), index: num('index'),
    title: e.kind === 'galley.page' ? text('recipe') : text('title'), fish: text('fish'), spot: text('spot'),
  };
  const known = Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined));
  return { id: e.id, at: e.at, kind: e.kind, chapterId: e.chapterId, by: e.by, fray: d.fray === 1, ...known };
}
