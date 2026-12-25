// First-cut bodies so dependents compile; each export moves to its real file as it is built.
import type { ReactNode } from 'react';
import type { OtterLook as MemberLook } from '@/core/sdk';
import type {
  CoatId, DuoTitle, FloatBackdropProps, MemberId, OtterAvatarProps, OtterCall, OtterCreatorProps, OtterDraft,
  OtterFace, OtterLook, OtterPairProps, OtterPose, OtterProfile, OtterProps, OtterReactionProps, OtterStage,
  OtterWriteErrorCode, PairScene, Pronouns, SkyIcon, StageBadgeProps, TraitBarsProps, TraitId, Traits, WearSlot,
  WearableDef, WearableId,
} from './types';

const el = (label: string): ReactNode => <span role="img" aria-label={label} />;

export const PRONOUN_PRESETS: { id: 'she' | 'he' | 'they' | 'name'; label: string; pronouns: Pronouns }[] = [];
export const STAGES: { id: OtterStage; name: string; fromTideDays: number; blurb: string }[] = [];
export function stageFor(_tideDays: number): OtterStage { return 'fluff'; }
export function daysToNextStage(_tideDays: number): number | null { return null; }
export function stageIndex(_stage: OtterStage): number { return 0; }
export const TRAITS: { id: TraitId; name: string; blurb: string }[] = [];
export function topTrait(_t: Traits): TraitId { return 'pluck'; }
export function applyNudge(t: Traits, _delta: Partial<Traits>, movedToday?: Partial<Traits>, _opts?: { fromPartner?: boolean }):
  { traits: Traits; applied: Partial<Traits>; movedToday: Partial<Traits> } { return { traits: t, applied: {}, movedToday: movedToday ?? {} }; }
export function duoTitle(_a: Traits, _b: Traits): DuoTitle { return { id: '', title: '', blurb: '' }; }
export function pronounFill(template: string, _otter: Pick<OtterProfile, 'name' | 'pronouns'>): string { return template; }
export function pronounFillMany(template: string, _otters: Record<string, Pick<OtterProfile, 'name' | 'pronouns'>>): string { return template; }
export function cleanName(raw: string): string | null { return raw.trim() || null; }
export function useOtter(_memberId: MemberId): OtterProfile | undefined { return undefined; }
export function useMyOtter(): OtterProfile | undefined { return undefined; }
export function usePartnerOtter(): OtterProfile | undefined { return undefined; }
export function useDuoTitle(): DuoTitle | undefined { return undefined; }
export function createOtter(_draft: OtterDraft): Promise<OtterProfile> { return Promise.reject(new Error('not ready')); }
export function saveOtter(_patch: Partial<Pick<OtterProfile, 'name' | 'pronouns' | 'keepBabyCoat' | 'specialty'>>): Promise<void> { return Promise.resolve(); }
export function saveLook(_patch: Partial<Omit<OtterLook, 'bibSeed' | 'worn'>>): Promise<void> { return Promise.resolve(); }
export function equip(_slot: WearSlot, _id: WearableId | null): Promise<void> { return Promise.resolve(); }
export function nudgeTraits(_memberId: MemberId, _delta: Partial<Traits>, _reason: string): Promise<Traits> { return Promise.reject(new Error('not ready')); }
export function setGrowth(_memberId: MemberId, _tideDays: number): Promise<{ stage: OtterStage; stageChanged: boolean }> { return Promise.resolve({ stage: 'fluff', stageChanged: false }); }
export class OtterWriteError extends Error {
  code: OtterWriteErrorCode;
  constructor(code: OtterWriteErrorCode, message?: string) { super(message ?? code); this.name = 'OtterWriteError'; this.code = code; }
}
export function defaultDraft(_memberId: MemberId): OtterDraft {
  return { name: '', pronouns: { subject: 'they', object: 'them', possessive: 'their', plural: true }, look: { coat: 'kelp', muzzle: 'cream', eyes: 'round', whiskers: 'short', cheeks: 'none' } };
}
export function validateDraft(_d: OtterDraft): { ok: true } | { ok: false; field: 'name' | 'pronouns'; message: string } { return { ok: true }; }
export function Otter(props: OtterProps): ReactNode { return el(props.label ?? 'otter'); }
export function OtterAvatar(_props: OtterAvatarProps): ReactNode { return el('otter'); }
export function OtterPair(props: OtterPairProps): ReactNode { return el(props.label ?? 'otters'); }
export function FloatBackdrop(props: FloatBackdropProps): ReactNode { return <div>{props.children}</div>; }
export function OtterCreator(_props: OtterCreatorProps): ReactNode { return <div />; }
export function OtterReaction(_props: OtterReactionProps): ReactNode { return el('otter'); }
export function StageBadge(_props: StageBadgeProps): ReactNode { return el('stage'); }
export function TraitBars(_props: TraitBarsProps): ReactNode { return <div />; }
export function describeOtter(o: Pick<OtterProfile, 'name' | 'pronouns'>, _pose: OtterPose, _face?: OtterFace, _sky?: SkyIcon): string { return o.name; }
export function describePair(_scene: PairScene, _left?: OtterProfile, _right?: OtterProfile, _away?: MemberId[]): string { return ''; }
export const OTTER_CALLS: { id: OtterCall; label: string; seconds: number }[] = [];
export function playOtterCall(_call: OtterCall, _opts?: { volume?: number; memberId?: MemberId }): void {}
export const WEARABLES: Record<WearableId, WearableDef> = {};
export const COATS = {} as Record<CoatId, { name: string; blurb: string; base: string; shade: string; belly: string }>;
export function bibPath(_seed: string): string { return ''; }
export function bibMatch(a: string, _b: string): string { return bibPath(a); }
export function toMemberLook(_p: OtterProfile): MemberLook { return { fur: '#7A6A45', belly: '#D9C9A0' }; }
