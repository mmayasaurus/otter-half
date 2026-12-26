// Squid Ink on two phones: a note under Tideline with a gift, a paw print and the writer offline; an answer under Cipher
// that is let go and read out; guessing offline with a second device; a swap; solo lines; taking a note back.
export const timeout = 600;

export default async function ({ a, b, pair, shot, step, expect, reload, open, baseUrl, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket/, /Failed to load resource/);
  const [robin, sam] = [pair.a.name, pair.b.name];
  const TEXT = 'You were right about the shelf.';
  const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
  const text = (page, words, opts) => page.getByText(words, opts);
  const idOf = (page) => page.url().match(/\/note\/([^/?#]+)/)?.[1];
  const type = async (page, letters) => {
    for (const ch of letters) {
      await page.keyboard.press(ch);
      await page.waitForTimeout(90);
    }
  };
  /** The rules open by themselves, once for each seal. */
  const closeRules = async (page) => {
    await button(page, 'Got it').tap();
    await expect(button(page, 'Got it')).toBeHidden();
  };
  const menu = async (page, item) => {
    await button(page, 'Note options').tap();
    await page.getByRole('menuitem', { name: item }).tap();
  };
  const write = async (page, words, { title, hint, swap } = {}) => {
    await page.getByLabel('Your note').fill(words);
    if (title || hint || swap) {
      const extras = button(page, /^Title/);
      if (await extras.getAttribute('aria-expanded') === 'false') await extras.tap();
    }
    if (title) await page.getByRole('textbox', { name: 'Title' }).fill(title);
    if (hint) await page.getByRole('textbox', { name: 'Hint line' }).fill(hint);
    if (swap) await page.getByRole('switch', { name: /Make it a swap/ }).tap();
  };
  const send = async (page) => {
    await button(page, 'Ink it and send').tap();
    await page.waitForURL(/\/note\/[\w-]+$/, { timeout: 15_000 });
  };
  /** Everything this phone can get hold of about notes, straight from the database. */
  const raw = (page) => page.evaluate(async () => {
    const { db } = await import('/src/core/sdk/index.ts');
    const docs = [];
    for (const name of ['mail', 'mail-secret']) {
      await db.load(`word-squid-ink.${name}`);
      docs.push(...db.list(`word-squid-ink.${name}`).map((d) => ({ name, id: d.id, data: d.data })));
    }
    return docs;
  });

  await step('a new shore is friendly and empty', async () => {
    await expect(text(a, 'No ink in the water.')).toBeVisible();
    await expect(button(a, 'Write a note')).toBeInViewport();
    await shot('lobby-empty');
  });

  await step('Robin writes: the counter, the refusals and the seals follow the words', async () => {
    await button(a, 'Write a note').tap();
    await expect(text(a, 'Write a few words and the squid shows you', { exact: false })).toBeVisible();
    await write(a, 'I miss u');
    await expect(text(a, '6 letters')).toBeVisible();
    await expect(text(a, 'Too short for the tide. Eight letters or more.')).toBeVisible();
    await expect(button(a, 'Ink it and send')).toBeDisabled();
    await write(a, 'I love you.');
    await expect(button(a, 'Ink it and send')).toBeEnabled();
    await expect(a.getByRole('radio', { name: 'Cipher' })).toBeDisabled();
    await write(a, TEXT, { title: 'The shelf' });
    await expect(text(a, '25 letters')).toBeVisible();
    await expect(a.locator('[data-forecast]')).toBeVisible();
    await a.waitForTimeout(500);
    await shot('write', { only: 'a', fullPage: true });
  });

  let first;
  await step('the draft survives a reload, and the note goes off', async () => {
    await a.waitForTimeout(900);
    await reload(a);
    await expect(a.getByLabel('Your note')).toHaveValue(TEXT);
    await send(a);
    first = idOf(a);
    await expect(text(a, 'Waiting on the sand.')).toBeVisible();
  });

  await step('Sam finds it unopened, and nothing on that phone gives it away', async () => {
    await expect(text(b, 'The shelf')).toBeVisible();
    await expect(text(b, 'Unopened')).toBeVisible();
    await shot('unopened');
    const docs = await raw(b);
    expect(docs.filter((d) => d.name === 'mail')).toHaveLength(1);
    expect(docs.filter((d) => d.name === 'mail-secret')).toHaveLength(0);
    const all = JSON.stringify(docs).toLowerCase();
    for (const word of ['you were', 'right about', '"seed"', '"key"']) expect(all).not.toContain(word);
  });

  await step('Sam guesses E, T and K, and the sea takes one row', async () => {
    await text(b, 'The shelf').tap();
    await closeRules(b);
    await type(b, 'etk');
    await expect(text(b, 'Tide 1 of 7', { exact: true })).toBeVisible();
    await expect(b.getByRole('button', { name: /^Q/ }).first()).toBeInViewport();
    await expect(text(a, `${sam} is on it.`, { exact: false })).toBeVisible();
    await expect(text(a, /tide 1/i)).toHaveCount(0);
    await shot('tideline');
  });

  await step('Robin gifts an R, which arrives wrapped', async () => {
    await button(a, /^R/, false).tap();
    await a.getByRole('textbox', { name: 'A line to go with it' }).fill('For reading, obviously.');
    await button(a, 'Send R').tap();
    await expect(text(a, '1 of 5 gifted.')).toBeVisible();
    await button(b, new RegExp(`A letter from ${robin}`), false).tap();
    await shot('gift-wrapped');
    await b.getByRole('dialog').getByRole('button', { name: /open|unwrap/i }).first().tap();
    await expect(text(b, 'It has gone to every place it belongs.')).toBeVisible();
    await shot('gift-open', { only: 'b' });
    await b.keyboard.press('Escape');
    await expect(b.getByRole('dialog')).toHaveCount(0);
    await expect(text(b, 'Tide 1 of 7', { exact: true })).toBeVisible();
  });

  await step('Sam reloads and the board is exactly as it was', async () => {
    await reload(b);
    await expect(text(b, 'Tide 1 of 7', { exact: true })).toBeVisible();
    await expect(text(b, 'Not in the note', { exact: false })).toContainText('K');
  });

  await step('Sam finishes while Robin is at sea, and reads every word', async () => {
    await a.context().setOffline(true);
    await type(b, 'youwighabslf');
    await expect(text(b, TEXT, { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(text(b, 'Developed with the tide at 1 of 7')).toBeVisible();
    await b.waitForTimeout(1500);
    await shot('solved', { only: 'b', fullPage: true });
  });

  await step('Sam keeps it, posts the title and leaves a paw print', async () => {
    await button(b, '🥹').or(b.getByRole('group', { name: 'Leave a paw print' }).getByRole('button')).first().tap();
    await b.getByRole('textbox', { name: 'A line to go with it' }).fill('I knew it.');
    await button(b, 'Leave it').tap();
    await expect(text(b, 'I knew it.')).toBeVisible();
    await button(b, 'Keep it').tap();
    await expect(button(b, 'Kept')).toBeDisabled();
    await button(b, 'Post the title').tap();
    await expect(button(b, 'Posted')).toBeDisabled();
  });

  await step('Robin comes back online to the result and the print', async () => {
    await a.context().setOffline(false);
    await expect(text(a, 'Developed with the tide at 1 of 7')).toBeVisible({ timeout: 30_000 });
    await expect(text(a, `${sam} left a paw print`)).toBeVisible();
    await expect(text(a, 'I knew it.')).toBeVisible();
    await expect(button(a, 'Kept')).toBeDisabled();
    await expect(button(a, 'Posted')).toBeDisabled();
    await shot('writer-solved');
    const feed = await a.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const month = `core.activity.${new Date().toISOString().slice(0, 7)}`;
      await db.load(month);
      return JSON.stringify(db.list(month).map((d) => d.data));
    });
    expect(feed).toContain('The shelf');
    expect(feed).not.toContain('right about');
  });

  const REPLY = 'The kettle and I have talked, and we both think you should come home a little early.';
  await step('Sam writes one back under Cipher', async () => {
    await button(b, 'Write one back').tap();
    await write(b, REPLY, { hint: 'It involves a hot drink' });
    await expect(b.getByRole('radio', { name: 'Cipher' })).toBeChecked();
    await expect(b.locator('[data-forecast]')).toBeVisible();
    await b.waitForTimeout(500);
    await shot('write-cipher', { only: 'b', fullPage: true });
    await send(b);
  });

  await step('Robin opens the cipher, places a letter, changes it and gets ideas', async () => {
    await open(a);
    await text(a, `A note from ${sam}`).tap();
    await closeRules(a);
    await expect(button(a, 'Undo')).toBeDisabled();
    await type(a, 'q');
    await expect(button(a, 'Undo')).toBeEnabled();
    await shot('cipher');
    await button(a, 'Undo').tap();
    await expect(button(a, 'Undo')).toBeDisabled();
    await button(a, 'Word ideas').tap();
    await expect(a.getByRole('dialog')).toBeVisible();
    await expect(a.getByRole('dialog').getByRole('button').nth(3)).toBeVisible({ timeout: 30_000 });
    await shot('ideas', { only: 'a' });
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0);
  });

  await step('Robin lets it go, and no words are shown', async () => {
    await menu(a, 'Let it go');
    await button(a.getByRole('dialog').or(a.getByRole('alertdialog')), 'Let it go').tap();
    await expect(text(a, 'You let this one go.')).toBeVisible();
    await expect(text(a, /kettle/i)).toHaveCount(0);
    expect(JSON.stringify(await raw(a)).toLowerCase()).not.toContain('kettle');
    await a.waitForTimeout(500);
    await shot('let-go', { only: 'a' });
    await button(a, `Ask ${sam} to read it to you`).tap();
    await expect(button(a, `${sam} knows you would like to hear it`)).toBeVisible();
  });

  await step('Sam lets Robin read it, and it is on the shelf', async () => {
    await open(b);
    await expect(text(b, `${robin} would like you to read this one.`)).toBeVisible();
    await text(b, `${robin} would like you to read this one.`).tap();
    await shot('writer-lost', { only: 'b' });
    await button(b, 'Let them read it').tap();
    await expect(text(b, `${robin} can read it now.`)).toBeVisible();
    await expect(text(a, REPLY)).toBeVisible({ timeout: 15_000 });
    await open(a, '/shelf');
    await expect(text(a, /^The kettle and I have/)).toBeVisible();
    await expect(text(a, 'The shelf')).toBeVisible();
    await shot('shelf');
    await text(a, /^The kettle and I have/).tap();
    await expect(text(a, REPLY)).toBeVisible();
  });

  await step('offline guesses reach a second device of the same person', async () => {
    await open(a, '/write?swap=1');
    await write(a, 'Meet me by the kettle at ten.', { title: 'Tonight' });
    await expect(a.getByRole('switch', { name: /Make it a swap/ })).toBeChecked();
    await send(a);
    const id = idOf(a);
    await open(b);
    await expect(text(b, 'Tonight')).toBeVisible();
    await text(b, 'Tonight').tap();
    await expect(text(b, 'Tide 0 of 7', { exact: true })).toBeVisible();
    await expect(text(a, `${sam} is on it.`, { exact: false })).toBeVisible();
    await b.context().setOffline(true);
    await type(b, 'eqt');
    await expect(text(b, 'Tide 1 of 7', { exact: true })).toBeVisible();
    await expect(text(b, 'Offline', { exact: true })).toBeVisible();
    await b.context().setOffline(false);
    await expect(text(b, 'Offline', { exact: true })).toBeHidden({ timeout: 30_000 });
    const context = await b.context().browser().newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    try {
      const second = await context.newPage();
      await second.goto(`${baseUrl}/f/word-squid-ink/note/${id}#devtoken=${pair.b.token}`);
      await expect(text(second, 'Tide 1 of 7', { exact: true })).toBeVisible({ timeout: 45_000 });
      await expect(text(second, 'Not in the note', { exact: false })).toContainText('Q');
      await expect(text(second, 'Tonight').first()).toBeVisible();
    } finally {
      await context.close();
    }
  });

  await step('the swap stays folded until both notes are done', async () => {
    await type(b, 'mbyhklan');
    await expect(text(b, 'Meet me by the kettle at ten.')).toBeVisible({ timeout: 10_000 });
    await button(b, 'Write one back').tap();
    await expect(b.getByRole('heading', { name: `One back for ${robin}` })).toBeVisible();
    await expect(b.getByRole('radio', { name: 'Cipher' })).toBeDisabled();
    await write(b, 'Only if you bring the good biscuits.');
    await b.waitForTimeout(400);
    await shot('write-back', { only: 'b' });
    await send(b);
    await expect(text(a, 'The numbers unfold once both notes are done.', { exact: false })).toBeVisible();
    await expect(text(a, /1 of 7/)).toHaveCount(0);
    await open(a);
    await text(a, `A note from ${sam}`).first().tap();
    await closeRules(a);
    await type(a, 'xonlyifubrgthedcs');
    await expect(text(a, 'Only if you bring the good biscuits.')).toBeVisible({ timeout: 10_000 });
    await button(a, 'See the swap').tap();
    await expect(text(a, /Dead level|by .* Rematch/).first()).toBeVisible();
    await expect(button(b, 'See the swap')).toBeVisible({ timeout: 15_000 });
    await button(b, 'See the swap').tap();
    await b.waitForTimeout(800);
    await shot('swap');
  });

  await step('an unopened note can be taken back, words and all', async () => {
    await open(a, '/write');
    await write(a, 'This one is a mistake, probably.', { title: 'Oops' });
    await send(a);
    await menu(a, 'Take it back');
    await button(a.getByRole('dialog').or(a.getByRole('alertdialog')), 'Take it back').tap();
    await a.waitForURL(/\/write$/);
    await expect(a.getByLabel('Your note')).toHaveValue('This one is a mistake, probably.');
    await expect(a.getByRole('textbox', { name: 'Title' })).toHaveValue('Oops');
    await open(b);
    await expect(text(b, 'Oops')).toHaveCount(0);
  });

  await step('solo lines: a cipher line and a tide line, saved as they go', async () => {
    await open(b, '/solo');
    await expect(text(b, '0 of 50').first()).toBeVisible();
    await shot('solo', { only: 'b' });
    await button(b, 'Next line').tap();
    await type(b, 'ea');
    await button(b, 'Help').tap();
    await expect(button(b, 'Ask the otter for a letter')).toBeEnabled();
    await shot('help', { only: 'b' });
    await button(b, 'Ask the otter for a letter').tap();
    await b.waitForTimeout(400);
    const board = await b.getByRole('group', { name: 'The note' }).or(b.getByLabel('The note', { exact: true })).first().innerText();
    await reload(b);
    await expect.poll(() => b.getByRole('group', { name: 'The note' }).or(b.getByLabel('The note', { exact: true })).first().innerText()).toBe(board);
    await type(b, 'oinstrhldcumfpgwybvkxjqz');
    await expect(button(b, 'Play it again')).toBeVisible({ timeout: 10_000 });
    await b.waitForTimeout(1200);
    await shot('solo-end', { only: 'b', fullPage: true });
    await open(b, '/solo/cipher/d01');
    await closeRules(b);
    await type(b, 'e');
    await shot('solo-cipher', { only: 'b' });
  });

  await step('stale links end somewhere kind', async () => {
    await open(b, '/note/nothing-here');
    await expect(text(b, 'This note drifted off.')).toBeVisible({ timeout: 15_000 });
    await open(b, '/swap/nothing-here');
    await expect(text(b, 'This swap drifted off.')).toBeVisible({ timeout: 15_000 });
    await open(b, '/solo/tide');
    await b.waitForURL(/\/solo$/);
    await open(b, `/note/${first}`);
    await expect(text(b, TEXT, { exact: true })).toBeVisible();
  });
}
