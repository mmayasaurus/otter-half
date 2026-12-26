// The frame around the features, on two phones in the real app: tabs, hosting a hidden feature by its address, going
// back, not-found, a reload, and the Raft ending on one phone while the other is in the middle of something.
// Kits may replace whole screens, so this only leans on what the shell itself draws. Pairing through the screens is
// covered by the scenario of meta-onboarding.
export const route = '/';
export const timeout = 300;

const path = (page) => new URL(page.url()).pathname;

export default async function ({ a, b, shot, step, expect, goto, reload, allowErrors }) {
  allowErrors(/\b401\b/); // a phone whose Raft is gone asks once more
  allowErrors('WebSocket is already in CLOSING or CLOSED state');
  const at = (page, want) => expect.poll(() => path(page)).toBe(want);
  const tab = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: new RegExp(`^${name}`) });

  await step('every tab opens its screen and lights up', async () => {
    for (const [name, want] of [['Cove', '/cove'], ['Together', '/together'], ['Play', '/play'], ['Adventure', '/adventure'], ['Home', '/']]) {
      await tab(a, name).click();
      await at(a, want);
      await expect(tab(a, name)).toHaveAttribute('aria-current', 'page');
    }
  });

  await step('a hidden feature opens by its address, without the tab bar', async () => {
    await goto(b, '/f/meta-harness-demo');
    await expect(b.getByRole('heading', { name: 'Pebble Pile' })).toBeVisible();
    await expect(b.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: /^Together/ })).toHaveCount(0);
    await shot('hosted');
  });

  await step('an unknown address says so and leads Home', async () => {
    await goto(a, '/f/no-such-thing');
    await expect(a.getByText('That one is not on this Raft')).toBeVisible();
    await shot('not-found');
    await a.getByRole('button', { name: 'Back to Home' }).click();
    await at(a, '/');
  });

  await step('a reload stays signed in and in place', async () => {
    await tab(a, 'Play').click();
    await at(a, '/play');
    await reload(a);
    await at(a, '/play');
    await expect(tab(a, 'Play')).toHaveAttribute('aria-current', 'page');
  });

  await step('when the Raft is deleted on one phone, the other is told and starts afresh', async () => {
    await a.evaluate(() => import('/src/core/sdk/index.ts').then(({ session }) => session.deleteSpace()));
    for (const page of [a, b]) {
      await expect(page.getByText('This phone is no longer on the Raft')).toBeVisible();
      expect(path(page)).not.toMatch(/^\/(f|play)/);
    }
    await shot('ashore');
  });
}
