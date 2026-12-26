// Two phones: hide with a note while the other is away, crack without them, no word about how they did, the round card on
// both, a second match played at the same moment, and the Tide's daily code. --unpaired: the daily code alone, without signal.
export const timeout = 420;

const THINGS = ['Crab', 'Fish', 'Jelly', 'Kelp', 'Scallop', 'Whelk'];
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const tap = (p, name) => button(p, name).click();
const lobby = (p) => p.locator('[data-lobby]');
const pane = (p, name) => p.locator(`[data-pane="${name}"]`);
const rows = (p) => p.locator('[data-stack] [data-row]');
const nameOf = (p) => p.locator('[data-side="me"] .truncate').first().innerText();
const DAILY = '/f/table-code-breaker/daily';

/** Documents of one collection as the server gives them to this partner. */
const docsOf = (page, token, coll) => page.evaluate(async ([t, c]) => {
  const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`${c}: ${res.status}`);
  return (await res.json()).docs;
}, [token, coll]);

async function fill(p, code) {
  for (const digit of code) await p.locator('[data-palette]').getByRole('button', { name: THINGS[digit], exact: true }).click();
}
async function lock(p) {
  const go = button(p, /^Lock it in/);
  await go.click();
}

// a small solver of its own, so that nothing here leans on the code under test
const all = Array.from({ length: 1296 }, (_, i) => i.toString(6).padStart(4, '0'));
function marksOf(secret, guess) {
  let e = 0;
  let both = 0;
  for (let i = 0; i < 4; i++) if (secret[i] === guess[i]) e += 1;
  for (const d of '012345') both += Math.min(secret.split(d).length, guess.split(d).length) - 1;
  return `${e}/${both - e}`;
}

