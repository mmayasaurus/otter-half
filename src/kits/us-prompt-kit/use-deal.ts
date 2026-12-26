// useDeal (spec sections 3.4, 4.8, 4.9): one slot, two phones, the same cards. It reads the slot's documents, proposes a
// deal when there is none, quietly replaces cards this phone must not show, and keeps the seen log up to date.
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef } from 'react';
import { db, now } from '@/core/sdk';
import { allowed, isSession } from './consent';
import { MAX_CHAIN, baseId, holdId, memberTag, released, resolveDeal, shardOf, slotOf, swapId } from './deals';
import type { DealDoc, MadeWith, Resolved, ResolvedCard, SwapDoc } from './deals';
import { dealBase, pickSwap, settingOf } from './dealer';
import type { Dealt } from './dealer';
import { useShard } from './hooks';
import { chunksFor, retireWithText } from './local';
import type { CustomDoc, Kit } from './store';
import { COLL, contentLoaded, dealInput, poolOf, readKit, recordSeen, report, useContent, useKit } from './store';
import type { Deal, DealOptions, DealRef, DealtCard, DealtCardData, SessionOptions } from './types';

type Options = DealOptions | SessionOptions;

/** The options a deal was made with, for whichever phone needs to replace one of its cards. */
export function optionsOf(resolved: Resolved): Options | null {
  const base = resolved.base;
  if (!base) return null;
  const m = base.madeWith;
  return {
    seed: base.seed, maxDepth: base.cap, setting: m.setting,
    ...(m.kind ? { kind: m.kind } : {}), ...(m.packs ? { packs: m.packs } : {}), ...(m.forms ? { forms: m.forms } : {}),
    ...(m.vars ? { vars: m.vars } : {}), ...(m.exclude ? { exclude: m.exclude } : {}), ...(m.minutes ? { minutes: m.minutes as SessionOptions['minutes'] } : {}),
    ...(m.dive ? { dive: true } : {}), ...(m.markLater ? { markOnDeal: false } : {}),
  };
}

function madeWith(opts: Options): MadeWith {
  return {
    setting: settingOf(opts),
    ...(opts.kind ? { kind: opts.kind } : {}), ...(opts.packs ? { packs: opts.packs } : {}),
    ...(isSession(opts) ? { minutes: opts.minutes, ...(opts.dive ? { dive: true } : {}) } : {}),
    ...(opts.forms ? { forms: opts.forms } : {}), ...(opts.vars ? { vars: opts.vars } : {}),
    ...(opts.exclude?.length ? { exclude: opts.exclude } : {}), ...(opts.markOnDeal === false ? { markLater: true as const } : {}),
  };
}

/** May this phone show the card? My own dial counts, except inside a Dive you both chose. */
export function showable(card: ResolvedCard, resolved: Pick<Resolved, 'cap'>, kit: Pick<Kit, 'myDial' | 'topicsOn' | 'mutes' | 'retired'>): boolean {
  const cap = resolved.cap === 4 ? 4 : Math.min(resolved.cap, kit.myDial);
  return allowed(card.card.prompt, { cap: cap as 1 | 2 | 3 | 4, topicsOn: kit.topicsOn, mutes: kit.mutes, retired: kit.retired });
}

/** Why a card that has to stay is covered on this phone. Never when I answered it myself, or when it was retired after someone did. */
function covered(card: ResolvedCard, resolved: Pick<Resolved, 'cap'>, kit: Kit): DealtCard['veiledFor'] {
  if (kit.me && card.holdTags.includes(memberTag(kit.me.id, kit.members))) return undefined;
  const open = { ...kit, retired: [] };
  if (!showable(card, resolved, open)) return showable(card, { cap: 4 }, open) ? 'depth' : 'topic';
  return !card.held && !showable(card, resolved, kit) ? 'retired' : undefined;
}

interface Slot { ref: DealRef; slot: string; shard: string }
interface SwapPlan { index: number; id: string; doc: SwapDoc }

