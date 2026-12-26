// The Yarn on two phones: a first page, a scene one of them played alone, a Splice, two toasts and a dead zone.
// The "read it again" door leads to /f/rpg-story, and an evening to /f/rpg-campfire.
export const timeout = 600;
const BOOK = '/f/rpg-chronicle';

export default async function ({ a, b, goto, step, shot, expect, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebSocket/);
  const long = { timeout: 45_000 };
  const both = [a, b];
  const button = (page, name) => page.getByRole('button', { name });
  const tab = (page, name) => page.getByRole('tab', { name, exact: true });
  const sofar = (page) => page.getByTestId('sofar');
  const words = async (page) => (await page.getByTestId('tale').innerText()).replace(/\s+/g, ' ');
  const bench = async (page, name) => {
    await button(page, name).click();
    await expect(page.getByTestId('note')).toHaveText(/: done$/, long);
  };
  /** Nothing on screen can be scrolled sideways, but for the bars made for it, and nothing I can tap is off the edge. */
  const fits = async (page) => {
    const wide = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((el) => {
      const box = el.getBoundingClientRect();
      return el.matches('button, a, input') && box.width > 0 && box.right > innerWidth + 1 && !el.closest('[role=tablist], .chron-table');
    }).map((el) => `${el.tagName}.${el.getAttribute('class') ?? ''}`).concat(document.documentElement.scrollWidth > innerWidth + 1 ? ['page'] : []));
    expect(wide).toEqual([]);
  };

  await step('without a Tender the book points to the map', async () => {
    await goto(b, `${BOOK}/c`); // both phones start on the front page, which counts as read after six seconds
    await goto(a, BOOK);
    await expect(button(a, 'Make a Tender')).toBeVisible(long);
    await shot('no-tender');
  });

  await step('one Tender alone: a blank page, then a book with Fray in it', async () => {
    await goto(a, `${BOOK}/dev`);
    await expect(button(a, 'Make my Tender')).toBeEnabled(long);
    await bench(a, 'Make my Tender');
    await expect(a.getByTestId('facts')).toContainText('Tender: Moss', long);
    await goto(a, `${BOOK}/settled`);
    await expect(a.getByText('The cabinet is ready')).toBeVisible(long);
    await goto(a, `${BOOK}/dev`);
    await bench(a, 'Write the fixture book');
    await goto(a, `${BOOK}/splices`);
    await expect(a.getByTestId('splice-two')).toBeVisible(long);
    await shot('alone-splices');
    await goto(a, `${BOOK}/c/fx0/s/fx-r11`);
    await expect(a.getByText('The other end of the rope: Fray, leaning').or(a.getByText(/: Fray, leaning/))).toBeVisible(long);
    await shot('alone-scene');
  });

  await step('both open the seeded book, B leaves early', async () => {
    await expect(b.getByTestId('chapters')).toBeVisible(long); // B has no Tender yet and may read along
    await goto(b, `${BOOK}/dev`);
    await expect(button(b, 'Make my Tender')).toBeEnabled(long);
    await bench(b, 'Make my Tender');
    await expect(b.getByTestId('facts')).toContainText('With: Moss', long);
    await bench(b, 'Write the fixture book');
    await goto(b, `${BOOK}/c`);
    await tab(b, 'So Far').click();
    await expect(sofar(b)).toHaveAttribute('data-state', 'first', long);
    await b.waitForTimeout(1000);
    await tab(b, 'Chapters').click();
    await expect(b.getByTestId('chapters')).toBeVisible();
    await goto(a, BOOK);
    await expect(sofar(a)).toHaveAttribute('data-state', 'first', long);
    await expect(a.getByTestId('tale')).toBeVisible(long);
    await fits(a);
    await shot('first-page');
  });

  await step('A turns the page, which is nobody else\'s business', async () => {
    await button(a, 'Turn the page').click();
    await expect(a.getByTestId('chapter')).toBeVisible(long);
    await shot('chapter-and-chapters');
    await goto(a, BOOK);
    await expect(sofar(a)).toHaveAttribute('data-state', 'quiet', long);
    await expect(a.getByRole('heading', { name: 'The last page you turned' })).toBeVisible();
    await tab(b, 'So Far').click();
    await expect(sofar(b)).toHaveAttribute('data-state', 'first', long);
    const bookmarks = (page) => page.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.load('rpg-chronicle.seen');
      return db.list('rpg-chronicle.seen').map((d) => d.id);
    });
    const [mine] = await bookmarks(a);
    expect(mine).toBeTruthy();
    expect(await bookmarks(b)).not.toContain(mine);
  });

  await step('six seconds of reading are enough', async () => {
    await b.waitForTimeout(7500);
    await reload(b);
    await expect(sofar(b)).toHaveAttribute('data-state', 'quiet', long);
    await tab(b, 'Settled').click();
  });

  let splice = '';
  await step('A plays a scene and a Splice, for real', async () => {
    const before = await words(a);
    splice = await a.evaluate(async () => {
      const { db, now } = await import('/src/core/sdk/index.ts');
      const { rpg } = await import('/src/kits/rpg-save/index.ts');
      const page = db.get('rpg-story.pages.fx0', 'fx-r9').data;
      const [mine, other] = page.cast.map((h) => h.id);
      const labels = { high: 'Take the high rope', low: 'Take the low rope' };
      await db.set('rpg-story.pages.fx0', 'fx-r20', {
        ...page, runId: 'fx-r20', at: now(), doneAt: now(), took: [mine],
        marks: [{ beat: 'ways', visit: 0, at: now(), k: 'cross', picks: { [mine]: 'high', [other]: 'low' }, labels, plays: 'low', how: 'sway' }],
      });
      const say = (kind, by, data) => rpg.say({ kind, by, chapterId: 'fx0', data });
      await say('run.scene', mine, { defId: 'fx0-vote', runId: 'fx-r20', fray: 0, result: 'done', pick: labels.low, how: 'sway', other: labels.high });
      await rpg.discover('splice', 'whipcord-breakwater', 'both');
      await say('splice.first', 'both', { name: 'whipcord-breakwater', runId: 'fx-r21' });
      for (let i = 0; i < 40; i++) {
        const entry = db.list('rpg-save.yarn').find((d) => d.data.kind === 'splice.first');
        if (entry) return entry.id;
        await new Promise((r) => setTimeout(r, 100));
      }
      return '';
    });
    expect(splice).not.toBe('');
    await expect(button(a, 'Dabble has added something')).toBeVisible(long);
    expect(await words(a)).toBe(before);
    await tab(b, 'So Far').click();
    await expect(sofar(b)).toHaveAttribute('data-state', 'new', long);
    await expect(b.getByTestId('cards')).toContainText('Take the low rope. The other idea was: Take the high rope.', long);
    await shot('new-ink');
    await button(a, 'Dabble has added something').click();
    await expect(sofar(a)).toHaveAttribute('data-state', 'new');
  });

  await step('the scene page says the same on both phones', async () => {
    await b.getByTestId('cards').getByRole('button', { name: /A choice/ }).click();
    for (const text of ['Moss', 'Pip', 'Take the high rope', 'Take the low rope']) await expect(b.getByTestId('picks').getByText(text, { exact: true })).toBeVisible(long);
    await expect(b.getByText('The Sway settled it: Take the low rope.')).toBeVisible();
    await expect(button(b, 'Read it')).toBeVisible();
    await goto(a, `${BOOK}/c/fx0/s/fx-r20`);
    await expect(button(a, 'Read it again')).toBeVisible(long);
    for (const id of ['line', 'picks']) await expect.poll(() => a.getByTestId(id).innerText()).toBe(await b.getByTestId(id).innerText());
    await shot('scene');
    await button(b, 'Read it').click();
    await expect(b).toHaveURL(/rpg-story\/r\/fx-r20\/again/);
    await expect(b.getByText(/Two ropes cross the channel/)).toBeVisible(long);
    await b.goBack();
    await expect(b.getByTestId('picks')).toBeVisible(long);
  });

  await step('B turns the page and finds it again', async () => {
    await goto(b, BOOK);
    await expect(sofar(b)).toHaveAttribute('data-state', 'new', long);
    const read = await words(b);
    await button(b, 'Turn the page').click();
    await expect(b.getByTestId('chapter')).toBeVisible(long);
    await goto(b, BOOK);
    await reload(b);
    await expect(b.getByRole('heading', { name: 'The last page you turned' })).toBeVisible(long);
    await expect.poll(() => words(b)).toBe(read);
    await goto(a, BOOK);
    await expect(sofar(a)).toBeVisible(long);
  });

  await step('a link to the Splice lands on its page', async () => {
    const link = await b.evaluate(async (id) => (await import('/src/kits/rpg-save/index.ts')).rpgLinks.yarn(id), splice);
    await goto(b, link);
    await expect(b).toHaveURL(/splices\/whipcord-breakwater$/, long);
    await expect(b.getByTestId('splice-sheet').getByText('Pip opens, Moss finishes')).toBeVisible(long);
    await shot('splice-sheet');
    await b.goBack();
    await expect(b.getByTestId('splice-sheet')).toHaveCount(0);
    await goto(a, `${BOOK}/splices`);
    for (const page of both) {
      await expect(page.getByTestId('splice-whipcord-breakwater')).toHaveAttribute('data-found', 'true', long);
      await expect(page.getByTestId('splice-breakwater-whipcord')).toHaveAttribute('data-found', 'false');
    }
    await shot('splices');
    await goto(b, `${BOOK}/e/nobody-wrote-this`);
    await expect(b.getByText('That page is still on its way.')).toBeVisible(long);
    await expect(b).toHaveURL(/rpg-chronicle\/c$/);
  });

  await step('a link to a row, and back from a scene to the same row', async () => {
    await goto(a, `${BOOK}/e/fx-e06`);
    await expect(a).toHaveURL(/c\/fx0\/e\/fx-e06$/, long);
    await expect(a.locator('[data-row="fx-e06"]')).toBeInViewport(long);
    await a.locator('[data-row="fx-e06"]').getByRole('button').click();
    await expect(a.getByTestId('ledger')).toContainText('Settled in 2 rounds');
    await shot('row');
    for (const page of both) await goto(page, `${BOOK}/c/fx0`);
    for (const page of both) await expect(page.locator('[data-row]').first()).toBeVisible(long);
    const told = (page) => page.locator('[data-row]').allInnerTexts();
    await expect.poll(async () => (await told(a)).join('|')).toBe((await told(b)).join('|'));
    await button(b, /First outing/).click();
    const row = b.locator('[data-row="fx-e08"]');
    await row.getByRole('button').click();
    await expect(b.getByTestId('scene')).toBeVisible(long);
    await b.goBack();
    await expect(row).toBeInViewport(long);
    await expect(row.getByRole('button')).toBeFocused();
    await b.getByRole('radio', { name: 'Choices' }).click();
    await expect(b.getByTestId('chapter').getByText('The Toll Goose').first()).toBeHidden();
  });

  await step('toasts appear when both are in, and not a moment sooner', async () => {
    for (const page of both) {
      await goto(page, `${BOOK}/c/fx0/s/fx-r11`);
      await expect(page.getByTestId('party')).toBeVisible(long);
      await expect(button(page, 'Join the party')).toBeVisible();
    }
    const toast = (page, text) => page.evaluate(async (t) => {
      const { db, now } = await import('/src/core/sdk/index.ts');
      const { id } = db.get('rpg-story.pages.fx0', 'fx-r11').data.cast[t.seat];
      await db.merge('rpg-story.festivals', 'fx0', { toasts: { [id]: { text: t.text, at: now() } } });
    }, text);
    await toast(b, { seat: 1, text: 'To the far end of every rope' });
    await expect(button(b, 'Join the party')).toHaveCount(0, long);
    await a.waitForTimeout(1500);
    for (const page of both) await expect(page.getByTestId('toast')).toHaveCount(0);
    await toast(a, { seat: 0, text: '' });
    for (const page of both) {
      await expect(page.getByTestId('toast')).toHaveCount(2, long);
      await expect(page.getByText('Moss raised a cup')).toBeVisible();
      await expect(page.getByText('To the far end of every rope')).toBeVisible();
    }
    await shot('party');
  });

  await step('the hearth adds pictures and margins', async () => {
    await goto(a, `${BOOK}/dev`);
    await bench(a, 'Settle a stranger');
    await bench(a, 'Hearth level 5');
    await goto(a, `${BOOK}/c/fx0/s/fx-r9`);
    await expect(a.getByTestId('plate')).toBeVisible(long);
    await goto(b, `${BOOK}/settled`);
    await expect(b.getByTestId('unlabeled')).toBeVisible(long);
    await shot('plate-and-cabinet');
    await b.locator('[data-slot="ravels-1"]').click();
    await expect(b.getByTestId('specimen')).toBeVisible();
    await shot('specimen');
    await b.goBack();
    await expect(b.getByTestId('specimen')).toHaveCount(0);
  });

  await step('360 px, light and dark, and B without a signal', async () => {
    for (const page of both) await page.setViewportSize({ width: 360, height: 780 });
    await a.emulateMedia({ colorScheme: 'light' });
    await b.emulateMedia({ colorScheme: 'dark' });
    for (const page of both) await goto(page, BOOK);
    for (const page of both) await expect(sofar(page)).toBeVisible(long);
    await b.context().setOffline(true);
    await shot('narrow-so-far');
    for (const [name, seen] of [['Chapters', 'chapters'], ['Splices', 'grid'], ['Settled', 'cabinet'], ['So Far', 'sofar']]) {
      for (const page of both) {
        await tab(page, name).click();
        await expect(page.getByTestId(seen)).toBeVisible(long);
        await fits(page);
      }
      await a.waitForTimeout(500);
      if (name !== 'So Far') await shot(`narrow-${seen}`);
      if (name === 'Splices') {
        for (const page of both) await page.getByTestId('grid').scrollIntoViewIfNeeded();
        await shot('narrow-grid');
      }
      if (name === 'Chapters') {
        for (const page of both) {
          await page.getByTestId('chapters').getByRole('button').first().click();
          await expect(page.getByTestId('chapter')).toBeVisible(long);
          await fits(page);
        }
        await a.waitForTimeout(500);
        await shot('narrow-chapter');
        for (const page of both) {
          await button(page, /Second outing/).click();
          await page.locator('[data-row]', { hasText: 'High Rope, Low Rope' }).first().getByRole('button').click();
          await expect(page.getByTestId('scene')).toBeVisible(long);
          await fits(page);
        }
        await a.waitForTimeout(600);
        await shot('narrow-scene');
        for (const page of both) { await page.goBack(); await expect(page.getByTestId('chapter')).toBeVisible(); await page.goBack(); }
      }
    }
    await b.context().setOffline(false);
  });
}
