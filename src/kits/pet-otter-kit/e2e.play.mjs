// Two phones, two otters: creation, live updates, offline edits, the nudge queue, growth and refusals, and a third phone
// that signs in as A while the data cannot be reached.
export const route = '/src/kits/pet-otter-kit/dev/live.html';
export const timeout = 900;

const read = async (page, who) => JSON.parse((await page.getByTestId(who).innerText()).replace(/^none$/, 'null'));
/** Call the kit the way a feature would; returns the value, or { error: code } when it refuses. */
const call = (page, name, ...args) => page.evaluate(async ([fn, list]) => {
  try {
    return (await window.otterKit[fn](...list)) ?? null;
  } catch (e) {
    return { error: e.code ?? String(e) };
  }
}, [name, args]);

export default async function ({ a, b, pair, shot, step, expect, reload, allowErrors }) {
  const patient = { timeout: 30_000 };
  await expect(a.getByTestId('theirs')).toContainText('"v":1', patient);
  await expect(b.getByTestId('theirs')).toContainText('"v":1', patient);
  const [idA, idB] = await Promise.all([a, b].map(async (p) => (await read(p, 'mine')).memberId));

  await step('before anyone creates one, both phones agree on two provisional otters', async () => {
    const [mineA, theirsB] = [await read(a, 'mine'), await read(b, 'theirs')];
    expect(mineA.provisional).toBe(true);
    expect(theirsB).toEqual(mineA);
    expect(await a.evaluate((id) => window.otterKit.db.get('pet-otter-kit.otters', id) ?? null, idA)).toBe(null);
    await expect(a.getByTestId('title')).toHaveText('No title yet');
  });

  await step('A makes Kombu in the ember coat with the creator; B sees her live', async () => {
    const name = a.getByLabel('Name', { exact: true });
    await name.fill('');
    await expect(a.getByText('Every otter answers to something')).toBeVisible();
    await expect(a.getByRole('button', { name: 'Meet your otter' })).toBeDisabled();
    await name.fill('Kombu');
    await a.getByRole('radio', { name: 'Custom' }).check({ force: true });
    await a.getByLabel('Possessive (their)').fill('xyr');
    await expect(a.getByText('Kombu tucked xyr stone away')).toBeVisible();
    await a.getByRole('radio', { name: 'she / her' }).check({ force: true });
    await a.getByRole('button', { name: 'Surprise me' }).click();
    await expect(name).toHaveValue('Kombu');
    await a.getByRole('radio', { name: 'Ember' }).check({ force: true });
    await a.getByRole('radio', { name: /Wonder/ }).check({ force: true });
    await a.getByRole('button', { name: 'Meet your otter' }).click();
    const t0 = Date.now();
    await expect(b.getByTestId('theirs')).toContainText('"name":"Kombu"', patient);
    console.log(`  Kombu reached B in ${Date.now() - t0} ms`);
    const seen = await read(b, 'theirs');
    expect(seen.look.coat).toBe('ember');
    expect(seen.provisional).toBe(undefined);
    await expect(b.getByRole('img', { name: /Kombu and .* floating side by side/ })).toBeVisible();
    await expect(b.getByRole('img', { name: /^Kombu, .*'s otter$/ })).toBeVisible();
    const bib = (p, art) => p.getByTestId(art).locator('[data-bib]').first().getAttribute('d');
    expect(await bib(b, 'theirs-art')).toBe(await bib(a, 'mine-art'));
  });
  await shot('kombu');

  await step('B is watching when A changes coat: the scene and the single otter both fade', async () => {
    await b.evaluate(() => {
      window.fades = new Set();
      new MutationObserver((all) => {
        for (const m of all) for (const n of m.addedNodes) if (n.classList?.contains('ok-fade-out')) window.fades.add(n.closest('.ok-pair') ? 'pair' : 'single');
      }).observe(document.body, { childList: true, subtree: true });
    });
    expect(await call(a, 'saveLook', { coat: 'storm' })).toBe(null);
    await expect.poll(() => b.evaluate(() => [...window.fades].sort()), patient).toEqual(['pair', 'single']);
    expect(await call(a, 'saveLook', { coat: 'ember' })).toBe(null);
    await expect(b.getByTestId('theirs')).toContainText('"coat":"ember"', patient);
  });

  await step('B’s first equip creates a whole otter, and A sees the scarf', async () => {
    expect(await call(b, 'equip', 'neck', 'scarf-kelp-frond')).toBe(null);
    await expect(a.getByTestId('theirs')).toContainText('scarf-kelp-frond', patient);
    const seen = await read(a, 'theirs');
    expect(seen.provisional).toBe(undefined);
    expect(seen.name.length).toBeGreaterThan(0);
    await expect(a.getByTestId('title')).not.toHaveText('No title yet');
    expect(await a.getByTestId('title').innerText()).toBe(await b.getByTestId('title').innerText());
  });

  await step('B changes coat offline; A catches up when B is back, and the scarf stays on', async () => {
    await b.context().setOffline(true);
    expect(await call(b, 'saveLook', { coat: 'midnight', cheeks: 'freckles' })).toBe(null);
    expect((await read(b, 'mine')).look.coat).toBe('midnight');
    await b.context().setOffline(false);
    await expect(a.getByTestId('theirs')).toContainText('"coat":"midnight"', { timeout: 60_000 });
    expect((await read(a, 'theirs')).look.worn).toEqual({ neck: 'scarf-kelp-frond' });
  });

  await step('a nudge from A lands exactly once, even with B open in two tabs', async () => {
    const before = (await read(b, 'mine')).traits.tenderness;
    const tab = await b.context().newPage();
    // A dev sign-in belongs to one tab, so the second tab gets a copy of it.
    await tab.addInitScript((entries) => entries.forEach(([k, v]) => sessionStorage.setItem(k, v)), await b.evaluate(() => Object.entries(sessionStorage)));
    await tab.goto(b.url(), { waitUntil: 'load', timeout: 90_000 });
    await expect(tab.getByTestId('mine')).toContainText('"v":1', { timeout: 60_000 });
    const promised = await call(a, 'nudgeTraits', idB, { tenderness: 2, pluck: -3 }, 'pet-otter-kit:e2e:1');
    expect(promised.tenderness).toBe(before + 2);
    for (const p of [a, b, tab]) await expect(p.getByTestId('nudges')).toHaveText('0', patient);
    await expect(a.getByTestId('theirs')).toContainText(`"tenderness":${before + 2}`, patient);
    await a.waitForTimeout(1500);
    expect((await read(b, 'mine')).traits.tenderness).toBe(before + 2);
    expect((await read(a, 'theirs')).traits.tenderness).toBe(before + 2);
    await tab.close();
  });

  await step('growth moves forward once, posts once and never goes back', async () => {
    expect(await call(a, 'setGrowth', idA, 4)).toEqual({ stage: 'fluff', stageChanged: false });
    expect(await call(a, 'setGrowth', idA, 5)).toEqual({ stage: 'paddler', stageChanged: true });
    expect(await call(a, 'setGrowth', idA, 5)).toEqual({ stage: 'paddler', stageChanged: false });
    expect(await call(a, 'setGrowth', idA, 4)).toEqual({ stage: 'paddler', stageChanged: false });
    await expect(b.getByTestId('theirs')).toContainText('"stage":"paddler"', patient);
    await expect.poll(() => b.evaluate(() => window.otterKit.feed.filter((t) => t.includes('Paddler')).length), patient).toBe(1);
    expect((await b.evaluate(() => window.otterKit.feed)).filter((t) => t.includes('Kombu')).length).toBe(2);
  });

  await step('a new phone that cannot reach the data yet never costs Kombu anything', async () => {
    allowErrors(/api\/|WebSocket|Failed to load|ERR_FAILED/);
    expect(await call(a, 'setGrowth', idA, 95)).toEqual({ stage: 'keystone', stageChanged: true });
    expect(await call(a, 'equip', 'head', 'hat-limpet')).toBe(null);
    await expect(b.getByTestId('theirs')).toContainText('hat-limpet', patient);
    await expect.poll(() => b.evaluate(() => window.otterKit.feed.length), patient).toBe(3);
    const [was, feed] = [await read(b, 'theirs'), await b.evaluate(() => window.otterKit.feed)];
    const context = await a.context().browser().newContext({ viewport: { width: 360, height: 740 } });
    let blocked = true;
    await context.route('**/api/docs**', (r) => (blocked ? r.abort() : r.continue()));
    await context.route('**/api/docs/**', (r) => (blocked ? r.abort() : r.continue()));
    await context.routeWebSocket(/\/api\/ws/, (ws) => { if (blocked) ws.close(); else ws.connectToServer(); });
    const phone = await context.newPage();
    await phone.goto(new URL(`${route}#devtoken=${pair.a.token}`, a.url()).href, { waitUntil: 'load', timeout: 120_000 });
    await expect(phone.getByTestId('mine')).toContainText('"provisional":true', { timeout: 60_000 });
    expect(await call(phone, 'setGrowth', idA, 5)).toEqual({ stage: 'fluff', stageChanged: false });
    await call(phone, 'nudgeTraits', idA, { mischief: 2 }, 'pet-otter-kit:e2e:2');
    await phone.evaluate(async (id) => { const k = window.otterKit; await k.createOtter({ ...k.defaultDraft(id), name: 'Second' }); }, idA);
    blocked = false;
    await phone.evaluate(() => { window.dispatchEvent(new Event('offline')); window.dispatchEvent(new Event('online')); });
    await expect(b.getByTestId('theirs')).toContainText('"name":"Second"', { timeout: 90_000 });
    await expect(b.getByTestId('theirs')).toContainText(`"mischief":${was.traits.mischief + 2}`, { timeout: 90_000 });
    await b.waitForTimeout(2000);
    const is = await read(b, 'theirs');
    expect({ stage: is.stage, tideDays: is.tideDays, worn: is.look.worn, bornAt: is.bornAt, stageAt: is.stageAt, leaning: is.leaning })
      .toEqual({ stage: 'keystone', tideDays: 95, worn: was.look.worn, bornAt: was.bornAt, stageAt: was.stageAt, leaning: was.leaning });
    expect(is.traits).toEqual({ ...was.traits, mischief: was.traits.mischief + 2 });
    expect(await b.evaluate(() => window.otterKit.feed)).toEqual(feed);
    await context.close();
    expect(await call(a, 'saveOtter', { name: 'Kombu' })).toBe(null);
    await expect(b.getByTestId('theirs')).toContainText('"name":"Kombu"', patient);
  });

  await step('nobody can write the other one’s otter, or wear something in the wrong place', async () => {
    const before = await read(b, 'mine');
    expect(await call(a, 'setGrowth', idB, 90)).toEqual({ error: 'not-yours' });
    expect(await call(a, 'equip', 'head', 'scarf-kelp-frond')).toEqual({ error: 'bad-slot' });
    expect(await call(a, 'equip', 'head', 'hat-from-nowhere')).toEqual({ error: 'unknown-item' });
    expect(await call(a, 'saveOtter', { name: ' ' })).toEqual({ error: 'bad-name' });
    expect(await read(b, 'mine')).toEqual(before);
  });

  await step('the shell’s own look follows', async () => {
    await expect.poll(() => a.evaluate((id) => window.otterKit.session.space.members.find((m) => m.id === id).otter.coat, idB), patient).toBe('midnight');
  });

  await step('all ten calls sound, and none of them with sound switched off', async () => {
    await a.getByTestId('title').click(); // audio waits for a gesture
    await a.evaluate(() => window.otterKit.setSound(true));
    await expect.poll(() => a.evaluate(() => window.otterKit.sfx.unlock()), patient).toBe(true);
    const heard = () => a.evaluate(async (id) => {
      const { OTTER_CALLS, playOtterCall, sfx } = window.otterKit;
      const out = [];
      for (const c of OTTER_CALLS) {
        await new Promise((r) => { setTimeout(r, 1300); }); // let the last one ring out
        const before = sfx.voices;
        playOtterCall(c.id, { memberId: id });
        if (sfx.voices > before) out.push(c.id);
      }
      return out;
    }, idA);
    expect(await heard()).toHaveLength(10);
    await a.evaluate(() => window.otterKit.setSound(false));
    expect(await heard()).toEqual([]);
    await a.evaluate(() => window.otterKit.setSound(true));
  });

  await step('a pair fits whatever holds it, and its tap targets stay on the otters', async () => {
    const fits = await a.evaluate(() => {
      const el = document.querySelector('.ok-pair__tap').closest('.ok-pair');
      const [home, next] = [el.parentElement, el.nextSibling];
      const out = {};
      for (const [name, css] of [['block', ''], ['grid', 'display:grid'], ['centred', 'display:grid;place-items:center'], ['flex', 'display:flex'], ['column', 'display:flex;flex-direction:column;align-items:center']]) {
        for (const width of [250, 500]) {
          const box = document.body.appendChild(document.createElement('div'));
          box.style.cssText = `position:absolute;top:0;left:0;width:${width}px;${css}`;
          box.append(el);
          const [span, art, tap] = [el, el.querySelector('svg'), el.querySelector('.ok-pair__tap')].map((x) => x.getBoundingClientRect());
          out[`${name} ${width}`] = [Math.round(art.width), Math.round(span.width - art.width), Math.round(span.height - art.height), Math.round(((tap.left + tap.width / 2 - art.left) / art.width) * 100)];
          home.insertBefore(el, next);
          box.remove();
        }
      }
      return out;
    });
    for (const [name, [width, extraWidth, extraHeight, centre]] of Object.entries(fits)) {
      expect([name, width, extraWidth, extraHeight, centre]).toEqual([name, name.endsWith('250') ? 250 : 330, 0, 0, 33]);
    }
  });

  await step('with reduced motion only the slow blink is left', async () => {
    const running = () => a.evaluate(() => [...new Set(document.getAnimations().filter((x) => x.effect?.target?.closest?.('.ok-svg, .ok-backdrop')).map((x) => `${x.animationName} ${x.effect.getComputedTiming().duration >= 6000}`))]);
    await a.emulateMedia({ reducedMotion: 'reduce' }); // the phone's own setting
    await expect.poll(running, patient).toEqual(['ok-blink-soft true']);
    await a.emulateMedia({ reducedMotion: null });
    await expect.poll(async () => (await running()).length, patient).toBeGreaterThan(3);
    await a.evaluate(() => window.otterKit.setStill(true)); // the switch in the app
    await expect.poll(running, patient).toEqual(['ok-blink-soft true']);
    await a.evaluate(() => window.otterKit.setStill(false));
  });

  await step('a tap is a tap on that otter, and everything survives a reload', async () => {
    await a.getByRole('button', { name: 'Kombu' }).first().click();
    expect(await a.title()).toBe(`tapped ${idA}`);
    const was = await read(a, 'theirs');
    await reload(a);
    await expect(a.getByTestId('theirs')).toContainText('midnight', patient);
    expect(await read(a, 'theirs')).toEqual(was);
    expect(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
  await shot('after-reload');
}
