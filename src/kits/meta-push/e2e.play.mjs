// The demo page on two phones (A light, B dark): every answer a phone can give, and the chip. Then the real app,
// where the runtime and the chip are mounted by the shell: nothing breaks and nothing is offered without a server key.
const demo = '/src/kits/meta-push/dev/demo.html';
export const route = demo;
export const timeout = 600;

export default async function ({ a, b, shot, step, goto, expect }) {
  const both = (fn) => Promise.all([fn(a), fn(b)]);
  const open = (id) => Promise.all([goto(a, `${demo}?theme=light&open=${id}`), goto(b, `${demo}?theme=dark&open=${id}`)]);
  const cta = (p) => p.getByRole('button', { name: 'Turn on nudges' });

  await step('the sheet says what will ring, and "yes" lights the lamp', async () => {
    await open('yes');
    await both((p) => expect(cta(p)).toBeEnabled());
    await a.waitForTimeout(900);
    await shot('sheet');
    await both((p) => cta(p).click());
    await both((p) => expect(p.locator('[data-phase="on"]')).toBeVisible());
    await a.waitForTimeout(450);
    await shot('on');
    await both((p) => expect(p.getByText('The sheet answered: subscribed')).toBeAttached({ timeout: 6000 }));
  });

  await step('"no" shows the way back once', async () => {
    await open('no');
    await both((p) => cta(p).click());
    await both((p) => expect(p.getByText('Open Settings')).toBeVisible());
    await a.waitForTimeout(500);
    await shot('denied');
    await both((p) => p.getByRole('button', { name: 'Got it' }).click());
    await both((p) => expect(p.getByText('The sheet answered: denied')).toBeAttached());
  });

  await step('"Not now" is a real answer', async () => {
    await open('solo');
    await a.waitForTimeout(900);
    await shot('solo');
    await both((p) => p.getByRole('button', { name: 'Not now' }).click());
    await both((p) => expect(p.getByText('The sheet answered: not-asked')).toBeAttached());
  });

  for (const [id, line] of [['offline', 'At sea.'], ['install', 'on your Home Screen'], ['unsupported', 'not part of this Raft yet']]) {
    await step(`no dead button: ${id}`, async () => {
      await open(id);
      await both((p) => expect(p.getByRole('dialog').getByText(line)).toBeVisible());
      await a.waitForTimeout(700);
      await shot(id);
    });
  }

  await step('the chip leads to the sheet', async () => {
    await open('chip');
    await a.waitForTimeout(600);
    await shot('chip');
    await both((p) => p.getByRole('button', { name: 'Tell me more' }).click());
    await both((p) => expect(cta(p)).toBeVisible());
  });

  await step('the whole page fits a phone', async () => {
    await open('');
    for (const [name, title] of [['page-lamp', 'The lamp'], ['page-card', 'In the Locker'], ['page-phone', 'A pretend phone'], ['page-lock', 'On the lock screen']]) {
      await both((p) => p.getByRole('heading', { name: title }).evaluate((el) => el.scrollIntoView({ block: 'start' })));
      await a.waitForTimeout(300);
      await shot(name);
    }
    const wide = await Promise.all([a, b].map((p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)));
    if (wide.some((px) => px > 0)) throw new Error(`the page scrolls sideways: ${wide}`);
  });

  await step('in the real app nothing is offered while the server has no key', async () => {
    await both((p) => goto(p, '/'));
    await a.waitForTimeout(2500);
    await both((p) => expect(p.getByText('Want a wave when')).toHaveCount(0));
    await shot('app');
  });

  await step('the Locker shows this phone, truthfully', async () => {
    await both((p) => goto(p, '/settings/notifications'));
    await both((p) => expect(p.getByRole('heading', { name: 'This phone' })).toBeVisible());
    await both((p) => expect(p.getByText('not part of this Raft yet')).toBeVisible());
    await both((p) => expect(p.getByRole('button', { name: 'Turn on', exact: true })).toHaveCount(0));
    await a.waitForTimeout(1200);
    await shot('locker');
  });
}
