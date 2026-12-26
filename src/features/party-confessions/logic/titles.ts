// Titles: what an otter is named when both of you point at the same one (spec 4.3).
import type { MemberId } from '@/kits/party-play-kit';
import type { TitleDoc } from './types';

export function titleText(step: { text: string; title?: string }): string {
  return step.title ?? `Most likely to ${step.text}`;
}

export function titleId(cardId: string, holder: MemberId | 'both'): string { return `${cardId}.${holder}`; }

/** New here, or held since an earlier session? A document that is not there yet is about to be written by this one. */
export function isNewTitle(doc: Pick<TitleDoc, 'firstSessionId'> | undefined, sessionId: string): boolean {
  return !doc || doc.firstSessionId === undefined || doc.firstSessionId === sessionId;
}
