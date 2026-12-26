// The pure half of the otter profile: provisional otters, drafts, reading and validating documents, the
// identity mirror. No SDK calls here; profile.ts does the reading and writing.
import type { OtterLook as MemberLook } from '@/core/sdk';
import { fnv1a32 } from './bib';
import { CREATOR_TEXT, NAMES } from './content';
import { COATS, COAT_ORDER } from './palette';
import { THEY, cleanName, validPronouns } from './pronouns';
import { isStage, laterStage, stageFor } from './stages';
import { cleanTraits, initialTraits, isTrait, TRAIT_IDS } from './traits';
import type {
  LocalDay, MemberId, OtterDoc, OtterDraft, OtterLook, OtterProfile, OtterStage, Pronouns, ServerTime, Specialty, TraitId, Traits, WearSlot,
} from './types';
import { WEAR_SLOTS } from './wearables';

export const LOOK_OPTIONS = {
  coat: COAT_ORDER,
  muzzle: ['cream', 'pale', 'silver'],
  eyes: ['round', 'sleepy', 'bright'],
  whiskers: ['short', 'long', 'curly'],
  cheeks: ['none', 'blush', 'freckles'],
} as const satisfies { [K in 'coat' | 'muzzle' | 'eyes' | 'whiskers' | 'cheeks']: readonly OtterLook[K][] };
export type LookOption = keyof typeof LOOK_OPTIONS;
const OPTION_KEYS = Object.keys(LOOK_OPTIONS) as LookOption[];

const SPECIALTIES: readonly Specialty[] = ['deep-diver', 'clam-digger', 'shallows-picker'];
export const isSpecialty = (v: unknown): v is Specialty => (SPECIALTIES as readonly unknown[]).includes(v);

/** Is `value` allowed for this look option? */
export const isLookValue = (key: LookOption, value: unknown): boolean => (LOOK_OPTIONS[key] as readonly unknown[]).includes(value);
export const isLookOption = (key: string): key is LookOption => (OPTION_KEYS as string[]).includes(key);

/** The same starting otter on both phones, computed from the member id alone. */
export function defaultDraft(memberId: MemberId): OtterDraft {
  const h = fnv1a32(memberId);
  return {
    name: NAMES[h % NAMES.length]!,
    pronouns: { ...THEY },
    look: { coat: COAT_ORDER[h % COAT_ORDER.length]!, muzzle: 'cream', eyes: 'round', whiskers: 'short', cheeks: 'none' },
  };
}

/** What everyone sees for a member who has not saved an otter yet (spec 4.9). Nothing is written by reading. */
export function provisionalProfile(memberId: MemberId, joinedAt: ServerTime): OtterProfile {
  const d = defaultDraft(memberId);
  return {
    v: 1,
    memberId,
    name: d.name,
    pronouns: d.pronouns,
    look: { ...d.look, bibSeed: memberId, worn: {} },
    traits: initialTraits(memberId),
    tideDays: 0,
    stage: 'fluff',
    bornAt: joinedAt,
    provisional: true,
  };
}

export function validateDraft(d: OtterDraft): { ok: true } | { ok: false; field: 'name' | 'pronouns'; message: string } {
  if (cleanName(d.name) === null) {
    const empty = cleanName(Array.from(d.name).slice(0, 16).join('')) === null;
    return { ok: false, field: 'name', message: empty ? CREATOR_TEXT.emptyName : CREATOR_TEXT.longName };
  }
  if (!validPronouns(d.pronouns)) return { ok: false, field: 'pronouns', message: CREATOR_TEXT.badPronouns };
  return { ok: true };
}

type Loose = Record<string, unknown>;
const asObject = (v: unknown): Loose => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Loose) : {});

/**
 * A stored document as a profile. Anything missing or unknown (an older or newer build wrote it) falls back to
 * the member's provisional value, so a half-written document still draws an otter. Unknown wearable ids are kept:
 * the renderer skips them.
 */
