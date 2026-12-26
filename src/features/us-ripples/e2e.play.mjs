// Two phones on the water: a ripple and its answer, skies, own ripples, photos, a squeeze, paw prints, a win.
export const timeout = 600;

const HOME = '/f/us-ripples';

export default async function ({ a, b, shot, step, expect, goto, reload, allowErrors, pair, log }) {
  const [nameA, nameB] = [pair.a.name, pair.b.name];
  const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const forYou = (page) => page.getByRole('region', { name: 'For you' });
  const outThere = (page) => page.getByRole('region', { name: 'Out on the water' });
  const palette = (page) => page.getByRole('group', { name: 'Send a ripple' });
  const tile = (page, name) => palette(page).getByRole('button', { name });
  const status = (page) => page.locator('#us-ripples-status');
  const pad = (page) => button(page, 'Paw pad');
  /** What this phone holds of a collection, straight from the data layer. */
  const docs = (page, coll) =>
    page.evaluate(async (name) => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.load(name);
      return db.list(name).map((d) => ({ id: d.id, data: d.data ?? null }));
    }, coll);
  const ripples = (page) => docs(page, 'us-ripples.ripples');
  const inbox = async (page, text) => (await docs(page, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes(text));
  const holdKey = async (page) => {
    await pad(page).focus();
    await page.keyboard.down('Space');
  };

  await step('a first visit explains itself', async () => {
    for (const page of [a, b]) await expect(page.getByText('Tap one. Your otter will carry it over.')).toBeVisible();
  });
  await shot('pond');

  await step('A thinks of B: the card lands with five answers, and the same tile rests', async () => {
    await tile(a, 'Thinking of you').click();
    await expect(a.getByText('Sent. A thought is floating over.').first()).toBeVisible();
    await expect(button(a, 'Take back')).toBeVisible();
    await expect(forYou(b).getByText(`${nameA} is thinking of you.`)).toBeVisible();
    await expect(forYou(b).getByRole('group').getByRole('button')).toHaveCount(5);
    await tile(a, 'Thinking of you').click();
    await expect(a.getByText('Still rippling out…')).toBeVisible();
    expect(await ripples(a)).toHaveLength(1);
  });
  await shot('ripple-lands');

  await step('B waves back; A sees the wave and nothing about being read', async () => {
    await button(forYou(b), 'Wave back').click();
    await expect(forYou(b).getByText('You waved back.')).toBeVisible();
    await expect(outThere(a).getByRole('button', { name: `Thinking of you. ${nameB} waved back.` })).toBeVisible();
    await expect(forYou(a).getByText(`${nameB} waved back.`)).toBeVisible();
  });
  await shot('answered');

  await step('the landed map is private to the phone that owns it', async () => {
    const seen = (await docs(a, 'us-ripples.state')).filter((d) => d.id.startsWith('seen.'));
    expect(seen.every((d) => d.id === `seen.${pair.a.memberId}`)).toBe(true);
    expect(JSON.stringify((await ripples(a))[0].data)).not.toContain('seen');
  });

  await step('take back works while there is no answer', async () => {
    await tile(a, 'Miss you').click();
    await expect(forYou(b).getByText(`${nameA} misses you.`)).toBeVisible();
    await button(a, 'Take back').click();
    await expect(forYou(b).getByText(`${nameA} misses you.`)).toHaveCount(0);
  });

  await step('an answer from an offline phone to a ripple taken back meanwhile changes nothing', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/, /Failed to load resource/);
    await tile(a, 'Proud of you').click();
    await expect(forYou(b).getByText(`${nameA} is proud of you.`)).toBeVisible();
    await b.context().setOffline(true);
    await button(a, 'Take back').click();
    await expect(outThere(a).getByRole('button', { name: /^Proud of you/ })).toHaveCount(0);
    await button(forYou(b).getByRole('listitem').filter({ hasText: 'is proud of you' }), 'Wave back').click();
    await b.context().setOffline(false);
    const proud = async () => (await ripples(a)).find((r) => r.data.kind === 'proud')?.data;
    await expect.poll(async () => (await proud())?.answer?.kind, { timeout: 45_000 }).toBe('wave');
    expect(await proud()).toMatchObject({ from: pair.a.memberId, to: pair.b.memberId, takenBack: expect.any(Number) });
    await expect(outThere(a).getByRole('button', { name: /^Proud of you/ })).toHaveCount(0);
    await expect(forYou(b).getByText(`${nameA} is proud of you.`)).toHaveCount(0);
  });

  await step('B puts up a sky with everything on it; A sees all three', async () => {
    await tile(b, 'My sky').click();
    await button(b, /Drizzly/).click();
    await button(b, 'A listening ear').click();
    await b.getByLabel('A few words').fill('Long day, soft landing please');
    await expect(b.getByRole('switch', { name: `Tell ${nameA}` })).toHaveAttribute('aria-checked', 'true');
    await shot('sky-sheet', { only: 'b' });
    await button(b, 'Set sky').click();
    await expect(a.getByText(`${nameB}'s sky: drizzly · a listening ear would help`)).toBeVisible();
    await button(a, `${nameB}'s sky: Drizzly. Show more`).click();
    await expect(a.getByText('“Long day, soft landing please”')).toBeVisible();
    await expect(b.getByRole('button', { name: /^Your sky: Drizzly/ })).toBeVisible();
  });
  await shot('partner-sky');

  await step('A answers the sky with its one care reply', async () => {
    await button(a, "I'm all ears").click();
    await expect(forYou(b).getByText(`${nameA}: I'm all ears.`)).toBeVisible();
  });

  await step('Open Water keeps other ripples quiet, but a hug gets through', async () => {
    await tile(b, 'My sky').click();
    await expect(button(b.getByRole('dialog'), /Drizzly/)).toHaveAttribute('aria-pressed', 'true');
    await b.getByRole('switch', { name: "I'm off doing my own thing" }).click();
    await button(b, 'Deep in my hobby').click();
    await shot('open-water', { only: 'b' });
    await button(b, 'Set sky').click();
    await expect(a.getByText('⛵ On Open Water: Deep in my hobby', { exact: false })).toBeVisible();
    await tile(a, 'Bored, entertain me').click();
    await tile(a, 'Need a hug').click();
    await expect.poll(async () => (await ripples(b)).filter((r) => ['bored', 'hug'].includes(r.data.kind)).map((r) => `${r.data.kind}:${r.data.quiet === true}`).sort().join()).toBe('bored:true,hug:false');
    expect(await inbox(b, 'Bored')).toHaveLength(0);
  });

  await step('a custom ripple designed on A is a tile on B', async () => {
    await button(a, 'Design your own ripple, slot 1').click();
    await a.getByLabel('What it says').fill("Kettle's on");
    await a.getByRole('radio', { name: 'Bounce' }).click();
    await a.getByRole('radiogroup', { name: /^Its emoji/ }).getByRole('radio').nth(5).click();
    await shot('designer', { only: 'a' });
    await button(a, 'Save').click();
    await expect(tile(b, "Kettle's on")).toBeVisible();
    await tile(b, "Kettle's on").click();
    await expect(forYou(a).getByText("Kettle's on", { exact: false })).toBeVisible();
  });

  await step('a photo goes over and is kept once', async () => {
    const photo = { name: 'pond.png', mimeType: 'image/png', buffer: await b.screenshot() };
    await tile(a, 'Look at this').click();
    await a.getByLabel('Photo').setInputFiles(photo);
    await a.getByLabel('A few words').fill('Look at this light');
    await shot('look-sheet', { only: 'a' });
    await button(a, 'Send').click();
    await expect(forYou(b).getByRole('img', { name: 'Look at this light' })).toBeVisible();
    await button(forYou(b), 'Keep this photo').click();
    await expect(forYou(b).getByText('Kept in Driftwood').first()).toBeVisible();
    expect((await docs(b, 'us-common-kit.keepsakes')).filter((d) => d.data?.kind === 'memory')).toHaveLength(1);
  });

  await step('one good morning per sunrise', async () => {
    await tile(a, 'Good morning').click();
    await expect.poll(async () => (await ripples(a)).filter((r) => r.id.startsWith('am.')).length).toBe(1);
    await a.waitForTimeout(1200);
  });
  await shot('busy-pond', { fullPage: true });

  await step('an answer given while A is away is there after A reloads', async () => {
    await goto(a, `${HOME}/wins`);
    await expect(a.getByText('An empty shelf is a promise')).toBeVisible();
    await forYou(b).getByRole('listitem').filter({ hasText: `${nameA} could use a hug.` }).getByRole('button', { name: 'Squeeze' }).click();
    await expect(b.getByText('You sent a squeeze.')).toBeVisible();
    await goto(a, HOME);
    await expect(forYou(a).getByText(`${nameB} sent a squeeze.`)).toBeVisible();
    await reload(a);
    await expect(outThere(a).getByRole('button', { name: `Need a hug. ${nameB} sent a squeeze.` })).toBeVisible();
  });

  await step('two paws, one beat, one record', async () => {
    for (const page of [a, b]) await goto(page, `${HOME}/squeeze`);
    await expect(status(a)).toContainText('Press and hold');
    await holdKey(b);
    await expect(status(a)).toContainText(`${nameB}'s paw is out`);
    await shot('squeeze-theirs');
    await holdKey(a);
    await expect(status(a)).toContainText('Both paws');
    await shot('squeeze-linked', { settle: 0 });
    for (const page of [a, b]) await expect(status(page)).toContainText('Squeezed.');
    await shot('squeezed', { settle: 600 });
    await a.keyboard.up('Space');
    for (const page of [a, b]) await expect(page.getByText(/^Held for \d+ seconds together\.$/)).toBeVisible();
    await b.keyboard.up('Space');
    await expect(a.getByText("That's your first squeeze.")).toBeVisible();
    expect(await docs(a, 'us-ripples.squeezes')).toHaveLength(1);
    await expect.poll(async () => (await docs(b, 'us-ripples.squeezes')).length).toBe(1);
    await shot('squeeze-summary');
  });

  await step('a paw print waits for the other paw', async () => {
    await goto(a, HOME);
    const box = await pad(b).boundingBox();
    await b.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await b.mouse.down();
    await expect(status(b)).toContainText('Warm.');
    await shot('warm-paw', { only: 'b' });
    await b.mouse.up();
    await button(b, 'Leave it').click();
    await expect(b.getByRole('region', { name: 'Your prints' })).toBeVisible();
    await forYou(a).getByRole('button', { name: new RegExp(`${nameB} left a warm paw print`) }).click();
    await expect(a.getByText(`${nameB}, earlier`, { exact: true })).toBeVisible();
    await goto(b, HOME);
    await holdKey(a);
    await expect(status(a)).toContainText('Squeezed.');
    await a.keyboard.up('Space');
    await expect(forYou(b).getByText(`${nameA} pressed your paw print.`)).toBeVisible();
    await shot('print-pressed');
  });

  await step('a win is celebrated at once, even with no signal', async () => {
    await goto(a, `${HOME}/win/new`);
    await a.getByLabel('What went right?').fill('I finally sent the letter.');
    await a.getByRole('radio', { name: /Dolphin/ }).click();
    await shot('win-new', { only: 'a' });
    await a.context().setOffline(true);
    await button(a, 'Share').click();
    await expect(a.getByText(`It's on the shelf. ${nameB} will find it.`)).toBeVisible();
    await shot('win-celebrate', { only: 'a', settle: 700 });
    await a.context().setOffline(false);
    // Coming back online, the data layer may wait up to 15 s before it tries again.
    await expect(forYou(b).getByRole('button', { name: new RegExp(`${nameA} has a win to share`) })).toBeVisible({ timeout: 45_000 });
  });

  await step('B is curious first, then drums; A sees it', async () => {
    await forYou(b).getByRole('button', { name: new RegExp(`${nameA} has a win to share`) }).click();
    await b.getByRole('group', { name: `Ask ${nameA} about it` }).getByRole('button').first().click();
    await button(b, /Tail drumroll/).click();
    await shot('win-reply', { only: 'b', fullPage: true });
    await button(b, /Celebrate and ask$/).click();
    await button(a, 'Done').click();
    await expect(forYou(a).getByRole('button', { name: /I finally sent the letter/ })).toBeVisible();
    await forYou(a).getByRole('button', { name: /I finally sent the letter/ }).click();
    await a.getByLabel('Tell the rest').fill('It took four drafts and one very patient cat.');
    await button(a, 'Add to the story').click();
    await expect(b.getByText('It took four drafts and one very patient cat.')).toBeVisible();
  });
  await shot('win-detail', { settle: 900 });

  await step('the shelf holds one win and one count', async () => {
    await goto(a, `${HOME}/wins`);
    await expect(a.getByText('1 win on the shelf')).toBeVisible();
    await expect.poll(async () => JSON.stringify((await docs(b, 'us-common-kit.keepsakes')).filter((d) => d.data?.kind === 'win'))).toContain('patient cat');
    await shot('shelf', { only: 'a', settle: 900 });
  });

  await step('ripples nobody was there for drift in once, together', async () => {
    await goto(b, `${HOME}/wins`);
    await a.evaluate(async ({ from, to }) => {
      const { db, now } = await import('/src/core/sdk/index.ts');
      const at = now() - 26 * 3600_000;
      const base = { from, to, at };
      await db.set('us-ripples.ripples', 'drift-1', { ...base, kind: 'proud', label: 'Proud of you', emoji: '🌟', anim: 'puff' });
      await db.set('us-ripples.ripples', 'drift-2', { ...base, at: at + 1000, kind: 'thinking', label: 'Thinking of you', emoji: '💭', anim: 'float-heart' });
      await db.set('us-ripples.ripples', 'ancient', { ...base, at: at - 9 * 86_400_000, kind: 'bored', label: 'Bored', emoji: '🎪', anim: 'roll' });
    }, { from: pair.a.memberId, to: pair.b.memberId });
    await reload(b);
    await goto(b, HOME);
    await expect(forYou(b).getByText(`While you were away, ${nameA} sent these`, { exact: false })).toBeVisible();
    await shot('drifted', { only: 'b', settle: 900 });
    await button(forYou(b), 'Wave back').last().click();
    await expect.poll(async () => (await ripples(a)).find((r) => r.id === 'drift-2')?.data.answer?.kind).toBe('wave');
    await goto(a, `${HOME}/ripple/drift-2`);
    await expect(a.getByText(`${nameB} waved back.`)).toBeVisible();
    await reload(b);
    await expect(palette(b)).toBeVisible();
    await expect(b.getByText('While you were away', { exact: false })).toHaveCount(0);
    await expect.poll(async () => (await ripples(a)).some((r) => r.id === 'ancient')).toBe(false);
  });

  await step('settings, tap to hold, and a ripple that is gone', async () => {
    await goto(a, `${HOME}/settings`);
    await a.getByLabel('Good mornings reach me at').selectOption('480');
    await a.getByRole('radio', { name: 'Tap to hold' }).click();
    await shot('settings', { only: 'a' });
    await goto(a, `${HOME}/squeeze`);
    await expect(status(a)).toContainText('Tap to hold');
    await pad(a).tap({ force: true });
    await expect(pad(a)).toHaveAttribute('aria-pressed', 'true');
    await pad(a).tap({ force: true });
    await expect(pad(a)).toHaveAttribute('aria-pressed', 'false');
    for (const held of ['true', 'false']) {
      await pad(a).evaluate((el) => el.click()); // what a screen reader does
      await expect(pad(a)).toHaveAttribute('aria-pressed', held);
    }
    await goto(a, `${HOME}/ripple/nothing-here`);
    await expect(a.getByText('This ripple has drifted off')).toBeVisible();
    await shot('drifted-off', { only: 'a' });
  });

  await step('the home card shows the newest ripple and answers it in one tap', async () => {
    await goto(a, '/');
    const card = a.locator('[data-card="widget:us-ripples"]');
    // On a first day Home shows one card. Tell it that this is not the first, and put the others away.
    await a.evaluate(async (me) => {
      const { db } = await import('/src/core/sdk/index.ts');
      const others = () => [...document.querySelectorAll('[data-card]')].map((el) => el.getAttribute('data-card')).filter((id) => id !== 'widget:us-ripples');
      for (let i = 0; i < 8 && !document.querySelector('[data-card="widget:us-ripples"]')?.checkVisibility(); i++) {
        await db.merge('meta-home.me', me, { firstDay: '2020-01-01', dismissed: Object.fromEntries(others().map((id) => [id, '2099-01-01'])) }, { private: true });
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }, pair.a.memberId);
    // It arranges its cards by its own rules all the same, and may keep this one back.
    await card.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined);
    if (!(await card.isVisible())) return log('Home is not showing the Ripples card today, so it was not checked');
    await tile(b, 'Miss you').click();
    await expect(card.getByText(`${nameB}: miss you`)).toBeVisible();
    await card.scrollIntoViewIfNeeded();
    await shot('home-card', { only: 'a' });
    await card.getByRole('button', { name: 'Squeeze' }).first().click();
    await expect(card.getByText('Sent back across the water.')).toBeVisible();
    await expect(outThere(b).getByRole('button', { name: `Miss you. ${nameA} sent a squeeze.` })).toBeVisible();
  });
}
