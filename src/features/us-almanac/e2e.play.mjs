// Two phones on the page about the two of them: setup, the 1,000th day, a cheer, a countdown, apart mode.
export const timeout = 600;

const HOME = '/f/us-almanac';

export default async function ({ a, b, shot, step, expect, open, goto, reload, allowErrors, pair }) {
  const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const counter = (page) => page.getByTestId('counter');
  const card = (page) => page.getByTestId('celebration');
  const [nameA, nameB] = [pair.a.name, pair.b.name];

  /** A local day of the phone, `n` days from today. */
  const dayFrom = (page, n) =>
    page.evaluate((offset) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
    }, n);
  /** What this phone holds of a collection, straight from the data layer. */
  const docs = (page, coll) =>
    page.evaluate(async (name) => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.load(name);
      return db.list(name).map((d) => ({ id: d.id, data: d.data ?? null }));
    }, coll);
  const inbox = async (page, text) => (await docs(page, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes(text));

  const SMALL = { width: 360, height: 740 };
  /** Setup ignores the second tap of a double tap, so a step is answered once it has been looked at. */
  const answer = async (page, title, name) => {
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await page.waitForTimeout(500);
    await button(page, name).click();
  };

  await step('both phones are met by setup', async () => {
    await Promise.all([a, b].map((page) => open(page, HOME)));
    await Promise.all([a, b].map((page) => expect(page.getByRole('heading', { name: 'When did you two begin?' })).toBeVisible()));
  });
  await shot('setup');

  const since = await dayFrom(a, -1000);
  await step('A sets the date, skips places and picks Friday', async () => {
    await expect(button(a, "That's the day")).toBeDisabled();
    await a.getByLabel('The day you two began').fill(await dayFrom(a, 1));
    await expect(a.getByText('That one is ahead of you')).toBeVisible();
    await expect(button(a, "That's the day")).toBeDisabled();
    await a.getByLabel('The day you two began').fill(since);
    await button(a, "That's the day").dblclick();
    await a.waitForTimeout(500);
    await expect(a.getByRole('heading', { name: 'Where are you these days?' })).toBeVisible();
    await shot('setup-places', a);
    await answer(a, 'Where are you these days?', 'Skip');
    await expect(a.getByRole('heading', { name: 'Pick a jar day' })).toBeVisible();
    await a.getByRole('radio', { name: 'Friday' }).click();
    await shot('setup-jar', a);
    await button(a, 'Done').dblclick();
    await a.waitForTimeout(500);
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await expect(counter(a)).toContainText('1,000');
  });

  await step('B is told what A said, agrees, and skips the rest', async () => {
    await expect(b.getByRole('heading', { name: `${nameA} says you two began on` })).toBeVisible();
    await shot('setup-second', b);
    await answer(b, `${nameA} says you two began on`, 'Looks right');
    await answer(b, 'Where are you these days?', 'Skip');
    await expect(b.getByRole('radio', { name: 'Friday' })).toHaveAttribute('aria-checked', 'true');
    await answer(b, 'Pick a jar day', 'Skip');
    await expect(counter(b)).toContainText('1,000');
  });

  await step('both see the thousandth day, and each other', async () => {
    for (const page of [a, b]) {
      await expect(card(page)).toContainText('1,000 days together');
      await expect(card(page)).toContainText('Today');
      await expect(page.getByText('Both here')).toBeVisible();
    }
  });
  await shot('thousand-days');

  await step('A celebrates: B joins in and keeps a card of their own', async () => {
    await button(card(a), 'Celebrate').click();
    await expect(b.getByText(`${nameA} is celebrating 1,000 days together`)).toBeVisible();
    await shot('cheer', b);
    await expect(card(b)).toContainText('1,000 days together');
    await expect(card(a)).toHaveCount(0);
  });

  await step('the reward, the feed line and the keepsake exist once', async () => {
    await expect.poll(async () => (await docs(a, 'us-common-kit.keepsakes')).filter((d) => d.data?.kind === 'milestone' && d.data.title === '1,000 days together').length).toBe(1);
    await reload(a);
    await reload(b);
    await expect(card(b)).toBeVisible();
    await expect(card(a)).toHaveCount(0);
    expect((await docs(b, 'us-common-kit.keepsakes')).filter((d) => d.data?.title === '1,000 days together')).toHaveLength(1);
    const lines = (await docs(b, `core.activity.${new Date().toISOString().slice(0, 7)}`)).filter((d) => JSON.stringify(d.data).includes('reached 1,000 days together'));
    expect(lines).toHaveLength(1);
    const paid = (await docs(a, 'core.grants')).filter((d) => JSON.stringify(d).includes('milestone.reached'));
    expect(paid.filter((d) => JSON.stringify(d).includes('days-1000'))).toHaveLength(1);
    // My seen marks are mine: the other phone holds none of them.
    expect(await docs(a, 'us-almanac.seenMilestones')).toHaveLength(1);
    expect(await docs(b, 'us-almanac.seenMilestones')).toHaveLength(0);
  });

  await step('the unit is a personal choice and survives a reload', async () => {
    await counter(a).click();
    await expect(counter(a)).toContainText('142');
    await expect(counter(a)).toContainText('weeks and 6 days together');
    await expect(counter(b)).toContainText('days together');
    await reload(a);
    await expect(counter(a)).toContainText('weeks and 6 days together');
    for (const words of ['months', 'years', 'weekends', 'full moons', 'days together']) {
      await counter(a).click();
      await expect(counter(a)).toContainText(words);
    }
  });

  await step('a countdown added on A counts down on B', async () => {
    await button(a, 'Add a date').last().click();
    await a.getByRole('radio', { name: 'Countdown' }).click();
    await expect(button(a, 'Save')).toBeDisabled();
    await a.getByLabel('Title').fill('Lisbon');
    await a.getByLabel('Date', { exact: true }).fill(await dayFrom(a, 12));
    await shot('new-date', a);
    await button(a, 'Save').click();
    await expect(button(b, /Lisbon/)).toContainText('12 days');
  });

  await step('two people change different things about one date, and both changes stay', async () => {
    const [{ id }] = await docs(a, 'us-common-kit.dates');
    await Promise.all([a, b].map((page) => goto(page, `${HOME}/date/${id}`)));
    const title = (page) => page.getByLabel('Title');
    await expect(title(b)).toHaveValue('Lisbon');
    await b.getByLabel('Date', { exact: true }).fill(await dayFrom(b, 20));
    await title(a).fill('Lisbon, big suitcase');
    await button(a, 'Save').click();
    // B's open editor hears of it, and keeps B's own change.
    await expect(title(b)).toHaveValue('Lisbon, big suitcase');
    await button(b, 'Save').click();
    for (const page of [a, b]) await expect(button(page, /^.*Lisbon, big suitcase.*20 days/)).toBeVisible();
    await goto(b, HOME);
  });

  await step('a date added offline is there at once and reaches B later', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
    await goto(a, `${HOME}/dates`);
    await a.context().setOffline(true);
    await button(a, 'Add a date').click();
    await a.getByRole('radio', { name: 'Birthday' }).click();
    await expect(a.getByRole('radio', { name: nameB })).toHaveAttribute('aria-checked', 'true');
    await a.getByLabel('Title').fill('Cake day');
    await a.getByLabel('Date', { exact: true }).fill(`1990-${(await dayFrom(a, 3)).slice(5)}`);
    await button(a, 'Save').click();
    await expect(button(a, /Cake day.*3 days.*turning/)).toBeVisible();
    await shot('offline-dates', a);
    await a.context().setOffline(false);
    await expect(button(b, /Cake day/)).toContainText('3 days', { timeout: 30_000 });
  });
  await shot('dates');

  await step('removing is gentle: undo, and put back from the list', async () => {
    await button(a, 'Options for Cake day').click();
    await a.getByRole('menuitem', { name: 'Remove' }).click();
    await expect(a.getByText('Removed', { exact: true })).toBeVisible();
    await expect(button(b, /Cake day/)).toHaveCount(0);
    await button(a, /Recently removed/).click();
    await shot('removed', a);
    await button(a, 'Put back').click();
    await expect(button(b, /Cake day/)).toBeVisible();
  });

  await step('the together-since row opens its own sheet; a link opens an editor', async () => {
    await button(a, /Together since/).click();
    await expect(a.getByRole('dialog', { name: 'Together since' })).toBeVisible();
    await expect(a.getByRole('dialog').getByRole('button', { name: 'Remove' })).toHaveCount(0);
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await goto(a, `${HOME}/dates/new?kind=visit`);
    await expect(a.getByRole('radio', { name: 'Visit' })).toHaveAttribute('aria-checked', 'true');
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0);
  });

  await step('milestones: ahead, behind, and a link straight to one', async () => {
    await goto(a, `${HOME}/milestones`);
    await expect(a.getByText('3 years together', { exact: true })).toBeVisible();
    await shot('milestones', a);
    await goto(a, `${HOME}/milestone/days-1000`);
    await expect(a.getByRole('tab', { name: 'Behind us' })).toHaveAttribute('aria-selected', 'true');
    await shot('behind', a);
    // The date moves by three days, so a card is due and takes the top of a small phone. The linked row is in view all the same.
    await a.setViewportSize(SMALL);
    await a.evaluate(async (to) => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.merge('us-common-kit.profile', 'main', { togetherSince: to });
    }, await dayFrom(a, -1003));
    for (const id of ['days-900', 'days-1000', 'days-1500']) {
      await goto(a, `${HOME}/milestone/${id}`);
      await expect(card(a)).toBeAttached();
      await expect(a.locator('[data-focus]')).toBeInViewport({ ratio: 1 });
      await a.waitForTimeout(600);
      await expect(a.locator('[data-focus]')).toBeInViewport({ ratio: 1 });
      await shot(`linked-${id}`, a);
    }
    await a.setViewportSize({ width: 390, height: 844 });
  });

  await step('B turns on apart mode and A sees both skies', async () => {
    await goto(a, HOME);
    await b.getByRole('switch', { name: "We're apart right now" }).click();
    await expect(a.getByRole('region', { name: 'Two skies' })).toBeVisible();
    await expect(button(a, 'Add a visit date')).toBeVisible();
    await a.getByRole('region', { name: 'Two skies' }).scrollIntoViewIfNeeded();
    expect(await inbox(a, 'apart')).toHaveLength(0);
  });
  await shot('apart', a);

  await step('changing the date is shown plainly, with one inbox line however often', async () => {
    for (const n of [-999, -400]) {
      await button(a, 'Counter options').click();
      await a.getByRole('menuitem', { name: 'Change the date' }).click();
      await a.getByLabel('The day you two began').fill(await dayFrom(a, n));
      await a.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
      await expect(a.getByRole('dialog')).toHaveCount(0);
    }
    await expect(counter(b)).toContainText('400');
    await expect(b.getByTestId('change-line')).toContainText(`${nameA} changed this from`);
    await expect(a.getByTestId('change-line')).toContainText('You changed this from');
    await expect.poll(async () => (await inbox(b, 'together-since date')).length).toBe(1);
    // Two changes in a week: the card shows, the reward waits for the daily check of the kit.
    await expect(card(b)).toContainText('400 days together');
  });
  await shot('changed');

  await step('a cheer reaches a partner who is elsewhere as one gift line', async () => {
    await goto(b, '/');
    await expect(a.getByText('Both here')).toHaveCount(0);
    await button(card(a), 'Celebrate').click();
    await expect.poll(async () => (await inbox(b, 'is celebrating 400 days together')).length).toBe(1);
    await expect(card(a)).toHaveCount(0);
  });

  await step('a fun fact is the same on both phones, and put away for both', async () => {
    await goto(b, HOME);
    const fact = (page) => page.getByTestId('fun-fact').locator('p');
    await expect(fact(a)).toHaveCount(1);
    const words = await fact(a).textContent();
    await expect(fact(b)).toHaveText(words);
    await button(a, 'Fact options').click();
    await a.getByRole('menuitem', { name: 'Not this one' }).click();
    await expect(fact(b)).not.toHaveText(words);
    await expect(fact(a)).toHaveText(await fact(b).textContent());
    await fact(a).scrollIntoViewIfNeeded();
    await shot('fun-fact');
  });

  await step('jar day and week start are shared', async () => {
    await a.getByRole('radio', { name: 'Tuesday' }).click();
    await expect(b.getByRole('radio', { name: 'Tuesday' })).toHaveAttribute('aria-checked', 'true');
    await a.getByRole('radio', { name: 'Monday' }).last().click();
    await expect(b.getByRole('radio', { name: 'Monday' }).last()).toHaveAttribute('aria-checked', 'true');
    await button(b, 'Waves').click();
    await expect(b.getByText('You have 3 of 3 left today.')).toBeVisible();
    await shot('settings');
  });

  await step('our numbers have their page', async () => {
    await goto(a, `${HOME}/numbers`);
    await expect(a.getByRole('heading', { name: 'Our numbers' }).first()).toBeVisible();
    await shot('numbers', a);
  });

  await step('the calm page is plain, and never sets a presence flag', async () => {
    await goto(a, `${HOME}/bigger-than-an-app`);
    await expect(a.getByText("That's all. No quiz, no score.")).toBeVisible();
    await goto(b, HOME);
    await expect(counter(b)).toBeVisible();
    await expect(b.getByText('Both here')).toHaveCount(0);
    await shot('bigger', a);
  });
}
