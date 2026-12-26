// Two phones at the dice bench: the same dice on both, no re-roll by reloading, one roll when both tap at once,
// and each member's own dice style. Checklist items 17 to 19 of the spec.
export const route = '/src/kits/table-dice-kit/dev/demo.html?bench=main';
export const timeout = 240;

const slots = (page) => page.locator('[data-slot]');
const values = (page) => slots(page).evaluateAll((els) => els.map((el) => Number(el.dataset.value)));
const names = (page) => page.locator('[data-slot] [aria-label]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
const rollButton = (page) => page.getByRole('button', { name: /^Roll ·/ });
const settledAt = (page, no) => page.locator(`[data-roll="${no}"][data-settled="true"]`);
/** Heights inside the first held slot, from the top of the slot: where the ring ends, where the word starts. */
const heldSlot = (page) => page.locator('[data-slot]:has([data-badge="held"])').first().evaluate((slot) => {
  const top = slot.getBoundingClientRect().top;
  const word = document.createRange();
  word.selectNodeContents(slot.lastElementChild);
  return {
    die: slot.getBoundingClientRect().width,
    height: slot.getBoundingClientRect().height,
    ringEnds: slot.querySelector('.border-primary').getBoundingClientRect().bottom - top,
    wordStarts: word.getBoundingClientRect().top - top,
  };
});
const bodyColour = (page) => page.locator('[data-slot] linearGradient stop').first().getAttribute('stop-color');

export default async function ({ a, b, shot, step, expect, reload, goto }) {
  let first;

  await step('both phones see the same fresh bench', async () => {
    for (const phone of [a, b]) {
      await expect(rollButton(phone)).toHaveText('Roll · 3 left');
      expect(await values(phone)).toEqual([0, 0, 0, 0, 0]);
      await expect(phone.getByText("A roll can't be taken back.")).toBeVisible();
    }
    await shot('fresh');
  });

  await step('A rolls; the same dice land in the same slots on both phones', async () => {
    await rollButton(a).click();
    await expect(settledAt(a, 1)).toBeVisible();
    await expect(settledAt(b, 1)).toBeVisible();
    first = await values(a);
    expect(first.every((v) => v >= 1 && v <= 6)).toBe(true);
    expect(await values(b)).toEqual(first);
    await shot('first-roll');
  });

  await step('A holds dice 1 and 3; B sees them ringed; the tray does not move', async () => {
    const before = await slots(a).nth(4).boundingBox();
    await slots(a).nth(0).getByRole('button').click();
    await slots(a).nth(2).getByRole('button').click();
    await expect(slots(a).nth(0).getByRole('button')).toHaveAttribute('aria-pressed', 'true');
    await expect(slots(a).nth(0).getByText('held')).toBeVisible();
    await expect(b.locator('[data-ghost]')).toHaveCount(2);
    expect(await slots(a).nth(4).boundingBox()).toEqual(before);
    const m = await heldSlot(a);
    expect(Math.abs(m.height - (m.die + 26))).toBeLessThan(0.6); // the height games lay their screens out against
    expect(m.wordStarts).toBeGreaterThanOrEqual(m.ringEnds);
    await shot('holding');
  });

  await step('A rolls again; held dice stay, the other three match', async () => {
    await rollButton(a).click();
    await expect(settledAt(a, 2)).toBeVisible();
    await expect(settledAt(b, 2)).toBeVisible();
    const second = await values(a);
    expect([second[0], second[2]]).toEqual([first[0], first[2]]);
    expect(await values(b)).toEqual(second);
    expect(await names(b)).toEqual(await names(a));
    await expect(b.locator('[data-badge="held"]')).toHaveCount(2);
    await shot('second-roll');
  });

  await step('B reloads: same dice, same holds, no new roll', async () => {
    const before = [await values(b), await names(b)];
    await reload(b);
    await expect(settledAt(b, 2)).toBeVisible();
    expect([await values(b), await names(b)]).toEqual(before);
  });

  await step('both roll at the same moment: one roll is recorded', async () => {
    await Promise.all([a, b].map((p) => goto(p, '/src/kits/table-dice-kit/dev/demo.html?bench=race')));
    await Promise.all([a, b].map((p) => expect(rollButton(p)).toHaveText('Roll · 3 left')));
    await Promise.all([a, b].map((p) => rollButton(p).click()));
    await expect(settledAt(a, 1)).toBeVisible();
    await expect(settledAt(b, 1)).toBeVisible();
    await a.waitForTimeout(1500); // a second roll, if there were one, would have landed by now
    for (const p of [a, b]) {
      await expect(settledAt(p, 1)).toBeVisible();
      await expect(rollButton(p)).toHaveText('Roll · 2 left');
      await expect(p.getByRole('button', { name: 'Rolls · 1', exact: true })).toBeVisible();
    }
    expect(await values(b)).toEqual(await values(a));
  });

  await step('the history lists newest first with kept dice', async () => {
    await slots(a).nth(1).getByRole('button').click();
    await rollButton(a).click();
    await expect(settledAt(a, 2)).toBeVisible();
    const claim = await a.locator('tr', { hasText: 'Luckiest roll' }).innerText();
    await a.getByRole('button', { name: 'Rolls · 2', exact: true }).click();
    const rows = a.getByRole('dialog').getByRole('listitem');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('Roll 2.');
    await expect(rows.nth(0)).toContainText('kept a');
    await expect(rows.nth(1)).toContainText('Roll 1.');
    // The luck report names its luckiest roll by the number it has in this list.
    const [, dice, no] = claim.match(/([\d·]+) \(#(\d+)\)/);
    const told = await rows.filter({ hasText: `Roll ${no}.` }).locator('.sr-only').innerText();
    expect((told.split('rolled').at(-1).match(/\d/g) ?? []).sort().reverse().join('·')).toBe(dice);
    await shot('history');
  });

  await step("A picks sea glass and numbers; B's dice stay as they were", async () => {
    const mine = await bodyColour(a);
    const theirs = await bodyColour(b);
    expect(mine).toBe(theirs);
    await a.getByRole('button', { name: 'Sea glass' }).click();
    await a.getByRole('switch', { name: 'Show numbers on dice' }).click();
    await expect(a.getByRole('button', { name: 'Sea glass' })).toHaveAttribute('aria-pressed', 'true');
    await shot('picker');
    await expect.poll(() => bodyColour(a)).not.toBe(mine);
    expect(await bodyColour(b)).toBe(theirs);
    await expect(b.locator('[data-slot] text')).toHaveCount(0);
    await a.waitForTimeout(800);
    await reload(a);
    await expect(settledAt(a, 2)).toBeVisible();
    await expect.poll(() => bodyColour(a)).not.toBe(mine);
    await expect(a.locator('[data-slot] text')).toHaveCount(5);
    await shot('after-reload');
  });
}
