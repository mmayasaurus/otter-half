// Two phones: a full Tap Race with a reload mid-race on each side, a solo carry-on after a drop, then
// Same Wavelength across a reload.
export const timeout = 420;

export default async function ({ a, b, shot, step, expect, open }) {
  const ready = (p) => p.getByRole('button', { name: "I'm ready" });
  // Every countdown label this phone shows, with the time it appeared, up to and including "Go!".
  const countdownSeen = (p) =>
    p.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const labels = [];
          const look = () => {
            const text = document.querySelector('[data-testid="live-countdown"] [role="status"]')?.textContent?.replace('Get ready: ', '');
            if (!text || labels.at(-1)?.text === text) return;
            labels.push({ text, at: Date.now() });
            if (text === 'Go!') done(labels);
          };
          const observer = new MutationObserver(look);
          const timer = setTimeout(() => reject(new Error(`no "Go!" — saw: ${labels.map((l) => l.text).join(' ')}`)), 30_000);
          const done = (value) => {
            observer.disconnect();
            clearTimeout(timer);
            resolve(value);
          };
          observer.observe(document.body, { childList: true, subtree: true, characterData: true });
        }),
    );
  // Wait for "Tap!" and tap `n` times from inside the page: the race lasts ten seconds of real time, too short for
  // one browser round trip per tap on a busy machine. 60 ms apart, like a quick pair of thumbs.
  const burst = (p, n) =>
    p.evaluate(async (taps) => {
      const pad = () => [...document.querySelectorAll('button')].find((el) => el.textContent === 'Tap!' && !el.disabled);
      const until = Date.now() + 30_000;
      while (!pad()) {
        if (Date.now() > until) throw new Error('the race never started');
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      for (let i = 0; i < taps; i++) {
        pad()?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
    }, n);
  const count = async (p, id) => Number(await p.getByTestId(id).textContent());

  await step('the menu opens Tap Race and A sees that B is elsewhere', async () => {
    await a.getByRole('button', { name: /Tap Race/ }).click();
    await expect(a.getByTestId('live-lobby')).toHaveAttribute('data-scene', 'nearby');
  });
  await shot('lobby-partner-elsewhere');

  await step('B taps the invitation: both are in one lobby and see each other get ready', async () => {
    // The toast stays for a few seconds only, so B reaches for it from the moment A asks.
    await Promise.all([
      b.getByRole('button', { name: /wants to play Tap Race/ }).click(),
      a.getByRole('button', { name: /^Ask .* to play$/ }).click(),
    ]);
    await expect(a.getByTestId('live-lobby')).toHaveAttribute('data-scene', 'gather');
    await expect(b.getByTestId('live-lobby')).toHaveAttribute('data-scene', 'gather');
    await ready(a).click();
    await expect(b.getByTestId('live-lobby')).toHaveAttribute('data-scene', 'they-wait');
  });
  await shot('lobby-one-ready');

  await step('both ready: the same countdown on both phones, then taps from each show up on both', async () => {
    // Everything timed is watched from inside the pages, so a slow machine cannot make the test miss it.
    const seen = [a, b].map(countdownSeen);
    const taps = [burst(a, 6), burst(b, 4)];
    await ready(b).click();
    const [onA, onB] = await Promise.all(seen);
    for (const labels of [onA, onB]) expect(labels.map((l) => l.text).join(' ')).toMatch(/^(3 )?(2 )?1 Go!$/);
    const skew = Math.abs(onA.at(-1).at - onB.at(-1).at);
    console.log(`        "Go!" landed ${skew} ms apart`);
    expect(skew).toBeLessThan(1000);
    await Promise.all(taps);
    await expect(b.getByTestId('their-taps')).toHaveText('6');
    await expect(a.getByTestId('their-taps')).toHaveText('4');
  });

  await step('B reloads mid-race and comes back into the same race, taps intact', async () => {
    await b.reload();
    await burst(b, 1);
    await expect(b.getByTestId('my-taps')).toHaveText('5');
    await expect(a.getByTestId('their-taps')).toHaveText('5');
  });

  await step('the race ends with the same result on both phones', async () => {
    await expect(a.getByTestId('race-result')).toHaveText('You win!', { timeout: 30000 });
    await expect(b.getByTestId('race-result')).toContainText('wins!', { timeout: 10000 });
    for (const [mine, theirs] of [[a, b], [b, a]]) {
      expect(await count(mine, 'my-taps')).toBe(await count(theirs, 'their-taps'));
    }
    expect(await count(a, 'my-taps')).toBe(6);
  });
  await shot('result');

  await step('rematch, and this time A reloads mid-race: whoever hosted, the race survives', async () => {
    await b.getByRole('button', { name: 'Race again' }).click();
    for (const p of [a, b]) await expect(ready(p)).toBeVisible({ timeout: 10000 });
    await ready(a).click();
    await ready(b).click();
    await Promise.all([burst(a, 3), burst(b, 2)]);
    await expect(b.getByTestId('their-taps')).toHaveText('3');
    await expect(a.getByTestId('their-taps')).toHaveText('2');
    await a.reload();
    await burst(a, 1);
    await expect(a.getByTestId('my-taps')).toHaveText('4');
    await expect(b.getByTestId('their-taps')).toHaveText('4');
    await expect(b.getByTestId('race-result')).toContainText('wins!', { timeout: 30000 });
    await expect(a.getByTestId('race-result')).toHaveText('You win!', { timeout: 10000 });
  });

  await step('B, now the host, walks off after the result: A can still go back to the lobby, and B can return', async () => {
    await open(b, '/');
    await a.getByRole('button', { name: 'Race again' }).click();
    await expect(a.getByTestId('live-lobby')).toHaveAttribute('data-scene', 'nearby', { timeout: 10000 });
    await open(b, '/race');
    await expect(a.getByTestId('live-lobby')).toHaveAttribute('data-scene', 'gather', { timeout: 10000 });
  });

  await step('B leaves mid-race: A is told, and the race is frozen', async () => {
    await ready(a).click();
    await ready(b).click();
    await shot('countdown', { settle: 0 });
    await Promise.all([burst(a, 1), burst(b, 1)]);
    await open(b, '/');
    await expect(a.getByRole('dialog', { name: /^Waiting for/ })).toBeVisible({ timeout: 15000 });
  });
  await shot('partner-dropped', { settle: 0 });

  await step('A carries on and finishes the race alone', async () => {
    await a.getByRole('button', { name: 'Carry on solo now' }).click();
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await expect(a.getByTestId('race-result')).toHaveText('Good paddling!', { timeout: 30000 });
  });

  await step('Same Wavelength: A picks, B sees that A has picked but not what', async () => {
    await open(a, '/wave');
    await open(b, '/wave');
    await a.getByRole('button', { name: '7', exact: true }).click();
    await a.getByRole('button', { name: 'Lock in 7' }).click();
    await expect(a.getByText('It stays sealed until')).toBeVisible();
    await expect(b.getByText('has picked. Your turn!')).toBeVisible();
    await expect(b.getByTestId('wave-reveal')).toHaveCount(0);
    await b.getByRole('button', { name: '8', exact: true }).click();
  });
  await shot('wave-picking');

  await step('A reloads and is still waiting; B locks in and both picks open', async () => {
    await a.reload();
    await expect(a.getByText('It stays sealed until')).toBeVisible({ timeout: 10000 });
    await b.getByRole('button', { name: 'Lock in 8' }).click();
    await expect(a.getByTestId('wave-reveal')).toContainText('So close');
    await expect(b.getByTestId('wave-reveal')).toContainText('+7');
    await expect(a.getByText('has seen this one')).toBeVisible();
  });
  await shot('wave-reveal');

  await step('both tap Next at once: exactly one new round, scored once', async () => {
    await Promise.all([a, b].map((p) => p.getByRole('button', { name: 'Next question' }).click()));
    for (const p of [a, b]) await expect(p.getByText('Round 2 · 7 points together')).toBeVisible();
  });
  await shot('wave-round-2');
}
