// Sealed entries: building them, and deriving what each partner may see (spec 4.3 to 4.5). Pure.
import { MAX_ENTRY_BYTES, NOTE_MAX } from './config';
import type { Doc } from './ports';
import { PartyError } from './types';
import type { DraftDoc, MemberId, PackDoc, PartySession, Sealed, ServerTime } from './types';
import { stepsOf } from './session-logic';

export type AnySealed = Sealed<unknown, unknown>;

export function trimNote(note: string | undefined): string | undefined {
  const text = Array.from((note ?? '').trim()).slice(0, NOTE_MAX).join('').trim();
  return text || undefined;
}

export function buildEntry(step: number, memberId: MemberId, answer: unknown, sealedAt: ServerTime,
  extra: { prediction?: unknown; note?: string } = {}): AnySealed {
  if (answer === undefined) throw new PartyError('invalid', 'answer');
  const entry: AnySealed = { step, memberId, answer, sealedAt };
  if (extra.prediction !== undefined) entry.prediction = extra.prediction;
  const note = trimNote(extra.note);
  if (note) entry.note = note;
  if (JSON.stringify(entry).length > MAX_ENTRY_BYTES) throw new PartyError('invalid', 'entry is too large');
  return entry;
}

/** The documents one step's view is made of. `own*` are mine, `their*` the partner's (possibly locked). */
export interface StepDocs {
  own?: Doc<AnySealed>;
  ownPack?: Doc<PackDoc>;
  ownDraft?: Doc<DraftDoc>;
  their?: Doc<AnySealed>;
  theirPack?: Doc<PackDoc>;
}

export interface StepView {
  mine?: AnySealed;
  partner?: AnySealed;
  partnerSealed: boolean;
  revealed: boolean;
  delivery: 'none' | 'queued' | 'sent';
  /** delivered (or draft), and the partner has not sealed */
  recallable: boolean;
}

export function draftSteps(doc: Doc<DraftDoc> | undefined): number[] {
  return Object.keys(doc?.data?.e ?? {}).map(Number).filter((n) => Number.isInteger(n)).sort((a, b) => a - b);
}

export function draftEntries(doc: Doc<DraftDoc> | undefined): AnySealed[] {
  const e = doc?.data?.e ?? {};
  return draftSteps(doc).map((i) => e[String(i)]?.[0]).filter((x): x is AnySealed => Boolean(x));
}

const packEntries = (doc: Doc<PackDoc> | undefined): readonly AnySealed[] => (
  doc && !doc.locked && Array.isArray(doc.data?.entries) ? doc.data.entries : []);

const readable = (doc: Doc<unknown> | undefined): boolean => Boolean(doc && !doc.locked && doc.data);

/** One step as I may see it. The partner's entry never leaves this function before the reveal. */
export function stepView(s: PartySession, step: number, d: StepDocs, partner: MemberId | null): StepView {
  const perSession = s.reveal === 'per-session';
  const own = perSession ? d.ownPack : d.own;
  const their = perSession ? d.theirPack : d.their;
  const revealed = readable(own) && readable(their);
  const inDraft = perSession && !own ? d.ownDraft?.data?.e?.[String(step)]?.[0] : undefined;
  const sealedSteps = stepsOf(s.sealed, partner);
  const partnerSealed = Boolean(their) || (perSession ? sealedSteps.length === s.steps.length : sealedSteps.includes(step));
  const mine = perSession
    ? packEntries(d.ownPack).find((e) => e.step === step) ?? inDraft
    : readable(d.own) ? d.own!.data : undefined;
  const holder = own ?? (inDraft ? d.ownDraft : undefined);
  const delivery = !mine || !holder ? 'none' : holder.pending ? 'queued' : 'sent';
  const view: StepView = {
    partnerSealed,
    revealed,
    delivery,
    recallable: Boolean(mine) && (inDraft ? true : !partnerSealed && delivery === 'sent'),
  };
  if (mine) view.mine = mine;
  if (revealed) {
    const theirs = perSession ? packEntries(d.theirPack).find((e) => e.step === step) : d.their!.data;
    if (theirs) view.partner = theirs;
  }
  return view;
}
