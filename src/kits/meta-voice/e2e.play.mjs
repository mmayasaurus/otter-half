// Two phones: names on both sides, solo-free lines, shared seeds, a notice and a stored line, and no signal.
const PAGE = 'http://127.0.0.1:5173/src/kits/meta-voice/dev/demo.html';
export default async function ({ a, b, shot, step, expect }) {
  await step('both open the copy desk', async () => {
    for (const p of [a, b]) await p.goto(PAGE);
    await expect(a.getByTestId('names')).not.toContainText('nobody yet');
    await expect(b.getByTestId('names')).not.toContainText('nobody yet');
  });
  const [me, partner] = (await a.getByTestId('names').textContent()).split(' / ');
  await step('each phone names the other', async () => {
    await expect(b.getByTestId('names')).toHaveText(`${partner} / ${me}`);
    await expect(a.getByTestId('sent')).toHaveText(`Saved for when ${partner} surfaces.`);
    await expect(b.getByTestId('sent')).toHaveText(`Saved for when ${me} surfaces.`);
  });
  await step('a shared seed gives one line on both phones', async () => {
    await expect(b.getByTestId('shared')).toHaveText(await a.getByTestId('shared').textContent());
  });
  await step('a notice and a stored line composed on A arrive as written on B', async () => {
    await a.evaluate(async () => {
      const [{ say, assertCopy }, { notify }, { db, session }] = await Promise.all([
        import('/src/core/copy/index.ts'), import('/src/core/services/index.ts'), import('/src/core/sdk/index.ts'),
      ]);
      const sender = session.get().me.name;
      const title = say('notice.partner.gift.title', { sender });
      const line = say('feed.bottle', { name: sender });
      assertCopy('notice', title, [sender]);
      assertCopy('feed', line, [sender]);
      await notify.partner({ feature: 'meta-voice', title, kind: 'gift' });
      await db.set('meta-voice.check', 'line', { line });
      await db.flush();
    });
    const read = () => b.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const docs = await db.fetch('meta-voice.check');
      return docs[0]?.data.line ?? null;
    });
    await expect.poll(read).toBe(`${me} left a bottle.`);
    const inbox = () => b.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      return JSON.stringify((await db.fetch('core.inbox')).map((d) => d.data));
    });
    await expect.poll(inbox).toContain(`${me} left you something`);
  });
  await step('the lint answers as you type', async () => {
    await a.getByLabel('Your line').fill('A new question washed up.');
    await expect(a.getByText('Ready to sail.')).toBeVisible();
    await a.getByLabel('Your line').fill('{partner} forgot to play');
    await expect(a.getByText('blame-partner')).toBeVisible();
    await a.getByLabel('Your line').fill('Your partner is waiting');
    await expect(a.getByText('blame-partner')).toBeVisible();
  });
  await step('Plain words and solo change the bank at once', async () => {
    await b.getByRole('tab', { name: 'Line bank' }).click();
    await b.getByRole('button', { name: 'toast', exact: true }).click();
    await expect(b.getByText('Saved for when Alex surfaces.')).toBeVisible();
    await expect(b.getByText('Tucked away.')).toBeVisible();
    await b.getByRole('switch', { name: 'Nobody has joined yet' }).click();
    await expect(b.getByText('Saved for later.', { exact: true })).toBeVisible();
    await b.getByRole('switch', { name: 'Plain words' }).click();
    await expect(b.getByTestId('sent')).toHaveText('Saved. It can be opened any time.');
    await expect(b.getByText('Saved for later.', { exact: true })).toHaveCount(0);
    await expect(b.getByText('Tucked away.')).toHaveCount(0);
    await b.getByRole('button', { name: 'offline', exact: true }).click();
    await expect(b.getByText('No signal', { exact: true })).toBeVisible();
    await expect(b.getByText('At sea', { exact: true })).toHaveCount(0);
    await b.getByRole('button', { name: 'confirm', exact: true }).click();
    await expect(b.getByText('Delete this?', { exact: true })).toBeVisible();
  });
  await shot('copy-desk');
  await step('everything still talks with no signal', async () => {
    await a.context().setOffline(true);
    const lines = await a.evaluate(async () => {
      const { say } = await import('/src/core/copy/index.ts');
      return [say('offline.chip'), say('offline.saved')];
    });
    expect(lines).toEqual(['At sea', "Saved here. It will sail when you're back in range."]);
    await a.context().setOffline(false);
  });
}
