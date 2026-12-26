// Every write to a page and a festival, and the order a scene is finished in (spec 4.10). No React in here: it takes its
// surroundings as an argument, so the tests can run two phones against a fake server and stop between any two steps.
import type { Doc, WriteOpts } from '@/core/sdk';
import { COLLECTIONS, RpgError } from '@/kits/rpg-save';
import type { Campaign, ExpeditionDoc, GrantReceipt, RpgApi, RpgMomentsApi, RunDoc } from '@/kits/rpg-save';
import type { SBeatOf } from './script';
import { rollDraft } from './rules/check';
import * as fest from './rules/festival';
import { outcome } from './rules/outcome';
import type { Pips } from './rules/outcome';
import { MAX_MARKS, isDecision } from './rules/walk';
import type { Step } from './rules/walk';
import { PAGE_V, realCast, visitKey } from './types';
import type { Bundle, Cast, Draft, FestivalDoc, Id, LeadDoc, Mark, MarkBody, MemberId, NameState, PageDoc, PullState, VoteState } from './types';

export const pagesOf = (chapterId: Id): string => `rpg-story.pages.${chapterId}`;
export const FESTIVALS = 'rpg-story.festivals';
export const LEAD = 'rpg-story.lead';
const PAGE_BYTES = 24 * 1024;

export interface BookDb {
  get<T>(coll: string, id: string): Doc<T> | undefined;
  load(coll: string): Promise<void>;
  update<T>(coll: string, id: string, fn: (cur: T | undefined) => T | null | undefined, opts?: WriteOpts): Promise<Doc<T> | undefined>;
  merge(coll: string, id: string, patch: unknown, opts?: WriteOpts): Promise<unknown>;
}
export interface BookEnv {
  db: BookDb;
  rpg: Pick<RpgApi, 'passSway' | 'finishRun' | 'patchRun' | 'grant' | 'setFlag' | 'nameStar'>;
  moments: Pick<RpgMomentsApi, 'bump'>;
  now(): number;
}

/** One page: its shard and its run. */
export interface Ref { chapterId: Id; runId: string }
/** What a write came to, and whether this phone's write is the one that counted. */
export interface Written { page: PageDoc; mine: boolean }

const parked = (reason: 'needs-update' | 'full' | 'not-found'): RpgError => new RpgError(reason, 'the page');

