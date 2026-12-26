// Two phones that are rarely online together (acceptance 9, 15, 16, 17).
//   node scripts/play.mjs party-same-wave --file src/features/party-same-wave/dev/apart.play.mjs --keep
export const timeout = 840;

export default async function ({ a, b, shot, step, expect, reload, open, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /net::ERR/); // phones are switched off on purpose
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const title = (page) => page.locator('[data-stage="SummaryCard"] h2');
  const settled = (page) => page.locator('[data-stage="RevealStage"][data-phase="settled"]');
  const route = (page) => new URL(page.url()).pathname.replace('/f/party-same-wave', '');
  const online = (page, on) => page.context().setOffline(!on);
  const at = (page, i, of) => expect(page.getByRole('img', { name: `Step ${i} of ${of}` })).toBeVisible();
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  /** Back to the lobby without a page load, which an offline phone could not do. */
  const lobby = async (page) => {
    if (await page.getByRole('heading', { name: 'Between you' }).count() === 0) await button(page, 'Back').first().click();
    await expect(page.getByRole('heading', { name: 'Between you' })).toBeVisible();
  };
  const clues = async (page, words) => {
    for (let i = 0; i < words.length; i++) {
      await at(page, i + 1, words.length);
      if (words[i] === null) { await button(page, 'Pass this line').click(); continue; }
      await page.getByLabel('Your clue').fill(words[i]);
      const last = i === words.length - 1;
      await button(page, last ? 'Seal my clues' : 'Next line').or(button(page, 'Keep it anyway')).click();
      if (await button(page, 'Keep it anyway').count()) await button(page, 'Keep it anyway').click();
    }
  };
  const nudge = async (page, name, times) => { for (let i = 0; i < times; i++) await button(page, name).click(); };
  const marks = async (page, n) => {
    for (let i = 0; i < n; i++) {
      await at(page, i + 1, n);
      await expect(page.getByTestId('buoy')).toHaveCount(0);
      await nudge(page, '5 to the right', i + 1);
      await button(page, i === n - 1 ? 'Lock in and seal' : 'Lock in').click();
    }
  };
  const seeds = async (page, word) => {
    for (let i = 0; i < 5; i++) { await at(page, i + 1, 5); await page.getByLabel('First', { exact: true }).fill(word); await button(page, 'Seal it').click(); }
  };

  let run;
  let round;
  await step('B is away; A seals three clues, with a way back, and banks an Echo round', async () => {
    await expect(button(b, 'Start a run')).toBeVisible();
    await online(b, false);
    await button(a, 'Start a run').click();
    await button(a, 'Start').click();
    await at(a, 1, 3);
    run = route(a);
    await a.getByLabel('Your clue').fill('grandma asleep upright');
    await button(a, 'Next line').click();
    await at(a, 2, 3);
    await button(a, 'Back one line').click();
    await expect(a.getByLabel('Your clue')).toHaveValue('grandma asleep upright');
    await button(a, 'Save it').click();
    await at(a, 2, 3);
    await reload(a);
    await at(a, 2, 3);
    await a.getByLabel('Your clue').fill('a tent in rain');
    await button(a, 'Next line').click();
    await at(a, 3, 3);
    await a.getByLabel('Your clue').fill('karaoke with neighbours');
    await button(a, 'Seal my clues').click();
    await expect(a.getByText('Clues sealed and floating.')).toBeVisible();
    await button(a, 'Change my clues').click();
    await at(a, 3, 3);
    await button(a, 'Seal my clues').click();
    await expect(a.getByText('Clues sealed and floating.')).toBeVisible();
    await lobby(a);
    await button(a, 'Five seeds').click();
    await seeds(a, 'wave');
    round = route(a);
    await lobby(a);
    await expect(a.getByText('2 sealed and floating')).toBeVisible();
  });

  await step('a third one fills the bank; taking it back frees a place', async () => {
    await button(a, 'One line each').click();
    await clues(a, ['a borrowed umbrella']);
    await expect(a.getByText('Clues sealed and floating.')).toBeVisible();
    await lobby(a);
    await expect(a.getByText('Three are already floating.')).toBeVisible();
    for (const name of ['Start a run', 'One line each', 'Five seeds']) await expect(button(a, name)).toHaveCount(0);
    await shot('bank-full', { only: 'a', fullPage: true });
    await a.getByRole('button', { name: 'Take one back' }).click();
    const sheet = a.getByRole('dialog', { name: 'Sealed and floating' });
    await sheet.getByRole('listitem').or(sheet.locator('div')).filter({ hasText: 'Buoy, one line each' }).getByRole('button', { name: 'Take it back' }).last().click();
    await a.getByRole('alertdialog').or(a.getByRole('dialog', { name: 'Take this one back?' })).getByRole('button', { name: 'Take it back' }).click();
    await expect(sheet.getByRole('button', { name: 'Take it back' })).toHaveCount(2);
    await a.keyboard.press('Escape');
    await expect(button(a, 'Start a run')).toBeVisible();
  });

  await step('B comes back to one notice and two rows', async () => {
    await online(b, true);
    await expect(b.getByText('Three lines want your clues')).toBeVisible({ timeout: 60000 });
    await expect(b.getByText('Five seed words are waiting')).toBeVisible();
    await expect(b.getByText('One line wants your clue')).toHaveCount(0);
    const mine = (await docs(b, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes('party-same-wave'));
    expect(mine.length).toBe(1);
  });
  await shot('back-to-two', { only: 'b', fullPage: true });

  await step('A is offline; B seals clues, sees A\'s at once, places three markers and plays the seeds', async () => {
    await online(a, false);
    await b.getByText('Three lines want your clues').click();
    await clues(b, ['burnt toast', 'a goose with opinions', 'late trains']);
    await expect(b.getByText('“grandma asleep upright”')).toBeVisible();
    await marks(b, 3);
    await expect(b.getByText("Markers sealed. The buoys come up when you're both in.")).toBeVisible();
    await shot('markers-sealed', { only: 'b' });
    await lobby(b);
    await b.getByText('Five seed words are waiting').click();
    await seeds(b, 'waves');
    await expect(settled(b)).toBeVisible();
    await button(b, 'Skip to the summary').click();
    await expect(title(b)).toHaveText('5 echoes out of 15.');
  });

  let total;
  await step('A returns, places three markers and sees the reveal at once, and the same echoes', async () => {
    await online(a, true);
    await expect(a.getByText('Three clues are waiting for your marker')).toBeVisible({ timeout: 60000 });
    await a.getByText('Three clues are waiting for your marker').click();
    await marks(a, 3);
    for (let i = 0; i < 6; i++) {
      await at(a, i + 1, 6);
      await expect(settled(a)).toBeVisible();
      if (i === 0) await shot('first-of-six', { only: 'a', fullPage: true, settle: 900 });
      await button(a, i < 5 ? 'Next line' : 'See the summary').click();
    }
    await expect(title(a)).toContainText('of 24 on the same wave.');
    total = await title(a).textContent();
    await shot('full-run', { only: 'a', fullPage: true, settle: 4500 });
    await open(a, round);
    await expect(settled(a)).toBeVisible();
    await button(a, 'Skip to the summary').click();
    await expect(title(a)).toHaveText('5 echoes out of 15.');
  });

  await step('B still finds the reveal waiting, with the same result', async () => {
    await open(b, '/');
    await b.getByText('A reveal is ready to pop').click();
    await expect(settled(b)).toBeVisible();
    await button(b, 'Skip to the summary').click();
    await expect(title(b)).toHaveText(total);
  });

  await step('each is paid once, and the totals grew by one run and one round', async () => {
    const paid = async () => (await docs(a, 'party-play-kit.finishes')).map((d) => Object.keys(d.data.members).length);
    await expect.poll(paid).toEqual([2, 2]);
    const before = JSON.stringify(await docs(a, 'core.wallet'));
    for (const p of [a, b]) { await open(p, run); await expect(title(p)).toHaveText(total); await reload(p); await expect(title(p)).toHaveText(total); }
    expect(JSON.stringify(await docs(a, 'core.wallet'))).toBe(before);
    const raft = (await docs(a, 'party-same-wave.tallies')).find((d) => d.id === 'raft').data;
    expect(raft).toMatchObject({ runs: 1, lines: 6, rounds: 1, seeds: 5, echoes: 5, triples: 0 });
  });

  await step('passes by the giver and the guesser shrink the total; nobody is named', async () => {
    await open(a, '/new');
    await a.getByRole('radio', { name: 'Two each' }).click();
    await button(a, 'Start').click();
    await clues(a, [null, 'soup on a train']);
    await open(b, '/');
    await b.getByText('Two lines want your clues').click();
    await clues(b, ['a very old cat', 'free samples']);
    await at(b, 1, 1);
    await button(b, 'Pass this line').click();
    await expect(b.getByText("Markers sealed. The buoys come up when you're both in.")).toBeVisible();
    await open(a, '/');
    await a.getByText('Two clues are waiting for your marker').click();
    await marks(a, 2);
    for (const label of ['Next line', 'See the summary']) { await expect(settled(a)).toBeVisible(); await button(a, label).click(); }
    await expect(title(a)).toContainText('of 8 on the same wave.');
  });

  await step('offline alone: a run can be dealt and sealed, and syncs later', async () => {
    await open(a, '/');
    await open(b, '/');
    await expect(button(a, 'One line each')).toBeVisible();
    await online(a, false);
    await button(a, 'One line each').click();
    await clues(a, ['fog with manners']);
    await expect(a.getByText('Clues sealed and floating.')).toBeVisible();
    await online(a, true);
    await expect(b.getByText('One line wants your clue')).toBeVisible({ timeout: 60000 });
  });
}
