// The rest of Driftwood Tales on two phones: a whole tale with Barnacle offline, three tales open at once, a fence that
// takes one away without a trace, Moonpath with both lanterns lit, and the largest text on the narrowest phone.
// Run with: node scripts/play.mjs party-tales --file src/features/party-tales/more.play.mjs
export const timeout = 900;

export default async function ({ a, b, shot, step, expect, open, goto, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket/);
  const slow = { timeout: 15_000 };
  const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
  const article = (page) => page.locator('article[data-page]');
  const phase = (page) => article(page).getAttribute('data-phase');
  const route = (page) => new URL(page.url()).pathname.replace('/f/party-tales', '');
  const turn = async (page, name) => {
    const p = Number(await article(page).getAttribute('data-page'));
    await button(page, name).click();
    await expect(article(page)).toHaveAttribute('data-page', String(p + 1));
  };
  const readOn = async (page) => {
    for (let i = 0; i < 20; i++) {
      const now = await phase(page);
      if (now === 'page') await turn(page, 'Turn the page');
      else if (now === 'reveal') await expect(article(page)).toHaveAttribute('data-phase', 'after', { timeout: 10_000 });
      else if (now === 'after') await turn(page, 'Read on');
      else return now;
    }
    throw new Error('the tale does not get anywhere');
  };
  const answer = async (page, pick = 0) => {
    if (await page.locator('[data-half]').count()) {
      await page.locator('[role="radiogroup"] [role="radio"]').nth(1).click();
      await button(page, 'Pass it on').click();
    } else {
      await article(page).getByRole('radio').nth(pick).click();
      await button(page, 'Seal my vote').click();
    }
  };
  const mine = (page, coll) => page.evaluate(async (name) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(name);
    return db.list(name).length;
  }, coll);

  await step('a tale for two can wait: Barnacle asks first', async () => {
    await open(a, '/tale/tale-0003');
    await expect(button(a, 'Read together')).toBeEnabled(slow);
    await button(a, 'Read with Barnacle').click();
    await expect(a.getByRole('dialog').getByText("You two haven't read this one yet.", { exact: false })).toBeVisible();
    await shot('keep-it', { only: 'a' });
    await button(a, 'Read it now').click();
    await expect(article(a)).toHaveAttribute('data-page', '0');
  });
  await step('the whole tale can be read with Barnacle, offline', async () => {
    await a.context().setOffline(true);
    for (let i = 0; i < 9 && await readOn(a) !== 'ending'; i++) {
      await answer(a, i % 2);
      if (i === 0) await shot('barnacle-reveal', { only: 'a', settle: 2600 });
    }
    await expect(a.getByText('Found with Barnacle')).toBeVisible(slow);
    await expect(a.locator('[data-rewards]')).toBeVisible(slow);
    await a.context().setOffline(false);
  });
  await shot('barnacle-ending', { only: 'a', settle: 1200, fullPage: true });
  await step('it is on my shelf, and nowhere on the other phone', async () => {
    await button(a, 'Back to the shelf').click();
    await open(a, '/endings');
    await expect(a.getByText('No endings yet', { exact: true })).toBeVisible();
    await a.getByRole('radio', { name: 'Mine with Barnacle' }).click();
    await expect(a.locator('[data-stage="KeepsakeTile"]')).toHaveCount(1, slow);
    await a.waitForTimeout(1500);
    for (const coll of ['party-tales.solo', 'party-tales.runs', 'party-tales.places']) expect(await mine(b, coll)).toBe(0);
    await open(b, '/endings');
    await expect(b.getByText('No endings yet', { exact: true })).toBeVisible();
    await goto(b, '/');
    expect(await b.evaluate(() => document.body.innerText)).not.toMatch(/Driftwood|Barnacle/);
  });

  const begin = async (page, id) => {
    await open(page, `/tale/${id}`);
    await expect(button(page, 'Read together')).toBeEnabled(slow);
    await button(page, 'Read together').click();
    await expect(article(page)).toHaveAttribute('data-page', '0');
    return route(page);
  };
  let haunted;
  await step('three tales can be open, whoever began them, and a fourth waits', async () => {
    haunted = await begin(a, 'tale-0004');
    await begin(a, 'tale-0002');
    await begin(b, 'tale-0006');
    await open(a, '/tale/tale-0005');
    await expect(a.getByText('Three tales are open already.')).toBeVisible(slow);
    await expect(button(a, 'Read together')).toHaveCount(0);
    await shot('three-open', { only: 'a', fullPage: true });
    await open(a, '/');
    await expect(a.locator('[data-open="carry"]')).toHaveCount(3, slow);
    await shot('open-tales', { only: 'a' });
  });
  await step('a fence takes a tale off both phones, and says nothing', async () => {
    await goto(b, '/f/party-sandbar/comfort');
    await b.getByRole('button', { name: /^Topics to leave out/ }).click(slow);
    await b.getByRole('button', { name: /loss/i }).click(slow);
    for (const p of [a, b]) {
      if (p === b) await open(b, '/');
      await expect(p.locator('[data-open="carry"]')).toHaveCount(2, slow);
      await expect(p.getByText('Vacancy at Number Nine')).toHaveCount(0);
      expect(await p.evaluate(() => document.body.innerText)).not.toMatch(/fence|hidden|\b[56] tales/i);
    }
    await open(a, haunted);
    await expect(a.getByText('This tale is resting. On to another.')).toBeVisible(slow);
    expect(await a.evaluate(() => document.body.innerText)).not.toMatch(/Vacancy|ghost/i);
    await shot('resting', { only: 'a' });
  });

  await step('Moonpath: one tale on both phones, both lanterns lit, and the way back at the end', async () => {
    const path = await a.evaluate(async () => {
      const { encodeEntry } = await import('/src/kits/party-play-kit/entry-codec.ts');
      return `/go/${encodeEntry({ mode: 'read', launch: { playlistId: 'evening1', stepIndex: 0, returnTo: '/f/party-sandbar' } })}`;
    });
    await Promise.all([open(a, path), open(b, path)]);
    for (const p of [a, b]) await expect(article(p)).toHaveAttribute('data-page', '0', slow);
    expect(route(a)).toBe(route(b));
    for (const p of [a, b]) await expect(p.locator('[data-lantern="lit"]')).toBeVisible(slow);
    await shot('moonpath');
    for (let i = 0; i < 30; i++) {
      const now = await phase(a);
      if (now === 'ending') break;
      if (now === 'vote') {
        await answer(a, 0);
        await expect(article(b)).toHaveAttribute('data-phase', 'vote', slow);
        await answer(b, 0);
      }
      for (const p of [a, b]) await expect(article(p)).toHaveAttribute('data-phase', /^(page|after)$/, slow);
      const p = Number(await article(a).getAttribute('data-page'));
      for (const x of [a, b]) await button(x, await phase(x) === 'after' ? 'Read on' : 'Turn the page').click();
      for (const x of [a, b]) await expect(article(x)).toHaveAttribute('data-page', String(p + 1), slow);
    }
    for (const p of [a, b]) await expect(button(p, 'Back to Moonpath')).toBeVisible(slow);
    await expect(a.locator('[data-rewards]')).toBeVisible(slow);
    const handed = await a.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.load('party-play-kit.handoffs');
      return JSON.stringify(db.list('party-play-kit.handoffs').map((d) => d.data));
    });
    expect(handed).toContain('Found “');
    await button(a, 'Back to Moonpath').click();
    await a.waitForURL(/\/f\/party-sandbar/);
  });
  await step('the sixty-second door opens a page that is waiting', async () => {
    const path = await b.evaluate(async () => {
      const { encodeEntry } = await import('/src/kits/party-play-kit/entry-codec.ts');
      return `/go/${encodeEntry({ mode: 'scene' })}`;
    });
    await open(b, path);
    await expect(article(b)).toBeVisible(slow);
    expect(await readOn(b)).toBe('vote');
  });

  await step('the largest text on the narrowest phone still fits', async () => {
    await a.setViewportSize({ width: 360, height: 740 });
    await open(a, '/tale/tale-0001');
    await expect(button(a, 'Read with Barnacle')).toBeVisible(slow);
    await a.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const fits = async (where) => {
      const over = await a.evaluate(() => {
        const box = document.querySelector('.oh-screen__body') ?? document.documentElement;
        return Math.max(box.scrollWidth - box.clientWidth, document.documentElement.scrollWidth - window.innerWidth);
      });
      expect(over, `${where} scrolls sideways`).toBeLessThanOrEqual(1);
    };
    await fits('the tale page');
    await shot('huge-tale', { only: 'a', fullPage: true });
    await button(a, 'Read with Barnacle').click();
    if (await a.getByRole('dialog').count()) await button(a, 'Read it now').click();
    await expect(article(a)).toHaveAttribute('data-page', '0');
    await button(a, 'Book options').click();
    await a.getByRole('menuitem', { name: 'Text size' }).click();
    await a.getByRole('radio', { name: 'Large' }).click();
    await a.keyboard.press('Escape');
    await fits('a page');
    expect(await readOn(a)).toBe('vote');
    await fits('a fork');
    await shot('huge-fork', { only: 'a', fullPage: true });
    await answer(a, 0);
    await expect(article(a)).toHaveAttribute('data-phase', 'after', slow);
    await fits('a reveal');
    await shot('huge-reveal', { only: 'a', settle: 900, fullPage: true });
  });
}