/** One replacement for a card, or null when there is none. `ever` collects ids so several cards never get the same one. */
function planSwap(
  at: Slot, kit: Kit, resolved: Resolved, index: number, ever: string[], exclude: readonly string[] | undefined, light = false,
): SwapPlan | null {
  const opts = optionsOf(resolved);
  const cur = resolved.cards[index];
  if (!opts || !cur || !kit.me || cur.held || cur.chain >= MAX_CHAIN) return null;
  const chunks = chunksFor(opts);
  if (!contentLoaded(chunks)) return null;
  const cap = resolved.cap === 4 ? 4 : (Math.min(resolved.cap, kit.effective) as 1 | 2 | 3);   // never past today's dials
  const hit = pickSwap(poolOf(chunks), { ...opts, exclude: [...(opts.exclude ?? []), ...(exclude ?? [])] }, dealInput(kit, resolved.cap === 4), {
    replaced: cur.card, index, generation: cur.chain + 1, dealSeed: opts.seed, cap, everInSlot: ever, day: at.ref.day,
    ...(light ? { maxDepth: 2, preferCloser: true } : {}),
  });
  if (!hit) return null;
  ever.push(hit.card.prompt.id);
  return {
    index, id: swapId(at.slot, index, cur.chain + 1, memberTag(kit.me.id, kit.members)),
    doc: { k: 'swap', slot: at.slot, index, at: Math.max(now(), cur.at), replaces: cur.card.prompt.id, card: hit.card },
  };
}

const writeSwap = (shard: string, plan: SwapPlan): void => {
  db.set<DealDoc>(shard, plan.id, plan.doc).catch(report('swapping a card'));
};

/** One card of a slot has been seen, or has made way for another. Its own time makes this the same on both phones. */
function recordCard(at: Slot, card: DealtCardData, when: number, kind: 'shown' | 'passed'): void {
  const id = card.prompt.id;
  recordSeen(card.source === 'echo' ? `echo.${id}` : id, when, kind, at.ref.scope);
  if (card.source !== 'custom' || !id.startsWith('cu.')) return;
  const docId = id.slice(3);
  const c = db.get<CustomDoc>(COLL.custom, docId)?.data;
  if (!c) return;
  if (kind === 'shown') {
    if (c.usedAt !== undefined && (c.usedSlot !== at.slot || c.usedAt === when)) return;
    db.merge<CustomDoc>(COLL.custom, docId, { usedAt: when, usedSlot: at.slot }).catch(report('marking a written question as used'));
  } else {
    if ((c.usedAt !== undefined && c.usedSlot !== at.slot) || (c.passedAt ?? 0) >= when) return;
    db.merge<CustomDoc>(COLL.custom, docId, { usedAt: null, usedSlot: null, passedAt: when } as never).catch(report('returning a written question'));
  }
}

/** Keeps the seen log and the written-question queue in step with a resolved slot. Safe to run any number of times. */
function recordDeal(at: Slot, resolved: Resolved, settled: boolean): void {
  const later = resolved.base?.madeWith.markLater === true;
  for (const c of resolved.cards) {
    c.passed.forEach((card, i) => recordCard(at, card, c.passedAt[i] ?? c.at, 'passed'));
    if (!later) recordCard(at, c.card, c.at, 'shown');
  }
  // Both phones dealt this slot while apart and the other deal won: a question only mine had was never asked.
  if (!settled) return;
  const current = new Set(resolved.cards.map((c) => c.card.prompt.id));
  for (const doc of db.list<CustomDoc>(COLL.custom)) {
    if (doc.data?.usedSlot !== at.slot || current.has(`cu.${doc.id}`)) continue;
    db.merge<CustomDoc>(COLL.custom, doc.id, { usedAt: null, usedSlot: null } as never).catch(report('returning a written question'));
  }
}

const unveiled = new Set<string>();     // cards someone chose to look at anyway, for as long as the app is open
const veilKey = (slot: string, c: ResolvedCard): string => `${slot}|${c.index}|${c.card.prompt.id}`;

