// Two phones on one raft: a Shared Deck handed back and forth (with emotes, undo, a tie, a reload and the launch),
// then a Deck of 20 with taps, a drag, the pile sheet, undo, a resume and a challenge the partner answers offline-safe.
export const timeout = 900;

const LOGIC = '/src/features/arcade-raftwright/logic';

export default async function ({ a, b, pair, shot, step, expect, open, reload, allowErrors }) {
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
  const best = (page) => page.evaluate(async (base) => {
    const [{ unpackBoard, canPlace, wouldComplete }, { anchorCell }, { bundle }] = await Promise.all([
      import(`${base}/deck.ts`), import(`${base}/snap.ts`), import(`${base}/bundles.ts`),
    ]);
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
          const [ac, ar] = anchorCell(code);
          if (!found || value > found.value) found = { value, slot, code, col, row, tap: [col + ac, row + ar], lines: lines.rows.length + lines.cols.length };
        }
      }
    }
    return found;
  }, LOGIC);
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
  const emptyCell = (page) => page.evaluate(async (base) => {
    const { unpackBoard } = await import(`${base}/deck.ts`);
    const i = unpackBoard(window.__raftwright.state().board).findIndex((v) => v === 0);
    return [i % 7, Math.floor(i / 7)];
  }, LOGIC);
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const turnNotices = async (page) => (await docs(page, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes('Your bundle on the Shared Deck'));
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
    await tid(b, 'rw-slot-2').click();
    await expect(tid(b, 'rw-caption').last()).toContainText(A);
    await tid(b, 'rw-slot-0').click();
    await expect(tid(b, 'rw-caption').last()).toContainText(A);
    expect((await state(b)).placed).toBe(0);
  });

  await step('A lays a bundle: B sees it, gets the turn and an inbox item', async () => {
    await lay(a);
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

  await step('A launches the deck from the pause sheet; both see the summary', async () => {
    const { score } = await state(a);
    await tid(a, 'ak-pause').click();
    await shot('pause-sheet', { only: 'a' });
    await tid(a, 'rw-danger').click();
    await yes(a, 'Launch it');
    for (const page of [a, b]) {
      await expect(tid(page, 'rw-summary')).toBeVisible();
      await expect(tid(page, 'rw-joint-score')).toHaveText(score.toLocaleString('en-US'));
    }
    const feed = async () => (await docs(b, 'core.activity')).filter((d) => JSON.stringify(d.data).includes('launched a Shared Deck'));
    await expect.poll(async () => (await feed()).length).toBe(1);
  });
  await shot('launched');

  await step('A plays Deck of 20: three bundles with taps, one with a drag', async () => {
    await open(a, '/play/deck20');
    await board(a);
    for (let i = 0; i < 3; i++) await lay(a);
    const move = await best(a);
    const from = await tid(a, `rw-slot-${move.slot}`).boundingBox();
    const [x, y] = await cell(a, move.col, move.row);
    const { w, h, size } = await a.evaluate(async ([base, code]) => {
      const { bundle } = await import(`${base}/bundles.ts`);
      const p = window.__raftwright.cellPoint(0, 0);
      const q = window.__raftwright.cellPoint(1, 0);
      return { w: bundle(code).w, h: bundle(code).h, size: q.x - p.x };
    }, [LOGIC, move.code]);
    // A mouse carries the bundle right on the pointer: bottom edge at the pointer, centred.
    const to = [x + ((w - 1) * size) / 2, y + (h - 0.5) * size];
    await a.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await a.mouse.down();
    await a.mouse.move(from.x + from.width / 2, from.y - 30, { steps: 4 });
    await a.mouse.move(...to, { steps: 8 });
    await shot('drag', { only: 'a' });
    await a.mouse.up();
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

  await step('A plays it out: banner first, then the results, then a fresh deck', async () => {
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

  await step('B finishes it: both scores open', async () => {
    for (let i = 0; i < 20 && (await state(b)).status === 'playing'; i++) await lay(b);
    await tid(b, 'rw-finish').click();
    await expect(tid(b, 'ak-results')).toBeVisible();
    await shot('challenge-results', { only: 'b', settle: 1500 });
  });

  await step('offline, Endless goes on and the Shared Deck says no kindly', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource/);
    await open(b, '/shared');
    await tid(b, 'rw-start').click();
    await board(b);
    await expect(turn(b)).toHaveText('Your turn');
    await b.context().setOffline(true);
    await expect(tid(b, 'rw-offline')).toBeVisible({ timeout: 60000 });
    const move = await best(b);
    await tid(b, `rw-slot-${move.slot}`).click();
    await b.mouse.click(...await cell(b, ...move.tap));
    await tid(b, 'rw-place').click();
    await expect(b.getByText("You're offline.").first()).toBeVisible();
    expect((await state(b)).placed).toBe(0);
    await shot('offline', { only: 'b' });
    await b.context().setOffline(false);
    await expect(tid(b, 'rw-offline')).toBeHidden({ timeout: 60000 });
    await lay(b);
    await expect(turn(b)).toHaveText(`${A}'s turn`);
  });
  await shot('while-waiting', { only: 'b' });

  await step('the fleet shows what was lashed', async () => {
    const lashed = (await docs(a, 'arcade-raftwright.fleet')).find((d) => d.id === 'total')?.data.sections ?? 0;
    // Make sure there is something to see: five sections, counted the way the game counts them.
    await a.evaluate(async (n) => {
      const { db, session } = await import('/src/core/sdk/index.ts');
      const me = session.get().me.id;
      await db.batch([
        { op: 'inc', coll: 'arcade-raftwright.fleet', id: 'total', field: 'sections', by: n },
        { op: 'inc', coll: 'arcade-raftwright.fleet', id: 'total', field: `by.${me}`, by: n },
      ]);
    }, Math.max(0, 13 - lashed));
    await open(a, '/fleet');
    await expect(tid(a, 'rw-raft')).toHaveCount(2);
    await expect(tid(a, 'rw-lashed-by')).toContainText(`${A} lashed`);
    await expect.poll(async () => (await docs(a, 'arcade-raftwright.fleet')).find((d) => d.id === 'milestones')?.data.claimed ?? []).toEqual([1]);
    await shot('fleet', { only: 'a', settle: 1200 });
    await open(a, '/');
    await expect(tid(a, 'rw-fleet-strip')).toContainText('2 rafts');
  });
  await shot('lobby-later', { only: 'a' });
}
