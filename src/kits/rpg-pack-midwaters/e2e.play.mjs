// Chapters 4 to 6 on two real phones, on the reading bench: the words arrive, a pair errand hands each Tender a different half, a choice made
// on one phone is remembered on the other, and every chapter's cast, foes and gear are drawn at 360 and 430 px, in both themes.
const DEMO = '/src/kits/rpg-pack-midwaters/dev/demo.html';
export const route = `${DEMO}?ch=ch4&scene=ch4-q-see-also`;
export const timeout = 600;

export default async function ({ a, b, step, shot, expect, goto }) {
  const both = [a, b];
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const beat = (page) => page.getByTestId('beat');
  const open = async (page) => button(page, 'Open the scene').click();
  const flags = async (page) => JSON.parse(await page.getByTestId('flags').getAttribute('data-flags'));
  /** Next, until `until` is on the page; a choice on the way is an error of the scenario. */
  const on = async (page, until) => {
    for (let i = 0; i < 60; i++) {
      if (await until.count()) return;
      const next = button(page, 'Next');
      // The first tap only finishes the line when it is still being typed.
      if (await next.count()) await next.click();
      else await page.waitForTimeout(100);
    }
    await expect(until).toBeVisible();
  };
  const yarn = (page) => page.getByTestId('yarn');
  const sections = async (page) => {
    const seen = new Set();
    for (let i = 0; i < 60 && !(await yarn(page).count()); i++) {
      if (await beat(page).count()) seen.add(await beat(page).getAttribute('data-section'));
      if (await button(page, 'Next').count()) await button(page, 'Next').click();
    }
    await expect(yarn(page)).toBeVisible();
    return seen;
  };
  const errands = [
    ['ch4', 'ch4-q-see-also', 'Look for the lamp', 'lamp', 'card', 'see-also'],
    ['ch5', 'ch5-q-half-a-recipe', 'The Steep kitchen', 'steep', 'simmer', 'half-recipe'],
    ['ch6', 'ch6-q-a-good-story', 'Tell the start', 'first', 'last', 'half-story'],
  ];

  await a.setViewportSize({ width: 360, height: 740 });
  await b.setViewportSize({ width: 430, height: 932 });

  for (const [ch, id, label, mine, left, flag] of errands) {
    await step(`${id}: A picks a half, and B is handed the other one`, async () => {
      if (ch !== 'ch4') for (const page of both) await goto(page, `${DEMO}?ch=${ch}&scene=${id}`);
      await open(a);
      await on(a, button(a, label));
      if (ch === 'ch4') await shot('errand-choice', { only: 'a' });
      await button(a, label).click();
      const saw = await sections(a);
      expect([saw.has(mine), saw.has(left)]).toEqual([true, false]);
      await expect.poll(async () => (await flags(b))[flag]).toBeGreaterThan(0);
      await open(b);
      const then = await sections(b);
      expect([then.has(mine), then.has(left)]).toEqual([false, true]);
    });
  }

  await step('what B decides about the Spoon is remembered on A\'s phone', async () => {
    await goto(b, `${DEMO}?ch=ch4&scene=ch4-q-spoon`);
    await open(b);
    await on(b, button(b, 'Talk about soup'));
    await button(b, 'Talk about soup').click();
    await sections(b);
    await goto(a, `${DEMO}?ch=ch4&scene=ch4-tend-3`);
    await expect.poll(async () => (await flags(a)).spoon).toBe(2);
    await open(a);
    await on(a, a.getByRole('group', { name: /big tureen/ }));
  });

  for (const [ch, scene, choice] of [['ch4', 'ch4-b2', 'By the proper form'], ['ch5', 'ch5-b2', 'Hear Sorrel out'], ['ch6', 'ch6-b2', 'One more day']]) {
    for (const [one, two] of [['light', 'dark'], ['dark', 'light']]) {
      await step(`${ch}: a Crossroads, the cast and the gear, ${one} at 360 and ${two} at 430`, async () => {
        const show = async (view) => {
          await Promise.all([goto(a, `${DEMO}?ch=${ch}&view=${view}&scene=${scene}&theme=${one}`), goto(b, `${DEMO}?ch=${ch}&view=${view}&scene=${scene}&theme=${two}`)]);
        };
        const fits = async () => {
          for (const page of both) expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
        };
        await show('scene');
        for (const page of both) {
          await open(page);
          await on(page, page.locator('.rpgu-choice').first());
        }
        for (const page of both) await expect(page.getByRole('button', { name: choice })).toBeVisible();
        await fits();
        await shot(`${ch}-crossroads-${one}`);
        // The screen scrolls inside itself, so the long sheets are looked at on a very tall phone.
        await a.setViewportSize({ width: 360, height: 1900 });
        await b.setViewportSize({ width: 430, height: 1900 });
        for (const [view, title] of [['cast', 'Who is about'], ['gear', 'Found here']]) {
          await show(view);
          for (const page of both) await expect(page.getByText(title)).toBeVisible();
          await fits();
          await shot(`${ch}-${view}-${one}`);
        }
        await a.setViewportSize({ width: 360, height: 740 });
        await b.setViewportSize({ width: 430, height: 932 });
      });
    }
  }
}
