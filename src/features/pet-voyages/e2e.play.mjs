// Two phones, one boat: launch, hop aboard, the same clock, the unpacking, two sealed replies, the postcard, the log.
export const timeout = 720;

const FAST = 'pet-voyages.fast';
const root = '/f/pet-voyages';

export default async function ({ a, b, shot, step, expect, reload, goto, allowErrors, pair }) {
  const phones = [a, b];
  const both = (run) => Promise.all(phones.map(run));
  const id = (page, name) => page.getByTestId(name);
  const tap = (page, name) => page.getByRole('button', { name }).first().click();
  const warmth = (page) => id(page, 'warmth-line').getByText(/^Warmth \d+$/);
  // what the inbox of this phone holds from this module, and what the shared feed says about it
  const holds = (page, what, list) => expect.poll(() => page.evaluate((k) => window.__voyages?.[k], what), { timeout: 30_000 }).toEqual(list);

  await step('both warm up; a Fluff may only paddle to the edge of the Cove', async () => {
    await both(async (page) => {
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [FAST, '60']); // a Paddle takes 90 seconds: enough for B to catch it on a slow machine
      await reload(page);
      await expect(id(page, 'place-cove-edge')).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText('10 more Warmth and the boat floats')).toBeVisible();
    });
    await expect(a.locator('[data-testid^="place-"]')).toHaveCount(1);
    await expect(id(a, 'further-out').getByRole('listitem')).not.toHaveCount(0);
    await id(a, 'place-cove-edge').getByRole('button').click();
    await expect(id(a, 'why-not')).toHaveText('10 more Warmth and the boat floats');
    await expect(a.getByRole('button', { name: /^Send .* off/ })).toBeDisabled();
    await goto(a, root);
    await both(async (page) => {
      await tap(page, 'Dev: warm up');
      await expect(warmth(page)).toHaveText('Warmth 30', { timeout: 90_000 });
    });
  });
  await shot('lookout');

  let voyageUrl = '';
  await step('A packs something and sets off; it costs exactly ten', async () => {
    await id(a, 'place-cove-edge').getByRole('button').click();
    await expect(a.getByText(/Drift opens when .* is a Paddler/)).toBeVisible();
    await a.getByRole('radio', { name: /Reed Whistle/ }).click();
    await shot('plan');
    await tap(a, /^Send .* off · 10 Warmth$/);
    await expect(id(a, 'send-off')).toBeVisible();
    await expect(id(a, 'away')).toBeVisible({ timeout: 15_000 });
    voyageUrl = new URL(a.url()).pathname;
    await expect(id(a, 'countdown')).toHaveText(/[01]:\d\d/);
    await expect(id(a, 'back-around')).toHaveText(/^Back around /);
    await expect(a.getByText(/In my satchel: .*Reed Whistle/)).toBeVisible();
  });

  await step('B sees the boat live and hops aboard with a paddle', async () => {
    await expect(b.getByText(/is out at the Cove's Edge|is out at Cove's Edge/).first()).toBeVisible({ timeout: 10_000 });
    await expect(b.getByRole('button', { name: 'Ride along' })).toBeVisible();
    await holds(b, 'notices', [expect.stringMatching(/^.+ set off for (the )?Cove's Edge$/)]);
    await tap(b, 'Hop aboard · 10 Warmth');
    await tap(b, 'Hop aboard · 10 Warmth');
    await expect(id(b, 'away')).toBeVisible({ timeout: 15_000 });
    await expect(b.getByText(/Reed Whistle/)).toHaveCount(0); // what A packed stays A's secret
    const clocks = await both((page) => id(page, 'back-around').textContent());
    expect(clocks[0]).toBe(clocks[1]);
    await holds(b, 'notices', []);
    await expect(a.getByRole('list', { name: 'Aboard' }).getByRole('listitem')).toHaveCount(2);
  });
  await shot('away');

  let story = '';
  await step('the clock turns the away screen into the homecoming, on both phones', async () => {
    await both((page) => expect(id(page, 'homecoming')).toBeVisible({ timeout: 150_000 }));
    await shot('homecoming');
    await both((page) => page.getByRole('button', { name: 'Unpack' }).click({ timeout: 30_000 }));
    await both(async (page) => {
      const more = page.getByRole('button', { name: 'And then?' });
      while (await more.isVisible()) await more.click();
      await expect(page.getByText(/^In the satchel:/)).toBeVisible();
    });
    const told = await both((page) => id(page, 'story').innerText());
    expect(told[0]).toBe(told[1]);
    story = told[0];
    expect(story).toContain('packed the reed whistle');
  });
  await shot('story');

  await step('one discovery, a steady opinion per otter, one Pearl for two paddles', async () => {
    await both((page) => tap(page, 'Next'));
    const minds = await both((page) => page.locator('[data-testid^="opinion-"]').allInnerTexts());
    expect(minds[0]).toHaveLength(2);
    expect(minds[0]).toEqual(minds[1]);
    await shot('discovery');
    await both((page) => tap(page, 'Next'));
    await both(async (page) => {
      await expect(id(page, 'loot')).toBeVisible({ timeout: 30_000 });
      await expect(id(page, 'loot')).toContainText('Two paddles. One Pearl.');
      await expect(id(page, 'loot')).toContainText('+10');
    });
  });
  await shot('loot');

  await step('A seals first; B is told that it is sealed and nothing else', async () => {
    await tap(a, 'Next');
    await id(a, 'reply-a').click();
    await a.getByRole('textbox').fill('the otter who waved back');
    await expect(id(a, 'line-preview')).toContainText('the otter who waved back');
    await shot('question', { only: 'a' });
    await tap(a, 'Seal it');
    await expect(id(a, 'sealed-mine')).toBeVisible({ timeout: 15_000 });
    await tap(b, 'Next');
    await tap(b, 'Later');
    await expect(id(b, 'question-card')).toContainText('A sealed reply is waiting next to yours.');
    await goto(b, voyageUrl);
    await expect(id(b, 'sealed-theirs')).toContainText(`${pair.a.name} sealed a reply.`);
    await holds(b, 'notices', [expect.stringMatching(/ sealed a reply from (the )?Cove's Edge$/)]);
    await holds(a, 'notices', []);
    await expect(b.getByText('the otter who waved back')).toHaveCount(0);
  });
  await shot('sealed');

  await step('a reload keeps everything, sealed or not', async () => {
    await both((page) => reload(page));
    await expect(id(a, 'sealed-mine')).toBeVisible({ timeout: 20_000 });
    await expect(id(b, 'sealed-theirs')).toBeVisible({ timeout: 20_000 });
    expect(await id(a, 'story').innerText()).toBe(story);
  });

  await step('B answers, and both replies open on both phones', async () => {
    await tap(b, 'Answer to open both');
    await id(b, 'reply-b').click();
    await tap(b, 'Seal it');
    await both(async (page) => {
      await expect(id(page, 'replies-open')).toBeVisible({ timeout: 20_000 });
      await expect(id(page, 'replies-open')).toContainText('the otter who waved back');
      await expect(id(page, 'replies-open')).toContainText('filled in the line');
      await expect(id(page, 'postcard')).toContainText('the otter who waved back');
      await expect(id(page, 'pair-line')).toBeVisible();
    });
    const lines = await both((page) => id(page, 'pair-line').textContent());
    expect(lines[0]).toBe(lines[1]);
    await both((page) => holds(page, 'notices', []));
    await both((page) => holds(page, 'posts', [expect.stringMatching(/^paddled home from (the )?Cove's Edge together$/)]));
    await both((page) => id(page, 'replies').scrollIntoViewIfNeeded());
  });
  await shot('opened');
  await both((page) => id(page, 'postcard').scrollIntoViewIfNeeded());
  await shot('postcard');

  await step('the log has one trip, and opening it again pays nothing', async () => {
    await both((page) => goto(page, `${root}/log`));
    await both(async (page) => {
      await expect(id(page, 'log-home').getByRole('button')).toHaveCount(1);
      await expect(page.getByText('1 voyage', { exact: true })).toBeVisible();
    });
    await shot('log');
    const loot = async () => { await id(a, 'log-home').getByRole('button').click(); return id(a, 'loot').innerText(); };
    const first = await loot();
    await goto(a, `${root}/log`);
    expect(await loot()).toBe(first);
  });

  await step('offline the pages still open, and nothing can be spent', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/, /Failed to fetch/);
    await goto(a, root);
    await expect(id(a, 'place-cove-edge')).toBeVisible();
    await a.context().setOffline(true);
    await expect(a.getByText('Needs a connection. The boat will keep.').first()).toBeVisible({ timeout: 40_000 });
    await id(a, 'place-cove-edge').getByRole('button').click();
    await expect(id(a, 'why-not')).toHaveText('Needs a connection. The boat will keep.');
    await a.context().setOffline(false);
    await expect(id(a, 'why-not')).toHaveCount(0, { timeout: 40_000 });
  });

  await step('a boat sent out alone can be napped in for free', async () => {
    await tap(a, /^Send .* off · 10 Warmth$/);
    await expect(id(a, 'away')).toBeVisible({ timeout: 20_000 });
    await goto(b, root);
    await expect(warmth(b)).toHaveText('Warmth 20');
    await tap(b, 'Ride along');
    await b.getByRole('dialog').getByRole('button', { name: 'Ride along' }).click();
    await expect(id(b, 'away')).toBeVisible({ timeout: 15_000 });
    await expect(a.getByText(/is asleep in the bow/).first()).toBeVisible({ timeout: 10_000 });
    await shot('rider');
    await goto(b, root);
    await expect(warmth(b)).toHaveText('Warmth 20');
  });
}
