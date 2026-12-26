// Two phones on the kit's live playground: sealing, unsending, opening, envelopes, blind match, replies, talk later.
export const timeout = 600;
const DEMO = '/src/kits/us-seal-kit/dev/demo.html';
export const route = `${DEMO}?page=live&pair=one`; // the kit's own page: the app's home screen has no part in this
const live = (pair) => `http://127.0.0.1:5173${DEMO}?page=live&pair=${pair}`;
const COLL = 'us-seal-kit.playground';

export default async function ({ a, b, shot, step, expect, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /ERR_NETWORK/, /WebSocket connection/);
  const phones = [a, b];
  const pair = (p) => p.getByTestId('pair');
  const status = (p) => pair(p).locator('[data-pair-status]');
  const spoken = (p) => pair(p).getByRole('status').first();
  const answer = (p) => p.getByLabel('Your answer');
  const cached = (p, coll) => p.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    return JSON.stringify(db.list(c));
  }, coll);
  const kit = (p, fn, ...args) => p.evaluate(async ([name, rest]) => {
    const api = await import('/src/kits/us-seal-kit/index.ts');
    return (await api[name](...rest)) ?? null;
  }, [fn, args]);
  const openPlay = async (name) => {
    for (const p of phones) await p.goto(live(name));
    for (const p of phones) await expect(spoken(p)).not.toHaveText('');
  };

  await step('a draft survives a reload and never reaches the partner', async () => {
    await openPlay('one');
    await answer(a).fill('soup on the wall');
    await a.waitForTimeout(900);
    await a.reload();
    await expect(answer(a)).toHaveValue('soup on the wall');
    expect(await cached(b, COLL)).not.toContain('soup on the wall');
  });

  await step('A seals with a teaser; B sees the clam and the word, not the body', async () => {
    await pair(a).getByLabel('Teaser word').fill('so up');
    await expect(pair(a).getByLabel('Teaser word')).toHaveValue('soup');
    await pair(a).getByRole('button', { name: 'Seal it' }).click();
    await expect(status(a)).toHaveAttribute('data-pair-status', 'mine-only');
    await expect(status(b)).toHaveAttribute('data-pair-status', 'theirs-only');
    await expect(pair(b).getByText('soup', { exact: true })).toBeVisible();
    await expect(pair(b).getByText('soup on the wall')).toHaveCount(0);
  });
  await shot('sealed');

  await step('offline: unsend is refused with a friendly line, and nothing changes', async () => {
    await a.context().setOffline(true);
    await pair(a).getByRole('button', { name: 'Unsend' }).click();
    await expect(a.getByText("You're out of range.", { exact: false })).toBeVisible({ timeout: 20_000 });
    await expect(status(a)).toHaveAttribute('data-pair-status', 'mine-only');
    await a.context().setOffline(false);
  });

  await step('unsend: the words are back in the draft, and B is back to nothing', async () => {
    await a.waitForTimeout(2500);
    await pair(a).getByRole('button', { name: 'Unsend' }).click();
    await expect(answer(a)).toHaveValue('soup on the wall', { timeout: 15_000 });
    await expect(status(b)).toHaveAttribute('data-pair-status', 'empty');
    expect(await cached(b, COLL)).not.toContain('soup on the wall');
  });

  await step('edit before the reveal', async () => {
    await pair(a).getByRole('button', { name: 'Seal it' }).click();
    await expect(status(b)).toHaveAttribute('data-pair-status', 'theirs-only');
    await pair(a).getByRole('button', { name: 'Edit' }).click();
    await answer(a).fill('soup on the harbour wall');
    await pair(a).getByRole('button', { name: 'Save the change' }).click();
    await expect(answer(a)).toHaveCount(0);
  });

  await step('B seals; each opens in their own time and sees the edited words', async () => {
    await answer(b).fill('your scarf');
    await pair(b).getByRole('button', { name: 'Seal it' }).click();
    for (const p of phones) await expect(pair(p).getByRole('button', { name: 'Open together' })).toBeVisible({ timeout: 10_000 });
    await expect(pair(a).getByRole('button', { name: 'Unsend' })).toHaveCount(0);
    await shot('both-in');
    await pair(b).getByRole('button', { name: 'Open together' }).click();
    await expect(pair(b).getByText('soup on the harbour wall')).toBeVisible();
    await expect(b.getByText('Revealed', { exact: true })).toBeVisible();
    await expect(pair(a).getByText('your scarf')).toHaveCount(0);
    await pair(a).getByRole('button', { name: 'Open together' }).click();
    await expect(pair(a).getByText('your scarf')).toBeVisible();
    await a.waitForTimeout(700);
    await shot('open');
    await a.reload();
    await expect(status(a)).toHaveAttribute('data-pair-status', 'revealed');
    await expect(pair(a).getByRole('button', { name: 'Open together' })).toHaveCount(0);
  });

  await step('delete for both', async () => {
    await pair(a).getByRole('button', { name: 'Delete for both' }).click();
    await a.getByRole('button', { name: 'Delete it' }).click();
    await expect(spoken(b)).toContainText('took theirs back');
    await expect(pair(b).getByText('soup on the harbour wall')).toHaveCount(0);
    await expect(pair(b).getByText('your scarf')).toBeVisible();
    expect(await cached(b, COLL)).not.toContain('soup on the harbour wall');
  });

  await step('send mine now: B reads without answering, then answers; A gets the ceremony', async () => {
    await openPlay('two');
    await a.context().setOffline(true); // sealing and sending ahead work with no signal
    await answer(a).fill('no need to match');
    await pair(a).getByRole('button', { name: 'Seal it' }).click();
    await pair(a).getByRole('button', { name: 'Send mine now' }).click();
    await a.getByRole('button', { name: 'Send it ahead' }).click();
    await expect(spoken(a)).toContainText('sent ahead');
    await a.context().setOffline(false);
    await pair(b).getByRole('button', { name: 'Read it' }).click({ timeout: 30_000 });
    await expect(pair(b).getByText('no need to match', { exact: true })).toBeVisible();
    await answer(b).fill('but I want to');
    await pair(b).getByRole('button', { name: 'Seal it' }).click();
    await expect(status(b)).toHaveAttribute('data-pair-status', 'revealed');
    await a.emulateMedia({ reducedMotion: 'reduce' }); // A opens with motion switched off
    await expect(status(a)).toHaveAttribute('data-still', '');
    await pair(a).getByRole('button', { name: 'Open together' }).click({ timeout: 20_000 });
    await expect(pair(a).getByText('but I want to')).toBeVisible();
    await a.emulateMedia({ reducedMotion: null });
  });

  await step('sent ahead, deleted, then answered: the answer still reaches the one who deleted', async () => {
    await openPlay('four');
    await answer(a).fill('never mind this');
    await pair(a).getByRole('button', { name: 'Seal it' }).click();
    await pair(a).getByRole('button', { name: 'Send mine now' }).click();
    await a.getByRole('button', { name: 'Send it ahead' }).click();
    await pair(a).getByRole('button', { name: 'Delete for both' }).click();
    await a.getByRole('button', { name: 'Delete it' }).click();
    await expect(spoken(b)).toContainText('took theirs back', { timeout: 20_000 });
    await answer(b).fill('I wanted to say it anyway');
    await pair(b).getByRole('button', { name: 'Seal it' }).click();
    await expect(spoken(a)).toContainText('has answered', { timeout: 20_000 });
    await shot('late-answer');
    await pair(a).getByRole('button', { name: 'Read it' }).click();
    await expect(pair(a).getByText('I wanted to say it anyway')).toBeVisible();
    await a.reload();
    await expect(pair(a).getByText('I wanted to say it anyway')).toBeVisible({ timeout: 20_000 });
  });

  await step('a lone answer lapses into a letter: locked for its author, readable for B without answering', async () => {
    await openPlay('three');
    await answer(a).fill('drifting over');
    await pair(a).getByRole('button', { name: 'Seal it' }).click();
    await expect(status(b)).toHaveAttribute('data-pair-status', 'theirs-only');
    await expect(pair(b).getByRole('button', { name: 'Read it' })).toHaveCount(0);
    await a.evaluate(async (coll) => { // three days in one write
      const { db, session, now } = await import('/src/core/sdk/index.ts');
      await db.merge(coll, `three.p.${session.get().me.id}`, { sealedAt: now() - 73 * 3_600_000 });
    }, COLL);
    await expect(spoken(a)).toContainText('gone over to');
    await expect(pair(a).getByRole('button', { name: 'Unsend' })).toHaveCount(0);
    await pair(b).getByRole('button', { name: 'Read it' }).click({ timeout: 20_000 });
    await expect(pair(b).getByText('drifting over')).toBeVisible();
    await shot('letter');
  });

  const box = (p, name) => p.getByTestId(name);
  await step('a timed envelope opens by itself, quietly first and told later', async () => {
    await a.getByRole('button', { name: 'Seal for 6 s' }).click();
    const card = box(b, 'Inbox').getByRole('button', { name: /Soon/ });
    await expect(card).toHaveAttribute('data-envelope-state', 'sealed');
    await expect(card).toHaveAttribute('aria-label', /Opens at/);
    await expect(card).toHaveAttribute('data-envelope-state', 'openable', { timeout: 15_000 });
    await card.click();
    const tell = b.getByRole('switch');
    await expect(tell).toBeChecked();
    await tell.click();
    await b.waitForTimeout(400);
    await shot('envelope-ready');
    await b.getByRole('button', { name: 'Lift the lid' }).click();
    await expect(b.getByText('Inside: Soon')).toBeVisible();
    await shot('envelope-open');
    await expect(box(a, 'Sent').getByRole('button', { name: /Soon/ })).toHaveAttribute('aria-label', /Delivered/);
    expect(await cached(a, COLL)).not.toContain('open-stamp');
    await b.getByRole('button', { name: 'Tell them now' }).click();
    await expect(box(a, 'Sent').getByRole('button', { name: /Soon/ })).toHaveAttribute('aria-label', /Opened today/);
    await b.keyboard.press('Escape');
    await expect(box(b, 'Opened').getByRole('button', { name: /Soon/ })).toBeVisible();
  });

  await step('moving the phone clock ahead while the app is open opens nothing early', async () => {
    const [id, day] = await a.evaluate(async (coll) => {
      const { sealEnvelope } = await import('/src/kits/us-seal-kit/index.ts');
      const { now } = await import('/src/core/sdk/index.ts');
      const tomorrow = new Date(now() + 24 * 3_600_000);
      const key = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
      return [await sealEnvelope(coll, { label: 'In two hours', rule: { type: 'at', when: now() + 2 * 3_600_000 }, body: { text: 'x' } }),
        await sealEnvelope(coll, { label: 'On the day', rule: { type: 'on-day', day: key }, body: { text: 'x' } })];
    }, COLL);
    const cards = [/In two hours/, /On the day/].map((name) => box(b, 'Inbox').getByRole('button', { name }));
    for (const card of cards) await expect(card).toHaveAttribute('data-envelope-state', 'sealed', { timeout: 20_000 });
    const setClock = (ms) => b.evaluate((by) => {
      window.realNow ??= Date.now.bind(Date);
      Date.now = () => window.realNow() + by;
      document.dispatchEvent(new Event('visibilitychange'));
    }, ms);
    await setClock(30 * 3_600_000);
    await b.waitForTimeout(2000);
    for (const card of cards) await expect(card).toHaveAttribute('data-envelope-state', 'sealed');
    for (const e of [id, day]) {
      expect(await b.evaluate(async ([coll, x]) => {
        const { openEnvelope } = await import('/src/kits/us-seal-kit/index.ts');
        return openEnvelope(coll, x).then(() => 'opened', (err) => err.code);
      }, [COLL, e])).toBe('not-open-yet');
    }
    await setClock(0);
    for (const e of [id, day]) await kit(a, 'unsendEnvelope', COLL, e);
  });

  await step('reader-choice starts with "let them know" off; opening works offline', async () => {
    await a.getByRole('button', { name: 'Seal for a mood' }).click();
    await box(b, 'Inbox').getByRole('button', { name: /A rough day/ }).click();
    await expect(b.getByRole('switch')).not.toBeChecked();
    await b.context().setOffline(true);
    await b.getByRole('button', { name: 'Pull the cork' }).click();
    await expect(b.getByText('Inside: A rough day')).toBeVisible();
    await b.context().setOffline(false);
    await b.keyboard.press('Escape');
  });

  await step('"after" opens once the reader says it happened', async () => {
    await a.getByRole('button', { name: 'Seal for after' }).click();
    await box(b, 'Inbox').getByRole('button', { name: /After pancakes/ }).click({ timeout: 20_000 });
    await b.getByRole('button', { name: 'Did it happen?' }).click();
    await b.getByRole('button', { name: 'It happened' }).click();
    await b.getByRole('button', { name: 'Pull the cork' }).click();
    await expect(b.getByText('Inside: After pancakes')).toBeVisible();
    await b.keyboard.press('Escape');
  });

  await step('strict: absent until handed over; announced ones show no body', async () => {
    const quiet = await kit(a, 'sealEnvelope', COLL, { label: 'Hush', rule: { type: 'author' }, body: { text: 'hush words' } });
    const loud = await kit(a, 'sealEnvelope', COLL, { label: 'Herald', rule: { type: 'author' }, body: { text: 'herald words' }, announce: true });
    await expect(box(b, 'Inbox').getByRole('button', { name: /Herald/ })).toHaveAttribute('aria-label', /will hand this over/);
    const before = await cached(b, COLL);
    expect(before).not.toContain('Hush');
    expect(before).not.toContain('herald words');
    await kit(a, 'editEnvelope', COLL, loud, { body: { text: 'better words' } });
    await kit(a, 'releaseEnvelope', COLL, quiet);
    await kit(a, 'releaseEnvelope', COLL, loud);
    await expect(box(b, 'Inbox').getByRole('button', { name: /Hush/ })).toHaveAttribute('data-envelope-state', 'openable');
    await expect.poll(() => cached(b, COLL)).toContain('better words');
    expect(await kit(a, 'unsendEnvelope', COLL, quiet)).toBe('removed-unopened');
    await expect(box(b, 'Inbox').getByRole('button', { name: /Hush/ })).toHaveCount(0);
    expect(await cached(b, COLL)).not.toContain('hush words');
  });

  await step('blind match: only a mutual yes appears, noes never travel', async () => {
    const vote = async (p, name) => {
      await p.getByRole('button', { name, exact: true }).click();
      await p.waitForTimeout(350); // the buttons rest while a card flies off
    };
    await vote(a, 'Yes'); // tidepools
    await vote(a, 'Not this one'); // pancakes
    await expect(a.getByTestId('matches')).toHaveText('Matches: none yet');
    await vote(b, 'Yes');
    await vote(b, 'Yes');
    for (const p of phones) await expect(p.getByTestId('matches')).toHaveText('Matches: tidepools');
    expect(await cached(b, COLL)).not.toContain('"no":{"pancakes"');
    await vote(a, 'Later'); // the only card left comes back
    await expect(a.locator('[data-swipe-card=top]')).toHaveText('stargazing');
    await expect(a.getByText('This one came round again.')).toBeVisible();
    await vote(a, 'Yes');
    await vote(b, 'Not this one');
    for (const p of phones) await expect(p.getByTestId('both-done')).toHaveText('Both finished');
    await vote(b, 'Undo');
    await expect(b.locator('[data-swipe-card=top]')).toHaveText('stargazing');
    await expect(a.getByTestId('both-done')).toHaveText('Not both finished');
    const card = await b.locator('[data-swipe-card=top]').boundingBox();
    await b.mouse.move(card.x + 150, card.y + 200);
    await b.mouse.down();
    await b.mouse.move(card.x + 220, card.y + 200, { steps: 6 });
    await shot('swiping');
    await b.mouse.move(card.x + 290, card.y + 200, { steps: 4 });
    await b.mouse.up();
    for (const p of phones) await expect(p.getByTestId('matches')).toContainText('stargazing');
  });

  await step('a reply lands in the thread on both phones, and Undo takes it out again', async () => {
    const reply = b.getByTestId('tray').locator('[data-reply=care]');
    const line = await reply.locator('span > span').first().textContent();
    await reply.click();
    await expect(b.getByText('You replied')).toBeVisible();
    await expect.poll(() => cached(a, 'us-common-kit.comments')).toContain(line);
    await b.getByRole('button', { name: 'Undo' }).last().click();
    await expect(b.getByText('You replied')).toHaveCount(0);
    await expect.poll(() => cached(a, 'us-common-kit.comments')).toContain('deletedAt');
  });

  await step('talk later: saved once, shared, and ticked off for both', async () => {
    const save = b.getByRole('button', { name: 'Save to talk about' });
    await save.click();
    await expect(b.getByText('Saved for in person.')).toBeVisible();
    await save.click();
    await expect(b.getByText('Already saved.')).toBeVisible();
    await a.getByRole('button', { name: 'Open the list' }).click();
    await expect(a.getByRole('checkbox', { name: 'Talked about it' })).toHaveCount(1);
    await a.waitForTimeout(400);
    await shot('talk-later');
    await a.getByRole('checkbox', { name: 'Talked about it' }).click();
    await expect(a.getByText('Nothing saved.')).toBeVisible();
    await expect.poll(() => cached(b, 'us-seal-kit.talkLater')).toContain('doneAt');
  });

  await step('swiping and opening with motion switched off', async () => {
    await b.emulateMedia({ reducedMotion: 'reduce' });
    await b.goto(`http://127.0.0.1:5173${DEMO}?page=swipe&theme=light`);
    await b.getByRole('button', { name: 'Yes', exact: true }).click();
    await expect(b.getByTestId('log')).toHaveText('Paddle to the sandbar: yes');
    await expect(b.locator('[data-swipe-card=top]')).toContainText('Breakfast for dinner');
    expect(await b.locator('[data-swipe-card=top]').evaluate((el) => getComputedStyle(el).transitionProperty)).toBe('none');
    await b.goto(`http://127.0.0.1:5173${DEMO}?page=sheet&theme=light`);
    await b.getByRole('button', { name: 'Ready to open' }).click();
    await b.getByRole('button', { name: 'Pull the cork' }).click();
    await expect(b.getByText("If you're reading this", { exact: false })).toBeVisible();
    await b.emulateMedia({ reducedMotion: null });
  });

  await step('text at 200 percent: nothing is cut off at 360 px', async () => {
    await b.setViewportSize({ width: 360, height: 780 });
    for (const page of ['pair', 'states', 'envelopes', 'swipe', 'talk']) {
      await b.goto(`http://127.0.0.1:5173${DEMO}?page=${page}&theme=light`);
      await b.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await b.waitForTimeout(500);
      await b.screenshot({ path: `.shots/us-seal-kit/big-${page}.png`, fullPage: true });
      expect(await b.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      const cut = await b.evaluate(() => [...document.querySelectorAll('[data-vote], [data-envelope-state] span, [data-swipe-card=top] *')]
        .filter((el) => { const r = el.getBoundingClientRect(); const card = el.closest('[data-swipe-card]')?.getBoundingClientRect();
          return r.left < 0 || r.right > window.innerWidth || el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== 'inline' || (card && r.bottom > card.bottom + 1); })
        .map((el) => el.textContent));
      expect(cut).toEqual([]);
    }
  });

  await step('the gallery, both themes, at two widths', async () => {
    await a.setViewportSize({ width: 430, height: 880 });
    await b.setViewportSize({ width: 360, height: 780 });
    for (const page of ['pair', 'states', 'envelopes', 'swipe', 'talk']) {
      await a.goto(`http://127.0.0.1:5173${DEMO}?page=${page}&theme=light`);
      await b.goto(`http://127.0.0.1:5173${DEMO}?page=${page}&theme=dark`);
      for (const [p, theme] of [[a, 'light'], [b, 'dark']]) {
        await expect(p.getByRole('heading', { name: 'Seal Kit' })).toBeVisible();
        expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
        await p.waitForTimeout(500);
        await p.screenshot({ path: `.shots/us-seal-kit/page-${page}-${theme}.png`, fullPage: true });
      }
    }
  });
}
