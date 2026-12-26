// Quick Catch on two phones: one whole Clash cast. The nets stay secret, the hand-over is asynchronous, an answer is
// challenged and appealed, one round is played offline, and both phones weigh the same catch.
export const timeout = 720;

/** Everything a phone has stored, as text: what a curious partner could dig up. */
const stored = (page) =>
  page.evaluate(async () => {
    const all = [JSON.stringify({ ...localStorage })];
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise((ok, no) => {
        const open = indexedDB.open(name);
        open.onsuccess = () => ok(open.result);
        open.onerror = () => no(open.error);
      });
      for (const store of db.objectStoreNames) {
        const read = (what) => new Promise((ok, no) => {
          const get = db.transaction(store).objectStore(store)[what]();
          get.onsuccess = () => ok(get.result);
          get.onerror = () => no(get.error);
        });
        all.push(JSON.stringify([await read('getAllKeys'), await read('getAll')]));
      }
      db.close();
    }
    return all.join('\n');
  });

export default async function ({ a, b, pair, shot, step, expect, reload, goto }) {
  const nameA = pair.a.name;
  const nameB = pair.b.name;
  const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
  const field = (page) => page.getByRole('textbox');
  const slow = { timeout: 30_000 };
  const closeRules = async (page) => {
    await button(page, 'Got it').tap(slow);
    await expect(button(page, 'Got it')).toBeHidden();
  };
  const letterOf = async (page) => {
    const tile = page.locator('[data-letter]').first();
    await expect(tile).toBeVisible(slow);
    return (await tile.getAttribute('data-letter')).toUpperCase();
  };
  /** Types answers from the category that is showing, with Enter in between. */
  const type = async (page, answers) => {
    for (const answer of answers) {
      if (answer) await field(page).fill(answer);
      await field(page).press('Enter');
    }
  };
  const start = async (page, n) => {
    await button(page, `Play round ${n}`).first().tap(slow);
    await button(page, 'Start').tap(slow);
    return letterOf(page);
  };
  const accept = (page) => page.getByRole('button', { name: /^Accept / }).tap(slow);
  const next = (page, last = false) => button(page, last ? 'Finish' : 'Next').tap(slow);
  const at = (page, n) => expect(page.getByText(`Category ${n} of 6`)).toBeVisible(slow);
  /** The shut curtain, the countdown, and its button. */
  const curtain = async (page) => {
    await expect(page.getByText('Both nets are on deck.')).toBeVisible(slow);
    await button(page, 'Done').tap(slow);
    await at(page, 1);
  };

  await step('a new lobby explains itself', async () => {
    await expect(a.getByText('How Quick Catch works')).toBeVisible(slow);
    await a.waitForTimeout(500);
    await shot('how-to');
    await closeRules(a);
    await expect(a.getByText('Nothing in the net yet')).toBeVisible();
    await shot('lobby-empty');
  });

  await step('A casts a Clash', async () => {
    await button(a, 'Cast a new game').tap();
    await expect(a.getByRole('radio', { name: 'Clash' })).toBeChecked(slow);
    await a.waitForTimeout(500);
    await shot('setup');
    await button(a, 'Cast').tap();
    await a.waitForURL(/\/g\/[^/]+$/, slow);
    await expect(a.getByText('Round 1 is waiting for you')).toBeVisible();
    await goto(b, '/inbox');
    await expect(b.getByText(`${nameA} cast a Quick Catch`)).toHaveCount(1, slow);
  });

  let L;
  await step('A plays round 1, closes the app halfway, and comes back to the draft', async () => {
    await button(a, 'Play round 1').tap();
    await expect(a.getByText('75 seconds. The clock keeps running if you leave.')).toBeVisible();
    await shot('pre-start');
    await button(a, 'Start').tap();
    L = await letterOf(a);
    await field(a).fill(`${L}oat ${L}ox`);
    await expect(a.getByText(`Both words start with ${L}: +1`)).toBeVisible();
    await a.waitForTimeout(500);
    await shot('playing');
    await field(a).press('Enter');
    await type(a, [`${L}ean`]);
    await a.waitForTimeout(1000); // the phone writes its queue down a moment after the tap
    await reload(a);
    await expect(button(a, 'Category 2: answered')).toBeVisible(slow);
    await expect(button(a, 'Category 3: empty')).toBeVisible();
    expect(await stored(b)).not.toContain(`${L}oat ${L}ox`);
    await field(a).fill('Zzz');
    await field(a).press('Enter');
    // Third is off the letter on purpose; the pip says so.
    await expect(button(a, `Category 3: doesn't start with ${L}`)).toBeVisible();
    await type(a, [`${L}ando`, `${L}imble`, `${L}ummock`]);
    await button(a, 'Reel in').tap();
    await expect(a.getByText(`${L}oat ${L}ox`)).toBeVisible(slow);
    await a.waitForTimeout(700);
    await shot('sealed');
  });

  await step('B sees that A has played, and not one letter of it', async () => {
    await b.getByRole('button', { name: /^Open: / }).first().tap(slow);
    await closeRules(b); // a first visit, by invitation
    await expect(b.getByText('Round 1 is waiting for you')).toBeVisible(slow);
    await expect(b.getByText(`${nameA}'s net is sealed`)).toBeVisible(slow);
    expect(await b.locator('body').innerText()).not.toContain(`${L}ummock`);
    const digging = await stored(b);
    expect(digging).toContain('d|word-quick-catch.games');
    for (const secret of [`${L}oat ${L}ox`, `${L}ummock`, 'd|word-quick-catch.runs']) expect(digging).not.toContain(secret);
  });

  await step('A plays round 2 offline', async () => {
    await a.getByText('Play round 2 now').tap();
    await a.context().setOffline(true);
    await button(a, 'Start').tap(slow);
    const M = await letterOf(a);
    await type(a, ['apple', 'olive', 'umber', 'igloo', 'elm', 'yam'].map((w) => M + w));
    await button(a, 'Reel in').tap();
    await expect(a.getByText(`${M}umber`)).toBeVisible(slow);
    await a.context().setOffline(false);
  });

  await step('B plays round 1 with one answer missing', async () => {
    await button(b, 'Play round 1').tap();
    await expect(b.getByText(`${nameA}'s net is already sealed.`, { exact: false })).toBeVisible();
    await button(b, 'Start').tap();
    expect(await letterOf(b)).toBe(L);
    await type(b, [`${L}urra`, `${L}ean`, `${L}imp`, `${L}olly`, `${L}imbles`]);
    await button(b, 'Reel in').tap();
    await expect(b.getByText('Reel in with 5 of 6?')).toBeVisible();
    await b.getByRole('button', { name: 'Reel in', exact: true }).last().tap();
    await expect(b.getByText('Both nets are on deck.')).toBeVisible(slow);
    await shot('curtain');
  });

  await step('B judges: one Really?, one "count as the same"', async () => {
    await curtain(b);
    await b.waitForTimeout(700);
    await b.getByRole('button', { name: /^Say Really\?/ }).tap();
    await b.waitForTimeout(500);
    await shot('really');
    await next(b);
    await at(b, 2);
    await expect(b.getByText('Same answer!')).toBeVisible();
    await b.waitForTimeout(900);
    await shot('same-answer');
    await next(b);
    await at(b, 3);
    await expect(b.getByText(`Doesn't start with ${L}`)).toBeVisible();
    await next(b);
    await at(b, 4);
    await button(b, 'Count as the same').tap();
    await expect(b.getByText('You counted these as the same')).toBeVisible();
    await next(b);
    await at(b, 5);
    await expect(b.getByText('These look the same')).toBeVisible();
    await next(b);
    await at(b, 6);
    await accept(b);
    await expect(b.getByText('Your verdicts')).toBeVisible();
    await shot('verdicts');
    await button(b, 'Lock in verdicts').tap();
    await expect(b.getByText(`${nameA} hasn't judged yours yet.`, { exact: false })).toBeVisible(slow);
  });

  await step('A undoes that, splits the lookalikes, and spends the appeal', async () => {
    await goto(a, '/inbox');
    await expect(a.getByText('A reveal is ready')).toHaveCount(1, slow);
    await a.getByRole('button', { name: /^Open: / }).first().tap(slow);
    await curtain(a);
    await accept(a);
    await next(a);
    await accept(a);
    await at(a, 4);
    await expect(a.getByText(`${nameB} counted these as the same`)).toBeVisible(slow);
    await button(a, "Actually, they're different").tap();
    await expect(button(a, "Actually, they're different")).toHaveCount(0);
    await a.waitForTimeout(1000);
    await reload(a);
    await at(a, 4);
    await accept(a);
    await at(a, 5);
    await button(a, 'Not the same').tap();
    await accept(a);
    await at(a, 6);
    await next(a, true);
    await button(a, 'Lock in verdicts').tap();
    await expect(a.getByText(`${nameB} said Really? to 1 of yours.`, { exact: false })).toBeVisible(slow);
    await shot('appeal-banner');
    await button(a, 'Appeal').tap();
    await a.getByRole('textbox').fill('It was on the list');
    await a.waitForTimeout(500);
    await shot('appeal-sheet');
    await button(a, 'Spend my appeal').tap();
    for (const page of [a, b]) {
      await expect(page.getByText('Round 1 is final.')).toBeVisible(slow);
      await expect(page.getByText('“It was on the list”')).toBeVisible();
    }
    await a.waitForTimeout(600);
    await shot('round-sheet');
  });

  await step('round 2: a Really? is taken back', async () => {
    const M = await start(b, 2);
    await type(b, ['wind', 'rook', 'hush', 'tern', 'quay', 'nook'].map((w) => M + w));
    await button(b, 'Reel in').tap();
    await curtain(b);
    for (let i = 0; i < 6; i++) await accept(b);
    await button(b, 'Lock in verdicts').tap();
    await button(a, 'Reveal round 2').tap(slow);
    await curtain(a);
    await a.getByRole('button', { name: /^Say Really\?/ }).tap();
    await next(a);
    for (let i = 1; i < 6; i++) await accept(a);
    await button(a, 'Lock in verdicts').tap();
    await expect(b.getByText(`${nameA} said Really? to 1 of yours.`, { exact: false })).toBeVisible(slow);
    await button(a, "Fine, I'll allow it").tap();
    for (const page of [a, b]) await expect(page.getByText('Round 2 is final.')).toBeVisible(slow);
  });

  await step('round 3: six identical answers, and nothing to judge', async () => {
    const same = ['ark', 'oil', 'ump', 'ink', 'eel', 'yak'];
    const N = await start(a, 3);
    await type(a, same.map((w) => N + w));
    await button(a, 'Reel in').tap();
    await expect(a.getByText('Write a category of your own')).toBeVisible(slow);
    await start(b, 3);
    await type(b, same.map((w) => N + w));
    await button(b, 'Reel in').tap();
    for (const page of [a, b]) {
      await curtain(page);
      for (let i = 0; i < 6; i++) await next(page, i === 5);
      await expect(page.getByText('Six identical answers. Nobody scores. Beautiful.')).toBeVisible();
      if (page === a) await shot('sweep');
      await button(page, 'Lock in verdicts').tap();
    }
  });

  await step('both weigh the same catch', async () => {
    for (const page of [a, b]) {
      await button(page, 'Weigh the catch').tap({ timeout: 45_000 });
      await page.waitForURL(/\/final$/, slow);
      // By hand: 9 + 12 + 0 against 8 + 12 + 0 (2 a catch, +1 for "Loat Lox", nothing for a match).
      await expect(page.getByText('21', { exact: true })).toBeVisible(slow);
      await expect(page.getByText('20', { exact: true })).toBeVisible();
      await expect(page.getByText(`${nameA} by a whisker.`)).toBeVisible();
      await expect(page.getByText('Matches: 7')).toBeVisible();
    }
    await a.waitForTimeout(2500);
    await shot('finale');
    await reload(a);
    await expect(a.getByText('21', { exact: true })).toBeVisible(slow);
    await expect(a.getByText('New best')).toHaveCount(0);
  });

  await step('the lobby remembers it', async () => {
    await button(a, 'Back to Quick Catch').tap();
    await expect(a.getByText(`${nameA} 21 · ${nameB} 20`)).toBeVisible(slow);
    await expect(a.getByText(`${nameA} 1 – 0 ${nameB}`)).toBeVisible(slow);
    await shot('lobby-after');
  });
}
