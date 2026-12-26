// Shared by the scenarios of this game. The dice are random, so everything branches on what the table shows.
export const button = (p, name) => p.getByRole('button', { name, exact: true });
export const status = (p) => p.locator('[data-status]');
export const caption = (p) => p.locator('[data-caption]');
export const headline = (p) => p.locator('[data-headline]');
export const line = (p) => p.locator('[data-line]');
export const rollButton = (p) => p.getByRole('button', { name: /^Roll / });
export const matchId = (p) => new URL(p.url()).searchParams.get('m');
/** Six values in slot order, 0 for a blank slot. */
export const dice = (p) => p.locator('[data-ten] [data-slot]').evaluateAll((all) => all.map((el) => el.getAttribute('data-value')).join(''));
/** What the table is in the middle of, as this phone draws it. */
export const table = (p) => p.locator('[data-ten]').evaluate((el) => ({
  rollNo: Number(el.dataset.ten), turn: el.dataset.turn, phase: el.dataset.phase, go: el.dataset.go === 'true', pot: Number(el.dataset.pot),
}));
/** "Race to 2500: Sam 0, Robin 650." → [0, 650] */
export const scores = async (p) => (await p.getByRole('img', { name: /^Race to/ }).getAttribute('aria-label')).match(/: .*? (\d+), .*? (\d+)\.$/).slice(1).map(Number);
/** How far the page scrolls sideways, and how much of the table is cut off by the frame around it; both should be 0. */
export const overflow = (p) => p.locator('[data-ten]').evaluate((el) => ({
  sideways: document.documentElement.scrollWidth - window.innerWidth,
  cut: Math.max(0, Math.round(el.offsetHeight - el.closest('[data-table-view]').clientHeight)),
}));
export const docsOf = (page, token, coll) => page.evaluate(async ([t, c]) => {
  const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`${c}: ${res.status}`);
  return (await res.json()).docs.filter((d) => d.data);
}, [token, coll]);

export function moves({ expect }) {
  const myGo = (p) => expect(p.locator('[data-ten]')).toHaveAttribute('data-go', 'true', { timeout: 30_000 });
  /** Throws, waits until the dice lie still, and says what became of it. */
  const roll = async (p) => {
    await myGo(p);
    const { rollNo } = await table(p);
    await rollButton(p).click();
    await expect(p.locator('[data-ten]')).toHaveAttribute('data-ten', String(rollNo + 1), { timeout: 30_000 });
    const after = await table(p);
    return { bust: after.phase !== 'pick', over: after.turn === 'over', dice: await dice(p) };
  };
  const pickAll = async (p) => {
    await myGo(p);
    await button(p, 'Pick all that score').click();
    await expect(button(p, 'Clear pick')).toBeVisible();
  };
  const mayBank = async (p) => (await button(p, 'Bank').isVisible()) && (await button(p, 'Bank').isEnabled());
  /** One whole turn: roll, take everything, bank as soon as the rules allow. */
  const turn = async (p) => {
    const before = (await table(p)).turn;
    for (let n = 0; n < 40; n++) {
      const r = await roll(p);
      if (r.bust || r.over) return 'bust';
      await pickAll(p);
      if (!(await mayBank(p))) continue;
      await button(p, 'Bank').click();
      await expect(p.locator('[data-ten]')).not.toHaveAttribute('data-turn', before, { timeout: 30_000 });
      return 'bank';
    }
    throw new Error('a turn of 40 rolls');
  };
  return { myGo, roll, pickAll, mayBank, turn };
}
