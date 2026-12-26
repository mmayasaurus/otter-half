// The Locker on two phones: keys that stay quiet, levels, renaming, offline changes, a second device, the Raft key, a
// copy to keep, and putting the Raft away (spec section 10, items 2, 4-7, 9, 10, 15, 17).
import { readFile } from 'node:fs/promises';

export const route = '/settings';
export const timeout = 900;

const SPICY = 'Spicier cards';
/** The harness's machine is shared: the first load of a screen may take a while, everything after it is quick. */
const FIRST = { timeout: 45_000 };
/** A phone that has just come aboard reads the whole home screen first, and only then sends its two notices. */
const NOTICE = { timeout: 90_000 };

async function to(page, path, heading) {
  await page.evaluate(async (p) => {
    const { go } = await import('/src/core/nav.ts');
    go(p);
  }, path);
  await page.getByRole('heading', { name: heading, level: 1 }).waitFor(FIRST);
}

/** Every confirming hold can also be done as two taps. */
async function confirmTwice(page) {
  await page.getByRole('button', { name: 'Tap twice instead' }).tap();
  await page.getByRole('button', { name: 'Tap once more to confirm' }).tap();
}

/** Another device nobody is signed in on, for as long as `use` takes. */
async function onNewDevice(a, address, use) {
  const context = await a.context().browser().newContext({ viewport: { width: 390, height: 844 } });
  try {
    // Like the harness does for its two phones: edits elsewhere in the shared tree must not reload this one.
    await context.routeWebSocket((url) => !url.pathname.startsWith('/api'), (ws) => ws.send('{"type":"connected"}'));
    const page = await context.newPage();
    await page.goto(address);
    await use(page);
  } finally {
    await context.close();
  }
}

/** Who a device is signed in as, and whether it can read that member's private pages. */
const who = (page) => page.evaluate(async () => {
  const { db, session } = await import('/src/core/sdk/index.ts');
  const { status, me } = session.get();
  if (status !== 'ready') return null;
  await db.load('meta-settings.privacy');
  return { me: me.id, mood: db.get('meta-settings.privacy', me.id)?.data.levels?.mood };
}).catch(() => null);

const sixWords = (page) => page.locator('ol .font-display').allInnerTexts();

