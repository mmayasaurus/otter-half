// The whole of Launch Day in the real app against the real Worker: two phones that belong to nobody set out,
// one launches a Raft and packs a basket, the other joins with the code, and the first week begins.
export const route = '/';
export const timeout = 600;

const sdk = (page, fn, arg) => page.evaluate(`import('/src/core/sdk/index.ts').then((m) => (${fn.toString()})(m, ${JSON.stringify(arg ?? null)}))`);
const docs = (page, name) => sdk(page, async ({ db }, coll) => (await db.fetch(coll)).map((d) => ({ id: d.id, data: d.data, private: d.private, locked: d.locked })), `meta-onboarding.${name}`);
const tap = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' }).click();
const HERS = 'The bakery downstairs, before anyone is up.';
const MINE = 'Rain on a warm pavement.';
const choose = (page, name) => page.getByText(name, { exact: true }).click(); // the radio itself is visually hidden
const path = (page) => new URL(page.url()).pathname;

const otters = async (page) => (await sdk(page, async ({ db }) => (await db.fetch('pet-otter-kit.otters')).map((d) => d.data)))
  .map((o) => `${o.name} in ${o.look.coat}`).sort();

async function comeAboard(expect, page, { name, otter, coat }) {
  await expect(page.getByText('Wren saved you a spot on The Kelp Knot')).toBeVisible();
  await tap(page, "That's my person");
  await page.getByLabel('What should we call you?').fill(name);
  await expect(page.getByRole('radio', { name: "Wren's colour" })).toBeDisabled(); // nobody ends up with the same one
  await page.getByRole('radio', { name: 'Tangerine' }).click();
  await tap(page, 'Next');
  await page.getByLabel('Name', { exact: true }).fill(otter);
  await choose(page, coat);
  await tap(page, 'Climb aboard');
}

async function carryOn(page) {
  await page.getByRole('button', { name: 'Carry on in the browser' }).click();
  await page.getByRole('button', { name: 'Carry on', exact: true }).click();
}

// Turns a desktop test browser into an Android one, and that one into the installed app, by a flag of its own.
const pretend = () => {
  const as = localStorage.getItem('e2e.as');
  if (!as) return;
  const ua = 'Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
  Object.defineProperty(navigator, 'userAgent', { get: () => ua });
  Object.defineProperty(navigator, 'platform', { get: () => 'Linux armv8l' });
  if (as !== 'app') return;
  const real = window.matchMedia.bind(window);
  window.matchMedia = (q) => (q.includes('display-mode: standalone') ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : real(q));
};
const become = (page, as) => page.evaluate((v) => (v ? localStorage.setItem('e2e.as', v) : localStorage.removeItem('e2e.as')), as);

