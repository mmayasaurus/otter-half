// A scripted splash player for the browser scenarios: it looks at the screen the way a person does (the fish is up, the
// crest is on the line, the word on the sign) and answers with real pointer events. Used by e2e.play.mjs only.

/** Runs inside the page. `pace` is the thinking time in ms. */
function player(pace) {
  if (window.__splash) return;
  const S = { pace, on: true, seen: [] };
  window.__splash = S;
  const get = (id) => document.querySelector(`[data-testid="${id}"]`);
  const fire = (el, x, y) => {
    const at = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', isPrimary: true, detail: 1 };
    el.dispatchEvent(new PointerEvent('pointerdown', at));
    el.dispatchEvent(new PointerEvent('pointerup', at));
  };
  const tap = (el) => {
    const r = el.getBoundingClientRect();
    fire(el, r.left + r.width / 2, r.top + r.height / 2);
  };
  let due = null; // { key, at, act }
  const think = (key, act, ms = S.pace) => {
    if (due?.key !== key) due = { key, at: performance.now() + ms, act, done: false };
  };
  const beats = new Set();
  let shells = 0;
  let last = null;
  const look = {
    'quick-paws': () => {
      const up = get('sd-fish')?.dataset.up;
      if (up !== undefined) think(`q${up}`, () => tap(get('sd-tap')), Math.max(150, S.pace));
    },
    'heave-ho': () => {
      const line = get('sd-grip').getBoundingClientRect().top + 3;
      for (const el of document.querySelectorAll('[data-beat]')) {
        if (el.dataset.lull || beats.has(el.dataset.beat)) continue;
        if (el.getBoundingClientRect().top < line - 6) continue;
        beats.add(el.dataset.beat);
        if (Math.abs(el.getBoundingClientRect().top - line) < 30) tap(get('sd-tap'));
      }
    },
    'number-nibbles': () => {
      const sum = get('sd-sum');
      const [, a, op, b] = sum.dataset.sum.match(/^(\d+)(\D)(\d+)$/);
      const n = op === '+' ? +a + +b : op === '×' ? a * b : a - b;
      think(`n${sum.dataset.i}`, () => pick(n));
    },
    'shell-count': () => {
      const peek = get('sd-peek');
      if (peek.dataset.phase === 'shells') shells = peek.querySelectorAll('[data-item="shell"]').length;
      if (peek.dataset.phase === 'answer') think(`s${peek.dataset.i}`, () => pick(shells));
    },
    'thumb-type': () => {
      const { word, at } = get('sd-word').dataset;
      if (word) think(`t${word}${at}`, () => tap(document.querySelector(`[data-key="${word[at]}"]`)), S.pace / 2);
    },
    'tide-order': () => {
      const { due: label, board } = get('sd-order').dataset;
      const el = document.querySelector(`[data-label="${label}"]`);
      if (el) think(`o${board}-${label}`, () => {
        const r = el.getBoundingClientRect();
        fire(get('sd-field'), r.left + r.width / 2, r.top + r.height / 2);
      }, S.pace / 2);
    },
  };
  function pick(n) {
    const button = [...document.querySelectorAll('[data-choice]')].find((el) => el.textContent.trim() === String(n));
    if (button) tap(button);
  }
  (function frame() {
    requestAnimationFrame(frame);
    const play = get('sd-play');
    if (play !== last) {
      last = play;
      beats.clear();
      due = null;
      if (play) S.seen.push(play.dataset.splash);
    }
    if (!S.on || play?.dataset.stage !== 'play') return;
    look[play.dataset.splash]();
    if (due && !due.done && performance.now() >= due.at) {
      due.done = true;
      due.act();
    }
  })();
}

/** Installs the player on a phone, now and after every reload. */
export async function autoplay(page, { pace = 300 } = {}) {
  await page.addInitScript(player, pace);
  await page.evaluate(player, pace);
}
export const tune = (page, set) => page.evaluate((s) => void Object.assign(window.__splash, s), set);
export const seen = (page) => page.evaluate(() => window.__splash.seen);