export default async function ({ a, b, pair, shot, step, expect, reload, allowErrors, baseUrl }) {
  await step('the index opens on both phones and shows no control the app cannot honour', async () => {
    for (const page of [a, b]) {
      await expect(page.getByRole('heading', { name: 'The Locker', level: 1 })).toBeVisible(FIRST);
      await expect(page.getByRole('link', { name: /Recovery.*One phone only/ })).toBeVisible(FIRST);
      for (const gone of ['boarding pass', 'My phones']) await expect(page.getByText(gone)).toHaveCount(0);
    }
  });
  await shot('index');

  await step('A turns a key: A waits, B is told nothing', async () => {
    await Promise.all([to(a, '/settings/privacy', 'Privacy'), to(b, '/settings/privacy', 'Privacy')]);
    await a.getByRole('switch', { name: SPICY }).check(FIRST);
    await expect(a.getByText("Your key is in. This opens when you've both turned yours.")).toBeVisible();
    // Something else written afterwards arrives on B, so the key has arrived too.
    await a.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.set('meta-settings.probe', 'after-key', { v: 1 });
    });
    await b.waitForFunction(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.load('meta-settings.probe');
      return db.get('meta-settings.probe', 'after-key') !== undefined;
    }, undefined, FIRST);
    await expect(b.getByRole('switch', { name: SPICY })).not.toBeChecked();
    await expect(b.getByText("Your key is in. This opens when you've both turned yours.")).toHaveCount(0);
  });

  await step('A lets B know once; the button then rests with its date', async () => {
    await a.getByRole('button', { name: 'Let them know' }).tap();
    await expect(a.getByRole('button', { name: /Let them know · sent/ })).toBeDisabled();
  });
  await shot('one-key');

  await step('A takes the key back: the invitation leaves B\'s Bottle Post, unread or not', async () => {
    const invited = () => b.evaluate(async () => {
      const { db, session } = await import('/src/core/sdk/index.ts');
      await db.load('core.inbox');
      return db.list('core.inbox').filter((d) => d.data.key === 'consent:tier.spicy' && d.data.to === session.get().me.id).length;
    }).catch(() => null);
    await expect.poll(invited, NOTICE).toBe(1);
    await a.getByRole('switch', { name: SPICY }).uncheck();
    await expect.poll(invited, NOTICE).toBe(0);
    await a.getByRole('switch', { name: SPICY }).check();
    await expect(a.getByText("Your key is in. This opens when you've both turned yours.")).toBeVisible();
    expect(await invited()).toBe(0); // turning it again says nothing by itself
  });

  await step('B turns theirs: open on both, at once', async () => {
    await b.getByRole('switch', { name: SPICY }).check();
    for (const page of [a, b]) await expect(page.getByText('Open for you both.', { exact: false })).toBeVisible(FIRST);
  });
  await shot('open');

  await step('A turns it off: B falls back to "your key is in", without a word', async () => {
    await a.getByRole('switch', { name: SPICY }).uncheck();
    await expect(b.getByText("Your key is in. This opens when you've both turned yours.")).toBeVisible(FIRST);
    await expect(b.getByRole('switch', { name: SPICY })).toBeChecked();
    await a.getByRole('switch', { name: SPICY }).check();
    await expect(b.getByText('Open for you both.', { exact: false })).toBeVisible(FIRST);
  });

  await step('a level changes the map on A and is never written where B can read it', async () => {
    const mood = a.getByRole('group', { name: 'Mood and check-ins' });
    await mood.getByRole('radio', { name: 'Private' }).check({ force: true });
    await expect(mood.getByRole('radio', { name: 'Private' })).toBeChecked();
    await expect.poll(() => a.evaluate(async () => {
      const { db, session } = await import('/src/core/sdk/index.ts');
      return db.get('meta-settings.privacy', session.get().me.id)?.data.levels?.mood;
    })).toBe('private');
    const seen = await b.evaluate(async (owner) => {
      const { db } = await import('/src/core/sdk/index.ts');
      const { partnerMaySee } = await import('/src/kits/meta-settings/index.ts');
      await db.load('meta-settings.privacy');
      return { docs: db.list('meta-settings.privacy').map((d) => d.id), level: partnerMaySee('mood', owner) };
    }, pair.a.memberId);
    expect(seen.docs).not.toContain(pair.a.memberId);
    expect(seen.level).toBe('full'); // what reached B is already cleared; A's own level is nowhere to be read
    await to(a, '/settings/privacy/map', 'What they see');
    await to(b, '/settings/privacy/map', 'What they see');
    // Mood is private on A, still a summary on B: each map says so about its own owner.
    await expect(a.getByText(`${pair.b.name} sees the sea state you picked`, { exact: false })).toHaveCount(0);
    await expect(b.getByText(`${pair.a.name} sees the sea state you picked`, { exact: false })).toBeVisible();
  });
  await shot('map', { fullPage: true });

  await step('a new Raft name reaches B', async () => {
    await to(a, '/settings/raft', 'The Raft');
    await to(b, '/settings/raft', 'The Raft');
    await a.getByLabel("The Raft's name").fill('Driftwood Two');
    await a.getByLabel("The Raft's name").blur();
    await expect(b.getByLabel("The Raft's name")).toHaveValue('Driftwood Two', FIRST);
  });

  await step('both take the same colour at once: only the later one to come aboard gives way', async () => {
    await Promise.all([to(a, '/settings/you', 'You'), to(b, '/settings/you', 'You')]);
    const colours = (page) => page.evaluate(async () => {
      const { me, partner } = (await import('/src/core/sdk/index.ts')).session.get();
      return [me.color, partner.color];
    });
    await b.getByRole('radio', { name: 'Shell gold' }).check({ force: true });
    await expect.poll(async () => (await colours(a))[1], FIRST).toBe('#d99a1c');
    // Both changes are held back until both phones have made theirs, so neither can see the other's coming.
    let open;
    const both = new Promise((resolve) => (open = resolve));
    let held = 0;
    for (const page of [a, b]) {
      await page.route('**/api/me', async (r) => {
        if (r.request().method() === 'PATCH' && held < 2) {
          held += 1;
          if (held === 2) open();
          await both;
        }
        await r.continue();
      });
    }
    await Promise.all([a, b].map((page) => page.getByRole('radio', { name: 'Moss' }).check({ force: true })));
    await expect(b.getByText("Same colour, same moment.", { exact: false })).toBeVisible(FIRST);
    await expect.poll(() => colours(b), FIRST).toEqual(['#d99a1c', '#7ba43a']);
    await expect.poll(() => colours(a), FIRST).toEqual(['#7ba43a', '#d99a1c']);
    await Promise.all([a, b].map((page) => page.unroute('**/api/me')));
  });
  await shot('colours');

  await step('a name that did not save stays in the field, with a way to try again', async () => {
    allowErrors(/503|Failed to load resource/);
    await a.route('**/api/me', (r) => (r.request().method() === 'PATCH' ? r.fulfill({ status: 503, body: '' }) : r.continue()));
    await a.getByLabel('Your name').fill('Marigold');
    await a.getByLabel('Your name').blur();
    await expect(a.getByText("Didn't save.")).toBeVisible(FIRST);
    await expect(a.getByLabel('Your name')).toHaveValue('Marigold');
    await shot('name-refused', { only: 'a' });
    await a.unroute('**/api/me');
    await a.getByRole('button', { name: 'Try again' }).tap();
    await expect(a.getByText("Didn't save.")).toHaveCount(0);
    await expect(b.getByText("Marigold's colour")).toBeVisible(FIRST);
    await a.getByLabel('Your name').fill(pair.a.name);
    await a.getByLabel('Your name').blur();
    await expect(b.getByText(`${pair.a.name}'s colour`)).toBeVisible(FIRST);
  });

  await step('offline, a key stays on this phone and goes out later', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|NetworkError|net::/);
    await to(a, '/settings/privacy', 'Privacy');
    await to(b, '/settings/privacy', 'Privacy');
    await b.getByRole('switch', { name: 'Holiday packs' }).check(FIRST);
    await a.context().setOffline(true);
    await a.getByRole('switch', { name: 'Holiday packs' }).check();
    await expect(a.getByRole('switch', { name: 'Holiday packs' })).toBeChecked();
    await a.context().setOffline(false);
    await expect(b.getByText('Open for you both.', { exact: false })).toHaveCount(2, FIRST);
  });

  await step('a link code brings a second device aboard as A', async () => {
    await to(a, '/settings/recovery', 'Recovery');
    await a.getByRole('button', { name: 'Tap twice instead' }).first().tap();
    await a.getByRole('button', { name: 'Tap once more to confirm' }).tap();
    const code = (await a.getByText(/^[A-Z0-9]{4} · [A-Z0-9]{4}$/).innerText(FIRST)).trim();
    await expect(a.getByText(/^Good until \d/)).toBeVisible();
    await shot('link-code', { only: 'a' });
    await onNewDevice(a, `${baseUrl}/aboard`, async (page) => {
      await page.getByRole('tab', { name: 'Link code' }).click(FIRST);
      const field = page.getByRole('textbox', { name: 'Link code' });
      await field.waitFor(FIRST);
      await field.fill('zzzzzzzz');
      await page.getByRole('button', { name: 'Come aboard' }).click();
      await expect(page.getByText("That code isn't good any more.", { exact: false })).toBeVisible(FIRST);
      await field.fill(code.toLowerCase());
      await page.getByRole('button', { name: 'Come aboard' }).click();
      await expect.poll(() => who(page), FIRST).toEqual({ me: pair.a.memberId, mood: 'private' }); // private pages came too
    });
    await a.getByRole('button', { name: 'My other device is aboard' }).tap();
    await expect(a.getByText('Another device linked')).toBeVisible();
  });

  let words = [];
  await step('A makes a Raft key: six words, only on A', async () => {
    await a.getByRole('link', { name: /My Raft key.*Not made yet/ }).tap();
    await a.getByRole('button', { name: 'Make my Raft key' }).tap(FIRST);
    await expect(a.locator('ol .font-display')).toHaveCount(6, FIRST);
    words = await sixWords(a);
    await expect(a.getByText('A quick check')).toBeVisible(FIRST);
    const onB = await b.evaluate(async (owner) => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.load('meta-settings.flags');
      return JSON.stringify(db.get('meta-settings.flags', owner)?.data ?? null);
    }, pair.a.memberId);
    for (const word of words) expect(onB).not.toContain(`"${word}"`);
  });
  await shot('raft-key', { only: 'a', fullPage: true });

  await step('the scanned key brings a new phone aboard as A, private pages and all; B hears one quiet line', async () => {
    await onNewDevice(a, `${baseUrl}/aboard#k=${words.join('-')}`, async (page) => {
      const last = page.getByLabel('Word 6');
      await expect(last).toHaveValue(words[5], FIRST);
      expect(new URL(page.url()).hash).toBe(''); // the words left the address bar
      await page.getByRole('button', { name: 'Come aboard' }).click();
      await expect.poll(() => who(page), FIRST).toEqual({ me: pair.a.memberId, mood: 'private' });
      const told = (phone) => phone.evaluate(async () => {
        const { db, session } = await import('/src/core/sdk/index.ts');
        await db.load('core.inbox');
        return db.list('core.inbox').filter((d) => d.data.to === session.get().me.id).map((d) => d.data.title).filter((t) => /new phone|Raft key/.test(t));
      }).catch(() => null);
      await expect.poll(() => told(b), NOTICE).toEqual(['A new phone came aboard']);
      await expect.poll(() => told(a), NOTICE).toEqual(['Your Raft key was used']);
    });
  });

  await step('a new key makes the old words useless', async () => {
    await a.getByRole('button', { name: 'Make a new key' }).tap();
    await a.getByRole('button', { name: 'Make a new one' }).tap();
    await expect.poll(async () => (await sixWords(a)).join(' '), FIRST).not.toBe(words.join(' '));
    const next = await sixWords(a);
    expect(next).toHaveLength(6);
    await onNewDevice(a, `${baseUrl}/aboard`, async (page) => {
      // Typed one by one, Enter after each: a whole word stays as typed, a beginning is finished.
      for (const [i, word] of ['map', 'tea', 'hat', 'jug', 'pie', 'zigz'].entries()) {
        await page.getByLabel(`Word ${i + 1}`).fill(word, FIRST);
        await page.keyboard.press('Enter');
      }
      for (const [i, word] of ['map', 'tea', 'hat', 'jug', 'pie', 'zigzag'].entries()) {
        await expect(page.getByLabel(`Word ${i + 1}`)).toHaveValue(word);
      }
      await page.getByLabel('Word 1').fill(words.join(' ')); // all six at once
      await page.getByRole('button', { name: 'Come aboard' }).click();
      await expect(page.getByText("That didn't match.", { exact: false })).toBeVisible(FIRST);
      expect(await who(page)).toBe(null);
      await page.screenshot({ path: '.tmp/meta-settings/aboard-refused.png' });
    });
  });

  await step('A saves a copy: it holds no trace of what B keeps private', async () => {
    await b.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.set('meta-settings.probe', 'b-private', { note: 'only-for-b' }, { private: true });
      await db.flush();
    });
    await to(a, '/settings/data', 'Data');
    await a.getByRole('button', { name: 'Prepare the file' }).tap();
    const save = a.getByRole('button', { name: 'Save or share' });
    await expect(save).toBeVisible(FIRST);
    const [download] = await Promise.all([a.waitForEvent('download'), save.tap()]);
    const text = await readFile(await download.path(), 'utf8');
    const file = JSON.parse(text);
    expect(file.format).toBe('otter-half.export');
    expect(file.raft.name).toBe('Driftwood Two');
    expect(text).not.toContain('only-for-b');
    expect(Object.keys(file.collections)).toContain('meta-settings.privacy');
  });
  await shot('data', { fullPage: true });

  await step('A gives notice in three steps; nothing is removed', async () => {
    await to(a, '/settings/data/leave', 'Putting the Raft away');
    await shot('leave-1', { only: 'a' });
    await a.getByRole('button', { name: 'Continue', exact: true }).tap();
    await shot('leave-2', { only: 'a' });
    await a.getByRole('button', { name: 'Continue without a copy' }).tap();
    await shot('leave-3', { only: 'a' });
    await confirmTwice(a);
    await expect(a.getByRole('heading', { name: /The Raft is put away on/ })).toBeVisible(FIRST);
    await expect(a.getByRole('button', { name: /Remove everything/ })).toHaveCount(0); // the giver waits for the date
  });

  await step('B sees the date and may keep the Raft; the keys read closed meanwhile', async () => {
    await to(b, '/settings/data', 'Data');
    await expect(b.getByRole('heading', { name: /The Raft is put away on/ })).toBeVisible(FIRST);
    await expect(b.getByRole('button', { name: 'Remove everything now' })).toBeVisible();
    await shot('notice');
    await to(b, '/settings/privacy', 'Privacy');
    await expect(b.getByText('Open for you both.', { exact: false })).toHaveCount(0);
    await b.evaluate(async () => (await import('/src/core/nav.ts')).go('/'));
    await expect(b.getByText(/The Raft is put away on/)).toBeVisible(FIRST);
    await to(b, '/settings/data', 'Data');
    await b.getByRole('button', { name: 'Keep the Raft' }).tap();
    for (const page of [a, b]) await expect(page.getByRole('heading', { name: /The Raft is put away on/ })).toHaveCount(0, FIRST);
    await expect(a.getByRole('button', { name: 'Stay' })).toBeVisible(); // A is back at the first step, not one hold away
    await to(b, '/settings/privacy', 'Privacy');
    await expect(b.getByText('Open for you both.', { exact: false })).toHaveCount(2, FIRST);
  });

  await step('a cold start keeps everything', async () => {
    await to(a, '/settings/privacy', 'Privacy');
    await reload(a);
    await expect(a.getByRole('switch', { name: SPICY })).toBeChecked(FIRST);
    await expect(a.getByRole('group', { name: 'Mood and check-ins' }).getByRole('radio', { name: 'Private' })).toBeChecked();
  });

  await step('notice again, and B agrees: both phones end signed out', async () => {
    allowErrors(/401|403|404|410|WebSocket|Failed to load resource|signed out|unauthorized/i);
    await to(a, '/settings/data/leave', 'Putting the Raft away');
    await a.getByRole('button', { name: 'Continue', exact: true }).tap();
    await a.getByRole('button', { name: 'Continue without a copy' }).tap();
    await confirmTwice(a);
    await to(b, '/settings/data', 'Data');
    await expect(b.getByRole('button', { name: 'Remove everything now' })).toBeVisible(FIRST);
    await confirmTwice(b);
    const status = (page) => page.evaluate(async () => (await import('/src/core/sdk/index.ts')).session.get().status).catch(() => null);
    await expect.poll(() => status(b), FIRST).toBe('signed-out');
    await expect.poll(() => status(a), FIRST).toBe('signed-out');
  });
  await shot('gone');
}