export function readProfile(raw: unknown, memberId: MemberId, joinedAt: ServerTime): OtterProfile {
  const base = provisionalProfile(memberId, joinedAt);
  const d = asObject(raw);
  const l = asObject(d.look);
  const look: OtterLook = { ...base.look, worn: {} };
  for (const key of OPTION_KEYS) if (isLookValue(key, l[key])) (look as unknown as Loose)[key] = l[key];
  const worn = asObject(l.worn);
  for (const slot of WEAR_SLOTS) if (typeof worn[slot] === 'string') look.worn[slot] = worn[slot] as string;
  if (typeof l.keepstone === 'string' && l.keepstone) look.keepstone = l.keepstone;

  const stageAt: NonNullable<OtterProfile['stageAt']> = {};
  for (const [stage, at] of Object.entries(asObject(d.stageAt))) if (isStage(stage) && typeof at === 'number') stageAt[stage] = at;
  const tideDays = typeof d.tideDays === 'number' && Number.isFinite(d.tideDays) ? d.tideDays : 0;
  const out: OtterProfile = {
    v: 1,
    memberId,
    name: (typeof d.name === 'string' && cleanName(d.name)) || base.name,
    pronouns: validPronouns(d.pronouns as Pronouns) ? (d.pronouns as Pronouns) : base.pronouns,
    look,
    traits: cleanTraits(d.traits, base.traits),
    tideDays,
    // Every stage reached leaves its date, and merges keep them all. So a write from a phone that was behind cannot take one back.
    stage: (Object.keys(stageAt) as OtterStage[]).reduce(laterStage, isStage(d.stage) ? d.stage : stageFor(tideDays)),
    stageAt,
    bornAt: typeof d.bornAt === 'number' ? d.bornAt : joinedAt,
  };
  if (isTrait(d.leaning)) out.leaning = d.leaning;
  if (isSpecialty(d.specialty)) out.specialty = d.specialty;
  if (d.keepBabyCoat === true) out.keepBabyCoat = true;
  return out;
}

/** The full document for a profile (used by the first write of any kind). */
export function toDoc(p: OtterProfile, at: ServerTime): OtterDoc {
  const doc: OtterDoc = {
    v: 1,
    memberId: p.memberId,
    name: p.name,
    pronouns: p.pronouns,
    look: { ...p.look, bibSeed: p.memberId },
    traits: p.traits,
    tideDays: p.tideDays,
    stage: p.stage,
    stageAt: p.stageAt && Object.keys(p.stageAt).length > 0 ? p.stageAt : { [p.stage]: at },
    bornAt: p.provisional ? at : p.bornAt,
  };
  if (p.leaning) doc.leaning = p.leaning;
  if (p.specialty) doc.specialty = p.specialty;
  if (p.keepBabyCoat) doc.keepBabyCoat = true;
  return doc;
}

/** The creator's leaning: worth ten, once in an otter's life. Null when there is nothing to add. */
export function leaningPatch(current: Pick<OtterProfile, 'leaning' | 'traits'>, leaning: TraitId | undefined): { leaning: TraitId; traits: Partial<Traits> } | null {
  if (!leaning || current.leaning) return null;
  return { leaning, traits: { [leaning]: Math.min(100, current.traits[leaning] + 10) } };
}

/** Exactly what was chosen in the creator, as a merge patch: safe to put on top of any otter. */
export function draftPatch(draft: OtterDraft): Record<string, unknown> {
  const look: Loose = {};
  for (const key of OPTION_KEYS) if (isLookValue(key, draft.look[key])) look[key] = draft.look[key];
  return {
    name: cleanName(draft.name),
    pronouns: pronounPatch(draft.pronouns),
    look,
    ...(draft.keepBabyCoat === undefined ? {} : { keepBabyCoat: draft.keepBabyCoat }),
  };
}

/** False for a document that so far holds only the patches of a phone that could not ask the server. */
export const isWhole = (raw: Partial<OtterDoc>): boolean => raw.v === 1;
export const needsFinish = (raw: Partial<OtterDoc>): boolean => !isWhole(raw) || raw.creating !== undefined;

/** `full` with everything that is there already on top. Pronouns are one choice, so they are never mixed. */
function fillIn(have: Loose, full: Loose): Loose {
  const out: Loose = { ...full, ...have };
  for (const key of ['look', 'traits', 'stageAt']) out[key] = { ...asObject(full[key]), ...asObject(have[key]) };
  return out;
}