export function useDeal(ref: DealRef | null, opts: DealOptions | SessionOptions | null): Deal {
  const kit = useKit();
  const at = useSlot(ref);
  const { docs, loading, settled } = useShard(at?.shard ?? null);
  const resolved = useMemo(() => (at ? resolveDeal(at.slot, docs) : null), [at, docs]);
  const [unveils, bumpUnveils] = useReducer((n: number) => n + 1, 0);

  const optsKey = opts ? JSON.stringify(opts) : '';
  const wanted = useMemo<Options | null>(() => (optsKey ? (JSON.parse(optsKey) as Options) : null), [optsKey]);
  const hasBase = resolved?.base != null;
  const chunks = useMemo(() => {
    const from = resolved && hasBase ? optionsOf(resolved) : wanted;
    return from ? chunksFor(from) : [];
  }, [resolved, hasBase, wanted]);
  const content = useContent(chunks);
  const known = kit.ready && !loading;                                       // dials, mutes and the slot are readable

  // No deal yet and I was asked to make one. `synced` first: the partner's phone may already have dealt.
  const proposal = useMemo<Dealt | null>(() => {
    if (!at || !resolved || hasBase || !wanted || !known || !kit.synced || !settled || !content.ready || !kit.me) return null;
    return dealBase(poolOf(chunksFor(wanted)), wanted, dealInput(kit, resolved.pact.agreed), at.ref.day);
  }, [at, resolved, hasBase, wanted, known, settled, content.ready, kit]);

  // Cards this phone must not show and nobody has answered yet: replaced before anything is painted.
  const quiet = useMemo<SwapPlan[]>(() => {
    if (!at || !resolved || !hasBase || !known || !content.ready) return [];
    const ever = resolved.everInSlot.slice();
    return resolved.cards.filter((c) => !c.held && !showable(c, resolved, kit))
      .flatMap((c) => planSwap(at, kit, resolved, c.index, ever, wanted?.exclude) ?? []);
  }, [at, resolved, hasBase, known, content.ready, kit, wanted]);

  useLayoutEffect(() => {
    if (!at || !kit.me) return;
    if (proposal && wanted && proposal.cards.length > 0) {
      const tag = memberTag(kit.me.id, kit.members);
      if (resolveDeal(at.slot, db.list(at.shard)).base) return;
      db.set<DealDoc>(at.shard, baseId(at.slot, tag), {
        k: 'base', slot: at.slot, at: now(), seed: wanted.seed, cap: proposal.cap, recycled: proposal.recycled,
        cards: proposal.cards, madeWith: madeWith(wanted),
      }).catch(report('dealing'));
      return;
    }
    if (quiet.length === 0) return;
    const live = resolveDeal(at.slot, db.list(at.shard));                    // it may have moved on since this render
    for (const plan of quiet) if (live.cards[plan.index]?.card.prompt.id === plan.doc.replaces) writeSwap(at.shard, plan);
  }, [at, kit, proposal, quiet, wanted]);

  useEffect(() => {
    if (at && resolved?.base && known && quiet.length === 0) recordDeal(at, resolved, settled);
  }, [at, resolved, known, quiet, settled]);

  const shown = useRef('');                                                  // the slot whose cards were on screen already
  const waiting = hasBase && (!known || quiet.length > 0
    || (!content.ready && resolved!.cards.some((c) => !c.held && !showable(c, resolved!, kit)) && !content.failed));
  const ready = hasBase && known && (!waiting || (at !== null && shown.current === at.slot));
  useEffect(() => {
    if (ready && at) shown.current = at.slot;
  });

  const cards = useMemo<DealtCard[]>(() => {
    if (!ready || !at || !resolved) return [];
    return resolved.cards.map((c) => {
      const why = unveiled.has(veilKey(at.slot, c)) ? undefined : covered(c, resolved, kit);
      return {
        index: c.index, prompt: c.card.prompt, source: c.card.source, at: c.at, held: c.held,
        veiled: why !== undefined, ...(why ? { veiledFor: why } : {}),
        swapsLeft: c.held || !content.ready ? 0 : c.swapsLeft,
        ...(c.card.role ? { role: c.card.role } : {}), ...(c.card.askedBy ? { askedBy: c.card.askedBy } : {}),
        ...(c.card.askedFor ? { askedFor: c.card.askedFor } : {}), ...(c.card.echoOf ? { echoOf: c.card.echoOf } : {}),
        ...(c.card.vars ? { vars: c.card.vars } : {}),
      };
    });
    // `unveils` is not read here: it says the unveiled set has changed
  }, [ready, at, resolved, kit, content.ready, unveils]);

  const actions = useMemo(() => dealActions(at, wanted?.exclude, bumpUnveils), [at, wanted]);
  const empty = proposal !== null && proposal.cards.length === 0;
  const idle = !at || (!hasBase && !wanted && known);
  const status: Deal['status'] = ready ? 'ready' : hasBase ? 'loading' : empty ? 'empty' : idle ? 'idle' : 'loading';
  return useMemo(() => ({
    slot: at?.slot ?? '', status, cards, depth: resolved?.base ? resolved.cap : proposal?.cap ?? 1, recycled: resolved?.recycled ?? false,
    ...(status === 'loading' && content.failed ? { offline: true as const } : {}), ...actions,
  }), [at, status, cards, resolved, proposal, content.failed, actions]);
}

