// Everything the pool writes: outfits and coats through the otter kit, saved looks, the first-look thank-you and
// the invitation to a ceremony.
import { haptics, sfx } from '@/core/fx';
import { rng } from '@/core/gamekit';
import { db, now } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { notify, rewards } from '@/core/services';
import { toast } from '@/core/ui';
import { OtterWriteError, cleanName, equip, pronounFill, saveLook, saveOtter } from '@/kits/pet-otter-kit';
import type { OtterDraft, OtterProfile, OtterStage, WearableId } from '@/kits/pet-otter-kit';
import { stageName } from './about';
import { NAMES } from './bridge';
import { SAVE_LINES, WORDS } from './content';
import { draftTo } from './draft';
import { FEATURE, inviteKey, inviteLink } from './links';
import { coatOf, coatPatch, planOutfit, sameLook } from './outfit';
import type { Away, CoatPart, LookDoc } from './outfit';
import { SLOT_ORDER } from './own';
import type { Pieces, Worn } from './own';
import { pool } from './store';

export const LOOKS = 'pet-wardrobe.looks';
const UNDO_MS = 6000;
const TOAST = 'pet-wardrobe';

let lastLine = -1;
/** A rotating line, never the same one twice running. */
export function saveLine(): string {
  const r = rng(now());
  let i = r.int(0, SAVE_LINES.length - 1);
  if (i === lastLine) i = (i + 1 + r.int(0, SAVE_LINES.length - 2)) % SAVE_LINES.length;
  lastLine = i;
  return SAVE_LINES[i] ?? '';
}

function failed(error: unknown): void {
  console.warn('[pet-wardrobe] a change was refused:', error);
  sfx.play('error');
  toast(WORDS.writeFailed, { tone: 'warn', key: TOAST });
}

function savedMoment(): void {
  sfx.play('success');
  haptics.success();
  pool.set({ proud: pool.get().proud + 1 });
}

function awayLine(away: readonly Away[]): string {
  if (away.length === 0) return '';
  if (away.length > 1) return ` ${away.length} pieces are elsewhere, so those spots are bare.`;
  const name = away[0]?.name;
  return name ? ` The ${name} is elsewhere, so that spot is bare.` : ' 1 piece is elsewhere, so that spot is bare.';
}

/** One `equip` per slot that changes, in order. Null when a write was refused: what is left stays in the draft. */
async function wear(target: Worn, current: Worn, mine: Pieces): Promise<Away[] | null> {
  const { equips, away } = planOutfit(target, current, mine, NAMES);
  const reached: Worn = { ...current };
  for (const [slot, id] of equips) {
    try {
      await equip(slot, id);
      reached[slot] = id ?? undefined;
    } catch (error) {
      if (id !== null && error instanceof OtterWriteError && (error.code === 'unknown-item' || error.code === 'bad-slot')) {
        away.push({ slot, wearableId: id, ...(NAMES[id] ? { name: NAMES[id] } : {}) });
        continue;
      }
      pool.set({ dress: draftTo(reached, target) });
      failed(error);
      return null;
    }
  }
  pool.set({ dress: {} });
  return away;
}

/** "Wear this". */
export async function wearOutfit(target: Worn, current: Worn, mine: Pieces): Promise<boolean> {
  const away = await wear(target, current, mine);
  if (!away) return false;
  savedMoment();
  toast(`${saveLine()}${awayLine(away)}`, { tone: 'good', key: TOAST });
  return true;
}

// ---- the coat tab -------------------------------------------------------------------------------------------

export const draftOf = (p: OtterProfile): OtterDraft => ({
  name: p.name, pronouns: { ...p.pronouns }, look: coatOf(p.look), keepBabyCoat: p.keepBabyCoat ?? false,
});

