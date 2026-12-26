// Two phones: right away, timed, open-when in private, reply, keep, take back, surprise, stash, capsules.
export const timeout = 900;

export default async function ({ a, b, shot, step, expect, open, goto, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /ERR_NETWORK/, /WebSocket connection/);
  const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
  const bay = (p, group) => p.locator(`[data-group="${group}"] button[data-note]`);
  const sentRow = (p, label) => p.locator('[data-sent-note]').filter({ hasText: label });
  /** The question on top. A question about something you lose is an alertdialog. */
  const asked = (p) => p.locator('[role="dialog"], [role="alertdialog"]').last();
  const names = {};
  for (const [k, p] of [['a', a], ['b', b]]) {
    names[k] = await p.evaluate(async () => (await import('/src/core/sdk/index.ts')).session.get().me.name);
  }
  /** Everything this phone holds in a collection, as text. */
  const held = (p, coll) => p.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return JSON.stringify(db.list(c).map((d) => ({ id: d.id, data: d.data })));
  }, coll);
  /** Wallet, feed, stats, counters and inbox, as this phone holds them. */
  const SHARED = ['core.wallet', 'core.caps', `core.activity.${new Date().toISOString().slice(0, 7)}`, 'core.stats', 'core.inbox', 'us-common-kit.marks', 'us-common-kit.profile'];
  const traces = async (p) => (await Promise.all(SHARED.map((c) => held(p, c)))).join('\n');
  const inbox = (p) => held(p, 'core.inbox');
  const write = async (p, text) => {
    await open(p, '/');
    await btn(p, 'Write a bottle').click();
    await p.getByLabel('Your letter').fill(text);
  };
  const cork = async (p) => {
    await btn(p, 'Cork it').click();
    await expect(p.getByRole('dialog', { name: 'How should it open?' })).toBeVisible();
  };
  const choose = (p, kind) => p.locator(`[data-option="${kind}"] label`).first().click();
  const seal = async (p) => {
    await btn(p, 'Seal and send').click();
    await expect(p.locator('[data-sent]')).toBeVisible({ timeout: 10_000 });
  };

  await step('a draft survives a reload and never reaches the other phone', async () => {
    await write(a, 'Meet me by the kettle at four. Bring the good biscuits.');
    await btn(a, 'Paper').click();
    await a.locator('[data-paper-choice="kelp-lines"]').click();
    await btn(a, 'Sticker').click();
    await a.getByRole('dialog', { name: 'Pick a sticker' }).locator('button:has(svg)').nth(3).click();
    await a.waitForTimeout(900);
    await reload(a);
    await expect(a.getByLabel('Your letter')).toHaveValue('Meet me by the kettle at four. Bring the good biscuits.');
    await expect(a.locator('[data-paper="kelp-lines"]')).toBeVisible();
    expect(await held(b, 'us-bottles.drafts')).toBe('[]');
    await shot('composer');
  });

  await step('right away: it glows in the bay, and nothing of the letter shows outside', async () => {
    await open(b, '/');
    await expect(b.getByText("The bay's calm")).toBeVisible();
    await shot('empty-bay');
    await cork(a);
    await choose(a, 'now');
    await a.getByLabel('Name on the tag', { exact: false }).fill('For the tea break');
    await a.waitForTimeout(300);
    await shot('cork-sheet');
    await seal(a);
    await shot('set-adrift');
    await expect(bay(b, 'ready')).toHaveCount(1, { timeout: 10_000 });
    await expect(b.getByRole('button', { name: `Bottle from ${names.a}: For the tea break. Ready to open.` })).toBeVisible();
    await expect(b.getByText('biscuits', { exact: false })).toHaveCount(0);
  });

  await step('the cork comes out, the letter wears its paper, and the row says Opened', async () => {
    await open(a, '/sent');
    await expect(sentRow(a, 'For the tea break')).toContainText('Delivered');
    await bay(b, 'ready').first().click();
    await btn(b, 'Pull the cork').click();
    await expect(b.getByText('Bring the good biscuits.', { exact: false })).toBeVisible({ timeout: 10_000 });
    await expect(b.locator('[data-paper="kelp-lines"]')).toBeVisible();
    await expect(sentRow(a, 'For the tea break')).toContainText('Opened today', { timeout: 10_000 });
    await b.waitForTimeout(600);
    await shot('opened-letter');
  });

  await step('keep, and find it in the tin by a word from inside', async () => {
    await btn(b, 'Keep').click();
    await expect(btn(b, 'Kept')).toBeVisible();
    await open(b, '/tin');
    await expect(b.getByRole('heading', { name: 'Kept' })).toBeVisible();
    await b.getByRole('searchbox', { name: 'Search your letters' }).fill('KETTLE four');
    await expect(b.locator('[data-letter-row]')).toHaveCount(1);
    await b.getByRole('searchbox', { name: 'Search your letters' }).fill('zebra');
    await expect(b.getByText('Nothing matches that.', { exact: false })).toBeVisible();
    expect(await held(a, 'us-common-kit.keepsakes')).toContain('For the tea break');
  });

  await step('reply with a bottle; each letter links to the other on both phones', async () => {
    await b.getByRole('searchbox', { name: 'Search your letters' }).fill('');
    await b.locator('[data-letter-row] button').first().click();
    await btn(b, 'Reply with a bottle').click();
    await expect(b.getByText('In reply to', { exact: false })).toBeVisible();
    await b.getByLabel('Your letter').fill('Kettle is on. I ate one biscuit already.');
    await cork(b);
    await expect(b.locator('[data-option="now"] input')).toBeChecked();
    await seal(b);
    await open(a, '/');
    await bay(a, 'ready').first().click();
    await btn(a, 'Pull the cork').click();
    await expect(a.getByText('I ate one biscuit already.', { exact: false })).toBeVisible({ timeout: 10_000 });
    await a.getByRole('button', { name: 'In reply to', exact: false }).click();
    await expect(a.getByText('Bring the good biscuits.', { exact: false })).toBeVisible();
    await expect(btn(a, 'A bottle came back')).toBeVisible();
    await open(b, '/tin');
    await b.locator('[data-letter-row] button').first().click();
    await expect(btn(b, 'You sent a bottle back')).toBeVisible();
  });

  await step('timed: under On its way, then it hops to Ready with no reload', async () => {
    await open(b, '/');
    // The composer needs five minutes of lead; the kit call underneath it does not.
    await a.evaluate(async () => {
      const { sealEnvelope } = await import('/src/kits/us-seal-kit/index.ts');
      const { now } = await import('/src/core/sdk/index.ts');
      await sealEnvelope('us-bottles.notes', {
        label: 'Pudding time', rule: { type: 'at', when: now() + 14_000 }, body: { v: 1, text: 'Now. Go. Pudding.', paper: 'napkin' }, meta: { k: 'note', rk: 'at' },
      });
    });
    await expect(bay(b, 'onTheWay')).toHaveCount(1, { timeout: 8_000 });
    await bay(b, 'onTheWay').first().click();
    const notYet = b.getByRole('dialog', { name: 'Not yet' });
    await expect(notYet).toContainText('Opens at');
    await b.waitForTimeout(400);
    await shot('not-yet');
    await btn(b, 'Okay').click();
    await expect(bay(b, 'ready')).toHaveCount(1, { timeout: 25_000 });
    await expect(bay(b, 'onTheWay')).toHaveCount(0);
  });

  let whenId = '';
  let quiet = '';
  await step('open when…, opened in private: nothing at all changes for the writer', async () => {
    await open(a, '/stash');
    await a.locator('[data-idea="b.good-cry"] button').first().click();
    await btn(a, 'Start with this').click();
    await expect(a.getByLabel('Your letter')).toHaveValue(/Let it come/);
    await a.getByLabel('Your letter').press('End');
    await cork(a);
    await expect(a.getByLabel('Open when', { exact: true })).toHaveValue('you need a good cry');
    await a.waitForTimeout(300);
    await shot('open-when-sheet');
    await seal(a);
    await open(a, '/sent');
    await expect(bay(b, 'whenever')).toHaveCount(1, { timeout: 10_000 });
    whenId = await bay(b, 'whenever').first().getAttribute('data-note');
    quiet = await traces(a);
    const before = [await sentRow(a, 'good cry').innerText(), await traces(a)];
    await bay(b, 'whenever').first().click();
    await btn(b, 'Pull the cork').click();
    await expect(b.getByText("Only you know you've opened this.")).toBeVisible({ timeout: 10_000 });
    await a.waitForTimeout(2500);
    expect([await sentRow(a, 'good cry').innerText(), await traces(a)]).toEqual(before);
  });

  await step('reacting asks first, then the writer sees both', async () => {
    await btn(b, 'React').click();
    await b.waitForTimeout(300);
    await shot('let-them-know');
    await btn(b, 'Yes, tell them').click();
    await expect(b.getByText("Only you know you've opened this.")).toHaveCount(0);
    await expect(sentRow(a, 'good cry')).toContainText('Opened', { timeout: 10_000 });
    await expect.poll(async () => (await traces(a)) !== quiet, { timeout: 10_000 }).toBe(true); // so the silence above meant something
    await btn(b, 'React').click();
    await b.getByRole('group', { name: 'Choose a reaction' }).getByRole('button').first().click();
    await open(a, `/note/${whenId}`);
    await expect(a.getByRole('button', { name: ' reaction: ' }).first()).toBeVisible({ timeout: 10_000 });
    await btn(b, 'Tuck away').click();
    await expect(b.getByRole('dialog')).toHaveCount(0);
  });

  await step('take it back: gone from their bay, whole in my drafts', async () => {
    await write(a, 'I take this one back.');
    await cork(a);
    await choose(a, 'at');
    await a.getByRole('group', { name: 'Quick picks' }).getByRole('button').last().click();
    await a.waitForTimeout(300);
    await shot('date-and-time');
    await seal(a);
    await expect(bay(b, 'onTheWay')).toHaveCount(1, { timeout: 10_000 });
    await shot('bay');
    await open(a, '/sent');
    await a.locator('[data-sent-note] button').first().click();
    await btn(a, 'Take it back').click();
    await asked(a).getByRole('button', { name: 'Take it back' }).click();
    await expect(a.locator('[data-draft]')).toContainText('I take this one back.', { timeout: 10_000 });
    await expect(bay(b, 'onTheWay')).toHaveCount(0, { timeout: 10_000 });
    await a.waitForTimeout(300);
    await shot('from-me');
  });

  await step('a surprise stays out of sight; an offline bottle sails when the signal is back', async () => {
    await write(a, 'Surprise inside.');
    await cork(a);
    await choose(a, 'at');
    await a.getByRole('switch', { name: 'Keep it a surprise', exact: false }).click();
    await seal(a);
    await b.waitForTimeout(1500);
    await expect(bay(b, 'onTheWay')).toHaveCount(0);
    await expect(b.getByText('A note in a bottle')).toHaveCount(0);
    await btn(a, 'Write another').click();
    await a.getByLabel('Your letter').fill('Written with no signal.');
    await a.waitForTimeout(800);
    await a.context().setOffline(true);
    await cork(a);
    await choose(a, 'now');
    await a.getByLabel('Name on the tag', { exact: false }).fill('From the tunnel');
    await seal(a);
    await a.context().setOffline(false);
    await expect(b.getByRole('button', { name: 'From the tunnel', exact: false })).toBeVisible({ timeout: 30_000 });
  });

  await step('remove is mine alone, and settings can put it back', async () => {
    await open(b, '/tin');
    const count = await b.locator('[data-letter-row]').count();
    await b.locator('[data-letter-row]').last().getByRole('button', { name: 'More for', exact: false }).click();
    await b.getByRole('menuitem', { name: 'Remove from my tin' }).click();
    await asked(b).getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(b.locator('[data-letter-row]')).toHaveCount(count - 1);
    await shot('letter-tin');
    await open(b, '/settings');
    await btn(b, 'Put it back').click();
    await expect(b.locator('[data-removed]')).toHaveCount(0);
    await open(b, '/tin');
    await expect(b.locator('[data-letter-row]')).toHaveCount(count);
  });

  await step('the stash: a wish lands on the other phone, the crate counts only what was written', async () => {
    await open(b, '/stash');
    await btn(b, 'Add an idea').click();
    await b.getByRole('textbox', { name: 'Open when…' }).fill('Open when the kettle breaks!');
    await b.getByRole('switch', { name: "This is one I'd love to open myself", exact: false }).click();
    await btn(b, 'Save').click();
    await open(a, '/stash');
    await expect(a.getByRole('heading', { name: `Ideas from ${names.b}` })).toBeVisible({ timeout: 10_000 });
    await expect(a.getByText('Open when the kettle breaks')).toBeVisible();
    await expect(a.locator('[data-idea^="b."]')).toHaveCount(30);
    await expect(a.locator('[data-crate]')).toHaveAttribute('data-crate', '1');
    await shot('stash');
  });

  await step('no notification carries a word of a letter or its tag', async () => {
    for (const p of [a, b]) {
      const all = await inbox(p);
      for (const word of ['biscuit', 'Pudding', 'good cry', 'tea break', 'tunnel']) expect(all).not.toContain(word);
    }
  });

  let season = '';
  await step('the Year Capsule: two halves go in', async () => {
    await open(a, '/capsules');
    await a.getByRole('button', { name: 'Today', exact: false }).click();
    await btn(a, "Start this year's capsule").click();
    await a.getByLabel('Three moments', { exact: false }).fill('The night the tent fell in.');
    await a.getByLabel('A prediction', { exact: false }).fill('We will own a boat.');
    await btn(a, 'Seal my half').click();
    await asked(a).getByRole('button', { name: 'Seal my half' }).click();
    await expect(a.getByRole('heading', { name: 'Sealed. The wax is still soft.' })).toBeVisible({ timeout: 10_000 });
    season = new URL(a.url()).pathname.split('/').pop();
    await open(b, '/capsules');
    await expect(b.getByText(`${names.a}'s half is in.`)).toBeVisible({ timeout: 10_000 });
    await shot('capsules');
    await btn(b, 'Open the pages').click();
    await b.getByLabel('Three moments', { exact: false }).fill('Soup in the harbour.');
    await btn(b, 'Seal my half').click();
    await asked(b).getByRole('button', { name: 'Seal my half' }).click();
    await expect(b.getByRole('heading', { name: 'Sealed. The wax is still soft.' })).toBeVisible({ timeout: 10_000 });
    await expect(b.getByText('the tent fell in', { exact: false })).toHaveCount(0);
    await shot('capsule-sealed');
  });

  await step('a year later: both lift the lid and read side by side', async () => {
    // The same two halves, moved to a capsule whose year is over.
    const older = `y${Number(season.slice(1)) - 1}`;
    const move = async (p, record) => p.evaluate(async ([from, to, first]) => {
      const { db, now, session } = await import('/src/core/sdk/index.ts');
      const me = session.get().me.id;
      if (first) {
        const c = db.get('us-bottles.capsules', from).data;
        const back = (d) => `${Number(d.slice(0, 4)) - 1}${d.slice(4)}`;
        await db.set('us-bottles.capsules', to, { ...c, title: `${to.slice(1)} Year Capsule`, startDay: back(c.startDay), openDay: back(c.openDay), openAt: now() - 60_000, opened: {} });
      }
      const part = db.get('us-bottles.capsuleParts', `${from}.p.${me}`).data;
      await db.set('us-bottles.capsuleParts', `${to}.p.${me}`, { ...part, pairId: to, sealedAt: now() - 90_000, terms: { ...part.terms, rule: { type: 'at', when: now() - 60_000 } } });
    }, [season, older, record]);
    await move(a, true);
    await move(b, false);
    for (const p of [a, b]) {
      await open(p, `/capsule/${older}`);
      await btn(p, 'Lift the lid').click();
      await expect(p.locator('[data-reader-page="highlights"]')).toBeVisible({ timeout: 10_000 });
      await expect(p.getByText('The night the tent fell in.')).toBeVisible();
      await expect(p.getByText('Soup in the harbour.')).toBeVisible();
    }
    await btn(a, "What you've written this year").click();
    await shot('capsule-reader');
    for (let i = 0; i < 4; i++) await btn(a, 'Next').click();
    await btn(a, 'Sort of').click();
    await expect(a.locator('[data-reader-page="prediction"]')).toBeVisible();
    await expect.poll(async () => (await held(a, 'us-common-kit.keepsakes')).split(`"id":"${older}"`).length - 1, { timeout: 10_000 }).toBe(1);
  });

  await step('a capsule of our own: drops stay hidden until its day', async () => {
    await open(a, '/capsules');
    await btn(a, 'New capsule', false).click();
    await a.getByLabel('Name', { exact: true }).fill('For the move');
    await a.getByLabel('Opens on').fill(await a.evaluate(() => new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10)));
    await btn(a, 'Start the capsule').click();
    await btn(a, 'Drop something in').click();
    await a.getByLabel('Your letter').fill('The old door key, drawn from memory.');
    await btn(a, 'Tuck it in').click();
    await expect(a.locator('[data-my-drop]')).toHaveCount(1, { timeout: 10_000 });
    const path = new URL(a.url()).pathname;
    await goto(b, path);
    await expect(b.getByText(`${names.a} has tucked something in.`)).toBeVisible({ timeout: 10_000 });
    await expect(b.getByText('door key', { exact: false })).toHaveCount(0);
    await shot('custom-capsule');
    await open(b, '/');
    await expect(b.getByText('For the move')).toHaveCount(0);
  });
}