/** A patched document made whole: what is there stays, what is missing gets the starting value. */
export function finishDoc(raw: Partial<OtterDoc>, memberId: MemberId, at: ServerTime): OtterDoc {
  const { creating, ...have } = raw;
  const full = toDoc(provisionalProfile(memberId, at), creating?.at ?? at);
  const out = (isWhole(have) ? { ...have } : fillIn(have, full as unknown as Loose)) as unknown as OtterDoc;
  const lean = leaningPatch({ leaning: out.leaning, traits: cleanTraits(out.traits, full.traits) }, creating?.leaning);
  return lean ? { ...out, leaning: lean.leaning, traits: { ...out.traits, ...lean.traits } } : out;
}

/** The document a creator draft becomes on top of a profile: growth, wardrobe, traits and birthday stay as they are. */
export function docFromDraft(draft: OtterDraft, current: OtterProfile, at: ServerTime): OtterDoc {
  const p: OtterProfile = {
    ...current,
    name: cleanName(draft.name) ?? current.name,
    pronouns: { ...draft.pronouns },
    look: { ...current.look },
  };
  for (const key of OPTION_KEYS) if (isLookValue(key, draft.look[key])) (p.look as unknown as Loose)[key] = draft.look[key];
  const lean = leaningPatch(current, draft.leaning);
  if (lean) Object.assign(p, { leaning: lean.leaning, traits: { ...current.traits, ...lean.traits } });
  if (draft.keepBabyCoat !== undefined) p.keepBabyCoat = draft.keepBabyCoat;
  return toDoc(p, at);
}

/** Merge patches keep keys they do not name, so optional pronoun fields are cleared explicitly. */
export function pronounPatch(p: Pronouns): Record<string, string | boolean | null> {
  return {
    subject: p.subject,
    object: p.object,
    possessive: p.possessive,
    possessivePronoun: p.possessivePronoun ?? null,
    reflexive: p.reflexive ?? null,
    plural: Boolean(p.plural),
    nameOnly: p.nameOnly ? true : null,
  };
}

/** Today's movement, or nothing when the stored day is another day. */
export function movedOn(raw: unknown, today: LocalDay): { moved: Partial<Traits>; fromPartner: number } {
  const td = asObject(asObject(raw).traitDay);
  if (td.day !== today) return { moved: {}, fromPartner: 0 };
  const src = asObject(td.moved);
  const moved: Partial<Traits> = {};
  for (const id of TRAIT_IDS) if (typeof src[id] === 'number') moved[id] = src[id] as number;
  return { moved, fromPartner: typeof td.fromPartner === 'number' ? td.fromPartner : 0 };
}

/** All five traits written out, so yesterday's values never survive a merge. */
export function fullMoved(moved: Partial<Traits>): Traits {
  const out = {} as Traits;
  for (const id of TRAIT_IDS) out[id] = moved[id] ?? 0;
  return out;
}

const MIRROR_EYES = { round: 'round', sleepy: 'sleepy', bright: 'sparkle' } as const;

/** The compact identity look the shell draws before this kit loads (spec 4.10). Never read back as truth. */
export function toMemberLook(p: OtterProfile): MemberLook {
  const c = COATS[p.look.coat] ?? COATS.kelp;
  const w: Partial<Record<WearSlot, string>> = p.look.worn;
  const out: MemberLook = {
    fur: c.base,
    belly: c.belly,
    eyes: MIRROR_EYES[p.look.eyes] ?? 'round',
    coat: p.look.coat,
    muzzle: p.look.muzzle,
    whiskers: p.look.whiskers,
    cheeks: p.look.cheeks,
    stage: p.stage,
    kit: 1,
  };
  const accessory = w.neck ?? w.face;
  if (w.head) out.hat = w.head;
  if (accessory) out.accessory = accessory;
  if (w.held) out.held = w.held;
  return out;
}

/** Same mirror? Compared key by key, so key order and undefined values do not matter. */
export function sameMirror(a: MemberLook | undefined, b: MemberLook): boolean {
  if (!a) return false;
  const keys = new Set([...Object.keys(b), 'hat', 'accessory', 'held']);
  for (const k of keys) if ((a[k] ?? null) !== (b[k] ?? null)) return false;
  return true;
}
