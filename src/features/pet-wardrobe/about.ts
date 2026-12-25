// Who this otter is: ceremonies due, the growth timeline, pronouns and trait sentences. Pure (spec 4.8 and 4.9).
import { STAGES, pronounFill, stageIndex } from '@/kits/pet-otter-kit';
import type { OtterProfile, OtterStage, Pronouns, TraitId } from '@/kits/pet-otter-kit';
import { CEREMONY, TRAIT_LINES } from './content';
import type { CeremonyText } from './content';

/** Stage indexes (0..5) this person has already watched. */
export interface SeenMarks { mine?: number; theirs?: number }
export const RECENT_MS = 7 * 86_400_000;

/**
 * Is there a ceremony waiting? `mark` is the value to remember: at once when there is nothing to show, and when the
 * ceremony is closed otherwise.
 */
export function pendingCeremony(
  stageIdx: number, stageAtMs: number | undefined, seen: number | undefined, nowMs: number,
): { show: OtterStage | null; mark: number | null } {
  const stage = STAGES[stageIdx]?.id ?? null;
  if (seen === undefined) {
    const recent = stageIdx > 0 && stageAtMs !== undefined && nowMs - stageAtMs < RECENT_MS;
    return { show: recent ? stage : null, mark: stageIdx };
  }
  return seen < stageIdx ? { show: stage, mark: stageIdx } : { show: null, mark: null };
}

export interface TimelineRow { stage: OtterStage; name: string; at: number | undefined }

/** One row per stage reached so far, earliest first. */
export function timelineRows(profile: Pick<OtterProfile, 'stage' | 'stageAt' | 'bornAt'>): TimelineRow[] {
  return STAGES.slice(0, stageIndex(profile.stage) + 1).map((s) => ({
    stage: s.id, name: s.name, at: s.id === 'fluff' ? profile.bornAt : profile.stageAt?.[s.id],
  }));
}

/** '11 March', with the year only when it is another year. */
export function dayLine(at: number, nowMs: number): string {
  const d = new Date(at);
  const month = d.toLocaleDateString('en-GB', { month: 'long' });
  const year = d.getFullYear() === new Date(nowMs).getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${month}${year}`;
}

export function pronounLine(p: Pronouns, name: string): string {
  return p.nameOnly ? `just ${name}` : `${p.subject} / ${p.object}`;
}

/** The same cut points as the words on the kit's trait bars. */
export function traitBand(value: number): 0 | 1 | 2 | 3 {
  if (!Number.isFinite(value)) return 1;
  if (value < 40) return 0;
  if (value < 60) return 1;
  return value < 80 ? 2 : 3;
}

export function traitLine(trait: TraitId, value: number, otter: Pick<OtterProfile, 'name' | 'pronouns'>): string {
  return pronounFill(TRAIT_LINES[trait][traitBand(value)], otter);
}

export const stageName = (stage: OtterStage): string => STAGES[stageIndex(stage)]?.name ?? '';
export const isStage = (v: string): v is OtterStage => STAGES.some((s) => s.id === v);
export const stageBefore = (stage: OtterStage): OtterStage => STAGES[Math.max(0, stageIndex(stage) - 1)]?.id ?? 'fluff';

/** One ceremony line for an otter; `human` fills {partner} and {Partner} in the lines written for the visitor. */
export function ceremonyLine(
  stage: OtterStage, field: keyof CeremonyText, otter: Pick<OtterProfile, 'name' | 'pronouns'>, human = '',
): string {
  return pronounFill(CEREMONY[stage][field], otter).replace(/\{[Pp]artner\}/g, () => human);
}