export default async function ({ a, b, pair, shot, step, expect, reload, goto, allowErrors, log }) {
  /** Guesses whatever still fits, reading the marks off the rows. */
  const solveDaily = async (p, from = 0) => {
    let left = all;
    let n = await rows(p).count();
    const read = async (i) => {
      const row = rows(p).nth(i);
      const guess = await row.locator('[data-sym]').evaluateAll((els) => els.map((el) => el.getAttribute('data-sym')).join(''));
      const marks = `${await row.getAttribute('data-e')}/${await row.getAttribute('data-n')}`;
      left = left.filter((c) => marksOf(c, guess) === marks);
      return marks;
    };
    for (let i = 0; i < n; i++) await read(i);
    for (;;) {
      await fill(p, left[(from * 37) % left.length]);
      await tap(p, 'Lock it in');
      await expect(p.locator(`[data-row="${n + 1}"]`).first()).toBeVisible();
      const marks = await read(n).catch(() => '4/0');
      n += 1;
      if (marks === '4/0' || n >= 10) return n;
    }
  };
  const fits = async (p) => {
    const over = await p.evaluate(() => ({ x: document.scrollingElement.scrollWidth - innerWidth, y: document.scrollingElement.scrollHeight - innerHeight }));
    expect(over.x).toBeLessThanOrEqual(1);
    expect(over.y).toBeLessThanOrEqual(1);
  };

  if (!b) {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
    await step('alone: the lobby has the daily door', async () => {
      await expect(a.locator('[data-daily-door]')).toContainText('A fresh four every day');
      await shot('alone');
      await a.locator('[data-daily-door]').click();
      await expect(a.locator('[data-daily="play"]')).toBeVisible();
      await expect(a.locator('[data-daily-line]')).toHaveText('Four sea things, hidden by the Tide.');
    });
    await step('alone, in flight mode: the daily code plays to its end', async () => {
      await a.context().setOffline(true);
      const used = await solveDaily(a);
      log(`cracked in ${used}`);
      await expect(a.locator('[data-daily-result]')).toContainText(`Cracked in ${used}. The Tide took`);
      await expect(a.locator('[data-daily="mine"]')).not.toContainText('result shows here');
      await a.context().setOffline(false);
      await shot('alone-done');
      await reload(a);
      await expect(a.locator('[data-daily-result]')).toContainText(`Cracked in ${used}.`);
    });
    return;
  }

  const row = (p) => lobby(p).getByRole('button', { name: /With / }).first();
  let nameA;
  let nameB;

  await step('A hides a code with a note while B is elsewhere', async () => {
    await goto(b, '/');
    await tap(a, 'New game');
    await a.getByRole('radio', { name: /^Single round/ }).click();
    await shot('new-game', a);
    await tap(a, 'Set the table');
    await expect(pane(a, 'hide')).toBeVisible();
    await expect(button(a, /^Lock it in/)).toBeDisabled();
    await fill(a, '0012');
    await tap(a, 'Slip in a note');
    await a.getByRole('textbox').fill('No crabs were harmed.');
    await shot('note', a);
    await tap(a, 'Tuck it in');
    await expect(button(a, /^Lock it in/)).toBeEnabled();
    await fits(a);
    await shot('hide', a);
    await lock(a);
    await expect(pane(a, 'waiting')).toBeVisible();
    await expect(a.locator('[data-waiting]')).toContainText('will find it when they next look in');
    await expect(a.locator('[data-daily-door]')).toBeVisible();
    await shot('waiting', a);
    nameA = await nameOf(a);
  });
  const id = new URL(a.url()).searchParams.get('m');

  await step('B has one item, finds the note, and hides one too', async () => {
    await expect.poll(async () => (await docsOf(b, pair.b.token, 'core.inbox')).filter((d) => JSON.stringify(d.data ?? {}).includes(id)).length).toBe(1);
    await goto(b, '/f/table-code-breaker');
    await expect(lobby(b)).toContainText('Your go');
    await row(b).click();
    await expect(b.locator('[data-note]')).toHaveText('No crabs were harmed.');
    await shot('arrival', b);
    await expect(pane(b, 'hide')).toBeVisible();
    nameB = await nameOf(b);
    await fill(b, '4225');
    await lock(b);
    await expect(pane(b, 'crack')).toBeVisible();
    await expect(b.locator('[data-note]')).toHaveText('No crabs were harmed.');
  });

  await step('A puts the phone away; B cracks the code alone', async () => {
    await tap(a, 'Back');
    await expect(lobby(a)).toBeVisible();
    for (const [i, [guess, e, n]] of [['0123', 1, 2], ['0145', 1, 1], ['0014', 3, 0]].entries()) {
      await fill(b, guess);
      await expect(button(b, /^Lock it in/)).toContainText("Can't be taken back");
      await lock(b);
      await expect(rows(b)).toHaveCount(i + 1);
      await expect(rows(b).nth(i)).toHaveAttribute('data-e', String(e));
      await expect(rows(b).nth(i)).toHaveAttribute('data-n', String(n));
      await expect(b.locator('[data-tray]')).toHaveAttribute('data-tray', '----');
      await expect(b.locator('[data-pane="crack"][data-live="true"]')).toBeVisible();
    }
    // nothing on the page gives the code away
    const things = await b.locator('[data-pane] [data-sym]').evaluateAll((els) => els.filter((el) => !el.closest('[data-row]')).length);
    expect(things).toBe(0);
    await b.getByRole('button', { name: /Copy guess 1 to the tray/ }).click();
    await expect(b.locator('[data-caption]')).toContainText("You've tried that one. It's guess 1.");
    await expect(button(b, /^Lock it in/)).toBeDisabled();
    await fits(b);
    await shot('crack', b);
    for (let i = 0; i < 4; i++) await tap(b, 'Clear last');
    await fill(b, '0012');
    await lock(b);
    await expect(pane(b, 'after')).toBeVisible();
    await expect(pane(b, 'after')).toContainText('Cracked in 4.');
    await shot('after', b);
    await tap(b, 'Carry on');
    await expect(pane(b, 'waiting')).toContainText('versus your code');
  });

  await step('A comes back: B is done, and that is all A learns', async () => {
    await a.evaluate(() => {
      const seen = (window.__steps = new Set());
      const note = () => {
        for (const el of document.querySelectorAll('[data-catchup], [data-caption], [data-status], [data-pane]')) seen.add(el.textContent);
        requestAnimationFrame(note);
      };
      note();
    });
    await row(a).click();
    await expect(a.locator('[data-pane="crack"][data-live="true"]')).toBeVisible();
    const seen = await a.evaluate(() => [...window.__steps].join('\n'));
    expect(seen).not.toMatch(/Cracked in|cracks it|snug, |[0-9] guesses/i);
    expect(await a.locator('[data-pane]').innerText()).not.toMatch(/\b4 guesses|cracked/i);
    await expect(a.locator('[data-counter]')).toHaveText('guess 1/10');
    await shot('fresh-crack', a);
  });

  await step('A guesses while B watches it live', async () => {
    for (const [i, guess] of ['0011', '2233', '4252'].entries()) {
      await fill(a, guess);
      await lock(a);
      await expect(rows(a)).toHaveCount(i + 1);
      await expect(rows(b)).toHaveCount(i + 1);
      await expect(a.locator('[data-pane="crack"][data-live="true"]')).toBeVisible();
    }
    await shot('watching');
    await reload(a);
    await expect(rows(a)).toHaveCount(3);
    await fill(a, '4225');
    await lock(a);
  });

  await step('the round card and a draw on both phones', async () => {
    for (const p of [a, b]) {
      await expect(p.locator('[data-headline]')).toBeVisible();
      await expect(p.locator('[data-result-body]')).toContainText('Guesses in all');
      await expect(p.locator('[data-result-body]')).toContainText('Both cracked in four or fewer, same round');
    }
    await shot('result');
    for (const p of [a, b]) {
      await tap(p, 'Look at the board');
      await expect(pane(p, 'over')).toBeVisible();
      await expect(p.locator('[data-lane="mine"] [data-row]')).toHaveCount(4);
      await expect(p.locator('[data-lane="theirs"] [data-row]')).toHaveCount(4);
    }
    await a.waitForTimeout(900);
    await shot('round-card');
    const paid = async () => (await docsOf(a, pair.a.token, 'core.grants')).filter((d) => JSON.stringify(d).includes(id) && d.data?.shells).map((d) => d.data.shells);
    await expect.poll(paid).toEqual([4, 4]);
  });

  await step('Classic: a hidden code comes back until it was seen, then both play at the same moment', async () => {
    await goto(a, '/f/table-code-breaker?new=1&mode=partner');
    await a.getByRole('radio', { name: /^Classic/ }).click();
    await tap(a, 'Set the table');
    await expect(pane(a, 'hide')).toBeVisible();
    await tap(a, 'Surprise me');
    await lock(a);
    await expect(pane(a, 'waiting')).toBeVisible();
    await tap(a, 'Take it back');
    await expect(pane(a, 'hide')).toBeVisible();
    await expect(a.locator('[data-tray]')).toHaveAttribute('data-tray', '----');
    await fill(a, '5310');
    await lock(a);
    await expect(pane(a, 'waiting')).toBeVisible();
    await goto(b, `/f/table-code-breaker?m=${new URL(a.url()).searchParams.get('m')}`);
    await expect(b.locator('[data-pane="hide"][data-live="true"]')).toBeVisible();
    await fill(b, '1144');
    await lock(b);
    for (const p of [a, b]) await expect(p.locator('[data-pane="crack"][data-live="true"]')).toBeVisible();
    // three rounds of guesses in the very same second
    const plan = [[a, ['1122', '1133', '1144']], [b, ['0123', '1350', '5310']]];
    for (const i of [0, 1, 2]) {
      for (const [p, guesses] of plan) await fill(p, guesses[i]);
      await Promise.all(plan.map(([p]) => lock(p)));
      if (i < 2) {
        for (const [p] of plan) {
          await expect(rows(p)).toHaveCount(i + 1);
          await expect(p.locator('[data-pane="crack"][data-live="true"]')).toBeVisible();
          await expect(p.locator('[data-tray]')).toHaveAttribute('data-tray', '----');
        }
        if (i === 0) await shot('both-crack');
      }
    }
    for (const p of [a, b]) await expect(pane(p, 'round')).toBeVisible({ timeout: 20_000 });
    await a.waitForTimeout(800);
    await shot('classic-round');
    await tap(a, 'Carry on');
    await expect(pane(a, 'hide')).toBeVisible();
    await expect(button(a, 'Round 1, shared. Show it')).toBeVisible();
    await shot('round-two', a);
  });

  await step('put away in the middle: no code is shown', async () => {
    await tap(b, 'Carry on');
    await fill(a, '3333');
    await lock(a);
    await expect(pane(a, 'waiting')).toBeVisible();
    await tap(a, 'Game menu');
    await a.getByRole('menuitem', { name: /Call it/ }).click();
await a.getByRole('alertdialog').or(a.getByRole('dialog')).getByRole('button', { name: 'Call it', exact: true }).click();
    await expect(pane(b, 'over')).toBeVisible();
    const seen = await b.locator('[data-pane="over"]').innerText();
    expect(seen).not.toContain('one more ready');
    await shot('called');
  });

  await step('the daily code: A first, and B only learns that A had a go', async () => {
    await goto(a, DAILY);
    await goto(b, DAILY);
    await expect(a.locator('[data-daily-line]')).toContainText('today.');
    await fill(a, '0011');
    await tap(a, 'Lock it in');
    await expect(rows(a)).toHaveCount(1);
    await reload(a);
    await expect(rows(a)).toHaveCount(1);
    await shot('daily-play', a);
    const used = await solveDaily(a, 1);
    log(`A needed ${used}`);
    await expect(a.locator('[data-daily="mine"]')).toContainText('result shows here');
    await shot('daily-mine', a);
    await expect(b.locator('[data-daily-line]')).toContainText('has had a go. Their guesses open when you finish.');
    expect(await b.locator('[data-daily="play"]').innerText()).not.toMatch(/cracked|kept/i);
    const sealed = (await docsOf(b, pair.b.token, 'table-code-breaker.daily'))[0];
    expect(sealed.data ?? null).toBeNull();
    await goto(b, '/f/table-code-breaker');
    await expect(b.locator('[data-daily-door]')).toContainText('Yours is still sealed.');
    await b.locator('[data-daily-door]').click();
  });

  await step('B finishes: both columns on both phones, one Pearl, 5 Shells each', async () => {
    await expect(b.locator('[data-daily="play"]')).toBeVisible();
    await solveDaily(b, 2);
    for (const p of [a, b]) await expect(p.locator('[data-daily="both"] [data-lane]')).toHaveCount(2);
    await expect(a.locator('[data-tide]')).toContainText(/The Tide \d/);
    await a.waitForTimeout(1500);
    await shot('daily');
    const grants = async () => (await docsOf(a, pair.a.token, 'core.grants')).filter((d) => JSON.stringify(d).includes('table-code-breaker:daily'));
    const sums = async () => (await grants()).reduce(([s, p], d) => [s + (d.data.shells ?? 0), p + (d.data.pearls ?? 0)], [0, 0]);
    await expect.poll(sums).toEqual([10, 1]);
    await reload(a);
    await reload(b);
    for (const p of [a, b]) await expect(p.locator('[data-daily="both"] [data-lane]')).toHaveCount(2);
    await a.waitForTimeout(1200);
    expect(await sums()).toEqual([10, 1]);
    const feed = (await docsOf(a, pair.a.token, `core.activity.${new Date().toISOString().slice(0, 7)}`)).filter((d) => JSON.stringify(d).includes('daily code'));
    expect(feed.length).toBeLessThanOrEqual(1);
    await tap(a, 'Back');
    await expect(a.locator('[data-daily-door]')).toContainText("Today's codes, side by side");
    await expect(a.locator('[data-daily-door]')).toContainText(nameA);
    await expect(a.locator('[data-daily-door]')).toContainText(nameB);
    await shot('lobby', a);
  });
}
