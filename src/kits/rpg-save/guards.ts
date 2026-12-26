// Hand-written shape guards, one per collection. They check what the code relies on, not every optional field.
import type { CollectionKey } from './constants';

type O = Record<string, unknown>;
type Check = (v: unknown) => boolean;

const isObj = (v: unknown): v is O => typeof v === 'object' && v !== null && !Array.isArray(v);
const str: Check = (v) => typeof v === 'string';
const id: Check = (v) => typeof v === 'string' && v.length > 0;
const int: Check = (v) => typeof v === 'number' && Number.isInteger(v);
const nat: Check = (v) => int(v) && (v as number) >= 0;
const bool: Check = (v) => typeof v === 'boolean';
const oneOf = (...xs: unknown[]): Check => (v) => xs.includes(v);
const list = (of: Check): Check => (v) => Array.isArray(v) && v.every(of);
const record = (of: Check): Check => (v) => isObj(v) && Object.values(v).every(of);
const opt = (of: Check): Check => (v) => v === undefined || of(v);
const orNull = (of: Check): Check => (v) => v === null || v === undefined || of(v);
const shape = (fields: Record<string, Check>): Check => (v) => isObj(v) && Object.entries(fields).every(([k, ok]) => ok(v[k]));
const versioned = (fields: Record<string, Check>): Check => shape({ v: (v) => int(v) && (v as number) >= 1, ...fields });

const seat = oneOf('a', 'b');
const nodeKind = oneOf('untangle', 'knotty', 'scene', 'camp', 'trader', 'cache', 'snarl', 'tieup');
const slots = (v: unknown): boolean => isObj(v) && Object.keys(v).every((k) => ['tool', 'garb', 'charm', 'memento'].includes(k))
  && Object.values(v).every((u) => id(u));
const origin: Check = (v) => isObj(v) && ((id(v.expeditionId) && id(v.nodeId)) || id(v.questId) || v.free === true);

export const isValid: Record<CollectionKey, (doc: unknown) => boolean> = {
  campaign: versioned({
    seed: id, engineV: nat, contentV: nat, minClientV: nat, createdAt: int, createdBy: id,
    seats: shape({ a: id, b: orNull(id) }), chapterId: id, phase: oneOf('prologue', 'chapter', 'tending'),
    expeditionId: orNull(id), farExpeditionId: orNull(id), farCount: nat, expeditionsDone: record(nat), partyXp: nat,
    knacks: list(str), swayHeldBy: orNull(id), pity: record(int), linesTied: list(id),
    stars: list(shape({ id, name: id, chapterId: id, by: id, at: int })),
    settings: shape({ pace: oneOf('daily', 'weekends'), tuning: oneOf('gentler', 'standard', 'knottier'), openTable: bool,
      dontWaitFor: list(id) }),
  }),
  heroes: versioned({
    memberId: id, seat, createdAt: int, name: id, calling: id, origin: str, temperaments: list(str), look: isObj,
    traits: record(nat), skillIds: (v) => list(id)(v) && (v as unknown[]).length <= 4, knownSkillIds: list(id), path: opt(id),
    equip: slots,
  }),
  orders: versioned({ memberId: id, updatedAt: int, orders: shape({ stance: oneOf('bold', 'steady', 'careful'), rules: list(isObj) }) }),
  assists: versioned({ memberId: id, tokens: list(shape({ id, skillId: id, bankedAt: int })) }),
  items: versioned({
    uid: id, baseId: id, ilvl: nat, rarity: oneOf(0, 1, 2, 3), plus: oneOf(0, 1, 2, 3, 4, 5), stat: shape({ id, value: int }),
    ownerId: id, foundBy: id, foundAt: int, traitId: opt(id), twinOf: opt(id), giftedBy: opt(id), note: opt(str),
    craftedBy: opt(list(id)),
  }),
  mats: versioned({ memberId: id, materialId: id, n: int }),
  steps: versioned({ memberId: id, banked: nat, day: id, spent: nat, offPathDay: opt(id), offPathN: opt(nat) }),
  expeditions: versioned({
    id, kind: oneOf('story', 'far', 'short'), chapterId: id, index: nat, level: nat,
    map: shape({ genV: nat, nodes: list(shape({ id, row: nat, lane: oneOf(0, 1, 2), kind: nodeKind, next: list(id) })),
      start: list(id), finale: id }),
    at: orNull(id), path: list(id), forkSince: int, openRunId: orNull(id), openNodeId: orNull(id), paid: list(id),
    lastRouteWonBy: orNull(id), supplies: record(nat), paws: nat, grit: nat, tether: nat, buffs: list(id),
    status: oneOf('active', 'done', 'left'), startedBy: id, startedAt: int, doneAt: opt(int),
  }),
  runs: versioned({
    id, kind: nodeKind, defId: id, level: nat, seedKey: id, origin, returnTo: str, status: oneOf('open', 'done'), together: bool,
    openedBy: id, openedAt: int, waitUntil: opt(int), xpPct: oneOf(50, 100), doneAt: opt(int),
    battle: opt(shape({ engineV: nat, round: nat, phase: oneOf('plan', 'done'), state: isObj, lastEvents: list(isObj),
      lastFrom: nat, exchanges: nat, resolvedBy: id, tempo: oneOf('live', 'relay', 'echo'), real: list(id), hash: opt(str) })),
    scene: opt(shape({ at: str, history: list(shape({ beat: str, by: id })) })),
    outcome: opt(shape({ result: id, bundleKey: id })),
  }),
  seals: versioned({
    ctx: id, memberId: id, epoch: opt(int), locked: bool, lockedAt: opt(int), by: id, runId: opt(id), touchedAt: int,
  }),
  flags: versioned({ chapterId: id, flags: record(int) }),
  quests: versioned({
    questId: id, state: oneOf('active', 'done'), startedAt: int, doneAt: opt(int),
    steps: record(shape({ doneAt: int, by: id })), runId: orNull(id),
  }),
  stations: versioned({ stationId: id, level: oneOf(1, 2, 3, 4, 5), progress: record(int), builtAt: list(int) }),
  plaques: versioned({ id, stationId: id, towardLevel: nat, by: id, at: int, shells: opt(nat), mats: opt(record(nat)) }),
  timers: versioned({
    id, ownerId: id, kind: id, startedAt: int, durationMs: nat, seedKey: str, status: oneOf('running', 'claimed'),
    sendOff: opt(shape({ by: id, at: int })), claimed: opt(shape({ by: id, at: int, receiptKey: id })),
  }),
  yarn: versioned({ id, at: int, by: id, kind: id, chapterId: id, data: record((v) => str(v) || int(v)) }),
  codex: versioned({ kind: oneOf('splice', 'looseEnd', 'recipe', 'fish', 'legend', 'stat'), id, count: int, firstAt: opt(int), by: opt(id) }),
  receipts: versioned({ key: id, at: int, kind: id, by: opt(id), slim: opt(bool) }),
};