export function createBook(env: BookEnv) {
  const { db, rpg, moments, now } = env;
  const campaign = (): Campaign | undefined => db.get<Campaign>(COLLECTIONS.campaign, 'main')?.data;
  const run = (runId: string): RunDoc | undefined => db.get<RunDoc>(COLLECTIONS.runs, runId)?.data;
  const expedition = (r: RunDoc | undefined): ExpeditionDoc | undefined =>
    (r && 'expeditionId' in r.origin ? db.get<ExpeditionDoc>(COLLECTIONS.expeditions, r.origin.expeditionId)?.data : undefined);
  const page = (ref: Ref): PageDoc | undefined => db.get<PageDoc>(pagesOf(ref.chapterId), ref.runId)?.data;

  /** Creates the page, or finds the one the other phone made a moment earlier. */
  async function open(ref: Ref, make: () => PageDoc): Promise<PageDoc> {
    const doc = await db.update<PageDoc>(pagesOf(ref.chapterId), ref.runId, (cur) => (cur ? undefined : make()));
    if (!doc) throw parked('not-found');
    return doc.data;
  }

  /** Compare-and-set on a page. `fn` answers undefined to leave it alone. */
  async function edit(ref: Ref, fn: (page: PageDoc) => PageDoc | undefined): Promise<Written> {
    let mine = false;
    const doc = await db.update<PageDoc>(pagesOf(ref.chapterId), ref.runId, (cur) => {
      mine = false;
      if (!cur) throw parked('not-found');
      if (cur.v > PAGE_V) throw parked('needs-update');
      const next = fn(cur);
      if (!next) return undefined;
      if (next.marks.length > MAX_MARKS || JSON.stringify(next).length > PAGE_BYTES) throw parked('full');
      mine = true;
      return next;
    });
    if (!doc) throw parked('not-found');
    return { page: doc.data, mine };
  }

  // ----- decisions

  const marked = (p: PageDoc, beat: Id, visit: number): Mark | undefined => p.marks.find((m) => m.beat === beat && m.visit === visit);
  /** Writes a decision unless there is one. The first stands. */
  const mark = (ref: Ref, beat: Id, visit: number, make: (page: PageDoc) => MarkBody | undefined): Promise<Written> =>
    edit(ref, (p) => {
      if (marked(p, beat, visit)) return undefined;
      const body = make(p);
      if (!body) return undefined;
      const { [visitKey(beat, visit)]: _done, ...votes } = p.votes ?? {};
      const { draft, ...rest } = p;
      return {
        ...rest, marks: [...p.marks, { ...body, beat, visit, at: now() }],
        ...(draft && (draft.beat !== beat || draft.visit !== visit) ? { draft } : {}),
        ...(p.votes ? { votes: body.k === 'cross' ? p.votes : votes } : {}),
      };
    });

  /** The next alternating choice goes to whoever did not have the last one. */
  const setLead = (last: MemberId): Promise<unknown> => db.merge(LEAD, 'main', { v: PAGE_V, last } satisfies LeadDoc);
  const lead = (): MemberId | undefined => db.get<LeadDoc>(LEAD, 'main')?.data.last;

  async function choose(ref: Ref, o: { beat: Id; visit: number; pick: Id; label: string; by: MemberId; alternate: boolean }): Promise<Written> {
    const w = await mark(ref, o.beat, o.visit, () => ({ k: 'choice', pick: o.pick, label: o.label, by: o.by }));
    if (w.mine && o.alternate) await setLead(o.by).catch(() => undefined);
    return w;
  }

  async function cross(ref: Ref, beat: Id, visit: number, make: (page: PageDoc) => MarkBody | undefined): Promise<Written> {
    const w = await mark(ref, beat, visit, make);
    const m = marked(w.page, beat, visit);
    if (w.mine && m?.k === 'cross') {
      if (m.how === 'in-sync') moments.bump('rpg.insync');
      // the Sway changes paws with the vote; if this does not get through, finishing the scene does it
      if (m.swayTo) await settleSway(ref, true).catch(() => undefined);
    }
    return w;
  }

  const editVote = (ref: Ref, beat: Id, visit: number, fn: (v: VoteState) => VoteState | undefined): Promise<Written> =>
    edit(ref, (p) => {
      const key = visitKey(beat, visit);
      const next = marked(p, beat, visit) ? undefined : fn(p.votes?.[key] ?? { round: 0 });
      return next && { ...p, votes: { ...p.votes, [key]: next } };
    });
  /** Opens a new round. `round` is the one being talked about, so two taps make one new round. */
  const talk = (ref: Ref, beat: Id, visit: number, round: number, before: Record<MemberId, Id>): Promise<Written> =>
    editVote(ref, beat, visit, (v) => (v.round === round ? { round: round + 1, before } : undefined));
  const nod = (ref: Ref, beat: Id, visit: number, me: MemberId): Promise<Written> =>
    editVote(ref, beat, visit, (v) => (v.nods?.includes(me) ? undefined : { ...v, nods: [...(v.nods ?? []), me] }));

  // ----- checks

  /** Volunteers a hero. The first draft for a check stands until it is cleared. */
  const volunteer = (ref: Ref, d: Pick<Draft, 'beat' | 'visit' | 'hero' | 'by'>): Promise<Written> =>
    edit(ref, (p) => {
      if (marked(p, d.beat, d.visit) || (p.draft && p.draft.beat === d.beat && p.draft.visit === d.visit)) return undefined;
      return { ...p, draft: { ...d, paw: null, grit: 0 } };
    });
  const editDraft = (ref: Ref, beat: Id, visit: number, fn: (d: Draft) => Draft | null | undefined): Promise<Written> =>
    edit(ref, (p) => {
      if (!p.draft || p.draft.beat !== beat || p.draft.visit !== visit) return undefined;
      const next = fn(p.draft);
      return next === undefined ? undefined : { ...p, draft: next };
    });

  /** Rolls from the draft as it is stored, so a paw lent at the last second counts on both phones or on neither. */
  async function roll(ref: Ref, o: { beat: SBeatOf<'check'>; visit: number; pips(page: PageDoc): Pips; }): Promise<Written> {
    const camp = campaign();
    if (!camp) throw parked('not-found');
    const buffs = expedition(run(ref.runId))?.buffs;
    const w = await mark(ref, o.beat.id, o.visit, (p) => {
      if (!p.draft || p.draft.beat !== o.beat.id || p.draft.visit !== o.visit) return undefined;
      const { paws, grit } = o.pips(p);
      return rollDraft({ page: p, draft: p.draft, beat: o.beat, seed: camp.seed, paws, grit, ...(buffs ? { buffs } : {}) });
    });
    const m = marked(w.page, o.beat.id, o.visit);
    if (w.mine && m?.k === 'check' && m.band === 'flourish') moments.bump('rpg.flourishes');
    return w;
  }

  // ----- the rope

  const editPull = (ref: Ref, fresh: () => PullState, fn: (pull: PullState) => PullState | undefined): Promise<Written> =>
    edit(ref, (p) => {
      const start = fresh();
      const next = fn(p.pull?.beat === start.beat ? p.pull : start);
      return next && { ...p, pull: next };
    });

  // ----- the end

  /** Hands the Sway to whoever this page owes it, once. A finished run is left alone unless the vote was cast just now. */
  async function settleSway(ref: Ref, justNow = false): Promise<void> {
    const p = page(ref);
    if (!p || (!justNow && run(ref.runId)?.status !== 'open')) return;
    const owed = [...p.marks.filter((m) => m.k === 'cross'), ...(p.pull ? [p.pull] : [])].filter((m) => m.swayTo && !m.swayDone);
    const to = owed.at(-1)?.swayTo;
    if (!to) return;
    await rpg.passSway(to).catch((err: unknown) => {
      // that partner has left the Raft: nobody holds it
      if (err instanceof RpgError && err.reason === 'invalid') return rpg.passSway(null);
      throw err;
    });
    await edit(ref, (cur) => ({
      ...cur, marks: cur.marks.map((m) => (m.k === 'cross' && m.swayTo ? { ...m, swayDone: true } : m)),
      ...(cur.pull?.swayTo ? { pull: { ...cur.pull, swayDone: true } } : {}),
    }));
  }

  const history = (p: PageDoc): NonNullable<RunDoc['scene']>['history'] => p.marks.map((m) => {
    if (m.k === 'choice') return { beat: m.beat, pick: m.pick, by: m.by };
    if (m.k === 'check') return { beat: m.beat, band: m.band, by: m.by };
    const voters = Object.keys(m.picks);
    return { beat: m.beat, pick: m.plays, by: voters.length > 1 ? 'both' as const : voters[0]! };
  });

  const finishing = new Map<string, Promise<GrantReceipt>>();
  /** Finishes the run of a page. Every step can be repeated; whichever phone comes first does it. */
  function finish(ref: Ref, o: { steps: readonly Step[]; present: readonly MemberId[] }): Promise<GrantReceipt> {
    const going = finishing.get(ref.runId);
    if (going) return going;
    const job = (async () => {
      let r = run(ref.runId);
      if (!r) {
        await db.load(COLLECTIONS.runs);
        r = run(ref.runId);
      }
      if (!r) throw parked('not-found');
      let p = page(ref);
      if (!p) throw parked('not-found');
      if (r.status === 'open') {
        await rpg.patchRun(ref.runId, () => ({ scene: { at: o.steps.filter(isDecision).at(-1)?.beat ?? p!.sceneId, history: history(p!) } })).catch(() => undefined);
        await settleSway(ref);
        p = page(ref) ?? p;
      }
      const e = expedition(r);
      const tieup = r.kind === 'tieup';
      const out = outcome({ page: p, steps: o.steps, present: o.present, tieup, ...(e ? { start: { paws: e.paws, grit: e.grit, tether: e.tether } } : {}) });
      const camp = campaign();
      let receipt: GrantReceipt;
      if (tieup && camp && r.status === 'open' && camp.chapterId !== p.chapterId) {
        // this chapter was tied from somewhere else: nothing is left to pay, and nothing may be tied
        receipt = await rpg.finishRun(ref.runId, { result: 'withdrew', bundle: {}, took: out.took, yarn: out.yarn });
      } else {
        // the kit writes flags into the chapter it files the run under; a page from an older chapter sets its own
        const here = tieup || e?.chapterId === p.chapterId || (!e && camp?.chapterId === p.chapterId);
        if (!here && r.status === 'open') for (const [flag, n] of Object.entries(out.flags)) await rpg.setFlag(p.chapterId, flag, n);
        const bundle: Bundle = here && Object.keys(out.flags).length > 0 ? { ...out.bundle, flags: out.flags } : out.bundle;
        receipt = await rpg.finishRun(ref.runId, { result: out.result, bundle, took: out.took, yarn: out.yarn, ...(out.expedition ? { expedition: out.expedition } : {}) });
      }
      await stamp(ref, receipt.took);
      return receipt;
    })();
    finishing.set(ref.runId, job);
    void job.catch(() => undefined).then(() => finishing.delete(ref.runId));
    return job;
  }
  const stamp = (ref: Ref, took: readonly MemberId[]): Promise<Written> =>
    edit(ref, (p) => (p.doneAt !== undefined ? undefined : { ...p, doneAt: now(), took: [...took] }));

  /** A page that cannot be read at all: the run ends without one, so the map stays open. */
  const lost = (runId: string): Promise<GrantReceipt> => rpg.finishRun(runId, { result: 'page-lost', bundle: {} });

  /** What lies after the knot belongs to the page, not to the run: a parcel is granted when somebody reaches it. */
  const parcelAfter = (ref: Ref, beat: Id, bundle: Bundle): Promise<GrantReceipt> => rpg.grant(bundle, `page.${ref.runId}.${beat}`);
  const flagsAfter = async (ref: Ref, flags: Record<string, number>): Promise<void> => {
    for (const [flag, n] of Object.entries(flags)) await rpg.setFlag(ref.chapterId, flag, n);
  };

  // ----- the party

  const festival = (chapterId: Id): FestivalDoc | undefined => db.get<FestivalDoc>(FESTIVALS, chapterId)?.data;
  const starOf = (chapterId: Id): string | undefined => campaign()?.stars.find((s) => s.chapterId === chapterId)?.name;

  const openFestival = (ref: Ref): Promise<unknown> =>
    db.update<FestivalDoc>(FESTIVALS, ref.chapterId, (cur) => (cur ? undefined : fest.newFestival(ref.chapterId, ref.runId, now())));
  /** Works offline: it only touches my own key. */
  function toast(ref: Ref, me: MemberId, text: string): Promise<unknown> {
    const was = festival(ref.chapterId);
    return db.merge(FESTIVALS, ref.chapterId, {
      ...(was ? {} : fest.newFestival(ref.chapterId, ref.runId, now())), toasts: { [me]: { text: fest.cleanToast(text), at: now() } },
    });
  }

  /** `names` holds everything but the star, by beat. */
  const nameIn = (f: FestivalDoc | undefined, slot: Id | null): NameState | undefined => (slot === null ? f?.star : f?.names?.[slot]);
  const editName = (ref: Ref, slot: Id | null, fn: (s: NameState | undefined) => NameState | undefined): Promise<unknown> =>
    db.update<FestivalDoc>(FESTIVALS, ref.chapterId, (cur) => {
      const f = cur ?? fest.newFestival(ref.chapterId, ref.runId, now());
      const next = fn(nameIn(f, slot));
      if (!next) return undefined;
      return slot === null ? { ...f, star: next } : { ...f, names: { ...f.names, [slot]: next } };
    });
  const offerName = (ref: Ref, slot: Id | null, me: MemberId, name: string): Promise<unknown> =>
    editName(ref, slot, (s) => fest.offer(s, me, name, now()));

  /** The campaign's name for a star is the true one, whoever wrote it first. */
  async function settleName(ref: Ref, slot: Id | null, name: string): Promise<string> {
    let real = name;
    if (slot === null) {
      try {
        await rpg.nameStar(ref.chapterId, name);
      } catch (err) {
        if (!(err instanceof RpgError) || err.reason !== 'stale') throw err;
      }
      real = starOf(ref.chapterId) ?? name;
    }
    await editName(ref, slot, (s) => fest.settle(s, real, now()));
    return real;
  }
  const drawName = (ref: Ref, slot: Id | null, cast: Cast): Promise<string> | undefined => {
    const state = nameIn(festival(ref.chapterId), slot);
    const seed = campaign()?.seed;
    const name = state && seed !== undefined ? fest.drawFromHat(state, cast, seed, ref.chapterId) : undefined;
    return name === undefined ? undefined : settleName(ref, slot, name);
  };
  const stampCard = (chapterId: Id): Promise<unknown> =>
    db.update<FestivalDoc>(FESTIVALS, chapterId, (cur) => (!cur || cur.cardAt !== undefined ? undefined : { ...cur, cardAt: now() }));

  return {
    campaign, run, expedition, page, open, edit, marked, choose, cross, talk, nod, setLead, lead, volunteer, editDraft, roll, editPull, settleSway,
    finish, lost, parcelAfter, flagsAfter, festival, starOf, openFestival, toast, offerName, settleName, drawName, nameIn, stampCard,
    /** Who of the page is a real member. */
    members: (p: PageDoc): MemberId[] => realCast(p.cast),
  };
}
export type Book = ReturnType<typeof createBook>;
