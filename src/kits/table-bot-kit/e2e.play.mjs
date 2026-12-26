// The Tide has no screens. This proves the worker protocol against a real Web Worker, on two phones at once.
export const route = '/src/kits/table-bot-kit/dev/worker-check.html';
export const timeout = 240;

export default async function ({ a, b, shot, step, expect, log }) {
  const results = {};
  for (const [name, page] of [['A', a], ['B', b]]) {
    await step(`phone ${name}: a real worker answers, and so does the page without one`, async () => {
      await expect(page.locator('#root[data-done]')).toHaveCount(1, { timeout: 90_000 });
      const text = await page.locator('#out').textContent();
      log(text);
      if ((await page.locator('#root').getAttribute('data-done')) !== 'yes') throw new Error(text);
      const r = (results[name] = JSON.parse(text));
      if (r.where !== 'worker' || r.worker.info.where !== 'worker') throw new Error('the worker was not used');
      if (r.same !== 10) throw new Error(`only ${r.same} of 10 capped moves matched decide()`);
      if (r.inline.info.where !== 'inline' || r.inline.info.degraded) throw new Error('the fallback did not answer');
      if (!r.workerPair || !r.inlinePair) throw new Error('a hint and a move asked for together were not both answered');
    });
  }
  await step('both phones choose the same moves', async () => {
    expect(results.A.moves).toEqual(results.B.moves);
  });
  await shot('level-cards');
}
