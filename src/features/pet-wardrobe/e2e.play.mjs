// Two phones at the Looking Pool: dressing up, looks, the partner's page live, the matching sparkle, a ceremony with
// its invitation, offline changes and a reload. Pieces and tide days are given through the kits, as other modules do.
export const timeout = 600;

const ALLOWED_OFFLINE = [/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/, /Failed to load resource/, /Failed to fetch/];

export default async function play({ a, b, shot, step, expect, open, reload, allowErrors, pair }) {
  const slow = { timeout: 45_000 };
  const btn = (page, name, exact = true) => page.getByRole('button', { name, exact }).first();
  const press = (page, name, exact = true) => btn(page, name, exact).click();
  const tab = (page, name) => page.getByRole('tab', { name, exact: true }).click();
  const slot = (page, name) => page.getByRole('tab', { name: new RegExp(`^${name}, `) }).click();
  const scene = (page) => page.getByRole('region', { name: 'The Looking Pool' });
  const at = (page) => page.evaluate(() => window.location.pathname + window.location.search);
  const quietly = (page) => page.waitForTimeout(700);
  const give = (page, ids, to) => page.evaluate(async ([list, who]) => {
    const k = await import('/src/kits/pet-goods-kit/index.ts');
    const s = await import('/src/core/sdk/index.ts');
    const me = s.session.get().me.id;
    for (const id of list) await k.grantItem(id, { to: who === 'raft' ? 'raft' : me, via: 'starter', quiet: true });
  }, [ids, to ?? 'me']);
  const grow = (page, days) => page.evaluate(async (n) => {
    const k = await import('/src/kits/pet-otter-kit/index.ts');
    const s = await import('/src/core/sdk/index.ts');
    await k.setGrowth(s.session.get().me.id, n);
  }, days);
  /** My own otter document as this phone holds it. */
  const doc = (page) => page.evaluate(async () => {
    const s = await import('/src/core/sdk/index.ts');
    const id = s.session.get().me.id;
    await s.db.load('pet-otter-kit.otters');
    const d = s.db.get('pet-otter-kit.otters', id);
    return d ? { rev: d.rev, worn: d.data.look?.worn ?? {}, name: d.data.name } : null;
  });
  const list = (page, coll) => page.evaluate(async (c) => {
    const s = await import('/src/core/sdk/index.ts');
    await s.db.load(c);
    return s.db.list(c).map((d) => d.data);
  }, coll);

  /** The screen scrolls inside itself, so a long page is looked at section by section. */
  const down = async (page, name, sections) => {
    for (const title of sections) {
      await page.getByRole('heading', { name: title, exact: true }).first().evaluate((h) => h.scrollIntoView({ block: 'start' }));
      await page.waitForTimeout(400);
      await shot(`${name}-${title.toLowerCase().replaceAll(' ', '-')}`, { only: page === a ? 'a' : 'b' });
    }
  };
  /** Taps through a ceremony to its last beat. Beats also move on by themselves, so the count of taps can differ. */
  const toTheEnd = async (page) => {
    await expect(btn(page, 'Next').or(btn(page, 'Lovely')).first()).toBeVisible(slow);
    for (let i = 0; i < 8 && (await btn(page, 'Lovely').count()) === 0; i++) {
      await btn(page, 'Next').click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(500);
    }
    await expect(btn(page, 'Lovely')).toBeVisible(slow);
  };

  await step('an unnamed otter is offered a name, and keeps it', async () => {
    for (const page of [a, b]) await expect(scene(page)).toBeVisible(slow);
    await expect(a.getByText('This otter is still choosing a name.')).toBeVisible(slow);
    await shot('unnamed');
    for (const [page, name] of [[a, 'Kombu'], [b, 'Biscuit']]) {
      await press(page, 'Meet your otter');
      const field = page.locator('#wd-tabs-panel-coat input[type="text"], #wd-tabs-panel-coat input:not([type])').first();
      await expect(field).toBeFocused(slow);
      await field.fill('');
      await expect(btn(page, 'Keep these changes')).toBeDisabled();
      await field.fill(name);
      await press(page, 'Keep these changes');
      await expect(page.getByRole('heading', { name, exact: true }).first()).toBeVisible(slow);
      await expect(page.getByText('This otter is still choosing a name.')).toHaveCount(0);
    }
    await shot('coat');
  });

  await step('pieces arrive, each slot lists what fits', async () => {
    await give(a, ['hat-limpet', 'crown-seagrass', 'cape-reed-rain', 'ring-rope', 'lantern-bulb']);
    await give(b, ['hat-limpet', 'specs-driftwood']);
    await tab(a, 'Dress');
    await slot(a, 'Head');
    await expect(btn(a, /^Limpet/i, false)).toBeVisible(slow);
    await expect(a.locator('#wd-pieces button[aria-pressed]')).toHaveCount(3);
    await expect(a.locator('#wd-pieces button[aria-pressed]').first()).toHaveAccessibleName(/^Nothing/);
    await slot(a, 'Face');
    await expect(a.getByText('Nothing on your face but your face.')).toBeVisible();
    await shot('empty-slot', { only: 'a' });
  });

  const hat = (page) => page.locator('#wd-pieces button[aria-pressed]').filter({ hasText: /limpet/i });

  await step('trying on writes nothing, and can be put back', async () => {
    await slot(a, 'Head');
    const before = await doc(a);
    await hat(a).click();
    await expect(hat(a)).toHaveAttribute('aria-pressed', 'true');
    await expect(a.getByText(/Trying the .* Not saved yet\./)).toHaveCount(1);
    await quietly(a);
    await shot('trying', { only: 'a' });
    await hat(a).click();
    await expect(btn(a, 'Wear this')).toHaveCount(0);
    await hat(a).click();
    await press(a, 'Put it back');
    await expect(hat(a)).toHaveAttribute('aria-pressed', 'false');
    expect(await doc(a)).toEqual(before);
  });

  await step("the partner's page follows a saved outfit, never a draft", async () => {
    await press(b, "Visit Kombu's page");
    await expect(b.getByText('Just fur today.')).toBeVisible(slow);
    await hat(a).click();
    await b.waitForTimeout(1500);
    await expect(b.getByText('Just fur today.')).toBeVisible();
    await press(a, 'Wear this');
    await expect(b.getByRole('img', { name: /Wearing: Limpet/i }).or(b.getByRole('button', { name: /Wearing: Limpet/i })).first()).toBeVisible({ timeout: 5000 });
    await expect(b.getByText('Just fur today.')).toHaveCount(0);
    for (const words of [/tide day/i, /days to/i, 'Pool settings', 'Edit name']) await expect(b.getByText(words)).toHaveCount(0);
    await expect(b.getByRole('switch')).toHaveCount(0);
    await quietly(b);
    await shot('worn-and-seen');
    await shot('partner-page', { only: 'b' });
    await down(b, 'partner-page', ['Wearing now', 'Bib']);
  });

  await step('a hood tucks the hat away and gives it back', async () => {
    await slot(a, 'Body');
    await a.locator('#wd-pieces button[aria-pressed]').nth(1).click();
    await slot(a, 'Head');
    await expect(a.getByText(/^Tucked under the .* It will be back when that comes off\.$/)).toBeVisible();
    await quietly(a);
    await shot('tucked', { only: 'a' });
    await press(a, 'Wear this');
    await expect(btn(a, 'Wear this')).toHaveCount(0);
    expect(Object.keys((await doc(a)).worn).sort()).toEqual(['body', 'head']);
    await slot(a, 'Body');
    await a.locator('#wd-pieces button[aria-pressed]').first().click();
    await press(a, 'Wear this');
    await expect.poll(async () => Object.keys((await doc(a)).worn)).toEqual(['head']);
  });

  await step('a draft survives leaving; the info corner tells more', async () => {
    await slot(a, 'Tail');
    await a.locator('#wd-pieces button[aria-pressed]').nth(1).click();
    await press(a, "Visit Biscuit's page");
    await expect(a.getByText("'s otter", { exact: false }).first()).toBeVisible(slow);
    await press(a, 'Back');
    await expect(btn(a, 'Wear this')).toBeVisible(slow);
    await tab(a, 'About');
    await tab(a, 'Dress');
    await expect(btn(a, 'Wear this')).toBeVisible();
    await press(a, /^About /, false);
    await expect(a.getByRole('dialog')).toBeVisible();
    await quietly(a);
    await shot('piece-info', { only: 'a' });
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0);
  });

  await step('looks: keep, no twins, wear in one tap, undo, delete and undo', async () => {
    await press(a, 'Save this as a look');
    const dialog = a.getByRole('dialog', { name: 'Keep this look' });
    await dialog.getByRole('textbox', { name: 'Name' }).fill('Harbour Classic');
    await quietly(a);
    await shot('save-look', { only: 'a' });
    await dialog.getByRole('button', { name: 'Keep it' }).click();
    await expect(a.getByText("Kept as 'Harbour Classic'.")).toBeVisible(slow);
    await press(a, 'Save this as a look');
    await dialog.getByRole('button', { name: 'Keep it' }).click();
    await expect(a.getByText("Already in your looks as 'Harbour Classic'.")).toBeVisible(slow);
    await press(a, 'Put it back');
    await tab(a, 'Looks');
    const worn = (await doc(a)).worn;
    await press(a, /^Wear Harbour Classic/, false);
    await expect(a.getByText("Wearing 'Harbour Classic'.").first()).toBeVisible(slow);
    expect(Object.keys((await doc(a)).worn).sort()).toEqual(['head', 'tail']);
    await quietly(a);
    await shot('looks', { only: 'a' });
    await press(a, 'Undo');
    await expect.poll(async () => (await doc(a)).worn).toEqual(worn);
    await press(a, 'More for Harbour Classic');
    await a.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(a.getByText('No saved looks yet')).toBeVisible(slow);
    await press(a, 'Undo');
    await expect(btn(a, /^Wear Harbour Classic/, false)).toBeVisible(slow);
    expect(await list(a, 'pet-wardrobe.looks')).toHaveLength(1);
    expect(await list(b, 'pet-wardrobe.looks')).toEqual([]);
    expect(await list(b, 'pet-wardrobe.me')).not.toContainEqual(expect.objectContaining({ worn: expect.anything() }));
  });

  await step('a look with a missing piece: the rest goes on, that spot stays bare, the look keeps it', async () => {
    const before = await doc(a);
    await a.evaluate(async () => {
      const s = await import('/src/core/sdk/index.ts');
      await s.db.add('pet-wardrobe.looks', { v: 1, name: 'Fog Formal', worn: { head: 'crown-seagrass', neck: 'string-buttons' } }, { private: true });
    });
    await press(a, /^Wear Fog Formal.*1 piece is elsewhere/, false);
    await expect(a.getByText(/^Wearing 'Fog Formal'\. The .+ is elsewhere, so that spot is bare\.$/).first()).toBeVisible(slow);
    expect((await doc(a)).worn).toEqual({ head: 'crown-seagrass' });
    expect((await list(a, 'pet-wardrobe.looks')).find((l) => l.name === 'Fog Formal').worn).toEqual({ head: 'crown-seagrass', neck: 'string-buttons' });
    await press(a, 'Undo');
    await expect.poll(async () => (await doc(a)).worn).toEqual(before.worn);
    await press(a, 'More for Fog Formal');
    await a.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(btn(a, /^Wear Fog Formal/, false)).toHaveCount(0);
  });

  await step('surprise me lands as a draft', async () => {
    const before = await doc(a);
    await press(a, 'Surprise me');
    await expect(btn(a, 'Wear this')).toBeVisible(slow);
    await a.waitForTimeout(1300);
    await shot('surprise', { only: 'a' });
    expect((await doc(a)).worn).toEqual(before.worn);
    await press(a, 'Put it back');
  });

  await step('matching: glints and the chip on both phones, and gone again', async () => {
    // No two-otter piece is drawn by the otter kit yet, so both pages list the cap as one, in memory, for this step.
    for (const page of [a, b]) {
      await page.evaluate(async () => {
        const { ITEM_OF } = await import('/src/features/pet-wardrobe/bridge.ts');
        ITEM_OF['hat-limpet'] = { ...ITEM_OF['hat-limpet'], duo: true };
      });
    }
    await press(b, 'Back');
    await tab(b, 'Dress');
    await slot(b, 'Head');
    await expect(hat(b)).toHaveAccessibleName(/matches what Kombu is wearing/);
    await hat(b).click();
    await expect(b.getByText(/^Matching with/)).toHaveCount(0);
    await press(b, 'Wear this');
    await expect(b.getByText(/^Matching with Kombu: Limpet/i)).toBeVisible(slow);
    await expect(a.getByText(/^Matching with Biscuit: Limpet/i)).toBeVisible(slow);
    await quietly(a);
    await shot('matching');
    await hat(b).click();
    await press(b, 'Wear this');
    await expect(b.getByText(/^Matching with/)).toHaveCount(0);
    await expect(a.getByText(/^Matching with/)).toHaveCount(0, slow);
  });

  await step('growing up: the ceremony opens once, and the invitation reaches the other phone', async () => {
    await grow(a, 45);
    await expect.poll(() => at(a), slow).toMatch(/^\/f\/pet-wardrobe\/ceremony\//);
    await a.waitForTimeout(900);
    await shot('ceremony-before', { only: 'a' });
    await expect(a.getByRole('button', { name: 'Skip', exact: true })).toBeVisible();
    await toTheEnd(a);
    await expect(btn(a, `Invite ${pair.b.name} to see`)).toBeVisible(slow);
    await a.waitForTimeout(600);
    await shot('ceremony-close', { only: 'a' });
    // b sees the ribbon without any invitation
    await expect(btn(b, /Visit Kombu's page, a moment to see/, false)).toBeVisible(slow);
    await press(a, `Invite ${pair.b.name} to see`);
    await expect(a.getByText('Invited.')).toBeVisible(slow);
    await press(a, 'Lovely');
    await expect.poll(() => at(a), slow).not.toMatch(/ceremony/);
    const mail = () => b.evaluate(async () => {
      const s = await import('/src/core/services/index.ts');
      return s.notify ? (await import('/src/core/sdk/index.ts')).db.list('core.inbox').filter((d) => String(d.data.key ?? d.id).includes('pet-wardrobe:stage')).map((d) => ({ link: d.data.link, title: d.data.title, read: Boolean(d.data.readAt ?? d.data.read ?? d.data.clearedAt) })) : [];
    });
    await expect.poll(async () => (await mail()).length, slow).toBe(1);
    const [invite] = await mail();
    expect(invite.title).toMatch(/^Kombu grew into a /);
    await press(b, /Visit Kombu's page/, false);
    await expect(btn(b, 'Watch the moment')).toBeVisible(slow);
    await quietly(b);
    await shot('ceremony-card', { only: 'b' });
    await open(b, invite.link.replace('/f/pet-wardrobe', ''));
    await toTheEnd(b);
    await expect(btn(b, /^Invite /, false)).toHaveCount(0);
    await shot('ceremony-visitor', { only: 'b' });
    await press(b, 'Lovely');
    await open(b, '/partner');
    await expect(b.getByRole('heading', { name: 'Kombu', exact: true }).first()).toBeVisible(slow);
    await b.waitForTimeout(800);
    await expect(btn(b, 'Watch the moment')).toHaveCount(0);
    await expect.poll(async () => (await mail()).filter((m) => !m.read).length, slow).toBe(0);
  });

  await step('about: the long story, the baby coat and a keepstone', async () => {
    await open(a, '/about');
    await expect(a.getByText('Tide days so far: 45')).toBeVisible(slow);
    await a.waitForTimeout(900);
    await expect.poll(() => at(a)).toBe('/f/pet-wardrobe/about');
    await shot('about', { only: 'a' });
    await a.getByRole('heading', { name: 'Character', exact: true }).evaluate((h) => h.scrollIntoView({ block: 'start' }));
    await a.waitForTimeout(400);
    // the pinned tabs reach up to the header, so nothing shows through between them
    expect(await a.evaluate(() => {
      const top = document.querySelector('.wd-top');
      const main = top.closest('main');
      return Math.round(top.getBoundingClientRect().top - main.getBoundingClientRect().top);
    })).toBeLessThanOrEqual(0);
    await down(a, 'about', ['Growing up', 'Character', 'The two of you', 'Bib']);
    await press(a, 'Choose a keepstone');
    await quietly(a);
    await shot('keepstones', { only: 'a' });
    await a.getByRole('dialog').locator('button[aria-pressed]').first().click();
    await expect(a.getByText(/^Kombu tucked the .* under .* arm\.$/)).toBeVisible(slow);
    await press(a, 'Swap stone');
    await press(a, 'Put it away for now');
    await expect(btn(a, 'Choose a keepstone')).toBeVisible(slow);
    await a.getByRole('switch', { name: 'Keep the baby coat' }).click();
    await expect(a.getByRole('switch', { name: 'Keep the baby coat' })).toBeChecked();
  });

  await step('offline: every change is kept, then travels', async () => {
    allowErrors(...ALLOWED_OFFLINE);
    await tab(a, 'Dress');
    await a.context().setOffline(true);
    await slot(a, 'Held');
    await a.locator('#wd-pieces button[aria-pressed]').nth(1).click();
    await press(a, 'Wear this');
    await expect(btn(a, 'Wear this')).toHaveCount(0);
    await tab(a, 'Coat');
    await expect(a.getByRole('textbox', { name: 'Name' }).first()).toBeVisible(slow);
    for (const name of ['Looks', 'About', 'Dress']) await tab(a, name);
    await expect(a.getByRole('tab', { name: /^Held, (?!bare)/ })).toBeVisible();
    await a.context().setOffline(false);
    await expect(b.getByText('Held', { exact: true })).toBeVisible(slow);
  });

  await step('a reload keeps what was saved, drops the draft and replays nothing', async () => {
    await slot(a, 'Head');
    await a.locator('#wd-pieces button[aria-pressed]').first().click();
    await expect(btn(a, 'Wear this')).toBeVisible();
    await reload(a);
    await expect(scene(a)).toBeVisible(slow);
    await a.waitForTimeout(2000);
    await expect(btn(a, 'Wear this')).toHaveCount(0);
    expect(await at(a)).toMatch(/^\/f\/pet-wardrobe\/?(\?slot=head)?$/);
    await expect(a.getByRole('tab', { name: /^Head, (?!bare)/ })).toBeVisible();
    expect(await a.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  await step('a small phone, dark and still: every tab fits, nothing moves', async () => {
    const fits = () => a.evaluate(() => ({
      page: document.documentElement.scrollWidth <= window.innerWidth,
      body: [...document.querySelectorAll('main')].every((m) => m.scrollWidth <= m.clientWidth + 1),
      running: document.querySelectorAll('.wd-scene[data-moving]').length,
    }));
    await a.setViewportSize({ width: 360, height: 640 });
    await a.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    for (const [name, path] of [['dress', '/?slot=held'], ['coat', '/coat'], ['looks', '/looks'], ['about', '/about'], ['partner', '/partner']]) {
      await open(a, path);
      await expect(a.getByRole('heading', { level: 1 }).first()).toBeVisible(slow);
      await a.waitForTimeout(900);
      expect(await fits(), name).toEqual({ page: true, body: true, running: 0 });
      await shot(`small-dark-${name}`, { only: 'a' });
      if (name === 'about') await down(a, 'small-dark-about', ['Character']);
    }
    await open(a, '/about');
    await a.getByRole('button', { name: /^Paddler/ }).first().click();
    await a.waitForTimeout(5000);
    await expect(btn(a, 'Skip')).toBeVisible();
    await expect(a.getByText('The baby coat has been getting ideas.')).toBeVisible();
    await press(a, 'Next');
    await press(a, 'Next');
    await a.waitForTimeout(500);
    await shot('small-dark-replay', { only: 'a' });
    await press(a, 'Next');
    await expect(btn(a, /^Invite /, false)).toHaveCount(0);
    await press(a, 'Lovely');
    await expect.poll(() => at(a), slow).toBe('/f/pet-wardrobe/about');
  });
}
