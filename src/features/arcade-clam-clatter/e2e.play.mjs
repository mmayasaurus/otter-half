// Two phones on one raft: a Shared Wall started by both at once, launches with a finger and with buttons, a chalk line,
// a refused write, cover, the row-ten find and the wall coming ashore; then Fifteen Launches, a challenge and Endless
// offline. Long walls are built with the game's own rules, so no step has to play forty launches.
export const timeout = 900;

const TURNS = '/src/features/arcade-clam-clatter/logic/turns.ts';
const RUN = '/src/features/arcade-clam-clatter/logic/run.ts';
const CONTENT = '/src/features/arcade-clam-clatter/content.ts';
const SEEDS = '/src/kits/arcade-kit/logic/seeds.ts';
const SDK = '/src/core/sdk/index.ts';
const GAME = 'arcade-clam-clatter';

export default async function ({ a, b, pair, shot, step, expect, open, reload, allowErrors, log }) {
  const A = pair.a.name;
  const B = pair.b.name;
  const idOf = (page) => (page === a ? pair.a.memberId : pair.b.memberId);
  const tid = (page, id) => page.getByTestId(id);
  const state = (page) => page.evaluate(() => window.__clamClatter.state());
  const field = async (page) => {
    await page.waitForFunction(() => window.__clamClatter !== undefined);
    await expect(tid(page, 'cc-field')).toBeVisible();
  };
  const idle = (page) => expect(tid(page, 'cc-field')).toHaveAttribute('data-phase', 'idle', { timeout: 60000 });
  const turn = (page) => tid(page, 'cc-turn');
  const caption = (page) => tid(page, 'cc-caption');
  const docs = (page, coll) => page.evaluate(async ([sdk, c]) => {
    const { db } = await import(sdk);
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, [SDK, coll]);
  const put = (page, coll, id, data, opts) => page.evaluate(async ([sdk, c, i, d, o]) => {
    const { db } = await import(sdk);
    await db.set(c, i, d, o ?? undefined);
    await db.flush();
  }, [SDK, coll, id, data, opts]);
  const wallDoc = async (page) => (await docs(page, `${GAME}.walls`)).find((d) => d.id === 'shared')?.data;
  const finds = async (page) => (await docs(page, `${GAME}.shelf`)).find((d) => d.id === 'total')?.data.finds ?? 0;
  const notices = async (page, text) => (await docs(page, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes(text));
  /** The open "your launch" item of one partner. */
  const turnItems = async (page, memberId) => (await docs(page, 'core.inbox')).filter((d) => JSON.stringify(d).includes(`:turn:${memberId}`));
  const feed = async (page, text) => (await docs(page, `core.activity.${new Date().toISOString().slice(0, 7)}`)).filter((d) => JSON.stringify(d.data).includes(text));
  const grants = async (page, text) => (await docs(page, 'core.grants')).filter((d) => JSON.stringify(d).includes(text));
  /** A point of the canvas (360 x 540 units) on the screen. */
  const at = async (page, x, y) => {
    const box = await tid(page, 'cc-field').boundingBox();
    return [box.x + (x / 360) * box.width, box.y + (y / 540) * box.height];
  };
  /** The most clams a launch from here can open, among a hundred lines. */
  const bestAim = (page, core, limit = null) => page.evaluate(async ([file, c, l]) => {
    const { applyLaunch } = await import(file);
    let best = { aim: 0, opened: -1, steps: 0 };
    for (let aim = -800; aim <= 800; aim += 16) {
      const { outcome } = applyLaunch(c, aim, l);
      if (outcome.opened.length > best.opened || (outcome.opened.length === best.opened && outcome.steps < best.steps)) best = { aim, opened: outcome.opened.length, steps: outcome.steps };
    }
    return best;
  }, [RUN, core, limit]);
  const launch = async (page, aim) => {
    await idle(page);
    await page.evaluate((v) => window.__clamClatter.launch(v), aim);
    await expect(tid(page, 'cc-field')).not.toHaveAttribute('data-phase', 'idle');
  };
  const watch = async (page) => {
    // The replay has a Skip of its own; an early tap on it is what an impatient partner does.
    // On a busy machine the replay may be over before this line runs, so it only has to have been shown by now.
    const { moveNo } = await wallDoc(page === a ? b : a);
    await expect.poll(async () => {
      await tid(page, 'cc-skip').click({ timeout: 300 }).catch(() => undefined);
      const now = await state(page);
      return now.moveNo === moveNo && now.flying === null && !now.replaying;
    }, { timeout: 60000 }).toBe(true);
    await idle(page);
  };
  const ask = (page, name) => page.getByRole('dialog').getByRole('button', { name, exact: true }).click();

  await step('the lobby offers three ways to play', async () => {
    await expect(tid(a, 'ak-mode-wall')).toContainText('Start one');
    await expect(tid(a, 'ak-mode-launch15')).toBeVisible();
    await expect(tid(a, 'ak-mode-endless')).toBeVisible();
    await expect(tid(a, 'cc-sill-row')).toHaveCount(0);
  });
  await shot('lobby');

  let s; // the phone that goes first
  let o; // the other one
  let S;
  let O;
  await step('both open the Shared Wall and both tap start: one wall appears', async () => {
    await tid(a, 'ak-mode-wall').click();
    await open(b, '/wall');
    await expect(tid(a, 'cc-start')).toBeVisible();
    await expect(tid(b, 'cc-start')).toBeVisible();
    await shot('wall-start');
    await Promise.all([tid(a, 'cc-start').click(), tid(b, 'cc-start').click()]);
    await Promise.all([field(a), field(b)]);
    await expect.poll(async () => (await state(a)).core.seed === (await state(b)).core.seed).toBe(true);
    const wall = await wallDoc(a);
    expect(wall.wallNo).toBe(1);
    [s, o, S, O] = wall.seats[0] === pair.a.memberId ? [a, b, A, B] : [b, a, B, A];
    await expect(turn(s)).toHaveText('Your launch');
    await expect(turn(o)).toHaveText(`${S}'s launch`);
  });
  await shot('wall-new');

  await step('how to play, with its sketches', async () => {
    await tid(b, 'ak-pause').click();
    await b.getByText('How to play').click();
    await b.waitForTimeout(500);
    await shot('how-to', { only: 'b' });
    await b.getByRole('dialog').locator('li').last().scrollIntoViewIfNeeded();
    await shot('how-to-end', { only: 'b' });
    await b.keyboard.press('Escape');
    await expect(b.getByRole('dialog')).toHaveCount(0);
  });

  await step('a tap, the hold-fire corner and a cancelled finger launch nothing', async () => {
    await s.mouse.click(...await at(s, 200, 150));
    await s.mouse.move(...await at(s, 250, 200));
    await s.mouse.down();
    await s.mouse.move(...await at(s, 120, 260), { steps: 5 });
    await shot('aiming', { only: s === a ? 'a' : 'b', settle: 200 });
    await s.mouse.move(...await at(s, 40, 515), { steps: 5 });
    await expect(tid(s, 'cc-hold')).toHaveClass(/opacity-100/);
    await shot('hold-fire', { only: s === a ? 'a' : 'b', settle: 250 });
    await s.mouse.up();
    await s.waitForTimeout(500);
    expect((await wallDoc(s)).moveNo).toBe(0);
    await idle(s);
  });

  await step('the first launch is drawn with a finger; the other phone plays the same one', async () => {
    await s.mouse.move(...await at(s, 180, 480));
    await s.mouse.down();
    await s.mouse.move(...await at(s, 235, 470), { steps: 6 });
    await s.mouse.up();
    await expect(tid(s, 'cc-field')).toHaveAttribute('data-phase', 'flying');
    await expect(tid(o, 'cc-skip')).toBeVisible();
    await expect(tid(o, 'cc-faster')).toBeVisible();
    await shot('flying', { settle: 700 });
    await Promise.all([idle(s), idle(o)]);
    const [x, y] = await Promise.all([state(s), state(o)]);
    expect(x.moveNo).toBe(1);
    expect(y.core).toEqual(x.core);
    await expect(turn(o)).toHaveText('Your launch');
    await expect(turn(s)).toHaveText(`${O}'s launch`);
    await expect(caption(o)).toContainText(S);
    await expect.poll(async () => (await turnItems(o, idOf(o))).length).toBe(1);
    await s.evaluate(() => window.__clamClatter.launch(100)); // not my turn
    await s.waitForTimeout(500);
    expect((await wallDoc(s)).moveNo).toBe(1);
  });
  await shot('handed-over', { settle: 1900 });

  await step('a chalk line crosses over, and goes with the next launch', async () => {
    await tid(s, 'cc-chalk').click();
    await expect(tid(s, 'cc-aimbar')).toBeVisible();
    await s.getByRole('slider', { name: 'Aim' }).fill('-260');
    await shot('chalk-draw', { only: s === a ? 'a' : 'b' });
    await tid(s, 'cc-launch').click();
    await expect(caption(s)).toContainText('Chalked');
    await expect(tid(o, 'cc-idea')).toContainText(`Idea from ${S}`);
    await shot('chalk-seen');
    await launch(o, (await bestAim(o, (await state(o)).core)).aim);
    await Promise.all([idle(o), watch(s)]);
    await expect(tid(o, 'cc-idea')).toHaveCount(0);
    await expect(turn(s)).toHaveText('Your launch');
    await expect(tid(s, 'cc-idea')).toHaveCount(0);
    await expect.poll(async () => (await turnItems(o, idOf(o))).length).toBe(0);
    await expect.poll(async () => (await turnItems(s, idOf(s))).length).toBe(1);
  });

  await step('the wall changes under a launch: it is refused kindly and nothing flies', async () => {
    // Hold this phone's write back until the other one has written, as if both had been quicker than the sync.
    await s.evaluate(async (sdk) => {
      const { db } = await import(sdk);
      const real = db.batch;
      db.batch = async (...args) => {
        db.batch = real;
        await new Promise((go) => { window.__letGo = go; });
        return real.apply(db, args);
      };
    }, SDK);
    const wall = await wallDoc(o);
    await launch(s, 200);
    await s.waitForFunction(() => window.__letGo !== undefined);
    await expect(s.getByText('Steady…')).toBeVisible();
    await put(o, `${GAME}.walls`, 'shared', { ...wall, turnSince: wall.turnSince + 1 });
    await expect.poll(async () => (await wallDoc(s)).turnSince).toBe(wall.turnSince + 1);
    await s.evaluate(() => window.__letGo());
    await expect(caption(s)).toContainText('The wall changed while you were aiming');
    await idle(s);
    expect((await wallDoc(o)).moveNo).toBe(wall.moveNo);
    await expect(turn(s)).toHaveText('Your launch');
  });

  await step('closing the app in mid-flight never gives a second try', async () => {
    const { core, moveNo } = await state(s);
    await launch(s, (await bestAim(s, core)).aim);
    await expect(tid(s, 'cc-field')).toHaveAttribute('data-phase', 'flying');
    await reload(s);
    await field(s);
    await expect.poll(async () => (await state(s)).moveNo).toBe(moveNo + 1);
    await expect(turn(s)).toHaveText(`${O}'s launch`);
    await watch(o);
    expect((await state(o)).core).toEqual((await state(s)).core);
  });

  await step('cover needs both switches and a full day, and works once', async () => {
    const DAY = 86_400_000;
    const switchCover = async (page) => {
      await tid(page, 'ak-pause').click();
      await page.getByRole('switch', { name: 'Cover for me' }).click();
      await shot('pause-sheet', { only: page === a ? 'a' : 'b' });
      await tid(page, 'ak-resume').click();
    };
    await switchCover(s);
    await s.evaluate((ms) => window.__clamClatter.setClockOffset(ms), DAY + 60_000);
    await s.waitForTimeout(500);
    await expect(tid(s, 'cc-cover')).toHaveCount(0);
    await switchCover(o);
    await expect(tid(s, 'cc-cover')).toBeVisible();
    await shot('cover');
    const { moveNo } = await state(s);
    await tid(s, 'cc-cover').getByRole('button', { name: 'Take one' }).click();
    await launch(s, 300);
    await Promise.all([idle(s), watch(o)]);
    expect((await wallDoc(s)).moveNo).toBe(moveNo + 1);
    await expect(turn(o)).toHaveText('Your launch');
    await expect(turn(s)).toHaveText(`${O}'s launch`);
    await expect(tid(s, 'cc-cover')).toHaveCount(0);
    await expect.poll(async () => (await notices(o, 'covered one for you')).length).toBe(1);
    await s.evaluate((ms) => window.__clamClatter.setClockOffset(ms), 2 * DAY + 120_000);
    await expect(tid(s, 'cc-cover')).toBeVisible();
    await s.evaluate(() => window.__clamClatter.setClockOffset(0));
  });

  /** Plays on without the screens, by the game's own rules, until `stop(wall)` holds. */
  const playOn = (page, wall, want) => page.evaluate(async ([file, run, start, goal]) => {
    const [{ launchOnWall }, { applyLaunch }] = await Promise.all([import(file), import(run)]);
    let w = start;
    const lines = Array.from({ length: 41 }, (_, i) => -800 + i * 40);
    for (let i = 0; i < 80; i++) {
      const tried = lines.map((aim) => ({ aim, ...applyLaunch(w.core, aim, null) }));
      if (goal === 'row9' && w.core.rows === 9) return { wall: w, aim: tried.find((t) => t.next.status === 'playing').aim };
      const end = tried.find((t) => t.next.status === 'ashore');
      if (goal === 'ashore' && end && w.by.launches.every((n) => n >= 5)) return { wall: w, aim: end.aim };
      // Build up for one goal, hold on for the other: the fewest or the most clams opened.
      const open = tried.filter((t) => t.next.status === 'playing');
      open.sort((x, y) => (goal === 'ashore' && w.by.launches.every((n) => n >= 5) ? 1 : -1) * (x.outcome.opened.length - y.outcome.opened.length));
      w = launchOnWall(w, w.turn, open[0].aim, { at: w.turnSince, coverActive: false }).wall;
    }
    throw new Error('the wall never got there');
  }, [TURNS, RUN, wall, want]);

  await step('the tenth row washes something up, the same on both windowsills', async () => {
    const { wall, aim } = await playOn(a, await wallDoc(a), 'row9');
    const mover = wall.seats[wall.turn] === pair.a.memberId ? a : b;
    const other = mover === a ? b : a;
    await open(a, '/');
    await open(b, '/');
    await put(a, `${GAME}.walls`, 'shared', wall);
    await expect.poll(async () => (await wallDoc(b)).moveNo).toBe(wall.moveNo);
    await expect(tid(mover, 'ak-mode-wall')).toContainText('Your launch');
    await shot('lobby-running', { settle: 700 });
    await open(mover, '/wall');
    await field(mover);
    if (wall.last.seat !== wall.turn) await watch(mover);
    await launch(mover, aim);
    await idle(mover);
    await shot('find', { only: mover === a ? 'a' : 'b', settle: 900 });
    await expect(tid(mover, 'cc-row')).toHaveText('Row 10');
    await expect.poll(() => finds(other)).toBe(1);
    await expect.poll(async () => (await feed(other, 'reached row 10')).length).toBe(1);
    await expect.poll(async () => (await grants(other, 'clam-mark:10')).length).toBeGreaterThan(0);
    await Promise.all([open(a, '/sill'), open(b, '/sill')]);
    await expect(tid(a, 'cc-find')).toHaveCount(1);
    await expect(tid(b, 'cc-find')).toHaveCount(1);
    expect(await tid(a, 'cc-find').textContent()).toBe(await tid(b, 'cc-find').textContent());
    const first = await a.evaluate(async ([turns, content, seeds, space]) => {
      const [{ findOrder }, { FINDS }, { seedFrom }] = await Promise.all([import(turns), import(content), import(seeds)]);
      return findOrder(FINDS, seedFrom('clam-finds', space))[0].name;
    }, [TURNS, CONTENT, SEEDS, pair.spaceId]);
    await expect(tid(a, 'cc-find')).toContainText(first);
    await tid(b, 'cc-find').click();
    await shot('sill', { settle: 700 });
    await b.getByRole('button', { name: 'Put it back' }).click();
  });

  await step('the wall comes ashore: the same card on both phones, everything counted once', async () => {
    const { wall, aim } = await playOn(a, await wallDoc(a), 'ashore');
    const mover = wall.seats[wall.turn] === pair.a.memberId ? a : b;
    const other = mover === a ? b : a;
    await put(a, `${GAME}.walls`, 'shared', wall);
    await expect.poll(async () => (await wallDoc(b)).moveNo).toBe(wall.moveNo);
    await Promise.all([open(a, '/wall'), open(b, '/wall')]);
    await watch(mover);
    await idle(other);
    await shot('toes');
    await launch(mover, aim);
    await expect(tid(mover, 'cc-field')).toHaveAttribute('data-phase', 'shore', { timeout: 60000 });
    await shot('coming-ashore', { settle: 700 });
    for (const page of [a, b]) {
      await expect(tid(page, 'cc-ashore')).toBeVisible({ timeout: 60000 });
      await expect(tid(page, 'cc-ashore')).toContainText(`The wall came ashore at row ${wall.core.rows}.`);
    }
    await shot('ashore', { settle: 1500 });
    const end = await wallDoc(a);
    const seat = end.seats.indexOf(pair.a.memberId);
    await expect(tid(a, 'cc-opened')).toHaveText(`${B} opened ${end.by.opened[1 - seat]} · You opened ${end.by.opened[seat]}`);
    await expect.poll(async () => (await feed(b, 'held a clam wall for')).length).toBe(1);
    await expect.poll(async () => (await docs(b, `${GAME}.log`)).length).toBe(1);
    await expect.poll(async () => (await docs(b, 'arcade-kit.coop')).length + (await docs(b, 'arcade-kit.coopRecords')).length).toBeGreaterThan(0);
    const paid = async () => (await grants(a, 'clam-wall:1')).length;
    await expect.poll(paid).toBeGreaterThan(0);
    const once = await paid();
    await Promise.all([reload(a), reload(b)]);
    await expect(tid(a, 'cc-ashore')).toBeVisible();
    await expect(tid(b, 'cc-ashore')).toBeVisible();
    await a.waitForTimeout(1200);
    expect(await paid()).toBe(once);
    await expect.poll(async () => (await notices(a, 'Your launch in Clam Clatter')).length + (await notices(b, 'Your launch in Clam Clatter')).length).toBe(0);
    await tid(other, 'cc-another').click();
    await field(other);
    await field(mover);
    await expect(turn(other)).toHaveText('Your launch');
    await expect.poll(async () => (await wallDoc(mover)).wallNo).toBe(2);
  });

  await step('Fifteen Launches with buttons and keys only, resumed after a reload', async () => {
    await open(a, '/play/launch15');
    await field(a);
    await tid(a, 'ak-pause').click();
    await a.getByRole('switch', { name: 'Launch with a button' }).click();
    await a.getByRole('switch', { name: 'Always speed up' }).click();
    await tid(a, 'ak-resume').click();
    await expect(tid(a, 'cc-aimbar')).toBeVisible();
    await a.getByRole('button', { name: 'Nudge the line right' }).click();
    await a.getByRole('button', { name: 'Nudge the line right' }).click();
    await expect(a.getByRole('slider', { name: 'Aim' })).toHaveValue('8');
    await a.getByRole('slider', { name: 'Aim' }).fill('240');
    await shot('buttons', { only: 'a' });
    await tid(a, 'cc-launch').click();
    await expect.poll(async () => (await state(a)).core.launches).toBe(1);
    await idle(a);
    await expect(a.getByRole('slider', { name: 'Aim' })).toBeFocused();
    await a.keyboard.press('ArrowLeft');
    await tid(a, 'cc-launch').click();
    await idle(a);
    await expect(a.getByText('2 / 15')).toBeVisible();
    const before = (await state(a)).core;
    await reload(a);
    await field(a);
    expect((await state(a)).core).toEqual(before);
    await open(a, '/');
    await expect(tid(a, 'ak-mode-launch15')).toContainText('Resume 2/15');
    await expect(tid(a, 'cc-sill-row')).toContainText('1 of 24 finds');
    await tid(a, 'ak-mode-launch15').click();
    await field(a);
  });

  /** Brings a saved run to its last launch by the game's own rules, and returns the line that opens most. */
  const nearEnd = (page, memberId, slot, until) => page.evaluate(async ([sdk, file, coll, id, stop]) => {
    const [{ db }, { applyLaunch, limitOf }] = await Promise.all([import(sdk), import(file)]);
    await db.load(coll);
    const run = db.get(coll, id).data;
    let { core } = run;
    const lines = Array.from({ length: 41 }, (_, i) => -800 + i * 40);
    for (;;) {
      const tried = lines.map((aim) => ({ aim, ...applyLaunch(core, aim, limitOf(run.variant)) }));
      const end = tried.find((t) => t.next.status === 'ashore');
      if (stop === 'ashore' ? end : core.launches === 14) {
        await db.set(coll, id, { ...run, core }, { private: true });
        await db.flush();
        return stop === 'ashore' ? end.aim : tried[20].aim;
      }
      tried.sort((x, y) => (stop === 'ashore' ? 1 : -1) * (x.outcome.opened.length - y.outcome.opened.length));
      core = tried.find((t) => t.next.status === 'playing').next;
    }
  }, [SDK, RUN, `${GAME}.runs`, `${memberId}.${slot}`, until]);

  await step('the fifteenth launch ends it, and the score goes to the partner as a challenge', async () => {
    await open(a, '/');
    const aim = await nearEnd(a, pair.a.memberId, 'launch15', 'last');
    await open(a, '/play/launch15');
    await field(a);
    await expect(a.getByText('14 / 15')).toBeVisible();
    await launch(a, aim);
    await shot('fifteen-flying', { only: 'a', settle: 500 });
    await expect(tid(a, 'ak-results')).toBeVisible({ timeout: 60000 });
    await shot('results', { only: 'a', settle: 1600 });
    await tid(a, 'ak-challenge').click();
    await tid(a, 'ak-send').click();
    await expect.poll(async () => (await docs(b, 'arcade-kit.challenges')).length).toBe(1);
    await a.getByRole('button', { name: 'Back to shore', exact: true }).click();
    await tid(a, 'ak-exit').click();
    await expect(tid(a, 'ak-lobby')).toBeVisible();
  });

  await step('dip again: a fresh wall at once', async () => {
    await open(a, '/play/launch15');
    await field(a);
    expect((await state(a)).core.launches).toBe(0);
    const aim = await nearEnd(a, pair.a.memberId, 'launch15', 'last');
    await open(a, '/');
    await open(a, '/play/launch15');
    await field(a);
    await launch(a, aim);
    await expect(tid(a, 'ak-results')).toBeVisible({ timeout: 60000 });
    const ms = await a.evaluate(() => new Promise((done) => {
      const from = performance.now();
      const look = () => (document.querySelector('[data-testid="cc-field"]') ? done(Math.round(performance.now() - from)) : requestAnimationFrame(look));
      document.querySelector('[data-testid="ak-retry"]').click();
      look();
    }));
    log(`dip again: a new wall after ${ms} ms`);
    expect((await state(a)).core).toMatchObject({ launches: 0, score: 0, status: 'playing' });
  });

  await step('B takes the challenge: the same wall, no way to start over, and both scores open', async () => {
    const [challenge] = await docs(b, 'arcade-kit.challenges');
    await open(b, `/?challenge=${challenge.id}`);
    await field(b);
    await expect(tid(b, 'ak-banner')).toBeVisible();
    expect((await state(b)).core.seed).toBe(challenge.data.seed);
    await launch(b, 120);
    await idle(b);
    await tid(b, 'ak-pause').click();
    await expect(tid(b, 'cc-start-over')).toHaveCount(0);
    await tid(b, 'ak-resume').click();
    await shot('challenge', { only: 'b' });
    await open(b, '/');
    const aim = await nearEnd(b, pair.b.memberId, `c-${challenge.id}`, 'last');
    await open(b, `/?challenge=${challenge.id}`);
    await field(b);
    await launch(b, aim);
    await expect(tid(b, 'ak-results')).toBeVisible({ timeout: 60000 });
    await shot('challenge-results', { only: 'b', settle: 1800 });
  });

  await step("today's dip is the same wall for both", async () => {
    await open(a, '/');
    const seed = async (page) => {
      await open(page, `/?daily=${await page.evaluate(async () => (await import('/src/core/services/index.ts')).day.today())}`);
      await page.waitForTimeout(1500);
      return page.evaluate(() => window.__clamClatter?.state().core.seed ?? null);
    };
    const [x, y] = [await seed(a), await seed(b)];
    log(`today's dip: ${x === null ? 'another game today' : 'this game'}`);
    expect(x).toBe(y);
  });
  await shot('daily');

  await step('Endless plays offline; the Shared Wall says no kindly and keeps the line', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource/);
    await open(b, '/play/endless');
    await field(b);
    await launch(b, 200);
    await idle(b);
    const turnOf = (await wallDoc(a)).seats[(await wallDoc(a)).turn] === pair.a.memberId ? a : b;
    await open(turnOf, '/wall');
    await field(turnOf);
    await turnOf.context().setOffline(true);
    await expect(caption(turnOf)).toContainText('needs a connection', { timeout: 60000 });
    const { moveNo } = await state(turnOf);
    await turnOf.evaluate(() => window.__clamClatter.launch(100));
    await turnOf.waitForTimeout(800);
    expect((await state(turnOf)).moveNo).toBe(moveNo);
    await idle(turnOf);
    await expect(turn(turnOf)).toHaveText('Your launch');
    await shot('offline', { only: turnOf === a ? 'a' : 'b' });
    await tid(turnOf, 'ak-pause').click();
    await turnOf.getByRole('button', { name: 'Leave', exact: true }).click();
    await expect(tid(turnOf, 'ak-lobby')).toBeVisible();
    await tid(turnOf, 'ak-mode-endless').click();
    await field(turnOf);
    const { launches } = (await state(turnOf)).core;
    await launch(turnOf, 160);
    await idle(turnOf);
    expect((await state(turnOf)).core.launches).toBe(launches + 1);
    await turnOf.context().setOffline(false);
  });

  await step('an Endless wall comes ashore and its rows are kept', async () => {
    await open(b, '/play/endless');
    await field(b);
    await open(b, '/');
    const aim = await nearEnd(b, pair.b.memberId, 'endless', 'ashore');
    await open(b, '/play/endless');
    await field(b);
    await launch(b, aim);
    await expect(tid(b, 'ak-results')).toBeVisible({ timeout: 60000 });
    await shot('endless-results', { only: 'b', settle: 1600 });
    await tid(b, 'ak-exit').click();
    await expect(tid(b, 'ak-lobby')).toBeVisible();
    await expect(tid(b, 'ak-mode-endless')).toContainText('Best');
  });
}
