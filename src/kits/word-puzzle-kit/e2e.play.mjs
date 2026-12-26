// The kit has no screens, so this checks its promise where it matters: in two real browsers. The same seed makes
// the same puzzles on both phones, a stored puzzle is one puzzle however they open it, and a phone without a
// connection still solves what it holds.
export const timeout = 300;

/** Loads the kits and the real dictionary into the page. Runs in the browser. */
const SETUP = async () => {
  const forge = await import('/src/kits/word-puzzle-kit/index.ts');
  const words = await import('/src/kits/word-kit/index.ts');
  const duo = await import('/src/kits/word-duo-kit/index.ts');
  const dict = await words.loadDictionary('core');
  forge.warmUp(dict, 'pool', 'ring', 'ladder4', 'ladder5');
  const isDenied = (word) => dict.isDenied(word);
  const make = {
    answer: (rng) => forge.pickAnswer(dict, rng, { length: 6 }),
    pool: (rng) => forge.generateGrid(dict, rng, { size: 4, minLength: 3 }),
    lagoon: (rng) => forge.generateGrid(dict, rng, { size: 5, minLength: 4 }),
    ring: (rng) => forge.generateRing(dict, rng),
    rack: (rng) => forge.generateRack(dict, rng, { length: 7 }),
    tangle: (rng) => forge.scramble(dict, 'lantern', rng),
    ladder: (rng) => forge.generateLadder(dict, rng, { length: 5, distance: 4 }),
    cipher: (rng) => forge.makeCipherPuzzle('Meet me by the tide pools at seven.', rng).puzzle,
    search: (rng) => forge.fillWordSearch(['otter', 'kelp', 'raft', 'shell'], rng, {
      size: 9, directions: 'hard', hiddenMessage: 'hold my paw', isDenied,
    }).grid,
  };
  globalThis.__forge = { forge, duo, dict, make };
  return dict.version;
};

/** Everything the kit can make from three seeds, and the rings of the next ten days. */
const makeAll = (page) => page.evaluate(() => {
  const { forge, make } = globalThis.__forge;
  const puzzles = [11, 12345, 987654321].map((seed) =>
    Object.fromEntries(Object.entries(make).map(([name, build]) => [name, build(forge.forgeRng(seed))])));
  const rings = Array.from({ length: 10 }, (_, day) => forge.ringFromPack(forge.ringIndexAt(77, 360 + day)));
  return { puzzles, rings };
});

/** Opens a shared puzzle the way a feature does: whoever is first makes it. */
const openShared = (page, key, name) => page.evaluate(async ([id, kind]) => {
  const { forge, duo, dict, make } = globalThis.__forge;
  const stored = await duo.ensurePuzzle('word-puzzle-kit-e2e', id, (seed) => make[kind](forge.forgeRng(seed)), {
    genVersion: forge.GEN_VERSION, dictVersion: dict.version,
  });
  return { payload: stored.payload, by: stored.createdBy };
}, [key, name]);

/** What a phone finds in a pool, and whether every path really spells its word. */
const solvePool = (page, payload) => page.evaluate((value) => {
  const { forge, dict } = globalThis.__forge;
  const grid = forge.parseGrid(value);
  const { common, all, paths } = forge.solveGrid(dict, grid, 3);
  return { common, all, honest: [...paths].every(([word, path]) => forge.wordFromPath(grid, path) === word) };
}, payload);

export default async function ({ a, b, step, expect, allowErrors }) {
  await step('both phones hold the same dictionary', async () => {
    const versions = await Promise.all([a, b].map((page) => page.evaluate(SETUP)));
    expect(versions[0]).toBeTruthy();
    expect(versions[1]).toBe(versions[0]);
  });

  await step('the same seeds make the same puzzles on both phones', async () => {
    const [onA, onB] = await Promise.all([a, b].map(makeAll));
    expect(onB).toEqual(onA);
    expect(onA.puzzles[0]).not.toEqual(onA.puzzles[1]);
  });

  await step('A opens a pool first, B later: one pool, the same words to find', async () => {
    const first = await openShared(a, 'first', 'pool');
    expect(await openShared(b, 'first', 'pool')).toEqual(first);
    const onA = await solvePool(a, first.payload);
    expect(onA.honest).toBe(true);
    expect(onA.common.length).toBeGreaterThanOrEqual(35);
    expect(await solvePool(b, first.payload)).toEqual(onA);
  });

  await step('both open a ladder at the same moment and still share one', async () => {
    const [onA, onB] = await Promise.all([a, b].map((page) => openShared(page, 'race', 'ladder')));
    expect(onB).toEqual(onA);
  });

  await step('B, offline, still solves the pool and gets hints all the way across the ladder', async () => {
    const { payload: pool } = await openShared(b, 'first', 'pool');
    const { payload: ladder } = await openShared(b, 'race', 'ladder');
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /Failed to load resource/);
    await b.context().setOffline(true);
    expect((await solvePool(b, pool)).common.length).toBeGreaterThanOrEqual(35);
    const hints = await b.evaluate(({ start, target }) => {
      const { forge, dict } = globalThis.__forge;
      const distances = forge.ladderDistances(dict, target);
      const rungs = [start];
      while (rungs.length < 12 && rungs.at(-1) !== target) rungs.push(forge.ladderHint(dict, distances, rungs.at(-1)));
      return rungs;
    }, ladder);
    expect(hints).toHaveLength(ladder.par + 1);
    expect(hints.at(-1)).toBe(ladder.target);
    await b.context().setOffline(false);
  });
}
