// The limits and the quiet corners: a phone that writes without a signal, a pocket fuller than its tray, a day's
// paper used up, a pile of unheard calls, and a gift that goes straight from the pocket to the Holt (pet-holt).
//   node scripts/play.mjs pet-pockets --file src/features/pet-pockets/edges.play.mjs
export const timeout = 700;

export default async function ({ a, b, shot, step, expect, allowErrors, goto }) {
  const slow = { timeout: 30_000 };
  const base = '/f/pet-pockets';
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const call = (page, id) => page.locator(`[data-call="${id}"]`);
  const tray = (page) => page.getByTestId('tray').getByRole('button');
  const chooser = async (page, what) => {
    await button(page, 'Slip something in').click();
    await page.getByRole('dialog').getByRole('button', { name: new RegExp(`^A ${what}`) }).click();
  };
  const note = async (page, text) => {
    await chooser(page, 'note');
    await page.getByLabel('Your note').fill(text);
    await button(page, 'Tuck it in').click();
    await expect(call(page, 'coo')).toBeVisible(slow);
  };
  const unwrap = async (page) => {
    await tray(page).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Untie it' }).last().click();
  };

  await step('without a signal A draws a kind word and leaves a note; it sets off later', async () => {
    await expect(call(a, 'coo')).toBeVisible(slow);
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
    await a.context().setOffline(true);
    await a.getByRole('button', { name: /^Comfort jar/ }).click();
    await button(a, 'I could use a kind word').click();
    await expect(a.getByTestId('kind-word')).toContainText('who found the right words in the kelp', slow);
    await button(a, 'Done').click();
    await button(a, 'Back').click();
    await expect(call(a, 'coo')).toBeVisible(slow);
    await chooser(a, 'note');
    await a.getByLabel('Your note').fill('From out at sea');
    await button(a, 'Tuck it in').click();
    await expect(a.getByText("It will set off when you're back in signal.", { exact: false }).first()).toBeVisible(slow);
    await shot('offline-note', { only: 'a', settle: 0 });
    await a.context().setOffline(false);
    await expect(tray(b)).toHaveCount(1, { timeout: 60_000 });
  });

  await step('the tray shows three of four things, and the day has room for three papers', async () => {
    await note(a, 'Second paper');
    await note(a, 'Third paper');
    await button(a, 'Slip something in').click();
    await expect(a.getByRole('dialog').getByText(/Three papers today already/)).toBeVisible(slow);
    await shot('paper-used-up', { only: 'a' });
    await a.getByRole('dialog').getByRole('button', { name: /^A thing/ }).click();
    await a.getByRole('dialog').getByRole('button', { name: /Reed Mat/ }).first().click(slow);
    await a.getByRole('dialog').getByRole('button', { name: 'Send it off' }).click();
    await expect(a.getByRole('dialog').getByText(/^Tucked into/)).toBeVisible(slow);
    await a.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    await goto(a, `${base}/slip?kind=note`);
    await a.getByLabel('Your note').fill('A fourth');
    await expect(button(a, 'Tuck it in')).toBeDisabled();

    await expect(tray(b)).toHaveCount(3, slow);
    const keys = () => tray(b).evaluateAll((all) => all.map((el) => el.dataset.key));
    expect((await keys()).every((k) => k.startsWith('p.')), 'the gift came last and waits its turn').toBe(true);
    await shot('full-tray', { only: 'b' });
    await unwrap(b);
    await expect(b.getByTestId('paper')).toHaveText('From out at sea', slow);
    await button(b, 'Done').click();
    await expect.poll(async () => (await keys()).filter((k) => k.startsWith('g.')).length, slow).toBe(1);
    await expect(tray(b)).toHaveCount(3);
  });

  await step('a mat goes from the pocket to the Holt, ready to be put down', async () => {
    await b.locator('[data-key^="g."]').click();
    await b.getByRole('dialog').getByRole('button', { name: 'Untie it' }).last().click();
    await expect(b.getByRole('dialog').getByText('Reed Mat')).toBeVisible(slow);
    await shot('gift-open', { only: 'b', settle: 600 });
    await b.getByRole('dialog').getByRole('button', { name: 'Find it a spot' }).click();
    await expect(b).toHaveURL(/\/f\/pet-holt\/room\/mine/, slow);
    await expect(b.getByText('Reed Mat is in your paws', { exact: false })).toBeVisible(slow);
    await shot('holt', { only: 'b', settle: 1200 });
  });

  await step('of six unheard calls the newest five play, in order, and only once', async () => {
    await b.addInitScript(() => {
      window.__heard = [];
      const note = () => {
        for (const el of document.querySelectorAll('[data-testid="caption"]')) if (!window.__heard.includes(el.textContent)) window.__heard.push(el.textContent);
      };
      const watch = () => new MutationObserver(note).observe(document.body, { childList: true, subtree: true, characterData: true });
      if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
    });
    await goto(b, '/');
    await goto(a, base);
    for (const id of ['chirp', 'chuckle', 'coo', 'whistle', 'twitter', 'hum']) {
      await expect(call(a, id)).toHaveAttribute('aria-disabled', 'false', slow);
      await call(a, id).click();
    }
    await a.waitForTimeout(3000);
    await goto(b, base);
    const heard = () => b.evaluate(() => window.__heard.map((line) => line.split(': ').slice(1).join(': ')));
    await expect.poll(heard, { timeout: 60_000 }).toEqual(['ha', 'thinking of you', 'over here', 'ooh', 'all good']);
    await b.waitForTimeout(4000); // the cursor is written, the notice cleared
    await goto(b, base);
    await expect(call(b, 'coo')).toBeVisible(slow);
    await b.waitForTimeout(6000);
    expect(await heard()).toEqual([]);
    await goto(b, '/inbox');
    await expect(b.getByRole('heading').first()).toBeVisible(slow);
    await expect(b.getByText('called across the water', { exact: false })).toHaveCount(0);
  });

  await step('quiet water reads in full on both phone widths', async () => {
    const cut = (page) => page.getByRole('radiogroup', { name: 'Quiet water' }).locator('[role="radio"] > span')
      .evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent));
    await b.setViewportSize({ width: 360, height: 740 });
    for (const page of [a, b]) {
      await goto(page, `${base}/settings`);
      await page.getByRole('radio', { name: 'Until tomorrow' }).click();
      await expect(page.getByText(/^Quiet until/)).toBeVisible(slow);
      expect(await cut(page)).toEqual([]);
    }
    await shot('settings');
  });
}
