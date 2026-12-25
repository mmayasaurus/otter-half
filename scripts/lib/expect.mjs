// A small Playwright-style, auto-retrying `expect`, used only when Playwright's own expect cannot be loaded
// from the global install (see loadPlaywright in pw.mjs). Same call shapes as @playwright/test:
//
//   await expect(page.getByText('Oat milk')).toBeVisible();
//   await expect(page.getByRole('listitem')).toHaveCount(3, { timeout: 8000 });
//   await expect(locator).not.toBeVisible();
//   expect(value).toBe(3);                      // plain values: checked once, synchronously
//   await expect.poll(() => readSomething()).toEqual({ done: true });
//
// Locator matchers: toBeVisible, toBeHidden, toBeAttached, toHaveText, toContainText, toHaveCount, toHaveValue,
// toBeEnabled, toBeDisabled, toBeChecked, toBeFocused, toHaveAttribute, toHaveClass.  Page: toHaveURL, toHaveTitle.
import { isDeepStrictEqual } from 'node:util';

const INTERVALS = [50, 100, 100, 250, 250, 500];

const isLocator = (x) => Boolean(x) && typeof x === 'object' && typeof x.count === 'function' && typeof x.first === 'function' && typeof x.evaluateAll === 'function';
const isPage = (x) => Boolean(x) && typeof x === 'object' && typeof x.goto === 'function' && typeof x.title === 'function';

const squash = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const show = (v) => {
  if (v instanceof RegExp) return String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
};

function textMatches(actual, expected, { contains }) {
  if (expected instanceof RegExp) return expected.test(actual);
  const want = squash(expected);
  return contains ? squash(actual).includes(want) : squash(actual) === want;
}

export class ExpectError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ExpectError';
  }
}

/** Retry `probe` (→ { pass, received }) until it passes (or, negated, stops passing) or the time is up. */
async function retry(probe, { negate, timeout, describe }) {
  const deadline = Date.now() + timeout;
  let attempt = 0;
  let last = { pass: false, received: undefined };
  for (;;) {
    try {
      last = await probe();
    } catch (err) {
      last = { pass: false, received: `error: ${String(err?.message ?? err).split('\n')[0]}` };
    }
    if (last.pass !== negate) return;
    if (Date.now() >= deadline) break;
    const wait = INTERVALS[Math.min(attempt++, INTERVALS.length - 1)];
    await new Promise((r) => setTimeout(r, Math.max(1, Math.min(wait, deadline - Date.now()))));
  }
  throw new ExpectError(`${describe(negate)}\n  Received: ${typeof last.received === 'string' && last.received.startsWith('error:') ? last.received : show(last.received)}\n  Timeout: ${timeout}ms`);
}

