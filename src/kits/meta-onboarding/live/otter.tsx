// The pet domain's otter in this kit: its creator, its drawing, and one saved profile once there is a Raft to save
// it in. The welcome draft carries the platform's compact look (what the server and the plain avatar need) with the
// creator's own draft next to it under `pet`; `pet` never leaves this phone.
import type { ReactElement } from 'react';
import { session, type OtterLook as MemberLook } from '@/core/sdk';
import { getPref, setPref } from '@/core/prefs';
import {
  Otter, OtterCreator, createOtter, defaultDraft, toMemberLook, validateDraft,
  type OtterDraft, type OtterFace, type OtterLook, type OtterProfile,
} from '@/kits/pet-otter-kit';
import { PRESETS } from '../content/otters';
import { PREFS } from '../docs';
import { quietly } from '../ops/store';
import type { OnboardingSlots } from '../types';

type Carried = Partial<MemberLook> & { pet?: OtterDraft };
type Look = OtterDraft['look'];

const OPTIONS: { [K in 'muzzle' | 'whiskers' | 'cheeks']: readonly Look[K][] } = {
  muzzle: ['cream', 'pale', 'silver'], whiskers: ['short', 'long', 'curly'], cheeks: ['none', 'blush', 'freckles'],
};
const oneOf = <T extends string>(list: readonly T[], value: unknown, or: T): T => (list.includes(value as T) ? value as T : or);

/** The pet kit's look inside a member's look, or undefined when the pet kit has never written this one. */
function lookIn(value: unknown): Look | undefined {
  const v = value as Carried | null | undefined;
  if (v?.pet) return v.pet.look;
  if (typeof v?.coat !== 'string') return undefined;
  return {
    coat: v.coat as Look['coat'],
    muzzle: oneOf(OPTIONS.muzzle, v.muzzle, 'cream'),
    eyes: v.eyes === 'sparkle' ? 'bright' : v.eyes === 'sleepy' ? 'sleepy' : 'round',
    whiskers: oneOf(OPTIONS.whiskers, v.whiskers, 'short'),
    cheeks: oneOf(OPTIONS.cheeks, v.cheeks, 'none'),
  };
}

/** What the creator edits: the kept draft, or a fresh one that already looks like `value`. */
export function petDraftOf(value: unknown): OtterDraft {
  const kept = (value as Carried | null | undefined)?.pet;
  if (kept) return kept;
  const look = lookIn(value);
  const fresh = defaultDraft(look ? Object.values(look).join() : 'otter');
  return look ? { ...fresh, look } : fresh;
}

/** The platform's compact look for a draft, with the draft kept beside it. */
export function carry(draft: OtterDraft): MemberLook & { pet: OtterDraft } {
  const profile: OtterProfile = {
    v: 1, memberId: '', name: draft.name, pronouns: draft.pronouns, look: { ...draft.look, bibSeed: '', worn: {} },
    traits: { pluck: 50, wonder: 50, tenderness: 50, mischief: 50, stillness: 50 }, tideDays: 0, stage: 'fluff', bornAt: 0,
  };
  return { ...toMemberLook(profile), pet: draft };
}

/** What may be sent to the server. */
export function sendable(otter: unknown): MemberLook {
  const { pet: _pet, ...look } = (otter ?? PRESETS[0].look) as Carried;
  return typeof look.fur === 'string' && typeof look.belly === 'string' ? (look as MemberLook) : PRESETS[0].look;
}

// ---- the profile, saved once I am a member somewhere ----
/** Kept on this phone until the pet kit has it, and again when the Raft is started over. */
export function keepOtter(otter: unknown): void {
  if ((otter as Carried | null | undefined)?.pet) setPref<OtterDraft>(PREFS.otter, petDraftOf(otter));
}
export function saveKeptOtter(): void {
  const { space, me } = session.get();
  const draft = getPref<OtterDraft | null>(PREFS.otter, null);
  if (!space || !me || !draft || getPref<string>(PREFS.otterSavedIn, '') === space.id) return;
  setPref(PREFS.otterSavedIn, space.id);
  void quietly('otter profile', () => createOtter(validateDraft(draft).ok ? draft : { ...draft, name: defaultDraft(me.id).name }));
}

// ---- slots ----
const FACE: Record<string, OtterFace> = { happy: 'happy', calm: 'calm', excited: 'delighted', love: 'tender' };

function PetFigure({ look, memberId, pose = 'float', size, mood }: Parameters<NonNullable<OnboardingSlots['OtterFigure']>>[0]): ReactElement {
  const shown = lookIn(look);
  const known = memberId !== undefined && session.get().space?.members.some((m) => m.id === memberId);
  const full: OtterLook | undefined = shown && { ...shown, bibSeed: memberId ?? 'otter', worn: {} };
  return <Otter look={full} memberId={known ? memberId : undefined} pose={pose} size={size} face={FACE[mood ?? '']} />;
}

function PetCreator({ value, onChange, compact }: Parameters<NonNullable<OnboardingSlots['OtterCreator']>>[0]): ReactElement {
  return <OtterCreator value={petDraftOf(value)} onChange={(next) => onChange(carry(next))} compact={compact} />;
}

export const otterSlots: OnboardingSlots = {
  OtterCreator: PetCreator,
  OtterFigure: PetFigure,
  otterProblem: (value) => {
    const check = validateDraft(petDraftOf(value));
    return check.ok ? undefined : check.message;
  },
  finishOtter: (value) => carry(petDraftOf(value)),
};
