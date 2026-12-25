// When a session counts, and what the care log hears about it. Privacy is decided here and nowhere else, so
// no screen can get it wrong.
import type { CareKind } from '@/kits/pet-cove-kit';
import type { CareInput, CpMeta, RunCtx, RunEnd, RunSummary, ToolId } from '../types';

const PAUSE_KIND: Record<string, CareKind> = { 'kind-minute': 'kindness', 'paws-up': 'rest', savour: 'gratitude' };
const PAUSE_NAME: Record<string, string> = { 'kind-minute': 'Kind Minute', 'paws-up': 'Paws Up', savour: 'Savour' };
export const KIND_MINUTE_STEPS = 2;
/** Seconds of real activity before a session counts; what every screen hands to the calm kit. */
export const COUNT_AFTER: Record<ToolId, number> = { breath: 30, sweep: 30, unknot: 30, listen: 60, tide: 30, pause: 30 };

interface Row {
  counts: boolean;
  kind: CareKind;
  refId: string;
  minutes: number;
  label?: string;
}

function rowFor({ tool, ref, summary, extra = {} }: RunEnd): Row | null {
  const { counted } = summary;
  switch (tool) {
    case 'breath':
      return { counts: counted, kind: 'breath', refId: ref, minutes: summary.minutes, label: [extra.patternName, extra.lengthLabel].filter(Boolean).join(', ') };
    case 'sweep':
      return { counts: counted && (extra.traysFilled ?? 0) >= 1, kind: 'grounding', refId: 'sense-sweep', minutes: summary.minutes, label: 'Sense Sweep' };
    case 'unknot':
      return { counts: counted && (extra.stopsDone ?? 0) >= 1, kind: 'release', refId: ref, minutes: summary.minutes, label: 'Unknot' };
    case 'listen':
      return { counts: counted, kind: 'sound', refId: ref, minutes: summary.minutes, label: `Listening: ${extra.scapeName ?? 'the sea'}` };
    case 'tide':
      return { counts: counted || extra.hadText === true, kind: 'reflection', refId: 'tide', minutes: 1 };
    case 'pause': {
      const kind = PAUSE_KIND[ref];
      if (!kind) return null;
      return { counts: counted && (ref !== 'kind-minute' || (extra.stopsDone ?? 0) >= KIND_MINUTE_STEPS), kind, refId: ref, minutes: 1, label: PAUSE_NAME[ref] };
    }
    default:
      return null;
  }
}

/** The `logCare` input for a finished run, or null when it does not count (then nothing is said about it). */
export function careFor(end: RunEnd, ctx: RunCtx): CareInput | null {
  const row = rowFor(end);
  if (!row || !row.counts) return null;
  const justMe = ctx.lee || end.tool === 'tide';
  // The Cove engine logs an entry of a care item at that item's own share level. A sheltered session therefore
  // keeps its item only when that item is known to be private: "always just me" comes first.
  const item = justMe && ctx.itemShare !== 'me' ? undefined : ctx.item;
  const share = justMe || !ctx.paired ? 'me' : ((item ? ctx.itemShare : undefined) ?? ctx.shareDefault);
  return {
    kind: row.kind,
    source: 'pet-calm',
    refId: item || row.refId,
    minutes: Math.max(1, row.minutes),
    share,
    ...(share === 'full' && row.label ? { label: row.label } : {}),
    ...(ctx.duo ? { together: true } : {}),
  };
}

/** The tool's own reference, whatever care item the session was started from. */
export function plainRefOf(end: RunEnd): string {
  return rowFor(end)?.refId ?? end.ref;
}

/** What a session was, in the words the partner may see at *Full*. */
export function lengthWords(planned: string, summary: { completed: boolean; minutes: number }): string {
  return summary.completed ? planned : `${Math.max(1, summary.minutes)} min`;
}

/** What a session that never got to finish was worth. Its active time is the proof, so one tray or stop is assumed. */
export function runOfLeftover(meta: CpMeta, summary: RunSummary, extra: RunEnd['extra'] = {}): RunEnd {
  return { tool: meta.tool, ref: meta.ref, summary: { ...summary, completed: false }, extra: { traysFilled: 1, stopsDone: 1, ...extra } };
}