function locatorMatchers(locator, negate, defaults, customMessage) {
  const name = String(locator);
  const make = (matcher, expectedText, probe) => (options = {}) =>
    retry(probe, {
      negate,
      timeout: options.timeout ?? defaults.timeout,
      describe: (neg) =>
        `${customMessage ? `${customMessage}\n` : ''}expect(locator).${neg ? 'not.' : ''}${matcher}(${expectedText}) failed\n  Locator: ${name}`,
    });

  /** The single element this locator must resolve to, as Playwright's strict mode demands. */
  const single = async (fn) => {
    const n = await locator.count();
    if (n === 0) return { pass: false, received: '<element(s) not found>' };
    if (n > 1) return { pass: false, received: `<resolved to ${n} elements — make the locator more specific>` };
    return fn();
  };
  const texts = () => locator.evaluateAll((els) => els.map((el) => (el instanceof HTMLElement ? el.innerText : el.textContent) ?? ''));

  const m = {
    toBeVisible: (o) =>
      make('toBeVisible', '', async () => {
        const n = await locator.count();
        if (n > 1) return { pass: false, received: `<resolved to ${n} elements — make the locator more specific>` };
        const visible = n === 1 && (await locator.isVisible());
        return { pass: visible, received: n === 0 ? '<element(s) not found>' : visible ? 'visible' : 'hidden' };
      })(o),
    toBeHidden: (o) =>
      make('toBeHidden', '', async () => {
        const n = await locator.count();
        if (n === 0) return { pass: true, received: '<element(s) not found>' };
        const visible = await locator.first().isVisible();
        return { pass: !visible, received: visible ? 'visible' : 'hidden' };
      })(o),
    toBeAttached: (o) =>
      make('toBeAttached', '', async () => {
        const n = await locator.count();
        return { pass: n > 0, received: n > 0 ? 'attached' : 'detached' };
      })(o),
    toHaveCount: (count, o) =>
      make('toHaveCount', show(count), async () => {
        const n = await locator.count();
        return { pass: n === count, received: n };
      })(o),
    toHaveText: (expected, o) =>
      make('toHaveText', show(expected), async () => {
        if (Array.isArray(expected)) {
          const all = await texts();
          return { pass: all.length === expected.length && all.every((t, i) => textMatches(t, expected[i], { contains: false })), received: all.map(squash) };
        }
        return single(async () => {
          const [t] = await texts();
          return { pass: textMatches(t, expected, { contains: false }), received: squash(t) };
        });
      })(o),
    toContainText: (expected, o) =>
      make('toContainText', show(expected), async () => {
        if (Array.isArray(expected)) {
          const all = await texts();
          return { pass: all.length === expected.length && all.every((t, i) => textMatches(t, expected[i], { contains: true })), received: all.map(squash) };
        }
        return single(async () => {
          const [t] = await texts();
          return { pass: textMatches(t, expected, { contains: true }), received: squash(t) };
        });
      })(o),
    toHaveValue: (expected, o) =>
      make('toHaveValue', show(expected), () =>
        single(async () => {
          const [v] = await locator.evaluateAll((els) => els.map((el) => ('value' in el ? String(el.value) : '')));
          return { pass: expected instanceof RegExp ? expected.test(v) : v === String(expected), received: v };
        }),
      )(o),
    toBeEnabled: (o) =>
      make('toBeEnabled', '', () =>
        single(async () => {
          const enabled = await locator.isEnabled({ timeout: 250 });
          return { pass: enabled, received: enabled ? 'enabled' : 'disabled' };
        }),
      )(o),
    toBeDisabled: (o) =>
      make('toBeDisabled', '', () =>
        single(async () => {
          const disabled = await locator.isDisabled({ timeout: 250 });
          return { pass: disabled, received: disabled ? 'disabled' : 'enabled' };
        }),
      )(o),
    toBeChecked: (o) =>
      make('toBeChecked', '', () =>
        single(async () => {
          const checked = await locator.isChecked({ timeout: 250 });
          return { pass: checked, received: checked ? 'checked' : 'unchecked' };
        }),
      )(o),
    toBeFocused: (o) =>
      make('toBeFocused', '', () =>
        single(async () => {
          const [focused] = await locator.evaluateAll((els) => els.map((el) => el === document.activeElement));
          return { pass: focused, received: focused ? 'focused' : 'not focused' };
        }),
      )(o),
    toHaveAttribute: (attr, expected, o) => {
      const hasExpected = expected !== undefined && !(expected && typeof expected === 'object' && !(expected instanceof RegExp));
      const options = hasExpected ? o : expected;
      return make('toHaveAttribute', hasExpected ? `${show(attr)}, ${show(expected)}` : show(attr), () =>
        single(async () => {
          const [value] = await locator.evaluateAll((els, a) => els.map((el) => el.getAttribute(a)), attr);
          if (value === null) return { pass: false, received: '<attribute not present>' };
          return { pass: !hasExpected || (expected instanceof RegExp ? expected.test(value) : value === String(expected)), received: value };
        }),
      )(options);
    },
    toHaveClass: (expected, o) =>
      make('toHaveClass', show(expected), () =>
        single(async () => {
          const [value] = await locator.evaluateAll((els) => els.map((el) => el.getAttribute('class') ?? ''));
          return { pass: expected instanceof RegExp ? expected.test(value) : squash(value) === squash(expected), received: value };
        }),
      )(o),
  };
  return m;
}

