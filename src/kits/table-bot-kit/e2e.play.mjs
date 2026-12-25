// The Tide has no screens. This proves the worker protocol against a real Web Worker, on two real browser pages.
export default async function ({ a, b, step, expect }) {
  const url = 'http://127.0.0.1:5173/src/kits/table-bot-kit/dev/worker-check.html';
  const results = [];
  for (const [name, page] of [['A', a], ['B', b]]) {
    await step(`phone ${name}: a real worker answers`, async () => {
      await page.goto(url);
      await expect(page.locator('#out[data-done]')).toBeVisible({ timeout: 60_000 });
      const text = await page.locator('#out').textContent();
      console.log(text);
      const r = JSON.parse(text);
      if (r.where !== 'worker' || r.worker.info.where !== 'worker') throw new Error('the worker was not used');
      if (r.same !== 10) throw new Error(`only ${r.same} of 10 capped moves matched decide()`);
      if (r.inline.info.where !== 'inline' || r.inline.info.degraded) throw new Error('the fallback did not answer');
      results.push(r);
    });
  }
}
