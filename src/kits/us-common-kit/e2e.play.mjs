// Two phones on the kit's demo page: the spec's two-phone scenario (section 10, item 16) and the offline one
// (item 17), plus a stamp taken back, a handoff the partner never sees and a pair moment fired from both.
//   node scripts/play.mjs us-common-kit                 --theme dark | --w 360 | --reduced-motion
export const route = '/src/kits/us-common-kit/dev/demo.html';
export const timeout = 420;

const PICNIC = 'Picnic at the old pier';

export default async function ({ a, b, shot, step, expect, log }) {
  const part = (p, id) => p.locator(`[data-part="${id}"]`);
  const show = (p, id) => part(p, id).scrollIntoViewIfNeeded();
  const name = async (p) => (await p.getByText(/^Signed in as/).textContent()).match(/as (\S+?),/)[1];
  const [nameA, nameB] = [await name(a), await name(b)];
  const thread = (p, n) => part(p, 'refs').getByRole('button', { name: new RegExp(`^Comments on ${PICNIC}, ${n}`) });

  await step('nothing scrolls sideways', async () => {
    for (const p of [a, b]) {
      expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      expect(await p.locator('main').evaluate((el) => el.parentElement.scrollWidth - el.parentElement.clientWidth)).toBeLessThanOrEqual(0);
    }
  });
  await shot('top');

  await step('A comments; the count reaches B, with a dot', async () => {
    await thread(a, 0).click();
    await expect(a.getByText('Nothing here yet')).toBeVisible();
    await a.getByPlaceholder('Add a note…').fill('bring the blanket');
    const sent = Date.now();
    await a.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(thread(b, `1, new from ${nameA}`)).toBeVisible({ timeout: 8000 });
    log(`the count reached the other phone in ${Date.now() - sent} ms (measured from outside the browsers)`);
  });
  await step('the notice waits for B while A keeps the thread open, and goes when B reads it', async () => {
    const inbox = (p) => part(p, 'refs').getByRole('list', { name: 'Inbox' });
    await expect(inbox(b)).toContainText(`${nameA} wrote on ${PICNIC}`);
    await b.waitForTimeout(1500); // long enough for A's open sheet to have taken it away
    await expect(inbox(b)).toContainText(`${nameA} wrote on ${PICNIC}`);
    await thread(b, 1).click();
    await expect(b.getByText('bring the blanket')).toBeVisible();
    await b.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(b.getByRole('dialog')).toHaveCount(0);
    await expect(inbox(b)).not.toContainText('wrote on');
  });

  await step('B reads it, answers with a sticker, and the dot is gone', async () => {
    await thread(b, 1).click();
    await expect(b.getByText('bring the blanket')).toBeVisible();
    const height = async () => (await b.getByRole('dialog').boundingBox()).height;
    const before = await height();
    await b.getByRole('button', { name: 'Stickers', exact: true }).click();
    // The grid takes the conversation's room, not the page's, and never covers the newest comment.
    await expect.poll(async () => {
      const words = await b.getByText('bring the blanket').boundingBox();
      const field = await b.getByPlaceholder('Add a note…').boundingBox();
      return words.y + words.height <= field.y;
    }).toBe(true);
    expect(Math.abs((await height()) - before)).toBeLessThan(90);
  });
  await shot('thread-and-stickers');
  await step('the sticker arrives in the open sheet', async () => {
    await b.getByRole('dialog').getByRole('img', { name: 'Yes!' }).click();
    await b.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(a.getByRole('dialog').getByRole('img', { name: 'Yes!' })).toBeVisible();
  });
  await shot('thread-both');
  await step('both close it: no dot on either phone', async () => {
    for (const p of [a, b]) {
      await p.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
      await expect(p.getByRole('dialog')).toHaveCount(0);
      await expect(part(p, 'refs').getByRole('button', { name: `Comments on ${PICNIC}, 2`, exact: true })).toBeVisible();
    }
  });

  await step("A removes a comment and undoes it: B's notice stays; removed for good, it goes", async () => {
    const inbox = part(b, 'refs').getByRole('list', { name: 'Inbox' });
    // A's earlier words keep a notice alive, so this is a thread where the slip is all A has said.
    const other = part(a, 'refs').getByRole('button', { name: /^Comments on/ }).last();
    await other.click();
    const sheet = a.getByRole('dialog');
    await sheet.getByPlaceholder('Add a note…').fill('wrong thread, sorry');
    await sheet.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(inbox).toContainText(`${nameA} wrote on`);
    const remove = async () => {
      await sheet.locator('[data-comment="mine"]').getByRole('button', { name: 'More' }).click();
      await a.getByRole('menuitem', { name: 'Remove' }).click();
      await expect(sheet.locator('[data-comment="mine"]')).toHaveCount(0);
    };
    await remove();
    await a.getByRole('button', { name: 'Undo' }).click();
    await expect(sheet.getByText('wrong thread, sorry')).toBeVisible();
    await a.waitForTimeout(7500);
    await expect(inbox).toContainText(`${nameA} wrote on`);
    await remove();
    await expect(inbox).not.toContainText('wrote on', { timeout: 15000 });
    await sheet.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(sheet).toHaveCount(0);
  });

  await step('B reacts with an otter and A sees the chip', async () => {
    await part(b, 'refs').getByRole('button', { name: 'React', exact: true }).click();
    await part(b, 'refs').getByRole('button', { name: 'otter', exact: true }).click();
    await expect(part(a, 'refs').getByRole('button', { name: new RegExp(`^${nameB}'s reaction: otter`) })).toBeVisible();
    await part(a, 'refs').getByRole('button', { name: new RegExp(`^${nameB}'s reaction: otter`) }).click();
    await expect(part(b, 'refs').getByRole('button', { name: /^Both of you: otter/ })).toBeVisible();
  });
  await shot('reactions', { settle: 400 });

  await step('A taps "I saw that"; B is told', async () => {
    await show(a, 'thanks');
    await part(a, 'thanks').locator('[data-job="theirs"]').getByRole('button', { name: 'I saw that' }).click();
    await expect(part(b, 'thanks').locator('[data-job="mine"]').getByText(`${nameA} saw that`)).toBeVisible();
    await show(b, 'thanks');
  });
  await shot('stamp', { settle: 350 });
  await step('taking it back removes it from both phones', async () => {
    const mine = part(a, 'thanks').locator('[data-job="theirs"]');
    await mine.getByRole('button', { name: 'Take it back' }).or(mine.getByRole('button', { name: /Seen/ })).first().waitFor();
    if (await mine.getByRole('button', { name: 'Add a current' }).count()) await expect(mine.getByRole('button', { name: 'Add a current' })).toHaveCount(0, { timeout: 8000 });
    await mine.getByRole('button', { name: /Seen/ }).click();
    await mine.getByRole('button', { name: 'Take it back' }).click();
    await expect(part(b, 'thanks').getByText(`${nameA} saw that`)).toHaveCount(0);
  });

  await step('A puts up fog and asks for space; B sees it and what it means', async () => {
    await show(a, 'sky');
    await part(a, 'sky').getByRole('button', { name: 'Put up fog' }).click();
    const badge = part(b, 'sky').getByRole('button', { name: `${nameA}'s sky: Foggy, would help: some space` }).first();
    await expect(badge).toBeVisible();
    await badge.click();
    await expect(b.getByRole('dialog').getByText("Can't think straight")).toBeVisible();
  });
  await shot('sky');

  await step('A waves three times; the first lands on B; then the button rests', async () => {
    await b.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    // Whatever the time is where this runs, it is the middle of the day for both of them.
    await part(a, 'skies').getByRole('button', { name: 'Midday for both' }).click();
    await expect(part(a, 'waves')).toBeVisible();
    const wave = part(a, 'waves').getByRole('button', { name: /^Send a wave/ });
    await wave.click();
    await a.getByRole('dialog').getByRole('button', { name: 'A splash' }).click();
    await expect(b.locator('[data-wave-landing]')).toContainText(`${nameA} splashed you`);
  });
  await shot('wave-landing', { settle: 0 });
  await step('three is all', async () => {
    await expect(a.getByRole('dialog')).toHaveCount(0);
    for (const tile of ['A wave', 'A splash']) {
      await part(a, 'waves').getByRole('button', { name: /^Just hi/ }).click();
      await a.getByRole('dialog').getByRole('button', { name: tile }).click();
      await expect(a.getByRole('dialog')).toHaveCount(0);
    }
    await expect(part(a, 'waves').getByRole('button', { name: "Today's three waves are out at sea" }).first()).toBeDisabled();
  });

  await step('apart mode on one phone shows Two Skies on both', async () => {
    for (const p of [a, b]) await expect(p.getByRole('region', { name: 'Two skies' })).toHaveCount(0);
    await show(a, 'skies');
    await part(a, 'skies').getByRole('button', { name: 'You two' }).click();
    await a.getByRole('switch', { name: "We're apart right now" }).click();
    await expect(a.getByRole('switch', { name: "We're apart right now" })).toBeChecked();
  });
  await step('together since, typed key by key: only the finished date is saved, and no milestone fires for it today', async () => {
    const sheet = a.getByRole('dialog');
    const field = sheet.getByLabel('Together since');
    const year = new Date().getUTCFullYear() - 1;
    const slip = new Date().toISOString().slice(5, 10);
    await field.fill(`${year}-${slip === '02-29' ? '02-28' : slip}`);
    await expect(sheet.getByText('365 days together').or(sheet.getByText('366 days together'))).toBeVisible();
    await field.focus();
    await a.keyboard.type('06102023');
    await field.blur();
    await expect(field).toHaveValue('2023-06-10');
    await part(b, 'skies').getByRole('button', { name: 'You two' }).click();
    await expect(b.getByRole('dialog').getByLabel('Together since')).toHaveValue('2023-06-10');
    await expect(part(a, 'keep').locator('[data-keepsakes]')).not.toContainText('together');
  });
  await shot('profile-sheet');
  await step('at twice the text size the year and the comment box stay readable', async () => {
    const scale = (p, size) => p.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
    for (const p of [a, b]) await scale(p, '200%');
    const field = await b.getByRole('dialog').getByLabel('Together since').boundingBox();
    expect(field.width).toBeGreaterThan(200); // the whole date and the picker's icon, at 360 px
    await a.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await thread(a, 2).click();
    expect((await a.getByPlaceholder('Add a note…').boundingBox()).width).toBeGreaterThan(200);
  });
  await shot('large-text');
  await step('and back', async () => {
    for (const p of [a, b]) {
      await p.evaluate(() => { document.documentElement.style.fontSize = ''; });
      await p.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
      await expect(p.getByRole('dialog')).toHaveCount(0);
    }
  });
  await step('and the skies are there', async () => {
    for (const p of [a, b]) await expect(p.getByRole('region', { name: 'Two skies' })).toBeVisible();
    await part(a, 'skies').getByRole('button', { name: 'Far apart' }).click();
    for (const p of [a, b]) {
      await expect(p.getByRole('region', { name: 'Two skies' }).locator('.uck-sky[data-phase="night"]')).toHaveCount(1);
      await show(p, 'skies');
      // The time is never behind the otter.
      const clash = await p.evaluate(() => [...document.querySelectorAll('.uck-sky')].some((sky) => {
        const range = document.createRange();
        range.selectNodeContents(sky.querySelector('[data-clock]'));
        // Width from the words, height from their line: the font's own box reaches well past the visible digits.
        const right = range.getBoundingClientRect().right;
        const line = sky.querySelector('[data-clock]').getBoundingClientRect();
        const otter = sky.querySelector('[data-otter]').getBoundingClientRect();
        return right > otter.left && line.bottom > otter.top + 1;
      }));
      expect(clash).toBe(false);
    }
  });
  await shot('two-skies', { settle: 2300 });

  await step('with reduced motion on, nothing loops', async () => {
    for (const p of [a, b]) {
      const looping = await p.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches
        ? document.getAnimations().filter((x) => x.playState === 'running' && x.effect?.getTiming().iterations === Infinity).map((x) => x.animationName ?? 'animation')
        : []);
      expect(looping).toEqual([]);
    }
  });

  await step('both answered: one count, however many phones say so', async () => {
    for (const p of [a, b]) await part(p, 'moments').getByRole('button', { name: 'Both answered' }).click();
    for (const p of [a, b]) await expect(part(p, 'moments').getByText('questionsTogether: 1')).toBeVisible();
  });

  await step('a handoff reaches the form on my phone and never the partner', async () => {
    await part(a, 'keep').getByRole('button', { name: 'Plan it' }).click();
    await expect(part(a, 'keep').locator('[data-draft]')).toContainText('Picnic at the old pier, 90 minutes');
    await expect(part(b, 'keep').locator('[data-draft]')).toHaveCount(0);
    await part(a, 'keep').locator('[data-draft]').getByRole('button', { name: 'Done' }).click();
    await expect(part(a, 'keep').locator('[data-draft]')).toHaveCount(0);
  });

  await step('offline, A comments, reacts, keeps something and edits the profile', async () => {
    await a.context().setOffline(true);
    await part(a, 'keep').getByRole('button', { name: 'Keep this' }).click();
    await expect(part(a, 'keep').getByRole('status', { name: "Will sync when you're back online" })).toBeVisible();
    await part(a, 'refs').getByRole('button', { name: 'Change your reaction' }).click();
    await part(a, 'refs').getByRole('button', { name: 'fire', exact: true }).click();
    await expect(part(a, 'refs').getByRole('button', { name: /^Your reaction: fire/ })).toBeVisible();
    await part(a, 'skies').getByRole('button', { name: 'You two' }).click();
    await a.getByRole('dialog').getByRole('radio', { name: 'Wednesday' }).click();
    await expect(a.getByRole('dialog').getByRole('status', { name: "Will sync when you're back online" })).toBeVisible();
    await a.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await thread(a, 2).click();
    await a.getByPlaceholder('Add a note…').fill('and the plums');
    await a.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(a.getByRole('dialog').getByText('and the plums')).toBeVisible();
    await expect(a.getByRole('dialog').getByRole('status', { name: "Will sync when you're back online" })).toBeVisible();
    await expect(thread(b, 2)).toBeVisible();
  });
  await shot('offline');

  await step('back online: all four arrive and the little waves go', async () => {
    await a.context().setOffline(false);
    await expect(thread(b, `3, new from ${nameA}`)).toBeVisible({ timeout: 30000 });
    await expect(part(b, 'refs').getByRole('button', { name: new RegExp(`^${nameA}'s reaction: fire`) })).toBeVisible();
    await expect(part(b, 'keep').locator('[data-keepsakes]')).toContainText(PICNIC);
    await part(b, 'skies').getByRole('button', { name: 'You two' }).click();
    await expect(b.getByRole('dialog').getByRole('radio', { name: 'Wednesday' })).toBeChecked();
    const waves = (where) => where.getByRole('status', { name: "Will sync when you're back online", includeHidden: true });
    await expect(waves(a.getByRole('dialog'))).toHaveCount(0); // the comment
    await expect(waves(part(a, 'keep'))).toHaveCount(0); // the keepsake
    await a.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await part(a, 'skies').getByRole('button', { name: 'You two' }).click();
    await expect(a.getByRole('dialog').getByRole('radio', { name: 'Wednesday' })).toBeChecked();
    await expect(waves(a.getByRole('dialog'))).toHaveCount(0); // the profile
    await expect(waves(a.locator('body'))).toHaveCount(2); // the two samples in the art card, and nothing else
  });
  await shot('back-online');
}
