// Two phones, one art kit: the same seed and board give the same printouts, calm effects belong to one phone,
// and the kit works offline and stores nothing. A kit has no route, so both phones open its demo page, which
// draws the signed-in couple's own otters.
export const route = '/src/kits/arcade-board-kit/dev/demo.html?seed=20261225';
export const timeout = 600;

// Scrolling and clicking go through the DOM: Playwright's own versions first wait for two calm animation frames,
// which a machine running many browsers may not give a page that repaints canvases all the time.
const scrollTo = (page, selector) => page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), selector);
const press = (page, name) => page.getByRole('button', { name }).dispatchEvent('click');

/** Do two pictures of a canvas, taken a moment apart, differ? (The gallery only animates what is on screen.) */
async function isMoving(page, id) {
  await scrollTo(page, `#${id}`);
  await page.waitForTimeout(500);
  const grab = () => page.evaluate((x) => document.getElementById(x).toDataURL(), id);
  const first = await grab();
  await page.waitForTimeout(700);
  return (await grab()) !== first;
}

/** For each otter on the crew canvas: is its printed fur and its printed scarf really there? */
const paintedCrew = (page) => page.evaluate(() => {
  const canvas = document.getElementById('crew');
  const k = canvas.width / 330;
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  const has = (hex, from, to) => {
    const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    let hits = 0;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = Math.round(from * k); x < to * k; x++) {
        const o = (y * canvas.width + x) * 4;
        if (data[o + 3] > 250 && want.every((v, i) => Math.abs(data[o + i] - v) < 3)) hits++;
      }
    }
    return hits > 10;
  };
  return document.querySelector('[data-testid=crew-probe]').textContent.split(' ').map((colors, i) => {
    const [fur, , scarf] = colors.split('/');
    return { fur: has(fur, 12 + i * 90, 88 + i * 90), scarf: has(scarf, 12 + i * 90, 88 + i * 90) };
  });
});

const text = (page, id) => page.getByTestId(id).innerText();

export default async function ({ a, b, shot, step, expect, reload, pair, baseUrl, allowErrors }) {
  await step('both phones open the gallery', async () => {
    for (const page of [a, b]) await expect(page.getByTestId('seed')).toHaveText('20261225');
  });

  await step('the same seed and board give identical printouts', async () => {
    const draws = await text(a, 'bag-probe');
    expect(draws.split(' ').length).toBe(30);
    expect(await text(b, 'bag-probe')).toBe(draws);
    const packed = await text(a, 'pack-probe');
    expect(packed.length).toBe(75);
    expect(await text(b, 'pack-probe')).toBe(packed);
  });

  await step('both phones draw both otters in the same colours', async () => {
    // Two real members, not the signed-out stand-ins.
    for (const page of [a, b]) await expect(page.getByTestId('crew-probe')).toContainText(pair.b.member.color);
    const crew = await text(a, 'crew-probe');
    expect(crew.split(' ').length).toBe(2);
    expect(await text(b, 'crew-probe')).toBe(crew);
    // The printout alone would not notice a canvas still showing the stand-ins.
    const real = { fur: true, scarf: true };
    for (const page of [a, b]) await expect.poll(() => paintedCrew(page)).toEqual([real, real]);
    const pixels = (page) => page.evaluate(() => document.getElementById('crew').toDataURL());
    expect((await pixels(a)) === (await pixels(b))).toBe(true);
    for (const page of [a, b]) await scrollTo(page, '#crew');
  });
  await shot('probes');

  await step('calm effects on A leaves B lively', async () => {
    await a.getByRole('switch', { name: 'Calm effects' }).dispatchEvent('click');
    await press(a, 'Shake');
    await press(b, 'Shake');
    await expect(a.getByTestId('shake-probe')).toHaveText('calm \u2014 no shake');
    await expect(b.getByTestId('shake-probe')).toHaveText('medium: 200 ms / 6 px');
    expect(await isMoving(a, 'water-band')).toBe(false);
    expect(await isMoving(b, 'water-band')).toBe(true);
  });
  await shot('calm-a-lively-b');

  await step('the choice survives a reload, on A only', async () => {
    await reload(a);
    await expect(a.getByRole('switch', { name: 'Calm effects' })).toHaveAttribute('aria-checked', 'true');
    await expect(b.getByRole('switch', { name: 'Calm effects' })).toHaveAttribute('aria-checked', 'false');
  });

  await step('a board in play paints no new sprites once it is warm', async () => {
    await scrollTo(b, '#glass-board');
    await b.waitForTimeout(1500);
    // The gallery holds more art than the cache does, so the number painted tells, not the number cached.
    const before = await text(b, 'sprites-painted');
    expect(Number(before)).toBeGreaterThan(0);
    await b.waitForTimeout(3000);
    expect(await text(b, 'sprites-painted')).toBe(before);
    expect(Number(await text(b, 'sprite-count'))).toBeLessThan(201);
  });

  await step('the kit stored no documents', async () => {
    const res = await fetch(`${baseUrl}/api/export`, { headers: { Authorization: `Bearer ${pair.a.token}` } });
    expect(res.status).toBe(200);
    expect((await res.text()).includes('arcade-board-kit')).toBe(false);
  });

  await step('every probe works with the network gone', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|Failed to load resource/);
    await b.context().setOffline(true);
    await press(b, 'Shake');
    await expect(b.getByTestId('shake-probe')).toHaveText('medium: 200 ms / 6 px');
    await scrollTo(b, '[data-testid=pop-field]');
    // A pop lives for 0.7 s, so count it from inside the page, a moment after the tap.
    const pops = await b.evaluate(async () => {
      const button = [...document.querySelectorAll('[data-testid=pop-field] button')][0];
      button.click();
      button.click();
      await new Promise((done) => setTimeout(done, 60));
      return [...document.querySelectorAll('[data-score-pop]')].map((el) => el.textContent);
    });
    expect(pops.length).toBe(2);
    expect(pops.every((text) => text.startsWith('+'))).toBe(true);
    await shot('offline', { only: 'b' });
    expect(await isMoving(b, 'water-band')).toBe(true);
    await b.context().setOffline(false);
  });
}
