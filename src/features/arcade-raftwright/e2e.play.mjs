// Two phones on one raft: a Shared Deck handed back and forth (with emotes, undo, a tie, a reload and the launch),
// then a Deck of 20 with taps, a drag, the pile sheet, undo, a resume and a challenge the partner answers offline-safe.
export const timeout = 900;

// The game's own rules, so the scenario can pick moves and find the cells to tap on the canvas.
const DECK = '/src/features/arcade-raftwright/logic/deck.ts';
const SNAP = '/src/features/arcade-raftwright/logic/snap.ts';
const BUNDLES = '/src/features/arcade-raftwright/logic/bundles.ts';
const RUNS = '/src/features/arcade-raftwright/logic/runs.ts';

export default async function ({ a, b, pair, shot, step, expect, open, reload, allowErrors, log }) {
  const A = pair.a.name;
  const B = pair.b.name;
  const tid = (page, id) => page.getByTestId(id);
  const turn = (page) => tid(page, 'rw-turn');
  const state = (page) => page.evaluate(() => {
    const s = window.__raftwright.state();
    return { score: s.score, placed: s.placed, pile: s.pile.length, tray: s.tray.map((t) => t?.code ?? null), board: s.board, lashes: s.lashes, status: s.status };
  });
  const board = async (page) => {
    await page.waitForFunction(() => window.__raftwright !== undefined);
    await expect(tid(page, 'rw-playfield')).toBeVisible();
  };
  const cell = async (page, col, row) => {
    const p = await page.evaluate(([c, r]) => window.__raftwright.cellPoint(c, r), [col, row]);
    return [p.x, p.y];
  };
  /** The move that scores best among the bundles this phone may lay: where to tap, and where it would land. */
  const best = (page) => page.evaluate(async (files) => {
    const [{ unpackBoard, canPlace, wouldComplete }, { anchorCell }, { bundle }] = await Promise.all(files.map((file) => import(file)));
    const core = window.__raftwright.state();
    const cells = unpackBoard(core.board);
    let found = null;
    for (const el of document.querySelectorAll('[data-testid^="rw-slot-"]:not([aria-disabled])')) {
      const slot = Number(el.dataset.testid.slice(8));
      const code = Number(el.dataset.code);
      const { w, h } = bundle(code);
      for (let row = 0; row + h <= 9; row++) {
        for (let col = 0; col + w <= 7; col++) {
          if (!canPlace(cells, code, col, row)) continue;
          const lines = wouldComplete(cells, code, col, row);
          let touching = 0;
          for (const [c, r] of bundle(code).cells) {
            for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const x = col + c + dc;
              const y = row + r + dr;
              if (x < 0 || x > 6 || y < 0 || y > 8 || cells[y * 7 + x]) touching += 1;
            }
          }
          const value = lines.rows.length * 100 + lines.cols.length * 130 + touching * 3 + row;
          const anchor = anchorCell(code);
          if (!found || value > found.value) found = { value, slot, code, col, row, tap: [col + anchor.col, row + anchor.row], lines: lines.rows.length + lines.cols.length };
        }
      }
    }
    return found;
  }, [DECK, SNAP, BUNDLES]);
  /** Lay the best bundle with taps only: bundle, cell, "Place here". */
  const lay = async (page) => {
    const move = await best(page);
    const { placed } = await state(page);
    await tid(page, `rw-slot-${move.slot}`).click();
    await expect(tid(page, `rw-slot-${move.slot}`)).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.click(...await cell(page, ...move.tap));
    await tid(page, 'rw-place').click();
    await expect.poll(async () => (await state(page)).placed).toBe(placed + 1);
    return move;
  };
  /** Two touches on the same spot, as a quick thumb does it. */
  const doubleTap = async (page, id, gap = 200) => {
    const target = typeof id === 'string' ? tid(page, id) : id;
    const box = await target.boundingBox();
    const at = { x: box.x + box.width * 0.4, y: box.y + box.height / 2 };
    await page.evaluate(() => {
      window.__taps = [];
      window.addEventListener('pointerdown', (event) => window.__taps.push(event.timeStamp), { capture: true });
    });
    // Sent without waiting for an answer and stamped with the time of the touch: on a busy machine a second round trip
    // would arrive long after any double tap.
    const cdp = await page.context().newCDPSession(page);
    const start = Date.now() / 1000;
    const touch = (type, after) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [at] : [], timestamp: start + after / 1000 });
    const first = [touch('touchStart', 0), touch('touchEnd', 40)];
    await page.waitForTimeout(gap);
    await Promise.all([...first, touch('touchStart', gap), touch('touchEnd', gap + 40)]);
    await cdp.detach();
    const taps = await page.evaluate(() => window.__taps);
    log(`double tap: ${taps.map((t) => Math.round(t - taps[0])).join(' and ')} ms`);
    expect(taps.length).toBe(2);
    expect(taps[1] - taps[0]).toBeLessThan(gap + 100);
  };
  const path = (page) => new URL(page.url()).pathname.replace('/f/arcade-raftwright', '') || '/';
  const leave = async (page) => {
    await tid(page, 'ak-pause').click();
    await page.getByRole('button', { name: 'Leave', exact: true }).click();
  };
  const put = (page, coll, id, data, opts) => page.evaluate(async ([c, i, d, o]) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.set(c, i, d, o ?? undefined);
    await db.flush();
  }, [coll, id, data, opts]);
  const deckDoc = async (page) => (await docs(page, 'arcade-raftwright.decks'))[0]?.data;
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const turnNotices = async (page) => (await docs(page, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes('Your bundle on the Shared Deck'));
  const fleet = async (page) => (await docs(page, 'arcade-raftwright.fleet'));
  const sections = async (page) => (await fleet(page)).find((d) => d.id === 'total')?.data.sections ?? 0;
  const claimed = async (page) => (await fleet(page)).find((d) => d.id === 'milestones')?.data.claimed ?? [];
  /** How often this partner has been paid for launching a Shared Deck. */
  const launchShare = async (page, who) => (await docs(page, 'core.grants'))
    .filter((d) => /^ak:coop:.*:deck:1:/.test(d.data?.key ?? '') && d.data.key.endsWith(who.memberId)).length;
  const yes = (page, name) => page.getByRole('dialog').getByRole('button', { name, exact: true }).click();

  await step('the lobby offers the three ways to build', async () => {
    await expect(tid(a, 'ak-mode-shared')).toContainText('Start one');
    await expect(tid(a, 'ak-mode-deck20')).toBeVisible();
    await expect(tid(a, 'ak-mode-endless')).toBeVisible();
    await expect(tid(a, 'rw-fleet-strip')).toContainText('No rafts yet');
  });
  await shot('lobby');

  await step('both open the Shared Deck and both tap start: one deck appears', async () => {
    await tid(a, 'ak-mode-shared').click();
    await open(b, '/shared');
    await expect(tid(a, 'rw-start')).toBeVisible();
    await expect(tid(b, 'rw-start')).toBeVisible();
    await shot('shared-start');
    await tid(a, 'rw-start').click();
    await Promise.all([board(a), board(b)]);
    await expect(turn(a)).toHaveText('Your turn');
    await expect(turn(b)).toHaveText(`${A}'s turn`);
    expect((await state(a)).tray).toEqual((await state(b)).tray);
  });

  await step('B cannot move while it is A\'s turn, nor touch what A holds', async () => {
    await tid(b, 'rw-slot-2').click({ force: true }); // marked disabled, but it explains itself
    await expect(tid(b, 'rw-caption').last()).toContainText(A);
    await tid(b, 'rw-slot-0').click({ force: true });
    await expect(tid(b, 'rw-caption').last()).toContainText(A);
    expect((await state(b)).placed).toBe(0);
  });

  await step('A lays a bundle with a hasty double tap: it stays one move, on this deck; B gets the turn and an inbox item', async () => {
    const move = await best(a);
    await tid(a, `rw-slot-${move.slot}`).click();
    await a.mouse.click(...await cell(a, ...move.tap));
    await expect(tid(a, 'rw-place')).toBeVisible();
    await doubleTap(a, 'rw-place');
    await expect.poll(async () => (await state(a)).placed).toBe(1);
    await expect(tid(a, 'rw-waiting')).toBeVisible();
    await a.waitForTimeout(800);
    expect(path(a)).toBe('/shared');
    expect((await docs(a, 'arcade-raftwright.marks')).flatMap((d) => d.data.marks)).toEqual([]);
    await expect(turn(b)).toHaveText('Your turn');
    await expect(turn(a)).toHaveText(`${B}'s turn`);
    await expect.poll(async () => (await state(b)).board).toBe((await state(a)).board);
    await expect.poll(async () => (await turnNotices(b)).length).toBe(1);
  });
  await shot('shared-b-turn', { settle: 900 });

  let marked;
  await step('A leaves a paw print; B sees it and builds over it, and it is gone on both', async () => {
    const move = await best(b);
    marked = move.tap;
    await a.mouse.click(...await cell(a, ...marked));
    const marks = async (page) => (await docs(page, 'arcade-raftwright.marks')).flatMap((d) => d.data.marks);
    await expect.poll(async () => (await marks(b)).length).toBe(1);
    await shot('emote');
    await lay(b);
    await expect(turn(a)).toHaveText('Your turn');
    await expect.poll(async () => (await docs(a, 'arcade-raftwright.decks'))[0].data.swept?.length ?? 0).toBe(1);
  });

  await step('B takes that bundle back: A\'s deck follows and the notice goes', async () => {
    await expect.poll(async () => (await turnNotices(a)).length).toBe(1);
    await tid(b, 'rw-undo').click();
    await expect(a.getByText(`${B} took that one back.`)).toBeVisible();
    await expect(turn(b)).toHaveText('Your turn');
    await expect.poll(async () => (await state(a)).placed).toBe(1);
    await expect.poll(async () => (await turnNotices(a)).length).toBe(0);
  });

  await step('B lays it again while A is away; A comes back to a replay and their turn', async () => {
    await open(a, '/');
    await expect(tid(a, 'ak-mode-shared')).toContainText(`${B}'s turn`);
    await lay(b);
    await expect(tid(a, 'ak-mode-shared')).toContainText('Your turn');
    await tid(a, 'ak-mode-shared').click();
    await board(a);
    await expect(tid(a, 'rw-caption').last()).toContainText(B);
    await expect(turn(a)).toHaveText('Your turn');
  });

  await step('turns alternate until both have laid five and more; a reload changes nothing', async () => {
    for (let i = 0; i < 9; i++) {
      const s = await state(a);
      if (s.status !== 'playing') break;
      const mine = (await turn(a).textContent()) === 'Your turn';
      const [who, other] = mine ? [a, b] : [b, a];
      await lay(who);
      await expect.poll(async () => (await state(other)).placed).toBe(s.placed + 1);
      if (i === 4) {
        await reload(b);
        await board(b);
        expect((await state(b)).board).toBe((await state(a)).board);
      }
    }
  });
  await shot('shared-later', { settle: 900 });

  await step('a stale write loses: one deck, no harm', async () => {
    // A write from an older copy of the document, as if both phones had tapped in the same instant.
    const outcome = await a.evaluate(async () => {
      const { db, ConflictError } = await import('/src/core/sdk/index.ts');
      const doc = db.get('arcade-raftwright.decks', 'shared');
      try {
        await db.set('arcade-raftwright.decks', 'shared', { ...doc.data, moveNo: 999 }, { ifRev: doc.rev - 1 });
        return 'written';
      } catch (error) {
        return error instanceof ConflictError ? 'conflict' : String(error);
      }
    });
    expect(outcome).toBe('conflict');
    await expect.poll(async () => (await docs(a, 'arcade-raftwright.decks'))[0].data.moveNo).toBeLessThan(999);
  });

  await step('A launches the deck from the pause sheet while B is elsewhere', async () => {
    await open(b, '/play/endless');
    await board(b);
    const { score } = await state(a);
    await tid(a, 'ak-pause').click();
    await shot('pause-sheet', { only: 'a' });
    await tid(a, 'rw-danger').click();
    await yes(a, 'Launch it');
    await expect(tid(a, 'rw-summary')).toBeVisible();
    await expect(tid(a, 'rw-joint-score')).toHaveText(score.toLocaleString('en-US'));
    const feed = async () => (await docs(b, `core.activity.${new Date().toISOString().slice(0, 7)}`)).filter((d) => JSON.stringify(d.data).includes('launched a Shared Deck'));
    await expect.poll(async () => (await feed()).length).toBe(1);
    await expect.poll(async () => launchShare(a, pair.a)).toBe(1);
    expect(await launchShare(a, pair.b)).toBe(0);
  });
  await shot('launched', { only: 'a', settle: 1500 });

  await step('A begins the next deck before B has looked: B still gets a share of the launch, once', async () => {
    await tid(a, 'rw-start').click();
    await board(a);
    await expect(turn(a)).toHaveText('Your turn');
    await open(b, '/');
    await expect(tid(b, 'ak-mode-shared')).toContainText(`${A}'s turn`);
    await expect.poll(async () => launchShare(b, pair.b)).toBe(1);
    await reload(b);
    await expect(tid(b, 'ak-mode-shared')).toContainText(`${A}'s turn`);
    expect(await launchShare(b, pair.b)).toBe(1);
    await lay(a);
  });

  await step('A plays Deck of 20: two bundles with taps, one with a mouse, one with a thumb', async () => {
    await open(a, '/play/deck20');
    await board(a);
    for (let i = 0; i < 2; i++) await lay(a);
    /** Where to pick the best move up, and where to let it go: its bottom edge sits `lift` px above the pointer. */
    const route = async (lift) => {
      const move = await best(a);
      const box = await tid(a, `rw-slot-${move.slot}`).boundingBox();
      const [x, y] = await cell(a, move.col, move.row);
      const { w, h, size } = await a.evaluate(async ([file, code]) => {
        const { bundle } = await import(file);
        return { w: bundle(code).w, h: bundle(code).h, size: window.__raftwright.cellPoint(1, 0).x - window.__raftwright.cellPoint(0, 0).x };
      }, [BUNDLES, move.code]);
      return { from: [box.x + box.width / 2, box.y + box.height / 2], to: [x + ((w - 1) * size) / 2, y + (h - 0.5) * size + lift] };
    };
    const mouse = await route(0);
    await a.mouse.move(...mouse.from);
    await a.mouse.down();
    await a.mouse.move(...mouse.to, { steps: 8 });
    await shot('drag', { only: 'a' });
    await a.mouse.up();
    await expect.poll(async () => (await state(a)).placed).toBe(3);
    // A thumb hides what is under it, so the bundle floats 48 px above.
    const thumb = await route(48);
    const cdp = await a.context().newCDPSession(a);
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
    await touch('touchStart', thumb.from);
    for (let i = 1; i <= 8; i++) await touch('touchMove', thumb.from.map((from, k) => from + ((thumb.to[k] - from) * i) / 8));
    await a.waitForTimeout(150);
    await shot('drag-thumb', { only: 'a' });
    await touch('touchEnd');
    await cdp.detach();
    await expect.poll(async () => (await state(a)).placed).toBe(4);
    await expect(tid(a, 'rw-count')).toHaveText('4 / 20');
  });

  await step('letting go off the deck puts the bundle back', async () => {
    const before = await state(a);
    const from = await tid(a, 'rw-slot-0').boundingBox();
    await a.mouse.move(from.x + 30, from.y + 40);
    await a.mouse.down();
    await a.mouse.move(from.x + 60, from.y + 60, { steps: 4 });
    await a.mouse.up();
    expect(await state(a)).toEqual(before);
    await expect(tid(a, 'rw-slot-0')).toBeVisible();
  });

  await step('undo is exact, the pile sheet counts what is left', async () => {
    const before = await state(a);
    await lay(a);
    await tid(a, 'rw-undo').click();
    await expect.poll(async () => await state(a)).toEqual(before);
    await a.waitForTimeout(700); // right after a placement the strip waits out a double tap
    await tid(a, 'rw-pile').click();
    await expect(tid(a, 'rw-pile-sheet')).toHaveAttribute('data-left', String(before.pile));
    await expect(a.getByText('Final delivery')).toBeVisible();
    await shot('pile-sheet', { only: 'a' });
    await a.keyboard.press('Escape');
    await expect(tid(a, 'rw-pile-sheet')).toBeHidden();
  });

  await step('a reload picks up the same deck, and the lobby offers it', async () => {
    const before = await state(a);
    await reload(a);
    await board(a);
    expect(await state(a)).toEqual(before);
    await open(a, '/');
    await expect(tid(a, 'ak-mode-deck20')).toContainText('Resume (4/20)');
    await tid(a, 'ak-mode-deck20').click();
    await board(a);
  });

  await step('A plays it out: banner first, then the results', async () => {
    let first = true;
    for (let i = 0; i < 16 && (await state(a)).status === 'playing'; i++) {
      const move = await lay(a);
      if (move.lines > 0 && first) {
        first = false;
        await shot('clear', { only: 'a', settle: 120 });
      }
    }
    await expect(tid(a, 'rw-banner')).toBeVisible();
    await shot('banner', { only: 'a', settle: 900 });
    const { score } = await state(a);
    await tid(a, 'rw-finish').click();
    await expect(tid(a, 'ak-results')).toBeVisible();
    await expect(tid(a, 'ak-results')).toContainText(score.toLocaleString('en-US'));
    await shot('results', { only: 'a', settle: 1500 });
  });

  await step('A sends it as a blind challenge; B gets the same twenty bundles', async () => {
    await tid(a, 'ak-challenge').click();
    await tid(a, 'ak-send').click();
    await expect.poll(async () => (await docs(b, 'arcade-kit.challenges')).length).toBe(1);
    const [challenge] = await docs(b, 'arcade-kit.challenges');
    await open(b, `/?challenge=${challenge.id}`);
    await board(b);
    await expect(tid(b, 'ak-banner')).toBeVisible();
    const seeds = await Promise.all([
      b.evaluate(() => window.__raftwright.state().seed),
      Promise.resolve(challenge.data.seed),
    ]);
    expect(seeds[0]).toBe(seeds[1]);
    await lay(b);
    const before = await state(b);
    await reload(b);
    await board(b);
    expect(await state(b)).toEqual(before);
    await tid(b, 'ak-pause').click();
    await expect(tid(b, 'rw-danger')).toHaveCount(0);
    await shot('challenge', { only: 'b' });
    await tid(b, 'ak-resume').click();
  });

  await step('A dips again: an empty deck', async () => {
    await a.getByRole('button', { name: 'Back to shore', exact: true }).click();
    const ms = await a.evaluate(() => new Promise((done) => {
      const button = document.querySelector('[data-testid="ak-retry"]');
      const from = performance.now();
      const look = () => (document.querySelector('[data-testid="rw-slot-0"]') ? done(Math.round(performance.now() - from)) : requestAnimationFrame(look));
      button.click();
      look();
    }));
    log(`dip again: a new tray after ${ms} ms`);
    await expect(tid(a, 'ak-results')).toBeHidden();
    await board(a);
    expect(await state(a)).toMatchObject({ score: 0, placed: 0, status: 'playing' });
  });

  await step('B finishes it: both scores open', async () => {
    for (let i = 0; i < 20 && (await state(b)).status === 'playing'; i++) await lay(b);
    await tid(b, 'rw-finish').click();
    await expect(tid(b, 'ak-results')).toBeVisible();
    await shot('challenge-results', { only: 'b', settle: 1500 });
  });

  await step('B opens the Shared Deck: first the launch they missed, once, then the new deck', async () => {
    await open(b, '/shared');
    await expect(tid(b, 'rw-summary')).toContainText('has sailed');
    await expect(tid(b, 'rw-summary')).toContainText(`${B} laid`);
    await shot('missed-launch', { only: 'b', settle: 1200 });
    await tid(b, 'rw-on').click();
    await board(b);
    await expect(tid(b, 'rw-caption').last()).toContainText(A);
    await expect(turn(b)).toHaveText('Your turn');
    await b.waitForTimeout(600);
    await reload(b);
    await board(b);
    // Watched once: neither the summary nor A's move comes again.
    let again = 0;
    for (let i = 0; i < 20; i++) {
      again += await tid(b, 'rw-caption').count() + await tid(b, 'rw-summary').count();
      await b.waitForTimeout(100);
    }
    expect(again).toBe(0);
  });

  await step('leaving a game steps back to where it was opened, not on top of it', async () => {
    await open(b, '/');
    await tid(b, 'ak-mode-endless').click();
    await board(b);
    await tid(b, 'ak-pause').click();
    const button = b.getByRole('button', { name: 'Leave', exact: true });
    await expect(button).toBeVisible();
    await b.waitForTimeout(500); // the sheet has come to rest
    await doubleTap(b, button, 80); // still one step back
    await expect(tid(b, 'ak-lobby')).toBeVisible();
    await b.waitForTimeout(800);
    expect(path(b)).toBe('/');
    expect(await b.evaluate(() => window.history.state?.ohDepth ?? 0)).toBe(0);
    // A cold link has nothing to step back to: the lobby takes the game's place.
    await open(b, '/fleet');
    await open(b, '/play/endless');
    await board(b);
    await leave(b);
    await expect(tid(b, 'ak-lobby')).toBeVisible();
    await b.goBack();
    await expect.poll(() => path(b)).toBe('/fleet');
  });

  await step('offline, Endless goes on and the Shared Deck says no kindly', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource/);
    await open(b, '/shared');
    await board(b);
    await expect(turn(b)).toHaveText('Your turn');
    const { placed } = await state(b);
    await best(b); // loads the rules while there is a connection
    await b.context().setOffline(true);
    await expect(tid(b, 'rw-offline')).toBeVisible({ timeout: 60000 });
    const move = await best(b);
    await tid(b, `rw-slot-${move.slot}`).click();
    await b.mouse.click(...await cell(b, ...move.tap));
    await tid(b, 'rw-place').click();
    await expect(b.getByText('No connection just now, so nothing has changed.')).toBeVisible();
    expect((await state(b)).placed).toBe(placed);
    await shot('offline', { only: 'b' });
    await tid(b, 'ak-pause').click();
    await b.getByRole('button', { name: 'Leave', exact: true }).click();
    await tid(b, 'ak-mode-endless').click();
    await board(b);
    const solo = (await state(b)).placed;
    await lay(b);
    await lay(b);
    expect((await state(b)).placed).toBe(solo + 2);
    await b.context().setOffline(false);
    await reload(b);
    await board(b);
    expect((await state(b)).placed).toBe(solo + 2);
    await open(b, '/shared');
    await board(b);
    await expect(tid(b, 'rw-offline')).toBeHidden({ timeout: 60000 });
    await lay(b);
    await expect(turn(b)).toHaveText(`${A}'s turn`);
  });
  await shot('while-waiting', { only: 'b' });

  await step('a cross-lash launches a section, undo brings it back, and the milestone waits until it is settled', async () => {
    // A deck one peg away from a full row and a full column, and a fleet one section short of its next raft.
    const before = await sections(a);
    const short = Math.ceil((before + 1) / 5) * 5 - 1;
    await a.evaluate(async ([files, more]) => {
      const [{ db, session }, { packBoard }, { freshRun }] = await Promise.all(files.map((file) => import(file)));
      const me = session.get().me.id;
      const cells = Array.from({ length: 63 }, (_, i) => (i === 0 ? 0 : i < 7 ? 2 : i % 7 === 0 ? 4 : i % 7 === 2 && i > 40 ? 5 : 0));
      const run = freshRun({ variant: 'endless', context: { kind: 'free' }, comfort: 'rolling' }, { seed: 7, runId: 'rw-e2e-lash', at: 1 });
      run.core.board = packBoard(cells);
      run.core.tray[0] = { code: 1 };
      await db.set('arcade-raftwright.runs', `${me}.endless`, run, { private: true });
      await db.flush();
      if (more > 0) {
        await db.batch([
          { op: 'inc', coll: 'arcade-raftwright.fleet', id: 'total', field: 'sections', by: more },
          { op: 'inc', coll: 'arcade-raftwright.fleet', id: 'total', field: `by.${me}`, by: more },
        ]);
      }
    }, [['/src/core/sdk/index.ts', DECK, RUNS], short - before]);
    await open(a, '/play/endless');
    await board(a);
    await tid(a, 'rw-slot-0').click();
    await a.mouse.click(...await cell(a, 0, 0));
    await shot('lash-glow', { only: 'a' });
    await tid(a, 'rw-place').click();
    await shot('lash', { only: 'a', settle: 250 });
    await expect.poll(async () => sections(a)).toBe(short + 1);
    expect((await state(a)).score).toBe(1 + ((70 + 120) * 3) / 2 + 150);
    await tid(a, 'rw-undo').click();
    await expect.poll(async () => sections(a)).toBe(short);
    await tid(a, 'rw-slot-0').click();
    await a.mouse.click(...await cell(a, 0, 0));
    await tid(a, 'rw-place').click();
    await expect.poll(async () => sections(a)).toBe(short + 1);
    expect(await claimed(a)).toEqual([]);
    await tid(a, 'rw-slot-1').click(); // the next pick-up closes undo
    await expect.poll(async () => claimed(a)).toEqual([1]);
  });

  await step('a full deck: a double tap on the launch still shows the summary, on both phones', async () => {
    await open(a, '/shared');
    await board(a);
    await expect(tid(b, 'rw-playfield')).toBeVisible();
    const d = await deckDoc(a);
    await put(a, 'arcade-raftwright.decks', 'shared', { ...d, moveNo: d.moveNo + 1, turn: null, undo: null, last: null, core: { ...d.core, score: 1512, status: 'stuck' } });
    await expect(tid(b, 'rw-banner')).toBeVisible();
    await expect(tid(a, 'rw-banner')).toBeVisible();
    await a.waitForTimeout(700);
    await shot('full', { settle: 200 });
    await doubleTap(a, 'rw-finish', 250);
    await expect(tid(a, 'rw-joint-score')).toHaveText('1,512');
    await expect(tid(b, 'rw-joint-score')).toHaveText('1,512');
    await a.waitForTimeout(2500);
    expect(await tid(a, 'rw-summary').count()).toBe(1);
    expect(await deckDoc(b)).toMatchObject({ deckNo: d.deckNo, core: { status: 'finished' } });
  });
  await shot('launched-both', { settle: 600 });

  await step('the Daily Dip: the same tray on both phones, sealed until both have dipped', async () => {
    // The kit picks the day's game, so the scenario pins today to this one.
    const today = await a.evaluate(async () => (await import('/src/core/services/index.ts')).day.today());
    await put(a, `arcade-kit.daily.${today.slice(0, 4)}`, today, { gameId: 'arcade-raftwright', variantId: 'deck20', seed: 4242 });
    const link = `/?daily=${today}`;
    await open(a, link);
    await open(b, link);
    await Promise.all([board(a), board(b)]);
    expect((await state(a)).tray).toEqual((await state(b)).tray);
    await lay(a);
    const before = await state(a);
    await reload(a);
    await board(a);
    expect(await state(a)).toEqual(before);
    await tid(a, 'ak-pause').click();
    await expect(tid(a, 'rw-danger')).toHaveCount(0);
    await tid(a, 'ak-resume').click();
    for (const [page, score] of [[a, 700], [b, 500]]) {
      // Nineteen bundles in, one peg to go.
      await open(page, '/');
      await page.evaluate(async ([runs, raftDay, points]) => {
        const [{ freshRun }, { db, session, newId, now }] = await Promise.all([import(runs), import('/src/core/sdk/index.ts')]);
        const run = freshRun({ variant: 'deck20', context: { kind: 'daily', raftDay }, comfort: 'rolling', seed: 4242 }, { seed: 4242, runId: newId(), at: now() });
        Object.assign(run.core, { pile: [], pileNo: 1, dealt: 20, placed: 19, score: points, tray: [{ code: 1 }, null, null, null] });
        await db.set('arcade-raftwright.runs', `${session.get().me.id}.daily`, run, { private: true });
        await db.flush();
      }, [RUNS, today, score]);
      await open(page, link);
      await board(page);
      await expect(tid(page, 'rw-count')).toHaveText('19 / 20');
      await lay(page);
      await tid(page, 'rw-finish').click();
      await expect(tid(page, 'ak-results')).toBeVisible();
      if (page === a) await expect(tid(a, 'ak-sealed')).toBeVisible({ timeout: 20000 });
    }
    await expect(tid(a, 'ak-sealed')).toBeHidden({ timeout: 20000 });
  });
  await shot('daily', { settle: 1200 });

  await step('the fleet shows what was lashed', async () => {
    const rafts = Math.floor((await sections(a)) / 5);
    await open(a, '/fleet');
    await expect(tid(a, 'rw-raft')).toHaveCount(rafts);
    await expect(tid(a, 'rw-lashed-by')).toContainText(`${A} lashed`);
    await shot('fleet', { only: 'a', settle: 1200 });
    // The new raft has sailed in: on the next visit it is simply there.
    await a.addInitScript(() => {
      window.__lefts = [];
      const look = () => {
        const raft = document.querySelector('[data-testid="rw-raft"]');
        if (raft) window.__lefts.push(Math.round(raft.getBoundingClientRect().left));
        if (window.__lefts.length < 40) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await reload(a);
    await expect(tid(a, 'rw-raft')).toHaveCount(rafts);
    await expect.poll(() => a.evaluate(() => window.__lefts.length)).toBeGreaterThan(20);
    expect(await a.evaluate(() => new Set(window.__lefts).size)).toBe(1);
    await open(a, '/');
    await expect(tid(a, 'rw-fleet-strip')).toContainText(rafts === 1 ? '1 raft ' : `${rafts} rafts`);
  });
  await shot('lobby-later', { only: 'a' });

  await step('a challenge nobody can find says so', async () => {
    await open(a, '/?challenge=nothing-here');
    await expect(tid(a, 'ak-notice')).toBeVisible({ timeout: 20000 });
  });
  await shot('no-challenge', { only: 'a' });
}