const samePronouns = (a: OtterDraft['pronouns'], b: OtterDraft['pronouns']): boolean =>
  Boolean(a.nameOnly) === Boolean(b.nameOnly)
  && (Boolean(a.nameOnly) || (a.subject === b.subject && a.object === b.object && a.possessive === b.possessive && Boolean(a.plural) === Boolean(b.plural)));

/** What "Keep these changes" would write. An otter nobody has saved yet is written whole. */
export function coatChanges(draft: OtterDraft, p: OtterProfile): { otter: Parameters<typeof saveOtter>[0]; look: Partial<CoatPart>; any: boolean } {
  const otter: Parameters<typeof saveOtter>[0] = {};
  const name = cleanName(draft.name) ?? draft.name;
  if (p.provisional || name !== p.name) otter.name = name;
  if (p.provisional || !samePronouns(draft.pronouns, p.pronouns)) otter.pronouns = draft.pronouns;
  if (Boolean(draft.keepBabyCoat) !== Boolean(p.keepBabyCoat)) otter.keepBabyCoat = Boolean(draft.keepBabyCoat);
  const look = coatPatch(draft.look, coatOf(p.look));
  return { otter, look, any: Object.keys(otter).length + Object.keys(look).length > 0 };
}

export async function keepCoat(draft: OtterDraft, p: OtterProfile): Promise<boolean> {
  const { otter, look } = coatChanges(draft, p);
  try {
    if (Object.keys(otter).length > 0) await saveOtter(otter);
    if (Object.keys(look).length > 0) await saveLook(look);
  } catch (error) {
    failed(error);
    return false;
  }
  pool.set({ coat: null });
  savedMoment();
  toast(saveLine(), { tone: 'good', key: TOAST });
  return true;
}

export async function setBabyCoat(on: boolean): Promise<void> {
  try {
    await saveOtter({ keepBabyCoat: on });
    // an open coat draft agrees with the switch, or it would quietly turn it back
    const { coat } = pool.get();
    if (coat) pool.set({ coat: { ...coat, keepBabyCoat: on } });
    sfx.play('tap');
  } catch (error) {
    failed(error);
  }
}

/** Null puts the stone away. */
export async function chooseStone(stone: { id: string; name: string } | null, p: OtterProfile): Promise<void> {
  try {
    await saveLook({ keepstone: stone?.id });
  } catch (error) {
    failed(error);
    return;
  }
  if (!stone) {
    sfx.play('pop');
    return;
  }
  sfx.play('place');
  haptics.success();
  pool.set({ proud: pool.get().proud + 1 });
  toast(pronounFill(WORDS.keepstoneToast.replace('{stone}', () => stone.name), p), { icon: '🪨', key: TOAST });
}

// ---- saved looks --------------------------------------------------------------------------------------------

export type SavedLook = Doc<LookDoc>;

/** False when the same look is already there. */
export async function addLook(name: string, worn: Worn, coat: CoatPart | undefined, looks: readonly SavedLook[], memberId: string): Promise<boolean> {
  const twin = looks.find((l) => sameLook(l.data, { worn, coat }));
  if (twin) {
    toast(`Already in your looks as '${twin.data.name}'.`, { key: TOAST });
    return false;
  }
  try {
    await db.add<LookDoc>(LOOKS, { v: 1, name, worn, ...(coat ? { coat } : {}) }, { private: true });
  } catch (error) {
    failed(error);
    return false;
  }
  savedMoment();
  toast(`Kept as '${name}'.`, { tone: 'good', key: TOAST });
  if (looks.length === 0) {
    // the reason is shown to people, in the toast and in the ledger
    rewards.grant({ feature: FEATURE, reason: 'First look saved', shells: 3, key: `${FEATURE}:first-look:${memberId}` })
      .catch((error: unknown) => console.warn('[pet-wardrobe] first-look thank-you not paid:', error));
  }
  return true;
}

