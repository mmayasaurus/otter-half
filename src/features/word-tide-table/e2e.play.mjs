// node scripts/play.mjs word-tide-table        (also: --theme dark --w 360, --unpaired, --reduced-motion)
// Checklist item 8 of the spec and the days around it: A plays and seals, B plays, both watch, then rollovers.
export const timeout = 840; // under three minutes on an idle machine, far more on a busy one

const M = 'word-tide-table';
const GUESSES = {
  4: ['tide', 'sand', 'rope', 'bird', 'lamp', 'milk', 'gold'],
  5: ['beach', 'stone', 'light', 'bread', 'cloud', 'grape', 'money', 'tiger'],
  6: ['garden', 'winter', 'pocket', 'silver', 'bridge', 'candle', 'summer', 'fabric', 'monkey'],
};

export default async function ({ a, b, pair, shot, step, expect, open, reload, allowErrors }) {
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const card = (page, name) => page.getByRole('button', { name: new RegExp(`^${name}`) }).first();
  const answer = async (page) => {
    const frame = page.locator('[data-tide-answer]');
    await expect(frame).toBeVisible({ timeout: 20_000 });
    return frame.getAttribute('data-tide-answer');
  };
  /** First visits open the how-to by themselves. */
  const gotIt = async (page) => {
    await button(page, 'Got it').tap({ timeout: 15_000 });
    await expect(button(page, 'Got it')).toBeHidden();
  };
  const result = (page) => page.getByRole('region', { name: 'Result' });
  const type = async (page, word) => {
    for (const ch of word) await page.keyboard.press(ch);
  };
  /** Runs in the page with the app's own modules. */
  const inApp = (page, fn, arg) => page.evaluate(fn, arg);

  const unread = (page) => inApp(page, async (id) => {
    const { db, session } = await import('/src/core/sdk/index.ts');
    await db.load('core.inbox');
    const me = session.get().me.id;
    return db.list('core.inbox').filter((d) => d.data.feature === id && d.data.to === me && !d.data.readAt).length;
  }, M);

  const guess = async (page, word) => {
    const rows = page.getByRole('img', { name: /^Guess/ });
    const before = await rows.count();
    await type(page, word);
    await page.keyboard.press('Enter');
    await expect(rows).toHaveCount(before + 1);
  };
  const solveTangle = async (page) => {
    const word = await answer(page);
    for (const ch of word) await page.getByRole('group', { name: 'Loose letters' }).getByRole('button', { name: `letter ${ch.toUpperCase()}`, exact: true }).first().tap();
    return word;
  };
  const solveStones = async (page) => {
    const path = (await answer(page)).split(',');
    for (const word of path) {
      const tiles = page.getByRole('group', { name: 'Change one letter' }).getByRole('button');
      await expect(tiles).toHaveCount(4);
      for (let i = 0; i < 4; i++) {
        const label = await tiles.nth(i).getAttribute('aria-label');
        if (label.endsWith(`, ${word[i].toUpperCase()}`)) continue;
        await tiles.nth(i).tap();
        await page.keyboard.press(word[i]);
      }
      await page.keyboard.press('Enter');
      await expect(page.getByText(`Stones laid: ${path.indexOf(word) + 1}`)).toBeVisible();
    }
    return path;
  };

  await step('A opens the day and reads how it works', async () => {
    await expect(card(a, 'Code')).toBeVisible({ timeout: 30_000 });
    await a.waitForTimeout(700);
    await shot('how-to', { only: 'a' });
    await gotIt(a);
    await expect(button(a, 'Play Code')).toBeVisible();
    await expect(a.getByText('7 letters · against the clock')).toBeVisible();
  });
  if (b) {
    await step('B sees the same table', async () => {
      await expect(card(b, 'Code')).toBeVisible({ timeout: 30_000 });
      await gotIt(b);
      const table = (page) => inApp(page, async (coll) => {
        const { db } = await import('/src/core/sdk/index.ts');
        await db.load(coll);
        return db.list(coll).map((d) => [d.id, JSON.stringify(d.data.payload)]);
      }, `${M}.daily`);
      const mine = await table(a);
      expect(mine).toHaveLength(1);
      expect(await table(b)).toEqual(mine);
    });
  }
  await shot('today');

  // ---- A plays ----
  await step('A plays Code: a wrong word costs nothing, a reload resumes', async () => {
    await button(a, 'Play Code').tap();
    await gotIt(a);
    const word = await answer(a);
    const first = GUESSES[word.length].find((w) => w !== word);
    await type(a, 'q'.repeat(word.length));
    await a.keyboard.press('Enter');
    await expect(a.getByText(/dictionary|ashore/i).first()).toBeVisible();
    await shot('code-unknown-word', { only: 'a' });
    await expect(a.getByRole('img', { name: /^Guess/ })).toHaveCount(0);
    for (let i = 0; i < word.length; i++) await a.keyboard.press('Backspace');
    await guess(a, first);
    await type(a, first);
    await a.keyboard.press('Enter');
    await expect(a.getByText('Already tried that one.').first()).toBeVisible();
    await reload(a);
    await expect(a.getByRole('img', { name: /^Guess/ })).toHaveCount(1);
    await shot('code-playing', { only: 'a' });
    await guess(a, word);
    await expect(result(a)).toBeVisible();
    await expect(result(a).getByRole('img', { name: '3 of 3 drops' })).toBeVisible();
    await a.waitForTimeout(900);
    await shot('code-solved', { only: 'a' });
  });
  await step('A untangles, with the clock surviving a reload', async () => {
    await button(a, 'Next: Tangle').tap();
    await gotIt(a);
    await shot('tangle-before', { only: 'a' });
    await button(a, 'Start').tap();
    await expect(a.getByRole('timer')).toHaveText('0:02', { timeout: 10_000 });
    await reload(a);
    await expect(a.getByRole('timer')).toBeVisible();
    expect(Number((await a.getByRole('timer').textContent()).replace(':', ''))).toBeGreaterThanOrEqual(2);
    await solveTangleHalf(a);
    await shot('tangle-playing', { only: 'a' });
    await button(a, 'Clear').tap();
    await solveTangle(a);
    await expect(result(a)).toBeVisible();
    await a.waitForTimeout(900);
    await shot('tangle-solved', { only: 'a' });
  });
  async function solveTangleHalf(page) {
    const word = await answer(page);
    for (const ch of word.slice(0, 3)) await page.getByRole('group', { name: 'Loose letters' }).getByRole('button', { name: `letter ${ch.toUpperCase()}`, exact: true }).first().tap();
  }
  await step('A crosses the stones by the common path', async () => {
    await button(a, 'Next: Stones').tap();
    await gotIt(a);
    await a.keyboard.press('e');
    await expect(a.getByText('Tap the letter you want to change.').first()).toBeVisible();
    await shot('stones-start', { only: 'a' });
    const par = Number((await a.getByRole('group', { name: /^Target / }).getAttribute('aria-label')).match(/par (\d)$/)[1]);
    // The answer goes by common words only, so it can be longer than par.
    const over = (await solveStones(a)).length - par;
    await expect(result(a)).toBeVisible();
    await expect(result(a).getByRole('img', { name: `${over <= 0 ? 3 : over <= 2 ? 2 : 1} of 3 drops` })).toBeVisible();
    await a.waitForTimeout(900);
    await shot('stones-solved', { only: 'a' });
    await button(a, 'Back to the table').tap();
  });

  if (!b) {
    await step('without a partner nothing is sealed', async () => {
      await expect(a.getByText(/9 drops possible, \d caught\./)).toBeVisible();
      await expect(a.getByText(/Leave .* a one-line tease/)).toHaveCount(0);
      await expect(a.getByText(/Sealed/)).toHaveCount(0);
      await a.waitForTimeout(700);
      await shot('alone', { only: 'a', fullPage: true });
    });
    return;
  }

  await step('A is sealed: three ways onward, practice first, and a tease to leave', async () => {
    await expect(a.getByText(`Leave ${pair.b.name} a one-line tease`)).toBeVisible();
    const ways = a.getByRole('listitem').filter({ has: a.getByRole('button') });
    await expect(ways).toHaveCount(3);
    await expect(ways.first()).toContainText('Practice tide');
    await a.waitForTimeout(1200);
    await shot('sealed', { only: 'a', fullPage: true });
    await a.getByLabel(`Leave ${pair.b.name} a one-line tease`).fill('Stones nearly sank me. Good luck.');
    await button(a, 'Leave it').tap();
    await expect(a.getByRole('button', { name: 'Leave it' })).toHaveCount(0);
    await expect(a.getByText('Stones nearly sank me. Good luck.')).toBeVisible();
  });
  await step('B sees that A is done and the tease, and nothing else', async () => {
    await expect(b.getByText(`${pair.a.name} has finished today's table.`)).toBeVisible();
    await expect(b.getByText('Stones nearly sank me. Good luck.')).toBeVisible();
    await expect(b.getByRole('img', { name: /of 3 drops/ })).toHaveCount(0);
    const peek = await inApp(b, async (coll) => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.load(coll);
      return db.list(coll).length;
    }, `${M}.progress`);
    expect(peek).toBe(0);
    await shot('partner-finished');
  });

  // ---- B plays ----
  await step('B guesses to the last row', async () => {
    await button(b, 'Play Code').tap();
    await gotIt(b);
    const word = await answer(b);
    const words = GUESSES[word.length].filter((w) => w !== word).slice(0, word.length + 2);
    for (const w of words) await guess(b, w);
    await expect(result(b)).toBeVisible();
    await expect(result(b).getByRole('status')).toContainText(word.toUpperCase());
    await b.waitForTimeout(500);
    await shot('code-unsolved', { only: 'b' });
  });
  await step('B uses both nudges, then asks to be shown', async () => {
    await button(b, 'Next: Tangle').tap();
    await gotIt(b);
    await button(b, 'Start').tap();
    await b.getByRole('button', { name: /^First letter nudge/ }).tap();
    await b.getByRole('button', { name: /^Lock one nudge/ }).tap();
    await expect(b.getByRole('img', { name: /locked$/ })).toHaveCount(2);
    await b.waitForTimeout(1000);
    await shot('tangle-nudged', { only: 'b' });
    await button(b, 'Bite options').tap();
    await b.getByText('Show me', { exact: true }).tap();
    await shot('give-up', { only: 'b' });
    await button(b, 'Show me').tap();
    await expect(result(b)).toBeVisible();
  });
  await step('the otter lays a stone for B, B lifts it, then asks for a path', async () => {
    await button(b, 'Next: Stones').tap();
    await gotIt(b);
    await b.getByRole('button', { name: /^Otter's stone/ }).tap();
    await expect(b.getByText('Stones laid: 1')).toBeVisible();
    await b.waitForTimeout(700);
    await shot('stones-otter', { only: 'b' });
    await button(b, 'Lift').tap();
    await expect(b.getByText('Stones laid: 1')).toBeVisible();
    await expect(b.getByRole('button', { name: /^Otter's stone/ })).toBeDisabled();
    // The last bite ends without a connection: the result waits on the phone and is sealed when it is back.
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|Failed to load resource/);
    await b.context().setOffline(true);
    await button(b, 'Bite options').tap();
    await b.getByText('Show me a path', { exact: true }).tap();
    await button(b, 'Show me').tap();
    await expect(result(b)).toBeVisible();
    await b.waitForTimeout(1500);
    await expect(button(a, 'Open the reveal')).toHaveCount(0);
    await shot('stones-path', { only: 'b' });
    await b.context().setOffline(false);
  });

  // ---- both ----
  await step("the reveal appears on A's open screen and as one inbox item", async () => {
    await expect(button(a, 'Open the reveal')).toBeVisible({ timeout: 45_000 });
    await expect(button(b, 'Open the reveal')).toBeVisible({ timeout: 45_000 });
    await expect.poll(() => unread(a)).toBe(1);
    await shot('reveal-ready');
  });
  const tide = {};
  await step('both watch the four acts and see the same tide', async () => {
    // The acts move on by themselves, so a busy machine can miss one: the page writes down what it showed.
    for (const page of [a, b]) {
      await inApp(page, () => {
        const acts = (window.__acts = []);
        const read = () => {
          const now = document.querySelector('[role="img"][aria-label$="of 4"], [role="img"][aria-label="The tide"]')?.getAttribute('aria-label');
          if (now && acts.at(-1) !== now) acts.push(now);
        };
        new MutationObserver(read).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-label'] });
      });
    }
    await Promise.all([button(a, 'Open the reveal').tap(), button(b, 'Open the reveal').tap()]);
    const still = await inApp(a, () => matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!still) await expect(a.getByRole('button', { name: 'Next', exact: true })).toBeVisible({ timeout: 15_000 });
    await a.getByRole('button', { name: 'Show letters' }).tap();
    await a.waitForTimeout(1300);
    await shot('reveal-first');
    await a.waitForTimeout(3500);
    await shot('reveal-middle');
    for (const [name, page] of [['a', a], ['b', b]]) {
      const together = page.getByText(/^Together \d+ of 18$/);
      await expect(together).toBeVisible({ timeout: 20_000 });
      tide[name] = [await together.textContent(), await page.getByText(/^(Low Tide|Slack Water|Turning Tide|Flood Tide|Spring Tide|King Tide)$/).first().textContent()];
    }
    expect(tide.a).toEqual(tide.b);
    if (still) for (const name of ['Code', 'Tangle', 'Stones']) await expect(a.getByRole('heading', { name })).toHaveCount(2);
    else for (const page of [a, b]) {
      expect(await inApp(page, () => window.__acts)).toEqual(['Code, part 1 of 4', 'Tangle, part 2 of 4', 'Stones, part 3 of 4', 'The tide']);
    }
    await a.waitForTimeout(2600);
    await shot('reveal-tide', { fullPage: true });
    await expect(a.getByText("Days we've both played: 1")).toBeVisible();
    await expect(b.getByText("Days we've both played: 1")).toBeVisible();
    await expect.poll(() => unread(a)).toBe(0);
  });
  const facts = (page) => inApp(page, async (id) => {
    const { db } = await import('/src/core/sdk/index.ts');
    const { activityShard } = await import('/src/core/services/activity.logic.ts');
    const feed = activityShard(new Date().toISOString().slice(0, 7));
    await Promise.all(['core.grants', feed, `${id}.days`].map((c) => db.load(c)));
    return {
      together: db.list('core.grants').filter((d) => JSON.stringify(d).includes(`${id}:tog:`)).length,
      feed: db.list(feed).filter((d) => d.data.feature === id).map((d) => d.data.text),
      days: Object.fromEntries(db.list(`${id}.days`).map((d) => [d.id, d.data])),
    };
  }, M);
  await step('the day paid once and was not posted', async () => {
    await expect.poll(async () => (await facts(a)).together).toBe(1);
    expect((await facts(b)).feed).toEqual([]);
  });
  await step('on to the shoreline, with letters', async () => {
    await button(a, 'Done').tap();
    await expect(a.getByText('One way across', { exact: false })).toBeVisible();
    await a.waitForTimeout(400);
    await shot('shoreline', { only: 'a', fullPage: true });
    await a.getByRole('button', { name: 'Back' }).tap();
    await expect(button(a, 'Replay the reveal')).toBeVisible();
    await a.waitForTimeout(400);
    await shot('today-after', { only: 'a', fullPage: true });
  });

  // ---- days gone by: seeded, because nobody can wait for 04:00 ----
  const shift = (page, n) => inApp(page, async (back) => {
    const { raftDayKey } = await import('/src/kits/word-duo-kit/index.ts');
    const { previousDay } = await import('/src/features/word-tide-table/rules.ts');
    let key = raftDayKey();
    for (let i = 0; i < back; i++) key = previousDay(key);
    return key;
  }, n);
  /** Stores a finished table for a past day. */
  const seedTable = (page, dayKey) => inApp(page, async ([id, key]) => {
    const { db, session, now } = await import('/src/core/sdk/index.ts');
    const { veil } = await import('/src/features/word-tide-table/rules.ts');
    await db.set(`${id}.daily`, key, {
      v: 1, kind: 'daily', seed: 1, genVersion: 1, dictVersion: '', createdBy: session.get().me.id, createdAt: now(),
      payload: {
        v: 1, code: { len: 5, veiled: veil('marsh', key) }, tangle: { letters: 'ntralen', veiled: veil('lantern', key), lockIndex: 3 },
        stones: { start: 'salt', target: 'mist', par: 3, veiledPath: veil('malt,mast,mist', key) },
      },
    });
  }, [M, dayKey]);
  /** What this phone's player did on a past day before the app was closed. */
  const seedRuns = (page, dayKey, bites) => inApp(page, async ([id, key, which]) => {
    const { db, session } = await import('/src/core/sdk/index.ts');
    const at = Date.parse(`${key}T12:00:00Z`);
    const all = {
      code: { guesses: ['stone', 'marsh'], startedAt: at, endedAt: at + 9000, solved: true },
      tangle: { startedAt: at, calm: false, nudges: [], tries: 0, endedAt: at + 19_000, ms: 19_000, solved: true },
      stones: { startedAt: at, path: ['malt', 'mast', 'mist'], laid: ['malt', 'mast', 'mist'], lifts: 0, otter: false, endedAt: at + 9000, solved: true },
    };
    await db.merge(`${id}.progress`, `${key}.${session.get().me.id}`, { dayKey: key, ...Object.fromEntries(which.map((w) => [w, all[w]])) }, { private: true });
    await db.flush();
  }, [M, dayKey, bites]);

  await step('a day only A finished: a solo paddle, and B may still play it unscored', async () => {
    const day = await shift(a, 1);
    await seedRuns(a, day, ['code', 'tangle', 'stones']);
    await seedTable(a, day);
    await open(a, `/shore/${day}`);
    await expect(a.getByText('Solo paddle')).toBeVisible();
    await expect(a.getByText(`${pair.a.name} caught 9 of 9 drops`)).toBeVisible();
    await open(b);
    await expect(b.getByText("Yesterday's shoreline")).toBeVisible();
    await b.getByText("Yesterday's shoreline").tap();
    await expect(b.getByRole('button', { name: 'Play it unscored' })).toHaveCount(3);
    // For half an hour after 04:00 yesterday's round is still open: A's result must stay sealed until it closes.
    const stillOpen = await inApp(b, async (key) => {
      const { raftDayClose } = await import('/src/kits/word-duo-kit/index.ts');
      const { now } = await import('/src/core/sdk/index.ts');
      return now() < raftDayClose(key);
    }, day);
    const seen = b.getByText(`${pair.a.name} caught 9 of 9 drops`);
    if (stillOpen) await expect(seen).toHaveCount(0);
    else await expect(seen).toBeVisible();
    expect(await b.locator('body').innerText()).not.toMatch(/did ?n.t play|did not play|missed|streak/i);
    await shot('solo-paddle', { fullPage: true });
  });
  await step('a day B left part-way reaches A through the day record', async () => {
    const day = await shift(a, 2);
    await seedRuns(a, day, ['code', 'tangle', 'stones']);
    await seedRuns(b, day, ['code']);
    await seedTable(a, day);
    await open(b);
    await expect.poll(async () => Object.keys((await facts(b)).days[day]?.members ?? {}).length, { timeout: 15_000 }).toBeGreaterThanOrEqual(1);
    await open(a, `/shore/${day}`);
    await expect(a.getByText(`${pair.a.name} caught 9 of 9 drops`)).toBeVisible();
    await expect(a.getByRole('region', { name: pair.b.name })).toHaveCount(1, { timeout: 15_000 });
    const record = (await facts(a)).days[day];
    expect(record.bothPlayed).toBeUndefined();
    expect(record.tide).toBeUndefined();
  });
  await step('two perfect days filed late make one King Tide and one post', async () => {
    const day = await shift(a, 3);
    await seedRuns(a, day, ['code', 'tangle', 'stones']);
    await seedRuns(b, day, ['code', 'tangle', 'stones']);
    await seedTable(a, day);
    await Promise.all([open(a), open(b)]);
    await expect.poll(async () => (await facts(a)).days[day]?.settled, { timeout: 20_000 }).toBe(true);
    // `open` reloads a phone at once, so whoever settled the day may be cut off before paying it: then it is made up for.
    await expect.poll(async () => (await facts(b)).days[day]?.paid, { timeout: 60_000 }).toBe(true);
    await expect.poll(async () => (await facts(b)).feed.length, { timeout: 15_000 }).toBe(1);
    await expect.poll(async () => (await facts(b)).together, { timeout: 15_000 }).toBe(2);
    const { feed, days, together } = await facts(b);
    expect(feed[0]).toContain('King Tide');
    expect(days[day].tide).toBe('king');
    expect(together).toBe(2);
    await open(a, `/reveal/${day}`);
    await expect(a.getByRole('button', { name: 'Done', exact: true })).toBeVisible({ timeout: 15_000 });
    await a.waitForTimeout(300);
    await button(a, 'Done').tap();
    await expect(a.getByText('Together 18 of 18')).toBeVisible();
    await a.waitForTimeout(1500);
    await shot('king-tide', { only: 'a' });
  });

  await step('the archive has them all, and a replay leaves no trace', async () => {
    const day = await shift(a, 1);
    await open(a, '/archive');
    await expect(a.getByText('Tide log')).toBeVisible();
    await a.waitForTimeout(400);
    await shot('archive', { only: 'a', fullPage: true });
    const count = () => inApp(a, async (id) => {
      const { db } = await import('/src/core/sdk/index.ts');
      return [`${id}.progress`, `${id}.sealed`, `${id}.days`, `${id}.daily`].map((c) => db.list(c).map((d) => `${d.id}:${d.rev}`));
    }, M);
    await open(a, `/shore/${day}`);
    await expect(a.getByText('Solo paddle')).toBeVisible();
    const before = await count();
    await button(a, 'Replay unscored').tap();
    await expect(a.getByText('Unscored')).toBeVisible();
    await guess(a, 'marsh');
    await expect(result(a)).toBeVisible();
    await button(a, 'Done').tap();
    await expect(a.getByText('Solo paddle')).toBeVisible();
    expect(await count()).toEqual(before);
  });
  await step('practice works offline', async () => {
    await open(a);
    await expect(button(a, 'Practice tide')).toBeVisible();
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|Failed to load resource/);
    await a.context().setOffline(true);
    await button(a, 'Practice tide').tap();
    const word = await answer(a);
    await guess(a, word);
    await expect(result(a)).toBeVisible();
    await button(a, 'Next bite').tap();
    await button(a, 'Start').tap();
    await solveTangle(a);
    await button(a, 'Next bite').tap();
    await solveStones(a);
    await expect(button(a, 'New practice tide')).toBeVisible();
    await a.waitForTimeout(700);
    await shot('practice-end', { only: 'a' });
    await a.context().setOffline(false);
    await button(a, 'Done').tap();
    await expect(button(a, 'Replay the reveal')).toBeVisible();
  });
}