function useSlot(ref: DealRef | null): Slot | null {
  const { scope, day, n } = ref ?? { scope: '', day: '', n: undefined };
  return useMemo(() => {
    if (!scope) return null;
    const r: DealRef = { scope, day, ...(n !== undefined ? { n } : {}) };
    return { ref: r, slot: slotOf(r), shard: shardOf(r) };
  }, [scope, day, n]);
}

/** Every action reads the cache at the moment it runs, so a tap can never act on an outdated card. */
function dealActions(at: Slot | null, exclude: readonly string[] | undefined, bump: () => void) {
  const current = (): { kit: Kit; resolved: Resolved } | null => (at ? { kit: readKit(), resolved: resolveDeal(at.slot, db.list(at.shard)) } : null);
  const swap = (index: number): 'swapped' | 'held' | 'none-left' => {
    const s = current();
    const card = s?.resolved.cards[index];
    if (!at || !s || !card) return 'none-left';
    if (card.held) return 'held';
    if (card.swapsLeft <= 0) return 'none-left';
    const plan = planSwap(at, s.kit, s.resolved, index, s.resolved.everInSlot.slice(), exclude);
    if (!plan) return 'none-left';
    writeSwap(at.shard, plan);
    return 'swapped';
  };
  return {
    swap,
    retire: (index: number): void => {
      const s = current();
      const card = s?.resolved.cards[index];
      if (!at || !s || !card || card.card.source === 'custom') return;
      retireWithText(card.card.prompt.id, card.card.prompt.text);
      if (card.held) return;
      const plan = planSwap(at, readKit(), s.resolved, index, s.resolved.everInSlot.slice(), exclude);
      if (plan) writeSwap(at.shard, plan);
    },
    hold: (index: number): void => {
      const s = current();
      const card = s?.resolved.cards[index];
      if (!at || !s?.kit.me || !card) return;
      const tag = memberTag(s.kit.me.id, s.kit.members);
      if (card.holdTags.includes(tag)) return;
      const id = holdId(at.slot, index, tag);
      const old = db.get<DealDoc>(at.shard, id)?.data;
      const was = old?.k === 'released' ? old.was : released(old, now())?.was;  // earlier holds stay on record
      db.set<DealDoc>(at.shard, id, {
        k: 'hold', slot: at.slot, index, at: Math.max(now(), card.at), promptId: card.card.prompt.id, ...(was?.length ? { was } : {}),
      }).catch(report('holding a card'));
    },
    release: (index: number): void => {
      const { me, members } = readKit();
      if (!at || !me) return;
      const id = holdId(at.slot, index, memberTag(me.id, members));
      const doc = released(db.get<DealDoc>(at.shard, id)?.data, now());
      if (doc) db.set<DealDoc>(at.shard, id, doc).catch(report('releasing a card'));
    },
    isCurrent: (index: number, promptId: string): boolean => {
      const card = current()?.resolved.cards[index];
      return !card || card.card.prompt.id === promptId;                      // not loaded yet is not an orphan
    },
    surfaceFrom: (index: number): void => {
      const s = current();
      if (!at || !s) return;
      const ever = s.resolved.everInSlot.slice();
      for (const card of s.resolved.cards) {
        if (card.index <= index || card.held || card.card.prompt.depth <= 2) continue;
        const plan = planSwap(at, s.kit, s.resolved, card.index, ever, exclude, true);
        if (plan) writeSwap(at.shard, plan);
      }
    },
    unveil: (index: number): void => {
      const card = current()?.resolved.cards[index];
      if (!at || !card) return;
      unveiled.add(veilKey(at.slot, card));
      bump();
    },
    markShown: (index: number): void => {
      const s = current();
      const card = s?.resolved.cards[index];
      if (at && s?.kit.me && card) recordCard(at, card.card, card.at, 'shown');
    },
  };
}
