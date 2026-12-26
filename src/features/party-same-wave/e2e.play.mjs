// Two phones in Same Wave: one line each sealed apart in two phases, five Echo seeds, a bottle, the warm-up,
// a reload on both sides, and a live run where one phone watches the other one's marker.
export const timeout = 600;

export default async function ({ a, b, shot, step, expect, reload, open, pair }) {
  const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
  const title = (page) => page.locator('[data-stage="SummaryCard"] h2');
  const settled = (page) => page.locator('[data-stage="RevealStage"][data-phase="settled"]');
  const buoy = (page) => page.getByTestId('buoy');
  const marker = (page) => page.getByTestId('marker');
  const posOf = async (loc) => Number(await loc.getAttribute('data-pos'));
  const route = (page) => new URL(page.url()).pathname;
  const wallet = (page) => page.evaluate(async () => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load('core.wallet');
    return JSON.stringify(db.get('core.wallet', 'wallet')?.data ?? null);
  });
  const fits = async (page, where) => {
    const { over, cut } = await page.evaluate(() => {
      const box = document.querySelector('.oh-screen__body') ?? document.documentElement;
      const ends = [...document.querySelectorAll('[data-end]')].filter((e) => e.offsetParent !== null);
      return {
        over: Math.max(box.scrollWidth - box.clientWidth, document.documentElement.scrollWidth - window.innerWidth),
        cut: ends.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > window.innerWidth || e.getBoundingClientRect().left < 0).map((e) => e.textContent),
      };
    });
    expect(over, `${where} scrolls sideways`).toBeLessThanOrEqual(1);
    expect(cut, `${where} clips an end of the line`).toEqual([]);
  };
  const lobby = async (page) => {
    await open(page, '/');
    await expect(page.getByRole('heading', { name: 'Buoy', exact: true })).toBeVisible();
  };
  /** Steers the marker with the step buttons alone. */
  const steer = async (page, to) => {
    const slider = page.getByRole('slider');
    for (let i = 0; i < 40; i++) {
      const gap = to - Number(await slider.getAttribute('aria-valuenow'));
      if (gap === 0) return;
      await button(page, `${Math.abs(gap) >= 5 ? 5 : 1} to the ${gap < 0 ? 'left' : 'right'}`).click();
    }
    expect(await slider.getAttribute('aria-valuenow')).toBe(String(to));
  };
  const clue = async (page, text, seal = 'Seal my clues') => {
    await page.getByLabel('Your clue').fill(text);
    await button(page, seal).click();
  };

  // ---- 1 to 3: one line each, apart
  await step('the first visit: two games, nothing waiting', async () => {
    await expect(button(a, 'Start a run')).toBeVisible();
    await expect(a.getByText('Nothing sealed yet. Start a run?')).toBeVisible();
    await fits(a, 'the lobby');
  });
  await shot('lobby-first-visit', { only: 'a', fullPage: true });

  let aPos;
  let bPos;
  let first;
  await step('A has a buoy and a clue field in one tap, and is nudged about a number', async () => {
    await button(a, 'One line each').click();
    await expect(buoy(a)).toBeVisible();
    aPos = await posOf(buoy(a));
    first = route(a);
    expect(aPos).toBeGreaterThanOrEqual(5);
    expect(aPos).toBeLessThanOrEqual(95);
    await fits(a, 'the clue view');
    await a.getByLabel('Your clue').fill('one two three four five six');
    await expect(a.getByText('Five words at most.').first()).toBeVisible();
    await expect(button(a, 'Seal my clues')).toHaveCount(0);
    await clue(a, 'seven swans');
    await expect(a.getByText('Numbers give the game away. Name a thing instead?')).toBeVisible();
    await expect(button(a, 'Keep it anyway')).toBeVisible();
  });
  await shot('clue-nudge', { only: 'a' });
  await step('A seals a better one; B sees that something waits, and nothing of it', async () => {
    await a.getByLabel('Your clue').fill('leftover pizza');
    await shot('clue', { only: 'a' });
    await button(a, 'Seal my clues').click();
    await expect(a.getByText('Clues sealed and floating.')).toBeVisible();
    await expect(b.getByText('One line wants your clue')).toBeVisible();
    await expect(b.getByText('leftover pizza')).toHaveCount(0);
  });
  await shot('sealed-and-waiting');
  await step('B gives a clue and at once has A\'s, without the buoy', async () => {
    await b.getByText('One line wants your clue').click();
    await expect(buoy(b)).toBeVisible();
    expect(route(b)).toBe(first);
    bPos = await posOf(buoy(b));
    await clue(b, 'a wobbly unicycle');
    await expect(b.getByText('“leftover pizza”')).toBeVisible();
    await expect(b.getByRole('slider')).toBeVisible();
    await expect(buoy(b)).toHaveCount(0);
    await fits(b, 'the guess view');
  });
  await step('the marker follows a thumb, a tap and the step buttons', async () => {
    const box = await b.getByRole('slider').boundingBox();
    await b.mouse.move(box.x + box.width * 0.5, box.y + 60);
    await b.mouse.down();
    await b.mouse.move(box.x + box.width * 0.8, box.y + 60, { steps: 6 });
    await b.mouse.up();
    expect(Number(await b.getByRole('slider').getAttribute('aria-valuenow'))).toBeGreaterThan(75);
    await b.mouse.click(box.x + 24, box.y + 60);
    await expect(b.getByRole('slider')).toHaveAttribute('aria-valuenow', '0');
    await steer(b, aPos);
  });
  await shot('guess', { only: 'b' });
  await step('B locks in and seals; A finds the clue waiting', async () => {
    await button(b, 'Lock in and seal').click();
    await expect(b.getByText("Markers sealed. The buoys come up when you're both in.")).toBeVisible();
    await lobby(a);
    await a.getByText('One clue is waiting for your marker').click();
    await expect(a.getByText('“a wobbly unicycle”')).toBeVisible();
    await expect(buoy(a)).toHaveCount(0);
  });
  const off = () => (bPos >= 50 ? bPos - 20 : bPos + 20);
  await step('A lands twenty away: open water, and both phones show the same two reveals', async () => {
    await steer(a, off());
    await button(a, 'Lock in and seal').click();
    await expect(settled(a)).toBeVisible();
    await expect(a.locator('[data-band="on"]')).toContainText('Right on the buoy');
    await expect(b.locator('[data-band="on"]')).toContainText('Dead on');
    expect(await posOf(buoy(a))).toBe(aPos);
    await fits(a, 'the reveal');
  });
  await shot('reveal-on', { settle: 900 });
  await step('the second line on both', async () => {
    for (const p of [a, b]) await button(p, 'Next line').click();
    for (const p of [a, b]) {
      await expect(settled(p)).toBeVisible();
      await expect(p.locator('[data-band="open"]')).toContainText('20 apart');
      expect(await posOf(buoy(p))).toBe(bPos);
      expect(await posOf(marker(p))).toBe(off());
    }
  });
  await shot('reveal-open', { settle: 900, fullPage: true });
  await step('one summary, paid once each', async () => {
    for (const p of [a, b]) await button(p, 'See the summary').click();
    for (const p of [a, b]) {
      await expect(title(p)).toHaveText('4 of 8 on the same wave.');
      await expect(p.locator('[data-rewards]')).toBeVisible();
    }
    await button(a, 'See every line').click();
    await expect(a.getByTestId('line')).toHaveCount(2);
    await fits(a, 'the summary');
    await a.locator('[data-stamp="funniest"]').click();
    await expect(a.getByText('Stamped. One per run.')).toBeVisible();
  });
  await shot('buoy-summary', { settle: 1500, fullPage: true });

  // ---- 4: Echo
  /** "wave" cannot answer a seed it belongs to, but no seed is a wave. */
  const five = async (page, word) => {
    for (let i = 0; i < 5; i++) {
      await expect(page.getByRole('img', { name: `Step ${i + 1} of 5` })).toBeVisible();
      await page.getByLabel('First', { exact: true }).fill(word);
      if (i === 0) {
        await page.getByLabel('Second', { exact: true }).fill(word);
        await expect(page.getByText("You've already got that one.")).toBeVisible();
        await page.getByLabel('Second', { exact: true }).fill(page === a ? 'my left sock' : 'old brass band');
      }
      if (i === 1) await shot(`echo-answer-${page === a ? 'a' : 'b'}`, { only: page === a ? 'a' : 'b' });
      await button(page, 'Seal it').click();
    }
  };
  let round;
  await step('A answers five seeds and B later answers the same five', async () => {
    await lobby(a);
    await button(a, 'Five seeds').click();
    await five(a, 'wave');
    await expect(a.getByText("Sealed and floating. The echoes come back when you're both in.")).toBeVisible();
    round = route(a);
    await lobby(b);
    await b.getByText('Five seed words are waiting').click();
    await five(b, 'Waves');
    await expect(settled(b)).toBeVisible();
    expect(route(b)).toBe(round);
    await expect(b.locator('[data-echoes="1"]')).toBeVisible();
    await fits(b, 'the echo reveal');
  });
  await shot('echo-reveal', { settle: 900 });
  await step('both hear five echoes out of fifteen', async () => {
    for (const p of [a, b]) {
      await expect(settled(p)).toBeVisible();
      await button(p, 'Skip to the summary').click();
      await expect(title(p)).toHaveText('5 echoes out of 15.');
    }
    await fits(a, 'the echo summary');
  });
  await shot('echo-summary', { settle: 2200, fullPage: true });

  // ---- 5 and 6: a bottle, and the warm-up
  await step('A writes a bottle; B learns only that one exists', async () => {
    await open(a, '/bottles');
    await a.getByLabel('Left end').fill('Fits in a teacup');
    await a.getByLabel('Right end').fill('Needs its own postcode');
    await button(a, 'Cork it').click();
    await expect(a.getByRole('listitem').filter({ hasText: 'Fits in a teacup' })).toBeVisible();
    await fits(a, 'the bottles');
    await lobby(b);
    await expect(b.getByText(`Some from ${pair.a.name} are out there too`, { exact: false })).toBeVisible();
    await expect(b.getByText('Fits in a teacup')).toHaveCount(0);
  });
  await shot('bottle');
  await step('B warms up with Barnacle', async () => {
    await b.getByText('Warm up with Barnacle').click();
    for (let i = 0; i < 3; i++) {
      await expect(b.getByText(`Line ${i + 1} of 3`)).toBeVisible();
      await steer(b, 40 + i * 10);
      await button(b, 'Lock in').click();
      await expect(b.locator('[data-band]')).toBeVisible();
      if (i === 0) await shot('warmup', { only: 'b', settle: 900 });
      await button(b, i < 2 ? 'Next line' : 'Add it up').click();
    }
    await expect(b.getByText(/^Personal best: \d+ of 12$/)).toBeVisible();
  });
  await shot('warmup-total', { only: 'b' });

  // ---- 7: reload
  await step('a reload shows the same summaries and pays nothing more', async () => {
    const before = await Promise.all([wallet(a), wallet(b)]);
    for (const p of [a, b]) {
      await open(p, first.replace('/f/party-same-wave', ''));
      await reload(p);
      await expect(title(p)).toHaveText('4 of 8 on the same wave.');
      await open(p, round.replace('/f/party-same-wave', ''));
      await reload(p);
      await expect(title(p)).toHaveText('5 echoes out of 15.');
    }
    expect(await Promise.all([wallet(a), wallet(b)])).toEqual(before);
    await lobby(a);
    await expect(a.getByText('1 run · 4 points over 2 lines · 1 right on the buoy')).toBeVisible();
    await expect(a.getByText('1 Echo round · 5 echoes over 5 seeds · 0 triples · best 5 of 15')).toBeVisible();
  });

  // ---- live
  await step('together: A sees B\'s marker move, and the lock brings both to the same reveal', async () => {
    await lobby(b);
    await button(a, 'Start a run').click();
    await a.getByRole('radio', { name: 'One each' }).click();
    await a.getByRole('radio', { name: 'Right now' }).click();
    await shot('new-sheet', { only: 'a' });
    await button(a, 'Start').click();
    await expect(buoy(a)).toBeVisible();
    await b.getByTestId('waiting-stack').getByRole('button').first().click();
    await expect(buoy(b)).toBeVisible();
    await clue(a, 'grandad on roller skates');
    await expect(a.getByText("Sealed. Line one starts when you're both in.")).toBeVisible();
    await clue(b, 'a very polite burglar');
    await button(b, 'Keep it anyway').click();
    await expect(a.getByText(`Straight face. ${pair.b.name} is deciding.`)).toBeVisible();
    await expect(b.getByText('“grandad on roller skates”')).toBeVisible();
    await steer(b, 70);
    await expect(marker(a)).toHaveAttribute('data-pos', '70');
  });
  await shot('live-watch');
  await step('they take turns to the end', async () => {
    await button(b, 'Lock in').click();
    for (const p of [a, b]) await expect(settled(p)).toBeVisible();
    for (const p of [a, b]) await button(p, 'Next line').click();
    await expect(b.getByText(`Straight face. ${pair.a.name} is deciding.`)).toBeVisible();
    await steer(a, 30);
    await button(a, 'Lock in').click();
    for (const p of [a, b]) await expect(settled(p)).toBeVisible();
    for (const p of [a, b]) await button(p, /^(Next line|See the summary)$/, false).click();
    await expect(title(a)).toContainText('of 8 on the same wave.');
    await expect(title(b)).toHaveText(await title(a).textContent());
    await open(a, '/history');
    await expect(a.getByText('Echo · 5 of 15 · one star')).toBeVisible();
  });
  await shot('history', { only: 'a' });
}