export default async function ({ a, b, shot, step, expect, goto, reload, allowErrors }) {
  allowErrors(/\b(400|401|404|410)\b/); // a wrong code is refused; a phone that signs out asks once more
  allowErrors(/api\/ws\?.*HTTP Authentication failed/); // the same 401, when the phone set ashore tries its socket first
  allowErrors(/ERR_CONNECTION_RESET|ERR_INTERNET_DISCONNECTED/); // answers lost and phones at sea, on purpose
  let code = '';
  const at = (page, want) => expect.poll(() => path(page), { timeout: 30_000 }).toBe(want);

  await step('both phones sign out and are shown how to install', async () => {
    for (const page of [a, b]) {
      await sdk(page, ({ session }) => session.signOut());
      await at(page, '/install');
    }
    await expect(a.getByRole('heading', { name: 'Bring Otter Half home' })).toBeVisible();
    await shot('install');
  });

  await step('one of them starts a Raft', async () => {
    await carryOn(a);
    await at(a, '/welcome');
    await tap(a, 'Start a Raft');
    await a.getByLabel('What should we call you?').fill('Wren');
    await a.getByRole('radio', { name: 'Kelp teal' }).click();
    await tap(a, 'Next');
    await a.getByLabel('Name', { exact: true }).fill('Pickle');
    await choose(a, 'Storm');
    await reload(a); // closing the app half way loses nothing
    await expect(a.getByRole('radio', { name: 'Storm' })).toBeChecked();
    await expect(a.getByLabel('Name', { exact: true })).toHaveValue('Pickle');
    await shot('otter');
    await tap(a, 'Next');
    await a.getByLabel('Raft name').fill('The Kelp Knot');
    await tap(a, 'Launch');
    await at(a, '/welcome/invite');
    const board = a.locator('[data-code]');
    await expect(board).toBeVisible();
    code = await board.getAttribute('data-code');
    expect(code).toMatch(/^[A-Z2-9]{8}$/);
    expect(await sdk(a, ({ session }) => session.get().space.name)).toBe('The Kelp Knot');
    expect((await docs(a, 'journey')).find((d) => d.id === 'raft').data).toMatchObject({ launched: true });
    await expect.poll(() => otters(a)).toEqual(['Pickle in storm']);
    await reload(a);
    await expect(a.locator('[data-code]')).toHaveAttribute('data-code', code);
    await shot('invite');
  });

  await step('a note, a gift and a first answer go into the basket', async () => {
    await a.getByRole('button', { name: /Pack a welcome basket/ }).click();
    await a.getByLabel('Your note').fill('The spare key is under the blue pot.');
    const part = (kind) => a.locator(`[data-basket="${kind}"]`);
    await part('note').getByRole('button', { name: 'Tuck it in' }).click();
    await part('gift').getByRole('radio').first().click();
    await part('gift').getByRole('button', { name: 'Tuck it in' }).click();
    await part('answer').getByRole('button').first().click(); // the first of three questions
    await part('answer').getByRole('textbox').fill(HERS);
    await part('answer').getByRole('button', { name: 'Tuck it in' }).click();
    await expect(a.getByText('3 of 3 tucked in').first()).toBeVisible();
    await expect.poll(async () => (await docs(a, 'basket')).filter((d) => !d.id.endsWith('.draft')).length).toBe(2);
    await shot('packed');
  });

  await step('on Android the code is waiting in the installed app, without copying it', async () => {
    await b.addInitScript(pretend);
    await become(b, 'tab');
    await goto(b, `/join?c=${code}`);
    await at(b, '/install');
    await expect(b.getByText("It'll be waiting in the app when you open it.")).toBeVisible();
    await shot('android', { only: 'b' });
    await become(b, 'app');
    await goto(b, '/');
    await at(b, '/join');
    await expect(b.getByText('Wren saved you a spot on The Kelp Knot')).toBeVisible();
    await become(b, null);
    await b.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.includes('pendingCode')) localStorage.removeItem(k); });
  });

  await step('the other one follows the link; a wrong code is refused kindly', async () => {
    await goto(b, '/join?c=22222222');
    await at(b, '/install');
    await carryOn(b);
    await at(b, '/join');
    await expect(b.getByText(/A fresh one from your person takes two taps/)).toBeVisible();
    await shot('wrong-code');
  });

  await step('the wrong person boards, and is set ashore again; everything of mine is packed anew', async () => {
    await goto(b, `/join?c=${code}`);
    await expect(b.getByText('Wren saved you a spot on The Kelp Knot')).toBeVisible();
    await shot('whose-raft');
    await comeAboard(expect, b, { name: 'Moss', otter: 'Bean', coat: 'Ember' });
    await at(b, '/welcome/aboard');
    await expect(a.getByText('Is this your person?')).toBeVisible({ timeout: 30_000 });
    await shot('is-this-your-person');
    const mine = (await docs(b, 'firstq')).find((d) => d.id !== undefined);
    expect(mine).toMatchObject({ locked: true, data: null }); // the server keeps Wren's answer to itself
    await tap(a, "That's not my person");
    await expect(a.getByText('Remove Moss from the Raft?')).toBeVisible();
    await shot('not-my-person');
    const hold = await a.getByRole('button', { name: /Set out again/ }).boundingBox();
    await a.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2);
    await a.mouse.down();
    await a.waitForTimeout(1900);
    await a.mouse.up();
    await at(a, '/welcome/invite');
    await expect(a.locator('[data-code]')).not.toHaveAttribute('data-code', code);
    code = await a.locator('[data-code]').getAttribute('data-code');
    await expect(a.getByText('3 of 3 tucked in').first()).toBeVisible();
    expect(await sdk(a, ({ session }) => session.get().space.name)).toBe('The Kelp Knot');
    await expect.poll(() => otters(a)).toEqual(['Pickle in storm']);
    await at(b, '/welcome/adrift');
    await shot('back-ashore');
  });

  await step('with the new code my person takes the seat, though the answer gets lost, and is confirmed', async () => {
    await tap(b, 'Enter a code');
    await goto(b, `/join?c=${code}`);
    await b.route('**/api/spaces/join', async (route) => {
      await route.fetch(); // the server gives the seat away…
      await route.abort('connectionreset'); // …and the phone never hears of it
    });
    await comeAboard(expect, b, { name: 'Juno', otter: 'Clementine', coat: 'Sand' });
    await at(b, '/join');
    await expect(b.getByText(/No signal just now/)).toBeVisible();
    await shot('answer-lost', { only: 'b' });
    await b.unroute('**/api/spaces/join');
    await tap(b, 'Try again');
    await at(b, '/welcome/aboard');
    expect(await sdk(b, ({ session }) => session.get().space.members.map((m) => m.name))).toEqual(['Wren', 'Juno']);
    await expect(a.getByText('Is this your person?')).toBeVisible({ timeout: 30_000 });
    await tap(a, "Yes, that's Juno");
    await expect(a.getByText('Tied together')).toBeVisible();
    await shot('tied-together');
    await expect.poll(async () => (await docs(b, 'journey')).find((d) => d.id === 'confirm')?.data.by).toBeTruthy();
  });

  await step('the basket opens, but not the sealed answer', async () => {
    await expect(b.getByText('Welcome aboard The Kelp Knot.')).toBeVisible({ timeout: 30_000 });
    await tap(b, 'Next');
    await b.locator('[data-basket-closed]').click();
    await expect(b.getByText('The spare key is under the blue pot.')).toBeVisible();
    await expect(b.getByText(HERS)).toHaveCount(0); // sealed until Juno has answered
    await shot('basket-open');
    const found = () => sdk(b, async ({ db }) => (await db.fetch('pet-goods-kit.owned')).map((d) => d.data).filter((o) => o.via === 'welcome').map((o) => o.itemId));
    await expect.poll(found, { timeout: 20_000 }).toEqual(['keep-driftwood-heart']); // the first of the six, now in the Cove
    await tap(b, 'Next');
  });

  await step('both answers open, a paw is held, and day one is done', async () => {
    await b.getByRole('textbox').fill(MINE);
    await tap(b, 'Tuck it in');
    await expect(b.getByText(HERS)).toBeVisible();
    await shot('both-answers');
    await tap(b, 'Next');
    const pad = b.getByRole('button', { name: /^Paw Hold/ });
    const box = await pad.boundingBox();
    await b.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await b.mouse.down();
    await b.waitForTimeout(2400);
    await b.mouse.up();
    await expect(b.getByText(/Your print's glowing/)).toBeVisible();
    await shot('paw');
    await tap(b, 'Next');
    await expect(b.getByText("That's day one")).toBeVisible();
    await tap(b, 'Go to our Raft');
    await at(b, '/');
    await goto(a, '/welcome/first-question');
    await expect(a.getByText(MINE)).toBeVisible();
  });

  await step('a crate opened on both phones is one shared thing, and stays open', async () => {
    const opened = async (page) => (await docs(page, 'crates')).map((d) => d.id).sort();
    await goto(a, '/welcome/crates?open=plans');
    await expect(a.getByText('Open on both phones and a Pearl rolls out.')).toBeVisible();
    await goto(b, '/welcome/crates');
    await expect(b.locator('[data-crate="plans"]')).toHaveAttribute('aria-label', /has had a look|Wren/);
    await b.locator('[data-crate="plans"]').click();
    await expect(b.getByText('Both of you have looked in here.')).toBeVisible();
    await shot('crate');
    const before = await opened(b);
    expect(before).toHaveLength(2);
    await reload(b);
    expect(await opened(b)).toEqual(before);
  });

  await step('the same crate opened by both at sea still counts, once', async () => {
    for (const page of [a, b]) await goto(page, '/welcome/crates');
    for (const page of [a, b]) await page.context().setOffline(true);
    for (const page of [a, b]) await page.locator('[data-crate="heroes"]').click();
    await a.waitForTimeout(800);
    for (const page of [a, b]) await page.context().setOffline(false);
    await expect.poll(async () => (await docs(a, 'journey')).find((d) => d.id === 'raft').data.bothOpened, { timeout: 40_000 }).toEqual({ plans: true, heroes: true });
    const told = () => sdk(a, async ({ db }) => (await db.fetch('meta-notify.moments')).filter((d) => d.data?.kind === 'crate.opened').flatMap((d) => Object.keys(d.data.sources)).map((key) => key.match(/^crate[:_](\w+)/)?.[1] ?? key).sort()); // meta-notify makes the names safe as field names
    await expect.poll(told, { timeout: 20_000 }).toEqual(['heroes', 'plans']);
  });

  await step('Raft key day: six words, a light check, a charm', async () => {
    await goto(b, '/welcome/raft-key');
    await tap(b, 'Show my key');
    const phase = (name) => b.locator(`[data-key-phase="${name}"]`);
    const cells = phase('words').locator('ol > li > span:last-child');
    await expect(cells).toHaveCount(6);
    const words = await cells.allTextContents();
    await shot('raft-key', { only: 'b' });
    await tap(b, "It's written down");
    for (let blanks = 2; blanks > 0; blanks--) {
      const label = await phase('check').getByRole('group').getAttribute('aria-label');
      await phase('check').getByRole('button', { name: words[Number(label.replace(/\D/g, '')) - 1], exact: true }).click();
    }
    await expect(phase('saved')).toBeVisible();
    await shot('key-saved', { only: 'b' });
    await expect.poll(async () => (await docs(b, 'planks')).filter((d) => d.data.raftKey && d.data.charm).length).toBe(1);
    expect(await sdk(b, ({ session }) => session.get().recoveryKey)).toBe(true);
  });

  await step('home shows the crates and the planks on both phones', async () => {
    for (const page of [a, b]) {
      await goto(page, '/');
      await expect(page.locator('[data-crates]')).toBeVisible({ timeout: 30_000 });
    }
    await expect.poll(async () => (await docs(a, 'planks')).length).toBe(2);
    for (const page of [a, b]) { // the first ring of Bond has just closed; that sheet belongs to meta-economy
      const lovely = page.getByRole('button', { name: 'Lovely' });
      await lovely.waitFor({ timeout: 5000 }).then(() => lovely.click(), () => {});
      await expect(lovely).toHaveCount(0);
      await page.locator('[data-crates]').scrollIntoViewIfNeeded();
    }
    await shot('home');
    await goto(a, '/welcome/invite');
    await expect(a.getByText("You're both aboard")).toBeVisible();
  });
}
