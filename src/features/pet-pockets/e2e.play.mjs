// Two phones: a call and its private meaning, a note and a coupon (one of them sent while the other phone is
// away), a wrapped thing, a kind word from the jar, and a phone without a signal.
export const timeout = 840;

export default async function ({ a, b, shot, step, expect, reload, allowErrors, pair, goto }) {
  const slow = { timeout: 30_000 };
  const base = '/f/pet-pockets';
  const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
  const call = (page, id) => page.locator(`[data-call="${id}"]`);
  const tray = (page) => page.getByTestId('tray').getByRole('button');
  const caption = (page) => page.getByTestId('palette-caption');
  const slip = async (page, kind) => {
    await button(page, 'Slip something in').click();
    await page.getByRole('dialog').getByRole('button', { name: new RegExp(`^A ${kind}`) }).click();
  };

  // Captions are on screen for a moment only. Each page writes down the ones it showed, so a busy machine cannot
  // make this scenario look away at the wrong time.
  const record = () => {
    window.__said = [];
    const note = () => {
      for (const el of document.querySelectorAll('[data-testid="caption"], [data-testid="palette-caption"], [data-testid="tuck"]')) {
        const line = el.dataset.testid === 'tuck' ? 'tuck' : el.textContent;
        if (window.__said.at(-1) !== line && !(el.dataset.last === line)) window.__said.push(line);
        el.dataset.last = line;
      }
    };
    const watch = () => { note(); new MutationObserver(note).observe(document.body, { childList: true, subtree: true, characterData: true }); };
    if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
  };
  for (const page of [a, b]) { await page.addInitScript(record); await page.evaluate(record); }
  const said = (page, text, options = slow) => expect.poll(() => page.evaluate(() => window.__said.join(' | ')), options).toContain(text);
  const forget = (page) => page.evaluate(() => { window.__said = []; });

  await step('a call crosses the water and plays on the other phone', async () => {
    await expect(call(a, 'coo')).toBeVisible(slow);
    await expect(call(b, 'coo')).toBeVisible(slow);
    await call(a, 'coo').click();
    await said(a, 'Sent across the water.');
    await said(b, 'thinking of you');
    await shot('call', { settle: 0 });
    await expect(caption(a)).toHaveText('Only you two know what these mean.', slow);
  });

  await step('an answer rings between the otters', async () => {
    await call(b, 'chirp').click();
    await said(a, ': hello');
  });

  await step('a renamed call changes on both phones', async () => {
    await goto(b, `${base}/meanings?call=coo`);
    const field = b.getByLabel('What coo means');
    await expect(field).toBeFocused(slow);
    await field.fill("soup's ready");
    await field.press('Enter');
    await expect(call(a, 'coo')).toContainText("soup's ready", slow);
    await shot('meanings', { only: 'b' });
    await goto(b, base);
    await expect(call(b, 'coo')).toContainText("soup's ready", slow);
  });

  await step('A tucks in a note, B unwraps it, and A sees no difference', async () => {
    await slip(a, 'note');
    const field = a.getByLabel('Your note');
    await field.fill('   ');
    await expect(button(a, 'Tuck it in')).toBeDisabled();
    await field.fill('x'.repeat(200));
    await expect(field).toHaveValue('x'.repeat(140));
    await field.fill('Save me a seat');
    await a.getByRole('radio', { name: /Lantern/ }).click();
    await shot('composer', { only: 'a' });
    await a.waitForTimeout(600); // the draft is written a moment after the last key
    await reload(a);
    await expect(field).toHaveValue('Save me a seat', slow);
    await button(a, 'Tuck it in').click();
    await expect(a.getByText(`Tucked into ${pair.b.name}'s pocket.`)).toBeVisible(slow);
    await said(a, 'tuck');
    await shot('tucked', { only: 'a', settle: 0 });
    await expect(tray(b)).toHaveCount(1, slow);
    await shot('bundle');
    await tray(b).click();
    await expect(b.getByTestId('paper-reveal')).toBeVisible();
    await shot('wrapped', { only: 'b' });
    await expect(a.getByTestId('tuck')).toHaveCount(0, slow);
    const before = await a.getByTestId('palette').textContent();
    await b.getByRole('dialog').getByRole('button', { name: 'Untie it' }).last().click();
    await expect(b.getByTestId('paper')).toHaveText('Save me a seat', slow);
    await button(b, 'Paw squeeze').click();
    await expect(b.getByTestId('paper-reveal').getByText('Paw squeeze sent.')).toBeVisible(slow);
    await expect(button(b, 'Nose boop')).toHaveCount(0);
    await shot('paper', { settle: 800 });
    expect(await a.getByTestId('palette').textContent()).toBe(before);
    await button(b, 'Done').click();
    await expect(b).toHaveURL(new RegExp(`${base}$`));
    await expect(tray(b)).toHaveCount(0);
  });

  await step('a coupon written while B is away is there when B returns, and cashes in once', async () => {
    await goto(b, '/');
    await slip(a, 'coupon');
    await a.getByRole('group', { name: 'Ideas for a coupon' }).getByRole('button').first().click();
    await expect(a.getByLabel('Good for')).toHaveValue('one long hug, no time limit');
    await shot('coupon', { only: 'a' });
    await button(a, 'Tuck it in').click();
    await expect(caption(a)).toBeVisible(slow);
    await goto(b, base);
    await tray(b).click();
    await b.getByRole('dialog').getByRole('button', { name: 'Untie it' }).last().click();
    await expect(b.getByTestId('paper')).toContainText('one long hug, no time limit', slow);
    await button(b, 'Cash it in now').click();
    await b.getByRole('alertdialog').or(b.getByRole('dialog')).getByRole('button', { name: 'Cash it in', exact: true }).click();
    await expect(b.getByTestId('paper')).toContainText('Cashed Today', slow);
    await expect(button(b, 'Cash it in now')).toHaveCount(0);
    await shot('cashed', { only: 'b', settle: 600 });
    await button(b, 'Done').click();
  });

  await step('opened paper stays opened, and lives in the Kept drawer', async () => {
    await reload(b);
    await expect(call(b, 'coo')).toBeVisible(slow);
    await expect(tray(b)).toHaveCount(0);
    await button(b, 'Kept drawer').click();
    await expect(b.getByTestId('kept-list')).toContainText('Save me a seat', slow);
    await button(b, 'Keep close').click();
    await expect(button(b, 'Let it sit with the others')).toBeVisible();
    await b.getByRole('tab', { name: 'Coupons' }).click();
    await expect(b.getByTestId('kept-list')).toContainText('Cashed Today');
    await goto(b, base);
  });

  await step('B fills the jar, A draws a kind word, B is none the wiser', async () => {
    await goto(b, `${base}/jar?tab=fill`);
    const field = b.getByLabel(`A kind line for ${pair.a.name}`);
    for (const line of ['You were so patient with the plumber.', 'Your terrible dancing is my favourite show.']) {
      await field.fill(line);
      await button(b, 'Drop it in').click();
      await expect(b.getByTestId('my-lines')).toContainText(line, slow);
    }
    await shot('jar-fill', { only: 'b' });
    await goto(a, `${base}/jar`);
    await shot('jar', { only: 'a' });
    const before = await b.getByTestId('my-lines').textContent();
    for (let i = 0; i < 3; i++) {
      await button(a, 'I could use a kind word').click();
      await expect(a.getByTestId('kind-word')).toBeVisible(slow);
      if (i === 0) {
        await shot('kind-word', { settle: 900 });
        await button(a, 'Keep it close').click();
        await expect(button(a, 'Kept close')).toBeVisible();
      }
      await button(a, 'Done').click();
    }
    await expect(a.getByText("That's three for today.", { exact: false })).toBeVisible(slow);
    expect(await b.getByTestId('my-lines').textContent()).toBe(before);
    await button(a, 'Open the Kept drawer').click();
    await expect(a.getByTestId('kept-list').getByRole('listitem')).toHaveCount(3, slow);
    await shot('kept', { only: 'a' });
  });

  await step('a wrapped thing travels with the goods kit and opens from the pocket', async () => {
    await goto(a, base);
    await goto(b, base);
    await button(a, 'Slip something in').click();
    await a.getByRole('dialog').getByRole('button', { name: /^A thing/ }).click();
    await a.getByRole('dialog').getByRole('button', { name: /Reed Mat/ }).first().click(slow);
    await a.getByRole('dialog').getByRole('button', { name: 'Send it off' }).click();
    await expect(a.getByRole('dialog').getByText(/^Tucked into/)).toBeVisible(slow);
    await a.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    await expect(tray(b)).toHaveCount(1, slow);
    await tray(b).click();
    await b.getByRole('dialog').getByRole('button', { name: 'Untie it' }).last().click();
    await expect(b.getByRole('dialog').getByText('Reed Mat')).toBeVisible(slow);
    await b.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    await expect(tray(b)).toHaveCount(0, slow);
  });

  await step('what the tray showed has left the inbox; thanks and the cashed coupon have reached A', async () => {
    await goto(b, '/inbox');
    await goto(a, '/inbox');
    await expect(a.getByText('is cashing in a coupon', { exact: false }).first()).toBeVisible(slow);
    await expect(a.getByText('a paw squeeze for the note', { exact: false }).first()).toBeVisible();
    await expect(b.getByRole('heading').first()).toBeVisible(slow);
    await expect(b.getByText("Something's in your pocket")).toHaveCount(0);
    await shot('inboxes');
  });

  await step('the home card calls too, and opens Pockets', async () => {
    await goto(a, '/');
    await goto(b, base);
    const card = a.locator('[data-card="widget:pet-pockets"], [data-widget="pet-pockets"]');
    await expect(card.getByText('Call across the water')).toHaveCount(1, slow);
    // Home folds most cards away on a couple's first day, ours too. It is mounted; unfold it to look at it and use it.
    await card.evaluate((el) => { el.hidden = false; });
    await card.scrollIntoViewIfNeeded(slow);
    await expect(card.getByText('Call across the water')).toBeVisible(slow);
    await shot('widget', { only: 'a' });
    await card.getByRole('group', { name: 'Quick calls' }).getByRole('button').first().click();
    await said(b, ": soup's ready"); // A's latest call comes first
    await card.getByRole('button', { name: 'Call across the water' }).click();
    await expect(a).toHaveURL(new RegExp(`${base}$`));
    await expect(call(a, 'hum')).toBeVisible(slow);
  });

  await step('a phone without a signal still calls; it arrives later', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
    await a.context().setOffline(true);
    await forget(a);
    await call(a, 'hum').click();
    await said(a, 'Sent across the water.');
    await a.context().setOffline(false);
    await said(b, 'all good', { timeout: 60_000 });
  });

  await step('a seventh call in a minute waits for a breath', async () => {
    const resting = async () => (await caption(a).textContent()) === 'Catching breath.';
    const free = async () => (await call(a, 'hah').getAttribute('aria-disabled')) === 'false';
    for (let i = 0; i < 7; i++) {
      await expect.poll(async () => (await resting()) || (await free()), slow).toBe(true);
      if (await resting()) break;
      await call(a, 'hah').click();
    }
    await expect(caption(a)).toHaveText('Catching breath.', slow);
    await expect(call(a, 'hah')).toHaveAttribute('aria-disabled', 'true');
  });

  await step('every screen fits a narrow phone, in the dark too', async () => {
    const screens = [['/slip?kind=note', 'slip-note'], ['/slip?kind=coupon', 'slip-coupon'], ['/kept?tab=coupons', 'kept'],
      ['/jar?tab=fill', 'jar-fill'], ['/meanings', 'meanings'], ['', 'home'], ['/settings', 'settings']];
    for (const page of [a, b]) await page.setViewportSize({ width: 360, height: 740 });
    for (const [path, name] of screens) {
      await Promise.all([[a, 'light'], [b, 'dark']].map(async ([page, theme]) => {
        await goto(page, `${base}${path}`);
        await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
        const wide = await page.evaluate(() => [document.scrollingElement, ...document.querySelectorAll('main, [class*="oh-screen"]')]
          .filter((el) => el && el.scrollWidth > el.clientWidth + 1 && !/hidden|clip/.test(getComputedStyle(el).overflowX)).map((el) => el.className || el.tagName));
        expect(wide, `${name} (${theme}) scrolls sideways`).toEqual([]);
      }));
      await shot(`narrow-${name}`);
    }
  });

  await step('quiet water keeps calls until B asks for them', async () => {
    await b.getByRole('radio', { name: 'Until I say' }).click();
    await goto(b, base);
    await goto(a, base);
    await expect(call(a, 'purr')).toHaveAttribute('aria-disabled', 'false', { timeout: 70_000 });
    await call(a, 'purr').click();
    await said(a, 'Sent across the water.');
    await expect(button(b, 'Calls are waiting. Play them')).toBeVisible(slow);
    expect(await b.evaluate(() => window.__said.join(' '))).not.toContain('cosy');
    await button(b, 'Calls are waiting. Play them').click();
    await said(b, 'cosy');
    await expect(button(b, 'Calls are waiting. Play them')).toHaveCount(0);
  });
}
