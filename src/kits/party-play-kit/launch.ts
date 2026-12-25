// Quick-start links and Moonpath handoffs (spec 4.13).
import { useMemo } from 'react';
import { COLL } from './config';
import { BLOB_MAX, decodeEntry, encodeEntry } from './entry-codec';
import { handoffId } from './ids';
import { getPorts, matchPath } from './ports';
import type { DeepLink, HandoffResult, ModuleId, PartyEntry, PartyLaunch } from './types';

export function partyLink(moduleId: ModuleId, opts: Partial<PartyLaunch> & { mode?: string; rounds?: number } = {}): DeepLink {
  const { link } = getPorts();
  const { playlistId, stepIndex, returnTo, mode, rounds, filter } = opts;
  if ([playlistId, stepIndex, returnTo, mode, rounds, filter].every((v) => v === undefined)) return link(moduleId);
  const entry: PartyEntry = { mode, rounds, filter };
  // A partly given launch still travels, and decodeEntry leaves it out: the game then opens as a plain quick start.
  entry.launch = { playlistId, stepIndex, returnTo } as PartyLaunch;
  let blob = encodeEntry(entry);
  // A very long filter must not cost the whole link: the round then deals under the couple's usual comfort settings.
  if (blob.length > BLOB_MAX) blob = encodeEntry({ ...entry, filter: undefined });
  return link(moduleId, `/go/${blob}`);
}

/** Any quick-start or launch link; null on a normal visit. */
export function usePartyEntry(): PartyEntry | null {
  const blob = matchPath('/go/:blob', getPorts().hooks.usePath())?.blob;
  return useMemo(() => (blob ? decodeEntry(blob) : null), [blob]);
}

/** Non-null only for a complete Moonpath launch. */
export function usePartyLaunch(): PartyLaunch | null {
  return usePartyEntry()?.launch ?? null;
}

export function useHandoffResult(playlistId: string, stepIndex: number): HandoffResult | undefined {
  return getPorts().hooks.useDoc<HandoffResult>(COLL.handoffs, handoffId(playlistId, stepIndex)).doc?.data ?? undefined;
}
