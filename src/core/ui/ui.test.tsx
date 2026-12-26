// @vitest-environment happy-dom
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Button, Checkbox, ChipGroup, Menu, OtterAvatar, OTTER_COSMETICS, OTTER_FURS, ProgressBar, SegmentedControl, Sheet, Stepper, Switch,
  TextField, UiRoot, confirmDialog, otterLookFrom, promptDialog, toast,
} from './index';
import { roomFor, rovingIndex } from './controls';
import { progressFraction } from './feedback';
import { MAX_TOASTS } from './hosts';
import { toneOfFeature } from './layout';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

const wait = (ms: number) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const render = (node: ReactNode) => act(async () => root.render(node));
const all = <T extends HTMLElement>(sel: string) => [...document.querySelectorAll<T>(sel)];
const one = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`nothing matches ${sel}`);
  return el;
};
const button = (text: string) => {
  const el = all('button').find((b) => b.textContent === text || b.getAttribute('aria-label') === text);
  if (!el) throw new Error(`no button "${text}"`);
  return el;
};
const click = (el: HTMLElement) => act(async () => el.click());
const key = (el: Element, k: string) => act(async () => void el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })));
const type = (el: HTMLInputElement | HTMLTextAreaElement, value: string) =>
  act(async () => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
const until = async (check: () => boolean) => {
  for (let i = 0; i < 60 && !check(); i++) await wait(25);
  expect(check()).toBe(true);
};

beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe('promise dialogs', () => {
  it('confirmDialog resolves true, false on cancel and false on Escape', async () => {
    await render(<UiRoot />);
    for (const [answer, expected] of [['Leave', true], ['Stay', false], ['Escape', false]] as const) {
      let result: boolean | undefined;
      await act(async () => void confirmDialog({ title: 'Leave this game?', confirmLabel: 'Leave', cancelLabel: 'Stay' }).then((r) => (result = r)));
      await until(() => all('[role="dialog"]').length === 1); // asked right after the last one: waits for it to leave
      const dialog = one('[role="dialog"]');
      expect(dialog.textContent).toContain('Leave this game?');
      if (answer === 'Escape') await key(dialog, 'Escape');
      else await click(button(answer));
      await until(() => result !== undefined);
      expect(result).toBe(expected);
      await until(() => all('[role="dialog"]').length === 0);
    }
  });

  it('queues dialogs asked for at the same time', async () => {
    await render(<UiRoot />);
    const results: boolean[] = [];
    await act(async () => {
      void confirmDialog('First?').then((r) => results.push(r));
      void confirmDialog('Second?').then((r) => results.push(r));
    });
    await until(() => !!document.body.textContent?.includes('First?'));
    expect(document.body.textContent).not.toContain('Second?');
    await click(button('OK'));
    await until(() => !!document.body.textContent?.includes('Second?'));
    await until(() => !document.body.textContent?.includes('First?'));
    await click(button('Cancel'));
    await until(() => results.length === 2);
    expect(results).toEqual([true, false]);
    await until(() => all('[role="dialog"]').length === 0);
  });

  it('promptDialog trims, validates and returns null when cancelled', async () => {
    await render(<UiRoot />);
    let result: string | null | undefined;
    const ask = () => act(async () => void promptDialog({ title: 'Name it', validate: (v) => (v === 'bad' ? 'Pick another name.' : null) }).then((r) => (result = r)));
    await ask();
    await until(() => all('input').length === 1);
    expect((button('Save') as HTMLButtonElement).disabled).toBe(true);
    await type(one<HTMLInputElement>('input'), 'bad');
    await click(button('Save'));
    expect(document.body.textContent).toContain('Pick another name.');
    expect(result).toBeUndefined();
    await type(one<HTMLInputElement>('input'), '  Driftwood ');
    await click(button('Save'));
    await until(() => result !== undefined);
    expect(result).toBe('Driftwood');
    await until(() => all('input').length === 0);
    result = undefined;
    await ask();
    await until(() => all('input').length === 1);
    await click(button('Cancel'));
    await until(() => result !== undefined);
    expect(result).toBeNull();
  });
});

describe('toasts', () => {
  it('shows three at a time, replaces by key, and closes on request', async () => {
    await render(<UiRoot />);
    const closers: (() => void)[] = [];
    await act(async () => {
      for (let i = 1; i <= MAX_TOASTS + 1; i++) closers.push(toast(`Note ${i}`, { key: `n${i}`, duration: 60_000 }));
    });
    const visible = () => all('.oh-toast:not([data-state="closing"])').map((t) => t.textContent);
    expect(visible()).toHaveLength(MAX_TOASTS);
    await act(async () => void closers.push(toast('Note 1 again', { key: 'n1', duration: 60_000 })));
    expect(visible().filter((t) => t?.includes('Note 1'))).toEqual(['Note 1 again']);
    await act(async () => closers[1]());
    await until(() => visible().some((t) => t?.includes('Note 4')));
    await act(async () => closers.forEach((c) => c()));
    await until(() => all('.oh-toast').length === 0);
  });

  it('runs its action once and goes away', async () => {
    await render(<UiRoot />);
    const undo = vi.fn();
    await act(async () => void toast('Ticked off', { action: { label: 'Undo', onClick: undo } }));
    await click(button('Undo'));
    expect(undo).toHaveBeenCalledOnce();
    await until(() => all('.oh-toast').length === 0);
  });
});

describe('controlled inputs', () => {
  it('only change when the parent changes them', async () => {
    const seen = { text: vi.fn(), sw: vi.fn(), check: vi.fn() };
    await render(
      <>
        <TextField label="Name" value="Moss" onChange={seen.text} error="Too short." />
        <Switch label="Sounds" value={false} onChange={seen.sw} />
        <Checkbox label="Milk" value={false} onChange={seen.check} />
      </>,
    );
    const input = one<HTMLInputElement>('input[type="text"], input:not([type])');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(input.getAttribute('aria-describedby')!.split(' ')[0])?.textContent).toContain('Too short.');
    await type(input, 'Mossy');
    expect(seen.text).toHaveBeenCalledWith('Mossy');
    expect(input.value).toBe('Moss');
    await click(one('[role="switch"]'));
    expect(seen.sw).toHaveBeenCalledWith(true);
    await click(one('[role="checkbox"], input[type="checkbox"]:not([role="switch"])'));
    expect(seen.check).toHaveBeenCalledWith(true);
  });

  it('Stepper stops at its limits', async () => {
    const onChange = vi.fn();
    await render(<Stepper label="Rounds" value={3} min={1} max={3} onChange={onChange} />);
    expect((button('More Rounds') as HTMLButtonElement).getAttribute('aria-disabled') ?? String((button('More Rounds') as HTMLButtonElement).disabled)).toBe('true');
  });

  it('ChipGroup toggles values in multiple mode', async () => {
    function Demo() {
      const [v, setV] = useState<string[]>(['Quiet']);
      return (
        <>
          <ChipGroup label="Needs" multiple options={['Quiet', 'Snacks']} value={v} onChange={setV} />
          <output>{v.join()}</output>
        </>
      );
    }
    await render(<Demo />);
    await click(button('Snacks'));
    expect(one('output').textContent).toBe('Quiet,Snacks');
    await click(button('Quiet'));
    expect(one('output').textContent).toBe('Snacks');
  });

  it('SegmentedControl asks for more room the longer its words are, and the stylesheet knows every step', () => {
    const opts = (...labels: string[]) => labels.map((label) => ({ value: label, label }));
    expect(roomFor(opts('A', 'B', 'C'))).toBeUndefined();
    expect(roomFor(opts('Light', 'Dark', 'Auto'))).toBeLessThan(16); // stays in one row on every phone
    const four = roomFor(opts('Off', 'An hour', 'Until tomorrow', 'Until I say'), 'sm')!;
    expect(four).toBeGreaterThan(22.5); // wider than the content of a 390 px phone, so it stacks there
    const css = readFileSync('src/core/ui/components.css', 'utf8');
    for (const n of [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 24]) {
      for (const count of [2, 3, 4, 5]) {
        const room = roomFor(opts(...Array.from({ length: count }, (_, i) => String(i).repeat(n))));
        if (room !== undefined) expect(css).toContain(`@container oh-seg (max-width: ${room}rem) {\n    .oh-seg__row[data-room='${room}']`);
      }
    }
  });

  it('SegmentedControl moves with the arrow keys and skips disabled options', async () => {
    function Demo() {
      const [v, setV] = useState('a');
      return <SegmentedControl label="Mode" options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B', disabled: true }, { value: 'c', label: 'C' }]} value={v} onChange={setV} />;
    }
    await render(<Demo />);
    await key(one('[role="radio"][aria-checked="true"]'), 'ArrowRight');
    expect(one('[role="radio"][aria-checked="true"]').textContent).toBe('C');
  });

  it('Button ignores taps while loading', async () => {
    const onClick = vi.fn();
    await render(<Button loading onClick={onClick}>Save</Button>);
    await click(one('button'));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Sheet and Menu', () => {
  it('Sheet is a labelled dialog that asks its parent to close', async () => {
    const onClose = vi.fn();
    await render(<Sheet open onClose={onClose} title="New plan">Body</Sheet>);
    const dialog = one('[role="dialog"]');
    expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent).toBe('New plan');
    await key(dialog, 'Escape');
    expect(onClose).toHaveBeenCalled();
  });

  it('Menu runs the chosen item and skips falsy ones', async () => {
    const onSelect = vi.fn();
    await render(<Menu label="Options" items={[false, { label: 'Rename', onSelect }, 'divider', { label: 'Delete', onSelect: vi.fn(), disabled: true }]} />);
    await click(button('Options'));
    expect(all('[role="menuitem"]')).toHaveLength(2);
    await click(all('[role="menuitem"]')[0]);
    await until(() => onSelect.mock.calls.length === 1);
    await until(() => all('[role="menu"]').length === 0);
  });
});

describe('small rules', () => {
  it('rovingIndex wraps and handles Home and End', () => {
    const d = [false, true, false];
    expect(rovingIndex('ArrowRight', 2, d)).toBe(0);
    expect(rovingIndex('ArrowLeft', 0, d)).toBe(2);
    expect(rovingIndex('Home', 2, d)).toBe(0);
    expect(rovingIndex('End', 0, d)).toBe(2);
    expect(rovingIndex('a', 0, d)).toBeNull();
    expect(rovingIndex('End', 0, [true])).toBeNull();
  });
  it('progress is clamped', async () => {
    expect([progressFraction(5, 10), progressFraction(12, 10), progressFraction(-1, 10), progressFraction(1, 0)]).toEqual([0.5, 1, 0, 0]);
    await render(<ProgressBar label="Packing" value={3} max={10} />);
    expect(one('[role="progressbar"]').getAttribute('aria-label')).toBe('Packing');
  });
  it('toneOfFeature follows the id prefix', () => {
    expect(['pet-home', 'us-lists', 'word-ladder', 'rpg-map', 'nothing'].map(toneOfFeature)).toEqual(['cove', 'together', 'play', 'adventure', 'primary']);
  });
  it('otters ignore unknown cosmetics and stay stable per seed', async () => {
    await render(<OtterAvatar look={{ ...OTTER_FURS[0], hat: 'not-a-hat', held: 'no' }} title="Moss" />);
    expect(one('svg, [role="img"]')).toBeTruthy();
    expect(otterLookFrom('rival')).toEqual(otterLookFrom('rival'));
    const ids = Object.values(OTTER_COSMETICS).flatMap((l) => l.map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
