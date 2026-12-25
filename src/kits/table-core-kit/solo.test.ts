import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeServer, pass } from './fixtures/fakePort';
import type { FakePhone } from './fixtures/fakePort';
import { ROBIN, SAM, T0 } from './fixtures/match';
import { CARD_BASE, peekDraw } from './fixtures/peekDraw';
import { pebbles } from './fixtures/pebbles';
import type { AnyTableGame } from './machine';
import { SoloStore } from './solo';
import type { BotChooser, SoloDoc } from './types';

let server: FakeServer;
let sam: FakePhone;
let open: (() => void)[] = [];
const take = (n: number) => ({ take: n });
const one: BotChooser<any, any> = () => Promise.resolve(take(1));

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  server = new FakeServer();
  sam = server.phone(SAM);
  open = [];
});
afterEach(() => {
  for (const close of open) close();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

async function enter(game: AnyTableGame, bot = one, phone = sam): Promise<SoloStore & { leave(): void }> {
  const s = new SoloStore(phone, game, 'a', { bot }) as SoloStore & { leave(): void };
  s.leave = s.mount();
  open.push(s.leave);
  await pass(20);
  return s;
}
const see = (s: SoloStore) => s.getSnapshot();
const start = (s: SoloStore, rules: unknown, first: 0 | 1 = 0, over = {}) => see(s).restart({ mode: 'solo', rules, first, botLevel: 'ripple', ...over });
const stored = () => server.doc<SoloDoc>('table-four-in-a-row.solo', `${SAM}.a`);

describe('practice', () => {
  it('starts empty and plays a whole game with no connection', async () => {
    const s = await enter(pebbles);
    expect(see(s)).toMatchObject({ phase: 'missing', empty: true, mode: 'solo' });
    sam.setOnline(false);
    start(s, { pile: 8 });
    expect(see(s)).toMatchObject({ phase: 'active', empty: false, myTurn: true, botLevel: 'ripple', seats: [{ name: 'Sam', isMe: true }, { who: 'tide', name: 'The Tide' }] });
    expect(await see(s).play(take(3))).toEqual({ ok: true, commitNo: 1, events: [{ t: 'take', seat: 0, count: 3 }], finished: false });
    expect(see(s)).toMatchObject({ myTurn: false, justPlayed: { by: 'me' } });
    expect(await see(s).play(take(1))).toEqual({ ok: false, reason: 'not-your-turn', message: "Hold on — it's The Tide's go." });
    await pass(300);
    expect(see(s).commitNo).toBe(1);
    await pass(100);
    expect(see(s)).toMatchObject({ commitNo: 2, myTurn: true, justPlayed: { by: 'tide', events: [{ seat: 1, count: 1 }] } });
    expect(await see(s).play(take(9))).toMatchObject({ reason: 'illegal' });
    await see(s).play(take(1));
    await pass(400);
    expect(await see(s).play(take(2))).toMatchObject({ ok: true, finished: true });
    expect(see(s)).toMatchObject({ phase: 'over', outcome: { kind: 'win', winner: 0 }, empty: false, canUndo: 'no', scores: [6, 2] });
    expect(await see(s).play(take(1))).toMatchObject({ reason: 'over' });
    see(s).markSeen();
    expect(see(s).empty).toBe(true);
    expect(stored()).toBeUndefined();
    sam.setOnline(true);
    await pass();
    expect(stored()!.moves).toEqual(['0:3', '1:1', '0:1', '1:1', '0:2']);
  });
  it('is private', async () => {
    const robin = server.phone(ROBIN);
    const s = await enter(pebbles);
    start(s, { pile: 9 });
    await pass();
    expect(server.rows.get(`table-four-in-a-row.solo/${SAM}.a`)!.private).toBe(true);
    robin.setOnline(true);
    expect(robin.list('table-four-in-a-row.solo')).toEqual([]);
  });
  it('resumes with the Tide to move', async () => {
    const s = await enter(pebbles);
    start(s, { pile: 9 });
    await see(s).play(take(1));
    s.leave();
    await pass(2000);
    expect(stored()!.moves).toEqual(['0:1']);
    const again = await enter(pebbles);
    await pass(400);
    expect(see(again)).toMatchObject({ commitNo: 2, myTurn: true });
  });
  it('steps back to my last decision', async () => {
    const s = await enter(pebbles);
    start(s, { pile: 20 }, 1);
    await pass(400);
    expect(see(s)).toMatchObject({ commitNo: 1, canUndo: 'no', myTurn: true });
    await see(s).play(take(2));
    await pass(400);
    expect(see(s)).toMatchObject({ commitNo: 3, canUndo: 'free', view: { pile: 16 } });
    expect(await see(s).undo()).toBe(true);
    expect(see(s)).toMatchObject({ commitNo: 1, myTurn: true, view: { pile: 19 }, canUndo: 'no' });
    expect(await see(s).undo()).toBe(false);
    expect((await see(s).history()).map((t) => [t.n, t.by, t.move])).toEqual([[1, 'tide', take(1)]]);
  });
  it('ignores an answer that comes too late', async () => {
    const answers: ((m: unknown) => void)[] = [];
    const s = await enter(pebbles, () => new Promise((resolve) => answers.push(resolve)));
    start(s, { pile: 20 });
    await see(s).play(take(2));
    await pass(400);
    expect(answers).toHaveLength(1);
    await see(s).undo();
    answers[0]!(take(3));
    await pass(50);
    expect(see(s)).toMatchObject({ commitNo: 0, myTurn: true, view: { pile: 20 } });
    await see(s).play(take(1));
    await pass(400);
    answers[1]!(take(3));
    await pass(50);
    expect(see(s)).toMatchObject({ commitNo: 2, view: { pile: 16 } });
  });
  it('plays something simple when the bot fails or cheats', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let n = 0;
    const s = await enter(pebbles, () => (n++ ? Promise.resolve(take(7)) : Promise.reject(new Error('worker gone'))));
    start(s, { pile: 20 });
    await see(s).play(take(1));
    await pass(400);
    await see(s).play(take(1));
    await pass(400);
    expect(see(s)).toMatchObject({ commitNo: 4, view: { pile: 16 } });
    expect(log).toHaveBeenCalledTimes(2);
  });
  it('shows the Tide only its own cards, and me only mine', async () => {
    const seen: any[] = [];
    const s = await enter(peekDraw, (view) => {
      seen.push(view);
      return Promise.resolve({ t: 'draw' });
    });
    start(s, {});
    await see(s).play({ t: 'draw' });
    await pass(400);
    await see(s).play({ t: 'draw' });
    await pass(400);
    expect(seen).toHaveLength(2);
    expect(seen[1].hands[0]).toEqual([-1, -1]);
    expect(seen[1].hands[1][0]).toBeGreaterThanOrEqual(CARD_BASE);
    expect(seen[1].stock.every((c: number) => c === -1)).toBe(true);
    expect(see(s).view.hands[1]).toEqual([-1, -1]);
    expect(see(s)).toMatchObject({ canUndo: 'no', justPlayed: { by: 'tide', events: [{ t: 'draw', seat: 1 }] } });
    expect(see(s).justPlayed!.events[0]).not.toHaveProperty('secret');
  });
  it('plays my forced moves for me, unless I would rather not', async () => {
    const three: BotChooser<any, any> = () => Promise.resolve(take(3));
    const s = await enter(pebbles, three);
    start(s, { pile: 40, blocks: 3 });
    await see(s).play(take(1));
    await pass(400);
    expect(see(s)).toMatchObject({ commitNo: 2, myTurn: true });
    await pass(650);
    expect(see(s)).toMatchObject({ notice: { kind: 'forced' } });
    expect(stored()!.moves.slice(0, 3)).toEqual(['0:1', '1:3', '0!0']);
    // undo goes back to what I chose, past the move the table made
    await see(s).undo();
    expect(see(s).commitNo).toBe(0);
    sam.set('table-core-kit.comfort', SAM, { autoForced: false });
    await see(s).play(take(1));
    await pass(3000);
    expect(see(s)).toMatchObject({ commitNo: 2, myTurn: true, legal: [take(0)] });
  });
  it('drops a game from an older version', async () => {
    const s = await enter(pebbles);
    start(s, { pile: 9 });
    s.leave();
    const next = await enter({ ...pebbles, version: 4 });
    expect(see(next)).toMatchObject({ phase: 'missing', empty: true });
  });
  it('alternates who starts and keeps the rules on a rematch', async () => {
    const s = await enter(pebbles);
    start(s, { pile: 9 }, 1);
    await see(s).rematch();
    expect(see(s)).toMatchObject({ rules: { pile: 9 }, botLevel: 'ripple', commitNo: 0, myTurn: true });
    await see(s).rematch({ botLevel: 'surge' });
    expect(see(s)).toMatchObject({ botLevel: 'surge', myTurn: false });
  });
  it('refuses what only two people can do', async () => {
    const s = await enter(pebbles);
    start(s, { pile: 9 });
    await expect(see(s).shelve()).rejects.toMatchObject({ reason: 'unavailable' });
    await expect(see(s).offerDraw()).rejects.toMatchObject({ reason: 'unavailable' });
    expect(see(s)).toMatchObject({ partnerHere: false, ghost: null, catchUp: null });
    expect(() => new SoloStore(sam, pebbles, 'Not a slot', { bot: one })).toThrow('slot');
  });
});

describe('what practice is worth', () => {
  /** Four moves each: 1+1 seven times, then the rest. */
  async function whole(s: SoloStore): Promise<void> {
    start(s, { pile: 8 });
    for (let i = 0; i < 4; i++) {
      await see(s).play(take(1));
      await pass(400);
    }
    await s.idle();
  }
  it('counts stats and pays a Shell for the first five games a day', async () => {
    const s = await enter(pebbles);
    for (let i = 0; i < 6; i++) await whole(s);
    expect(server.plays.size).toBe(6);
    expect([...server.plays.values()][0]).toMatchObject({ feature: 'table-four-in-a-row', vs: 'ai', mode: 'ripple', result: 'loss', score: 4 });
    expect([...server.grants.values()]).toHaveLength(5);
    expect([...server.grants.values()][0]).toMatchObject({ shells: 1, xp: 0, reason: 'Practice game', key: `table:solo:${SAM}:${sam.today()}:1` });
    vi.setSystemTime(T0 + 86_400_000);
    await whole(s);
    expect(server.grants.size).toBe(6);
    expect([server.feed.size, server.sent.length, server.all('table-core-kit.results').length]).toEqual([0, 0, 0]);
  });
  it('counts nothing when it was over before it began', async () => {
    const s = await enter(pebbles);
    start(s, { pile: 20 });
    await see(s).play(take(1));
    await see(s).resign();
    await s.idle();
    expect(see(s)).toMatchObject({ phase: 'over', calledOff: true, outcome: null });
    expect(server.plays.size + server.grants.size).toBe(0);
    await pass(1000);
    expect(see(s).commitNo).toBe(1);
  });
});