/** One tap: the outfit, the coat if the look remembers one, and a way back. */
export async function wearSavedLook(look: SavedLook, p: OtterProfile, mine: Pieces): Promise<boolean> {
  const before = { worn: { ...p.look.worn }, coat: coatOf(p.look) };
  const { name, worn, coat } = look.data;
  const away = await wear(worn, before.worn, mine);
  if (!away) return false;
  try {
    if (coat) await saveLook(coatPatch(coat, before.coat));
    await db.merge<LookDoc>(LOOKS, look.id, { wornAt: now() });
  } catch (error) {
    failed(error);
    return false;
  }
  savedMoment();
  toast(`Wearing '${name}'.${awayLine(away)}`, {
    tone: 'good', key: TOAST, duration: UNDO_MS,
    action: { label: 'Undo', onClick: () => void putBack(before, coat, mine, worn, away) },
  });
  return true;
}

async function putBack(before: { worn: Worn; coat: CoatPart }, coat: CoatPart | undefined, mine: Pieces, look: Worn, away: readonly Away[]): Promise<void> {
  const reached: Worn = { ...look };
  for (const a of away) delete reached[a.slot];
  // what was on a moment ago may go on again, even a piece that has since been given away
  const allowed = { ...mine };
  for (const slot of SLOT_ORDER) {
    const id = before.worn[slot];
    if (id && !allowed[slot].some((x) => x.wearableId === id)) {
      allowed[slot] = [...allowed[slot], { wearableId: id, itemId: id, slot, name: NAMES[id] ?? id, acquiredAt: 0, duo: false, shared: false, hides: [] }];
    }
  }
  if (!(await wear(before.worn, reached, allowed))) return;
  try {
    if (coat) await saveLook(coatPatch(before.coat, coat));
  } catch (error) {
    failed(error);
    return;
  }
  sfx.play('whoosh');
  pool.say('Back to what you had on.');
}

export async function renameLook(id: string, name: string): Promise<void> {
  await db.merge<LookDoc>(LOOKS, id, { name }).catch(failed);
}

/** `worn` is written slot by slot, because a merge keeps every key it is not told about. */
export async function updateLook(look: SavedLook, worn: Worn, coat: CoatPart): Promise<void> {
  const slots = Object.fromEntries(SLOT_ORDER.map((slot): [string, WearableId | null] => [slot, worn[slot] ?? null]));
  try {
    await db.merge(LOOKS, look.id, { worn: slots, ...(look.data.coat ? { coat: { ...coat } } : {}) });
  } catch (error) {
    failed(error);
    return;
  }
  sfx.play('place');
  toast(`'${look.data.name}' is what you have on now.`, { tone: 'good', key: TOAST });
}

export async function deleteLook(look: SavedLook): Promise<void> {
  try {
    await db.del(LOOKS, look.id);
  } catch (error) {
    failed(error);
    return;
  }
  sfx.play('whoosh');
  toast(`'${look.data.name}' removed.`, {
    key: TOAST, duration: UNDO_MS,
    action: { label: 'Undo', onClick: () => void db.set<LookDoc>(LOOKS, look.id, look.data, { private: true }).catch(failed) },
  });
}

// ---- ceremonies ---------------------------------------------------------------------------------------------

/** Sent only when the button is tapped; the key makes a second tap, or a second phone, harmless. */
export async function invitePartner(p: OtterProfile, stage: OtterStage): Promise<boolean> {
  try {
    await notify.partner({
      feature: FEATURE, kind: 'info', title: `${p.name} grew into a ${stageName(stage)}`,
      body: 'There is a small ceremony at the Looking Pool, whenever you like.',
      link: inviteLink(stage, p.memberId), key: inviteKey(p.memberId, stage),
    });
  } catch (error) {
    failed(error);
    return false;
  }
  return true;
}

/** Watched or waved away: the invitation leaves my inbox. Nothing is reported back. */
export function clearInvite(memberId: string, stage: OtterStage): void {
  notify.clear(inviteKey(memberId, stage)).catch((error: unknown) => console.warn('[pet-wardrobe] invitation not cleared:', error));
}
