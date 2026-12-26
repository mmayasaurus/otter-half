// Two phones on the gallery: the Pair demo (sealing, the reveal, a new round, both kinds of offline), then sizes on every page.
export const timeout = 600;
const DEMO = '/src/kits/rpg-ui/dev/demo.html';
export const route = `${DEMO}?page=pair`; // the kit's own page: the app's home screen has no part in this
const url = (page, theme = 'light') => `http://127.0.0.1:5173${DEMO}?page=${page}&theme=${theme}`;
const PAGES = ['battle', 'chips', 'cards', 'items', 'rewards', 'dice', 'sealed', 'scenes', 'waiting', 'screen', 'notices', 'sounds', 'pair'];

export default async function ({ a, b, step, shot, expect, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /ERR_NETWORK/, /WebSocket connection/);
  const phones = [a, b];
  const demo = (p) => p.getByTestId('pair-demo');
  const panel = (p) => demo(p).locator('[data-state]');
  const state = (p, value, ms = 20_000) => expect(panel(p)).toHaveAttribute('data-state', value, { timeout: ms });
  const pickFirst = async (p) => {
    const option = demo(p).getByRole('radiogroup', { name: 'My pick' }).getByRole('radio').first();
    const text = (await option.textContent()) ?? '';
    await option.click();
    await expect(option).toHaveAttribute('aria-checked', 'true');
    return text;
  };
  const seal = (p) => demo(p).getByRole('button', { name: 'Seal my pick' }).click();
  let pickA = '';
  let pickB = '';

  await step('A seals; B sees a sealed side within two seconds, and the pick is nowhere on the page', async () => {
    for (const p of phones) await p.goto(url('pair'));
    for (const p of phones) await state(p, 'draft');
    pickA = await pickFirst(a);
    await seal(a);
    await expect(panel(a).getByText('Picked and sealed.')).toBeVisible();
    await state(b, 'theirs-sealed', 2000);
    expect(await b.evaluate(() => document.documentElement.outerHTML)).not.toContain(pickA);
  });
  await shot('sealed');

  await step('B seals; both phones play the shells and then show both picks', async () => {
    for (const p of phones) {
      await p.evaluate(() => {
        window.__reveals = 0;
        window.__wide = 0;
        const watch = () => { window.__wide = Math.max(window.__wide, document.documentElement.scrollWidth - document.documentElement.clientWidth); requestAnimationFrame(watch); };
        watch();
        new MutationObserver((list) => {
          for (const m of list) for (const n of m.addedNodes) if (n instanceof Element && (n.matches('[data-reveal="shell"]') || n.querySelector('[data-reveal="shell"]'))) window.__reveals += 1;
        }).observe(document.body, { childList: true, subtree: true });
      });
    }
    pickB = await pickFirst(b);
    // A hurried double tap: the second one lands where the button for the next round appears, and must not start it.
    const button = await demo(b).getByRole('button', { name: 'Seal my pick' }).boundingBox();
    const [x, y] = [button.x + button.width / 2, button.y + button.height / 2];
    await b.mouse.click(x, y);
    await b.waitForTimeout(150);
    await b.mouse.click(x, y);
    for (const p of phones) {
      await state(p, 'both');
      await expect(panel(p).getByText(pickA)).toBeVisible();
      await expect(panel(p).getByText(pickB)).toBeVisible();
      await expect(p.getByRole('heading', { name: 'Both picks' })).toBeFocused();
      expect(await p.evaluate(() => window.__reveals)).toBe(1);
      expect(await p.evaluate(() => window.__wide)).toBe(0); // the shells come in from the sides without widening the page
      await expect(demo(p)).toHaveAttribute('data-round', '1');
    }
  });
  await shot('both');

  await step('B reloads: open at once, with no animation', async () => {
    await b.addInitScript(() => {
      window.__reveals = 0;
      new MutationObserver(() => { if (document.querySelector('[data-reveal]')) window.__reveals += 1; }).observe(document, { childList: true, subtree: true });
    });
    await b.reload();
    await state(b, 'both');
    await expect(panel(b).getByText(pickA)).toBeVisible();
    await b.waitForTimeout(600);
    expect(await b.evaluate(() => window.__reveals)).toBe(0);
  });

  await step('A opens the next round: both phones are back at a draft', async () => {
    await demo(a).getByRole('button', { name: 'Next round' }).click();
    for (const p of phones) await state(p, 'draft');
    await expect(demo(b)).toHaveAttribute('data-round', '2');
  });

  await step('B out of range, A seals without a word of trouble; B catches it on return', async () => {
    await b.context().setOffline(true);
    await pickFirst(a);
    await seal(a);
    await state(a, 'mine-sealed');
    await expect(panel(a).getByText('It travels when you are back in range.', { exact: false })).toHaveCount(0);
    await b.waitForTimeout(1500);
    await state(b, 'draft');
    await b.context().setOffline(false);
    await state(b, 'theirs-sealed', 45_000);
  });

  await step('A out of range seals and reads that it will travel; it does', async () => {
    await demo(a).getByRole('button', { name: 'Unseal to change' }).click();
    await state(a, 'draft');
    await state(b, 'draft');
    await a.context().setOffline(true);
    await seal(a);
    await state(a, 'mine-sealed');
    await expect(panel(a).getByText('Sealed on this phone. It travels when you are back in range.')).toBeVisible({ timeout: 45_000 });
    await shot('travels');
    await a.context().setOffline(false);
    await state(b, 'theirs-sealed', 45_000);
  });

  await step('every page fits 360 px in both themes, and everything to press is 44 by 44', async () => {
    await a.setViewportSize({ width: 360, height: 780 });
    const problems = [];
    for (const theme of ['light', 'dark']) {
      for (const page of PAGES) {
        await a.goto(url(page, theme));
        await expect(a.getByRole('tab', { selected: true })).toBeVisible({ timeout: 30_000 });
        await a.waitForTimeout(page === 'rewards' || page === 'dice' ? 3500 : 700);
        await a.screenshot({ path: `.shots/rpg-ui/360-${page}-${theme}.png`, fullPage: true });
        problems.push(...await a.evaluate(([name]) => {
          const out = [];
          for (const el of document.querySelectorAll('.rpgu-screen .oh-screen__title, .rpgu-card svg, [data-testid="reward-column"] svg')) {
            const r = el.getBoundingClientRect();
            const drawn = Number(el.getAttribute('width'));
            if (drawn > 0 && r.width > 0 && r.width < drawn - 0.5) out.push(`${name}: a ${drawn} px picture is squeezed to ${Math.round(r.width)}`);
            if (!drawn && el.scrollWidth > el.clientWidth + 1) out.push(`${name}: the title is cut`);
          }
          const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          if (wide > 0) out.push(`${name}: scrolls sideways by ${wide} px`);
          for (const el of document.querySelectorAll('.rpgu-press')) {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && (r.width < 43.9 || r.height < 43.9)) out.push(`${name}: "${el.getAttribute('aria-label') ?? el.textContent}" is ${Math.round(r.width)} x ${Math.round(r.height)}`);
          }
          return out;
        }, [`${page} ${theme}`]));
      }
    }
    expect(problems).toEqual([]);
  });

  await step('text at double size stays on the page', async () => {
    const problems = [];
    for (const page of ['cards', 'rewards', 'sealed', 'screen', 'notices']) {
      await a.goto(url(page));
      await expect(a.getByRole('tab', { selected: true })).toBeVisible({ timeout: 30_000 });
      await a.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await a.waitForTimeout(900);
      await a.screenshot({ path: `.shots/rpg-ui/big-${page}.png`, fullPage: true });
      problems.push(...await a.evaluate((name) => {
        const page = document.documentElement;
        const out = [];
        if (page.scrollWidth > page.clientWidth) out.push(`${name}: scrolls sideways by ${page.scrollWidth - page.clientWidth} px`);
        const skip = '.oh-sr, [role="tablist"], svg *, [aria-hidden="true"]';
        for (const box of document.querySelectorAll('.rpgu-screen .oh-screen__bar, .rpgu-screen [role="status"], .rpgu-card, .rpgu-slot, [data-testid="reward-column"]')) {
          const around = box.getBoundingClientRect();
          for (const el of box.querySelectorAll('*')) {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && !el.closest(skip) && !el.matches('.rpgu-card__check') && (r.left < around.left - 1 || r.right > around.right + 1)) out.push(`${name}: "${el.textContent.slice(0, 30)}" leaves its box by ${Math.round(Math.max(around.left - r.left, r.right - around.right))}`);
          }
        }
        for (const el of document.querySelectorAll('.rpgu-title')) if (el.scrollHeight > el.clientHeight + 4) out.push(`${name}: the title is cut`);
        return out;
      }, page));
    }
    expect(problems).toEqual([]);
  });
}
