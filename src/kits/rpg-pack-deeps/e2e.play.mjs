// Chapters 7 to 9 on two real phones, on the reading bench: a job in two halves done on two different days, or by both in one sitting,
// then remembered on a visit; and every chapter's scenes, cast, foes and gear drawn at 360 and 430 px, in both themes.
const DEMO = '/src/kits/rpg-pack-deeps/dev/demo.html';
export const route = `${DEMO}?ch=ch7&scene=ch7-q-stranger&apart=1`;
export const timeout = 600;

export default async function ({ a, b, step, shot, expect, goto }) {
  const both = [a, b];
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const beat = (page) => page.getByTestId('beat');
  const yarn = (page) => page.getByTestId('yarn');
  const open = async (page) => button(page, 'Open the scene').click();
  const flag = async (page, name) => JSON.parse(await page.getByTestId('flags').getAttribute('data-flags'))[name] ?? 0;
  /** Reads to the end, taking the named choices on the way. Gives back the sections it went through and every word it showed. */
  const read = async (page, picks) => {
    const seen = new Set(), said = [];
    for (let i = 0; i < 200 && !(await yarn(page).count()); i++) {
      if (await beat(page).count()) {
        seen.add(await beat(page).getAttribute('data-section'));
        said.push(await beat(page).innerText());
      }
      const next = button(page, 'Next');
      const pick = page.locator('.rpgu-choice').filter({ hasText: new RegExp(`^(${picks.join('|')})$`) });
      // The first tap only finishes the line when it is still being typed.
      if (await next.count()) await next.click();
      else if (await pick.count()) await pick.first().click();
      else await page.waitForTimeout(100);
    }
    await expect(yarn(page)).toBeVisible();
    return { seen, said: said.join('\n') };
  };

  await a.setViewportSize({ width: 360, height: 740 });
  await b.setViewportSize({ width: 430, height: 932 });

  await step('on two different days: A stands the lantern out, and B finds it there and lights it', async () => {
    await open(a);
    const first = await read(a, ['In the hollow']);
    expect([first.seen.has('hollow'), first.seen.has('light')]).toEqual([true, false]);
    await expect.poll(() => flag(b, 'ch7:stranger')).toBe(1);
    await goto(a, `${DEMO}?ch=ch7&scene=ch7-tend-lantern&apart=1`);
    await open(a);
    expect((await read(a, ['Trim the wick'])).said).not.toContain('second tag');
    await open(b);
    const then = await read(b, ['Use one match']);
    expect([then.seen.has('start'), then.seen.has('hollow'), then.seen.has('lit')]).toEqual([true, false, true]);
    expect(then.said).toContain('The lantern is here already');
    await expect.poll(() => flag(a, 'ch7:stranger')).toBe(2);
    await shot('errand-done');
  });

  await step('the answer is waiting on A\'s next visit', async () => {
    await goto(a, `${DEMO}?ch=ch7&scene=ch7-tend-lantern`);
    await expect.poll(() => flag(a, 'ch7:stranger')).toBe(2);
    await open(a);
    expect((await read(a, ['Trim the wick'])).said).toContain('second tag');
  });

  for (const [ch, id, name, picks, last] of [
    ['ch8', 'ch8-q-unclaimed', 'ch8:unclaimed', ['Use your nose', 'It is a swing'], 'swing'],
    ['ch9', 'ch9-q-spare-chair', 'ch9:chair', ['Set it in the sun', 'All at one go'], 'once'],
  ]) {
    await step(`${id}: with both of them here, one sitting is both halves`, async () => {
      for (const page of both) await goto(page, `${DEMO}?ch=${ch}&scene=${id}`);
      await expect(a.getByTestId('flags')).toHaveAttribute('data-together', 'true', { timeout: 30_000 });
      await open(a);
      const { seen } = await read(a, picks);
      expect([seen.has('leave'), seen.has('second'), seen.has(last)]).toEqual([true, true, true]);
      await expect.poll(() => flag(b, name)).toBe(2);
    });
  }

  for (const [ch, scene] of [['ch7', 'ch7-plan'], ['ch8', 'ch8-plan'], ['ch9', 'ch9-word-back']]) {
    for (const [one, two] of [['light', 'dark'], ['dark', 'light']]) {
      await step(`${ch}: a Crossroads, the cast and the gear, ${one} at 360 and ${two} at 430`, async () => {
        const show = (view) => Promise.all([goto(a, `${DEMO}?ch=${ch}&view=${view}&scene=${scene}&theme=${one}`), goto(b, `${DEMO}?ch=${ch}&view=${view}&scene=${scene}&theme=${two}`)]);
        const fits = async () => {
          for (const page of both) expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
        };
        await show('scene');
        for (const page of both) {
          await open(page);
          for (let i = 0; i < 80 && !(await page.locator('.rpgu-choice').count()); i++) {
            if (await button(page, 'Next').count()) await button(page, 'Next').click();
            else await page.waitForTimeout(100);
          }
          await expect(page.locator('.rpgu-choice')).toHaveCount(4);
        }
        await fits();
        await shot(`${ch}-crossroads-${one}`);
        // The screen scrolls inside itself, so the long sheets are looked at on a very tall phone.
        await a.setViewportSize({ width: 360, height: 2100 });
        await b.setViewportSize({ width: 430, height: 2100 });
        for (const [view, title] of [['cast', 'Who is about'], ['gear', 'Found here']]) {
          await show(view);
          for (const page of both) await expect(page.getByText(title)).toBeVisible();
          await fits();
          await shot(`${ch}-${view}-${one}`);
          if (view === 'cast' && ch !== 'ch9') {
            for (const page of both) await page.getByTestId('snarl').scrollIntoViewIfNeeded();
            await shot(`${ch}-snarl-${one}`);
          }
        }
        await a.setViewportSize({ width: 360, height: 740 });
        await b.setViewportSize({ width: 430, height: 932 });
      });
    }
  }
}