function pageMatchers(page, negate, defaults, customMessage) {
  const make = (matcher, expected, read) => (options = {}) =>
    retry(
      async () => {
        const received = await read();
        return { pass: expected instanceof RegExp ? expected.test(received) : received === String(expected), received };
      },
      {
        negate,
        timeout: options.timeout ?? defaults.timeout,
        describe: (neg) => `${customMessage ? `${customMessage}\n` : ''}expect(page).${neg ? 'not.' : ''}${matcher}(${show(expected)}) failed`,
      },
    );
  return {
    toHaveURL: (expected, o) =>
      make('toHaveURL', expected, async () => {
        const url = page.url();
        // A string is compared against the full URL, or against the path when it starts with '/'.
        if (typeof expected === 'string' && expected.startsWith('/')) {
          const u = new URL(url);
          return u.pathname + u.search + u.hash;
        }
        return url;
      })(o),
    toHaveTitle: (expected, o) => make('toHaveTitle', expected, () => page.title())(o),
  };
}

/** Matchers for plain values. `check(matcherName, expectedText, passFn)` either returns or throws/rejects. */
function valueMatchers(check) {
  return {
    toBe: (expected) => check('toBe', show(expected), (v) => Object.is(v, expected)),
    toEqual: (expected) => check('toEqual', show(expected), (v) => isDeepStrictEqual(v, expected)),
    toBeTruthy: () => check('toBeTruthy', '', (v) => Boolean(v)),
    toBeFalsy: () => check('toBeFalsy', '', (v) => !v),
    toBeNull: () => check('toBeNull', '', (v) => v === null),
    toBeUndefined: () => check('toBeUndefined', '', (v) => v === undefined),
    toBeDefined: () => check('toBeDefined', '', (v) => v !== undefined),
    toContain: (item) => check('toContain', show(item), (v) => (typeof v === 'string' ? v.includes(String(item)) : Array.from(v ?? []).some((x) => isDeepStrictEqual(x, item)))),
    toHaveLength: (n) => check('toHaveLength', show(n), (v) => v != null && v.length === n),
    toMatch: (re) => check('toMatch', show(re), (v) => (re instanceof RegExp ? re.test(String(v)) : String(v).includes(String(re)))),
    toBeGreaterThan: (n) => check('toBeGreaterThan', show(n), (v) => v > n),
    toBeGreaterThanOrEqual: (n) => check('toBeGreaterThanOrEqual', show(n), (v) => v >= n),
    toBeLessThan: (n) => check('toBeLessThan', show(n), (v) => v < n),
    toBeLessThanOrEqual: (n) => check('toBeLessThanOrEqual', show(n), (v) => v <= n),
  };
}

export function createExpect(defaults = { timeout: 5000 }) {
  const build = (actual, negate, customMessage) => {
    if (isLocator(actual)) return locatorMatchers(actual, negate, defaults, customMessage);
    if (isPage(actual)) return pageMatchers(actual, negate, defaults, customMessage);
    return valueMatchers((matcher, expectedText, passFn) => {
      if (passFn(actual) === negate) {
        throw new ExpectError(`${customMessage ? `${customMessage}\n` : ''}expect(received).${negate ? 'not.' : ''}${matcher}(${expectedText}) failed\n  Received: ${show(actual)}`);
      }
    });
  };

  function expect(actual, message) {
    const customMessage = typeof message === 'string' ? message : message?.message;
    const matchers = build(actual, false, customMessage);
    matchers.not = build(actual, true, customMessage);
    return matchers;
  }

  /** expect.poll(fn, { timeout, message }) — re-evaluates `fn` until the matcher passes. */
  expect.poll = (fn, options = {}) => {
    const side = (negate) =>
      valueMatchers((matcher, expectedText, passFn) =>
        retry(
          async () => {
            const received = await fn();
            return { pass: Boolean(passFn(received)), received };
          },
          {
            negate,
            timeout: options.timeout ?? defaults.timeout,
            describe: (neg) => `${options.message ? `${options.message}\n` : ''}expect.poll(fn).${neg ? 'not.' : ''}${matcher}(${expectedText}) failed`,
          },
        ),
      );
    const matchers = side(false);
    matchers.not = side(true);
    return matchers;
  };

  expect.configure = (options = {}) => createExpect({ ...defaults, ...options });
  expect.builtin = true;
  return expect;
}
