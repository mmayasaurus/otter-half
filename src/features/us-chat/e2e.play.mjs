// Two phones, one thread (spec section 10, items 1-14 and 17-20 where a browser can show them).
//   node scripts/play.mjs us-chat            --theme dark | --w 360 | --reduced-motion
export const timeout = 900;

const SDK = '/src/core/sdk/index.ts';
const KIT = '/src/kits/us-common-kit/index.ts';

export default async function ({ a, b, pair, shot, step, expect, open, goto, reload, allowErrors, log }) {
  const nameA = pair.a.name;
  const nameB = pair.b.name;
  const month = await a.evaluate(() => new Date().toISOString().slice(0, 7));
  const MESSAGES = `us-chat.messages.${month}`;
  const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
  const sheet = (p) => p.getByRole('dialog');
  const box = (p) => p.locator('textarea');
  const row = (p, text) => p.getByRole('article').filter({ hasText: text });
  const docs = (p, coll) => p.evaluate(async ([sdk, c]) => {
    const { db } = await import(sdk);
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, by: d.createdBy, pending: d.pending, data: d.data }));
  }, [SDK, coll]);
  const fits = async (p) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const say = async (p, text) => {
    await box(p).fill(text);
    await btn(p, 'Send').click();
    await expect(box(p)).toHaveValue('');
  };
  /** The keyboard path to the menu: focus the message, press Enter. */
  const menu = async (p, text) => {
    await expect(sheet(p)).toHaveCount(0);
    // by its own words: a reply that quotes it holds them too
    await p.getByRole('article', { name: `: ${text}` }).last().focus();
    await p.keyboard.press('Enter');
    await expect(sheet(p)).toBeVisible();
  };
  const choose = async (p, text, action) => {
    await menu(p, text);
    await sheet(p).getByRole('button', { name: action, exact: true }).click();
  };
  const unsend = async (p, text) => {
    await choose(p, text, 'Unsend');
    await p.getByRole('alertdialog').getByRole('button', { name: 'Unsend' }).click();
  };
  const path = (p) => p.evaluate(() => location.pathname);
  const atEnd = (p) => p.getByRole('log').evaluate((el) => Math.round(el.scrollHeight - el.scrollTop - el.clientHeight));

  await step('a new thread invites', async () => {
    await expect(a.getByRole('log')).toBeVisible();
    await expect(btn(a, 'Send a hug')).toBeVisible();
    await expect(a.getByTestId('partner-line')).toHaveText('here with you');
    await fits(a);
  });
  await shot('empty');

  await step('a message, a reply with a quote, and a jump to the original', async () => {
    await say(a, 'Morning!');
    await expect(row(b, 'Morning!')).toBeVisible();
    await choose(b, 'Morning!', 'Reply');
    await expect(b.getByRole('group', { name: `Replying to ${nameA}` })).toBeVisible();
    await say(b, 'Morning you');
    const quote = row(a, 'Morning you').getByRole('button', { name: /In reply to/ });
    await expect(quote).toContainText('Morning!');
    await quote.click();
    await expect(a.locator('.us-chat-flash')).toHaveCount(1);
  });
  await shot('reply');
  await expect(a.locator('.us-chat-flash')).toHaveCount(0);

  await step('typing shows, stops with the message, and is never stored', async () => {
    await box(b).pressSequentially('Thinking about', { delay: 40 });
    await expect(a.getByTestId('partner-line')).toHaveText('writing…');
    await expect(a.getByTestId('typing')).toBeVisible();
    await shot('typing');
    await btn(b, 'Send').click();
    await expect(row(a, 'Thinking about')).toBeVisible();
    await expect(a.getByTestId('typing')).toHaveCount(0);
    await box(b).pressSequentially('hm', { delay: 40 });
    await expect(a.getByTestId('typing')).toBeVisible();
    await b.waitForTimeout(200);
    await expect(a.getByTestId('typing')).toHaveCount(0, { timeout: 12_000 });
    await box(b).fill('');
    expect(JSON.stringify(await docs(b, MESSAGES))).not.toContain('typing');
  });

  await step('seen is quiet, untimed and mutual', async () => {
    await say(a, 'Did you find the blue mug?');
    await expect(row(a, 'blue mug').getByText('seen', { exact: true })).toBeVisible();
    await open(b, '/settings');
    await b.getByRole('switch', { name: 'Seen' }).click();
    await expect(row(a, 'blue mug').getByText('seen', { exact: true })).toHaveCount(0);
    await open(b, '/');
    await say(b, 'Behind the kettle');
    await expect(row(a, 'kettle')).toBeVisible();
    await a.waitForTimeout(1500);
    await expect(b.getByText('seen', { exact: true })).toHaveCount(0);
    // With Seen off this phone cannot tell what they have read, so taking a message back must never ring.
    await say(a, 'A slip of the paw');
    await expect(row(b, 'A slip of the paw')).toBeVisible();
    await goto(b, '/');
    await unsend(a, 'A slip of the paw');
    await a.waitForTimeout(1500);
    const waiting = (await docs(b, 'core.inbox')).filter((d) => /us-chat:new/.test(d.data.key ?? '') && d.data.to === pair.b.memberId && d.data.readAt == null);
    expect(waiting).toEqual([]);
    await open(b, '/settings');
    await b.getByRole('switch', { name: 'Seen' }).click();
    await expect(b.getByRole('switch', { name: 'Seen' })).toBeChecked();
    await open(b, '/');
    await expect(b.getByText('seen', { exact: true })).toHaveCount(1);
  });

  await step('both react at the same moment, and each takes back only their own', async () => {
    await Promise.all([menu(a, 'Morning you'), menu(b, 'Morning you')]);
    await Promise.all([sheet(a).getByRole('button', { name: 'React 😂' }).click(), sheet(b).getByRole('button', { name: 'React 🔥' }).click()]);
    for (const p of [a, b]) {
      await expect(row(p, 'Morning you').getByRole('button', { name: /^😂/ })).toBeVisible();
      await expect(row(p, 'Morning you').getByRole('button', { name: /^🔥/ })).toBeVisible();
    }
    await shot('reactions');
    await row(a, 'Morning you').getByRole('button', { name: /^😂/ }).click();
    await expect(row(b, 'Morning you').getByRole('button', { name: /^😂/ })).toHaveCount(0);
    await expect(row(b, 'Morning you').getByRole('button', { name: /^🔥/ })).toBeVisible();
    await row(a, 'kettle').getByText('Behind the kettle').dblclick();
    await expect(row(b, 'kettle').getByRole('button', { name: /^❤️/ })).toBeVisible();
  });

  await step('swipe right to reply', async () => {
    const at = await row(a, 'kettle').getByText('Behind the kettle').boundingBox();
    await a.mouse.move(at.x + 10, at.y + 8);
    await a.mouse.down();
    await a.mouse.move(at.x + 50, at.y + 10, { steps: 5 });
    await a.mouse.move(at.x + 95, at.y + 10, { steps: 5 });
    await a.mouse.up();
    await expect(a.getByRole('group', { name: `Replying to ${nameB}` })).toBeVisible();
    await btn(a, 'Cancel reply').click();
  });

  await step('one-tap otters: a hug, a cooldown, waves', async () => {
    // Three eager taps inside the page: on a slow machine the cooldown would be over between two clicks from here.
    const resting = await btn(a, 'Send a hug').evaluate(async (el) => {
      el.click();
      el.click();
      await new Promise((r) => setTimeout(r, 60));
      el.click();
      return el.getAttribute('aria-disabled');
    });
    expect(resting).toBe('true');
    await expect(b.getByRole('button', { name: 'a hug. Play it again' })).toBeVisible();
    await btn(a, 'Send a wave, 3 left today').click();
    await expect(btn(a, 'Send a wave, 2 left today')).toBeVisible();
    await expect(b.getByRole('button', { name: 'a wave. Play it again' })).toBeVisible();
    await a.waitForTimeout(1600);
    await shot('quick-taps');
    await expect(btn(a, 'Send a wave, 2 left today')).toHaveAttribute('aria-disabled', 'false', { timeout: 8000 });
    await btn(a, 'Send a wave, 2 left today').click();
    await expect(b.getByRole('button', { name: 'a wave. Play it again' })).toHaveCount(2);
    await expect(btn(a, 'Send a wave, 2 left today')).toBeVisible();
    expect((await docs(b, MESSAGES)).filter((d) => d.data.tap === 'hug').length).toBe(1);
  });

  await step('big emoji, a sticker, a link', async () => {
    await say(b, '🦦');
    await say(b, '🦦🦦🦦');
    await say(b, 'ok 🦦 https://example.com/otters.');
    const size = (text) => a.getByRole('article').getByText(text, { exact: true }).first().evaluate((el) => getComputedStyle(el).fontSize);
    await expect(a.getByText('🦦🦦🦦', { exact: true })).toBeVisible();
    expect(await size('🦦')).toBe('48px');
    expect(await size('🦦🦦🦦')).toBe('40px');
    await expect(a.getByRole('link', { name: 'https://example.com/otters' })).toHaveAttribute('href', 'https://example.com/otters');
    await btn(a, 'Stickers').click();
    await shot('sticker-sheet');
    await sheet(a).getByRole('button').nth(1).click();
    await expect.poll(async () => (await docs(b, MESSAGES)).filter((d) => d.data.kind === 'sticker').length).toBe(1);
  });

  await step('edit, then unsend, on both phones', async () => {
    await say(a, 'Dinner at sevn');
    await choose(a, 'Dinner at sevn', 'Edit');
    await expect(box(a)).toHaveValue('Dinner at sevn');
    await box(a).fill('Dinner at seven');
    await btn(a, 'Save edit').click();
    await expect(row(b, 'Dinner at seven')).toContainText('edited');
    await choose(b, 'Dinner at seven', 'Reply');
    await say(b, 'Yes please');
    await expect(row(a, 'Yes please')).toBeVisible();
    await unsend(a, 'Dinner at seven');
    // the second one: the first was taken back while Seen was off
    await expect(a.getByText('You unsent a message')).toHaveCount(2);
    await expect(b.getByText(`${nameA} unsent a message`)).toHaveCount(2);
    for (const p of [a, b]) await expect(row(p, 'Yes please').getByText('Unsent message')).toBeVisible();
    await expect.poll(async () => JSON.stringify(await docs(b, MESSAGES))).not.toContain('Dinner at');
  });

  await step('unsent while it is being answered: the menu closes and the answer holds none of it', async () => {
    await say(a, 'The surprise is a kayak');
    await expect(row(b, 'a kayak')).toBeVisible();
    await choose(b, 'The surprise is a kayak', 'Reply');
    await menu(b, 'The surprise is a kayak');
    await unsend(a, 'The surprise is a kayak');
    await expect(sheet(b)).toHaveCount(0);
    await expect(b.getByRole('group', { name: `Replying to ${nameA}` })).toContainText('Unsent message');
    await say(b, 'What was that?');
    await expect(row(a, 'What was that?').getByText('Unsent message')).toBeVisible();
    for (const p of [a, b]) expect(JSON.stringify(await docs(p, MESSAGES))).not.toContain('kayak');
  });

  await step('a quick second tap on Send does nothing', async () => {
    await box(a).fill('Only once');
    const { x, y, width, height } = await btn(a, 'Send').boundingBox();
    await a.mouse.dblclick(x + width / 2, y + height / 2);
    await a.waitForTimeout(600);
    await expect(sheet(a)).toHaveCount(0);
    await expect(row(b, 'Only once')).toHaveCount(1);
  });

  await step('words past the limit are kept, and it says how many are too many', async () => {
    // The box itself stops at the limit; a draft handed over goes below what is already there.
    await box(a).fill('long words '.repeat(400));
    expect((await box(a).inputValue()).length).toBe(4000);
    await a.evaluate(async ([kit]) => {
      const { handoff } = await import(kit);
      handoff({ to: 'us-chat', action: 'compose', draft: { text: 'and nine more' } });
    }, [KIT]);
    await expect(a.getByText(/^Too long for one message by \d+\./)).toBeVisible();
    await expect(btn(a, 'Send')).toBeDisabled();
    await box(a).fill('');
  });

  await step('text at 200% leaves room to read and write', async () => {
    const size = (v) => Promise.all([a, b].map((p) => p.evaluate((s) => {
      document.documentElement.style.fontSize = s;
    }, v)));
    await size('200%');
    await a.waitForTimeout(500);
    await shot('text-200');
    for (const p of [a, b]) {
      await fits(p);
      expect(await box(p).evaluate((el) => el.clientWidth / innerWidth)).toBeGreaterThan(0.6);
      expect(await p.getByRole('log').evaluate((el) => el.clientHeight / innerHeight)).toBeGreaterThan(0.4);
      // `fits` cannot see this: the thread cuts off what is too wide.
      expect(await p.getByRole('article').evaluateAll((all) => Math.max(...all.flatMap((row) => [...row.querySelectorAll('.rounded-card')].map((el) => el.getBoundingClientRect().right))) - innerWidth)).toBeLessThanOrEqual(0);
    }
    await size('');
  });

  await step('offline: writing goes on, and lands in order as one kind note', async () => {
    await goto(b, '/');
    await docs(a, MESSAGES); // a page that is offline cannot import the SDK for the checks below
    allowErrors(/ERR_INTERNET_DISCONNECTED|Failed to fetch|Load failed|WebSocket|net::/i);
    await a.context().setOffline(true);
    await expect(a.getByText('Offline. It all goes when you surface.')).toBeVisible({ timeout: 40_000 });
    await say(a, 'First from under water');
    await say(a, 'Second from under water');
    await expect(row(a, 'Second from under water')).toBeVisible();
    await expect(box(a)).toBeEnabled();
    expect((await docs(a, MESSAGES)).filter((d) => d.pending).length).toBe(2);
    await expect(a.getByText(/Offline\./)).toHaveCount(1);
    await shot('offline');
    await a.context().setOffline(false);
    await expect.poll(async () => (await docs(a, MESSAGES)).filter((d) => d.pending).length, { timeout: 40_000 }).toBe(0);
    const inbox = async () => (await docs(b, 'core.inbox')).filter((d) => d.data.key === `us-chat:new:${pair.b.memberId ?? d.data.to}` && d.data.to !== undefined);
    await expect.poll(async () => (await inbox()).filter((d) => /left you 2 messages/.test(d.data.title)).length).toBe(1);
    expect((await inbox()).length).toBe(1);
    await open(b, '/');
    await expect(b.getByRole('separator', { name: 'Left for you' })).toBeVisible();
    const texts = await b.getByRole('article').allInnerTexts();
    const first = texts.findIndex((x) => x.includes('First from under water'));
    const second = texts.findIndex((x) => x.includes('Second from under water'));
    expect(first).toBeGreaterThan(-1);
    expect(second).toBeGreaterThan(first);
    await shot('left-for-you');
    await expect.poll(async () => (await inbox()).filter((d) => d.data.readAt == null).length).toBe(0);
  });

  const makePhotos = async (n) => {
    const data = await a.evaluate((count) => Array.from({ length: count }, (_, i) => {
      const c = document.createElement('canvas');
      c.width = i % 2 ? 900 : 1300;
      c.height = i % 2 ? 1200 : 900;
      const g = c.getContext('2d');
      const sky = g.createLinearGradient(0, 0, 0, c.height);
      sky.addColorStop(0, `hsl(${190 + i * 34} 60% 74%)`);
      sky.addColorStop(1, `hsl(${20 + i * 50} 70% 62%)`);
      g.fillStyle = sky;
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = 'white';
      g.beginPath();
      g.arc(c.width / 2, c.height / 3, 110, 0, 7);
      g.fill();
      g.fillStyle = `hsl(${200 + i * 20} 45% 38%)`;
      g.fillRect(0, c.height * 0.7, c.width, c.height);
      return c.toDataURL('image/png').split(',')[1];
    }), n);
    return data.map((d, i) => ({ name: `view-${i}.png`, mimeType: 'image/png', buffer: Buffer.from(d, 'base64') }));
  };

  await step('four photos and a caption; the fifth waits for the next batch', async () => {
    await a.getByTestId('photo-input').setInputFiles(await makePhotos(5));
    await expect(a.getByText('Four per message. Send these, then the next batch.')).toBeVisible();
    await expect(btn(a, 'Remove photo 4')).toBeVisible();
    await box(a).fill('the view from up here');
    await shot('staged');
    await btn(a, 'Send').click();
    await expect(row(b, 'the view from up here').getByRole('img')).toHaveCount(4, { timeout: 30_000 });
    await expect(row(a, 'the view from up here').getByRole('button', { name: /of 4/ })).toHaveCount(4, { timeout: 30_000 });
    await b.waitForTimeout(600);
  });
  await shot('photo-grid');

  await step('the viewer: swipe, zoom, close', async () => {
    await row(b, 'the view from up here').getByRole('button', { name: /1 of 4/ }).click();
    const viewer = (n) => b.getByRole('dialog', { name: `Photo ${n} of 4` });
    await expect(viewer(1)).toBeVisible();
    const { width, height } = b.viewportSize();
    await b.mouse.move(width * 0.8, height / 2);
    await b.mouse.down();
    await b.mouse.move(width * 0.2, height / 2, { steps: 8 });
    await b.mouse.up();
    await expect(viewer(2)).toBeVisible();
    await expect(btn(b, 'Zoom out')).toBeDisabled();
    await btn(b, 'Zoom in').click();
    await expect(btn(b, 'Zoom out')).toBeEnabled();
    await btn(b, 'Zoom out').click();
    await expect(btn(b, 'Zoom out')).toBeDisabled();
    await b.waitForTimeout(500);
    await b.mouse.dblclick(width / 2, height / 2);
    await expect(btn(b, 'Zoom out')).toBeEnabled();
    await b.waitForTimeout(400);
    await shot('viewer-zoomed');
    await b.keyboard.press('Escape');
    await expect(b.getByRole('dialog')).toHaveCount(0);
    await expect(row(b, 'the view from up here')).toBeVisible();
    await expect(b.getByRole('button', { name: /new\. Go to the newest/ })).toHaveCount(0);
  });

  await step('photos picked offline wait, survive a reload, and go', async () => {
    const [one] = await makePhotos(1);
    await a.context().setOffline(true);
    await expect(a.getByText('Offline. It all goes when you surface.')).toBeVisible({ timeout: 40_000 });
    await a.getByTestId('photo-input').setInputFiles([one]);
    await expect(btn(a, 'Remove photo 1')).toBeVisible();
    await box(a).fill('from the ferry');
    await btn(a, 'Send').click();
    await expect(a.getByRole('article', { name: /1 photo, waiting to send/ })).toBeVisible();
    // The dev server cannot serve an offline reload, so uploads are blocked instead while the page comes back.
    await a.context().route(/\/blob/, (r) => r.abort());
    await a.context().setOffline(false);
    await reload(a);
    await expect(a.getByRole('article', { name: /1 photo, waiting to send/ })).toBeVisible();
    await shot('outbox');
    await a.context().unroute(/\/blob/);
    await expect(row(b, 'from the ferry')).toBeVisible({ timeout: 40_000 });
    await expect(a.getByRole('article', { name: /waiting to send/ })).toHaveCount(0);
    // Thumbs that could not load come by themselves.
    await expect(a.getByRole('img', { name: "This photo isn't available right now" })).toHaveCount(0, { timeout: 40_000 });
  });

  await step('Ear Mode: asked, answered, closed', async () => {
    await goto(b, '/');
    await btn(a, 'Chat menu').click();
    await a.getByRole('menuitem', { name: 'Ear Mode' }).click();
    await sheet(a).getByRole('radio', { name: /just listen/ }).click();
    await sheet(a).getByLabel('About… (optional)').fill('the meeting');
    await shot('ear-sheet');
    await sheet(a).getByRole('button', { name: 'Pin it' }).click();
    await expect(a.getByText('You asked for: just listen')).toBeVisible();
    await say(a, 'It went sideways');
    await expect.poll(async () => (await docs(b, 'core.inbox')).filter((d) => d.data.title === `${nameA} would like your ear`).length).toBe(1);
    await expect.poll(async () => (await docs(b, 'core.inbox')).filter((d) => /left you /.test(d.data.title) && d.data.body == null).length).toBe(1);
    await open(b, '/');
    await expect(b.getByText(`${nameA} would like: just listen`, { exact: false })).toBeVisible();
    await expect(b.getByText('Your job: listen. No fixing, no silver linings.')).toBeVisible();
    await expect(b.getByText(`${nameA} asked for an ear: just listen`)).toBeVisible();
    await b.waitForTimeout(500);
    await shot('ear-banner');
    await b.getByRole('group', { name: 'Ways to start, for the message box' }).getByRole('button').first().click();
    await expect(box(b)).not.toHaveValue('');
    await btn(b, 'Send').click();
    await expect.poll(async () => (await docs(a, MESSAGES)).filter((d) => d.data.inEar).length).toBe(2);
    await btn(a, 'All good').click();
    await btn(a, 'That helped').click();
    await expect(b.getByText('That helped.', { exact: true })).toBeVisible();
    await expect(a.getByText('You asked for: just listen')).toHaveCount(0);
    await expect(b.getByText(`${nameA} asked for an ear: just listen · that helped`)).toBeVisible();
  });

  await step('stars, keepsakes and For later are mine alone', async () => {
    await choose(b, 'Behind the kettle', 'Star');
    await btn(b, 'Keep in Driftwood').click();
    await shot('keep-sheet');
    await sheet(b).getByRole('button', { name: 'Keep it' }).click();
    await expect(b.getByText('Kept in Driftwood')).toBeVisible();
    await choose(b, 'Did you find the blue mug?', 'Save for later');
    expect((await docs(a, 'us-chat.marks')).length).toBe(0);
    await open(b, '/saved');
    await expect(b.getByText('Behind the kettle')).toBeVisible();
    await shot('saved');
    await b.getByRole('radio', { name: 'For later' }).or(b.getByRole('tab', { name: 'For later' })).click();
    await btn(b, 'Done: Did you find the blue mug?').click();
    await expect(b.getByText('Nothing parked')).toBeVisible();
  });

  await step('search finds words in any order and jumps to them', async () => {
    await open(b, '/search');
    await b.getByRole('textbox').or(b.getByRole('searchbox')).fill('MUG fínd');
    const hit = b.getByRole('button', { name: /blue mug/ });
    await expect(hit).toBeVisible();
    await expect(b.getByText("That's the whole thread.")).toBeVisible();
    await shot('search');
    await hit.click();
    await expect(row(b, 'blue mug')).toBeInViewport();
    await b.waitForTimeout(1200);
    await expect(row(b, 'blue mug')).toBeInViewport();
    await btn(b, 'Back').click();
    await expect.poll(() => path(b)).toBe('/f/us-chat/search');
  });

  await step('a link to a message opens cold, shows it, and the first Back leaves Chat', async () => {
    const { id } = (await docs(a, MESSAGES)).find((d) => /blue mug/.test(d.data.text ?? ''));
    await goto(b, `/f/us-chat/m/${month}/${id}`);
    await expect(row(b, 'blue mug')).toBeInViewport();
    await expect.poll(() => path(b)).toBe('/f/us-chat');
    await btn(b, 'Back').click();
    await expect.poll(() => path(b)).toBe('/');
  });

  await step('the gallery opens a photo and leads back to its message; settings are switches', async () => {
    await open(b, '/photos');
    const thumbs = b.getByRole('main').or(b.locator('section')).getByRole('button', { name: /the view from up here|from the ferry/ });
    await expect(thumbs.first()).toBeVisible();
    await b.waitForTimeout(500);
    await open(a, '/settings');
    await expect(a.getByRole('switch', { name: /Typing dots/ })).toBeVisible();
    await fits(a);
    await fits(b);
    await shot('gallery-and-settings');
    await thumbs.first().click();
    await btn(b, 'Go to message').click();
    await expect(row(b, 'from the ferry')).toBeInViewport();
    await open(a, '/');
  });

  await step('something handed over from another module is attached, sent and can be opened', async () => {
    await a.evaluate(async ([kit]) => {
      const { handoff } = await import(kit);
      handoff({ to: 'us-chat', action: 'compose', draft: { text: 'Shall we do this one?', share: { module: 'us-lists', kind: 'list', id: 'x1', title: 'Weekend list', emoji: '📝' } } });
    }, [KIT]);
    await expect(box(a)).toHaveValue('Shall we do this one?');
    await expect(btn(a, 'Remove Weekend list')).toBeVisible();
    await btn(a, 'Send').click();
    await expect(row(b, 'Shall we do this one?')).toContainText('Weekend list');
    await reload(a);
    await expect(box(a)).toHaveValue('');
  });

  await step('a draft is there after a reload', async () => {
    await box(a).fill('half a thought');
    await a.waitForTimeout(1600);
    await reload(a);
    await expect(box(a)).toHaveValue('half a thought');
    await box(a).fill('');
  });

  await step('a long thread keeps few rows mounted and does not jump', async () => {
    await b.evaluate(async ([sdk, coll]) => {
      const { db, newId, now } = await import(sdk);
      for (let i = 0; i < 700; i += 100) {
        await db.batch(Array.from({ length: 100 }, (_, k) => ({ op: 'set', coll, id: newId(), data: { v: 1, at: now(), kind: 'text', text: `Line ${i + k} ${'and more words '.repeat((i + k) % 7)}` } })));
      }
      await db.flush();
    }, [SDK, MESSAGES]);
    await expect(row(a, 'Line 699')).toBeVisible({ timeout: 40_000 });
    await expect.poll(() => atEnd(a)).toBeLessThan(3);
    const scroller = a.getByRole('log');
    let worst = 0;
    let most = 0;
    for (let i = 0; i < 24; i++) {
      const [shift, count] = await scroller.evaluate(async (el) => {
        const frame = () => new Promise((r) => requestAnimationFrame(r));
        const box = el.getBoundingClientRect();
        const kids = [...el.querySelectorAll('[data-key]')];
        const mark = kids.find((k) => k.getBoundingClientRect().bottom > box.top + 60);
        const before = mark.getBoundingClientRect().top;
        el.scrollTop -= 700;
        for (let f = 0; f < 6; f++) await frame();
        const after = mark.isConnected ? mark.getBoundingClientRect().top : before + 700;
        return [Math.abs(after - before - 700), el.querySelectorAll('[data-key]').length];
      });
      worst = Math.max(worst, i > 0 ? shift : 0);
      most = Math.max(most, count);
    }
    log('largest unexpected shift', worst, 'px, most rows mounted', most);
    expect(most).toBeLessThanOrEqual(400);
    expect(worst).toBeLessThan(3);
    await say(b, 'Down here');
    await btn(a, '1 new. Go to the newest message').click();
    await expect(row(a, 'Down here')).toBeInViewport();
  });

  await step('sending pays nothing by the message and says nothing in the feed', async () => {
    const totals = (await docs(a, 'us-chat.meta')).find((d) => d.id === 'totals').data;
    expect(totals.photos).toBe(5);
    expect(totals.lastExchangeDay).toBe(new Date().toISOString().slice(0, 10));
    const feed = await docs(a, `core.activity.${month}`);
    // A keepsake may have a line of its own; the thread never has, and nothing written in it is quoted.
    for (const line of feed) expect(line.data.feature, JSON.stringify(line.data)).not.toBe('us-chat');
  });
  await fits(a);
  await fits(b);
}
