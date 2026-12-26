// @vitest-environment happy-dom
import { act, useState, type ReactElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BoardAnimator, BoardProps, EdgeId, RunOptions, Token } from './types';

// Whole boards in a simulated DOM: quick alone, slow while the shared machine is busy.
vi.setConfig({ testTimeout: 60_000 });
const fx = vi.hoisted(() => ({ play: vi.fn(), tap: vi.fn(), reduced: false, comfort: { boardTheme: 'driftwood', pieceStyle: 'seaglass', speed: 1 as 0.5 | 1 | 2 | 'off' } }));
vi.mock('@/core/fx', () => ({ sfx: { play: fx.play }, haptics: { tap: fx.tap }, useReducedMotion: () => fx.reduced }));
vi.mock('@/core/ui', () => ({ cx: (...c: unknown[]) => c.filter(Boolean).join(' ') }));
vi.mock('@/kits/table-core-kit', () => ({ useComfort: () => [fx.comfort, () => {}] }));

const { Board, EdgeGrid, Disc, PieceRow, applyAnim, animMs, pitBoard, pointsBoard, squareGrid, useBoardAnimator, useSelectMove } = await import('.');

const G = squareGrid(4, 4);
const TOKENS: Token[] = [{ id: 'a', cell: 0, side: 0 }, { id: 'b', cell: 5, side: 1 }];
const PX = 328;

let root: Root;
let box: HTMLElement;
const show = (node: ReactNode): void => act(() => root.render(node));
const wait = (ms: number): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const all = (sel: string): HTMLElement[] => [...box.querySelectorAll<HTMLElement>(sel)];
const one = (sel: string): HTMLElement => { const el = box.querySelector<HTMLElement>(sel); if (!el) throw new Error(`nothing matches ${sel}`); return el; };
/** What the board draws: 'a@0:0 b@5:1' */
const drawn = (): string => all('[data-tb-token]').map((t) => `${t.dataset.tbToken}@${t.dataset.tbAt}:${t.dataset.tbSide}`).sort().join(' ');
const counts = (): string => all('[data-tb-count]').map((t) => t.textContent).join(',');
const sounds = (): string[] => fx.play.mock.calls.map((c) => c[0] as string);

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  fx.play.mockClear();
  fx.tap.mockClear();
  fx.reduced = false;
  fx.comfort.speed = 1;
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ left: 0, top: 0, right: PX, bottom: PX, width: PX, height: PX, x: 0, y: 0, toJSON: () => ({}) }));
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

interface Handle { anim: BoardAnimator; set(tokens: Token[]): void; setUntil(u: number): void }
const handle: { now: Handle | null } = { now: null };
const h = (): Handle => handle.now as Handle;
function Stage({ start = TOKENS, speed = 1, layer, ...rest }: { start?: Token[]; speed?: 0.5 | 1 | 2 | 'off'; layer?: 'beside' | 'inside' } & Partial<BoardProps>): ReactElement {
  const [tokens, set] = useState(start);
  const [until, setUntil] = useState(0);
  const anim = useBoardAnimator(speed, { until });
  handle.now = { anim, set, setUntil };
  return (
    <div data-busy={anim.busy}>
      <Board geometry={G} {...rest} tokens={tokens} {...(layer ? {} : { anim })} {...(layer === 'inside' ? { overlay: anim.layer } : {})} />
      {layer === 'beside' && anim.layer}
    </div>
  );
}
/** Starts a run and records when it resolves. */
function run(a: Parameters<BoardAnimator['run']>[0], o?: RunOptions): { done: boolean } {
  const state = { done: false };
  act(() => void h().anim.run(a, o).then(() => { state.done = true; }));
  return state;
}

describe('Board', () => {
  it('is a picture without handlers', () => {
    show(<Board geometry={G} tokens={TOKENS} label="Practice" />);
    expect(one('[data-tb-board]').getAttribute('role')).toBe('img');
    expect(one('[data-tb-board]').getAttribute('aria-label')).toBe('Practice');
    expect(all('button')).toHaveLength(0);
    expect(drawn()).toBe('a@0:0 b@5:1');
  });

  it('is one labelled button per cell with handlers, and one tab stop', () => {
    show(<Board geometry={G} tokens={TOKENS} marks={[{ cell: 5, kind: 'last-to' }, { cell: 0, kind: 'selected' }, { cell: 1, kind: 'legal' }]} onCell={() => {}} />);
    expect(all('button')).toHaveLength(16);
    expect(all('button[tabindex="0"]')).toHaveLength(1);
    expect(one('[data-tb-cell="5"]').getAttribute('aria-label')).toBe('b3: light disc, last move');
    expect(one('[data-tb-cell="1"]').getAttribute('aria-label')).toBe('b4: empty, you can go here');
    expect(one('[data-tb-cell="0"]').getAttribute('aria-pressed')).toBe('true');
    expect(one('[data-tb-cell="1"]').getAttribute('aria-pressed')).toBeNull();
  });

  it('resolves a tap by position, a key press by button, and turns ids with neither', () => {
    const onCell = vi.fn();
    const tap = (x: number, y: number): void => act(() => void one('[data-tb-cell="3"]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: x, clientY: y })));
    show(<Board geometry={G} tokens={TOKENS} onCell={onCell} />);
    tap(10, 10);
    expect(onCell).toHaveBeenLastCalledWith(0);
    act(() => one('[data-tb-cell="3"]').click());
    expect(onCell).toHaveBeenLastCalledWith(3);
    show(<Board geometry={G} tokens={TOKENS} onCell={onCell} flip />);
    tap(10, 10);
    expect(onCell).toHaveBeenLastCalledWith(15);
    expect(one('[data-tb-token="a"]').getAttribute('transform')).toBe('translate(350 350)');
  });

  it('moves the tab stop with the arrow keys, as drawn', () => {
    show(<Board geometry={G} tokens={TOKENS} onCell={() => {}} flip />);
    const first = one('button[tabindex="0"]');
    expect(first.dataset.tbCell).toBe('15');
    act(() => first.focus());
    act(() => void first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })));
    expect((document.activeElement as HTMLElement).dataset.tbCell).toBe('14');
    expect(one('button[tabindex="0"]').dataset.tbCell).toBe('14');
  });

  it('leaves out what it cannot place, and draws a repeated mark once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    show(<Board geometry={G} tokens={[...TOKENS, { id: 'a', cell: 7, side: 0 }, { id: 'lost', cell: 99, side: 0 }]} marks={[{ cell: 1, kind: 'legal' }, { cell: 1, kind: 'legal' }, { cell: 99, kind: 'win' }]} />);
    expect(drawn()).toBe('a@0:0 b@5:1');
    expect(all('[data-tb-mark="legal"]')).toHaveLength(1);
    expect(all('[data-tb-mark="win"]')).toHaveLength(0);
    expect(warn).toHaveBeenCalled();
  });

  it('always shows a numeral for every pit', () => {
    show(<Board geometry={pitBoard(3)} tokens={Array.from({ length: 8 }, (_, cell) => ({ id: `p${cell}`, cell, side: 'neutral' as const, count: cell * 5 }))} onCell={() => {}} />);
    expect(counts()).toBe('0,5,10,15,20,25,30,35');
    expect(one('[data-tb-cell="1"]').getAttribute('aria-label')).toBe('house 2: 5 pebbles');
  });

  it('follows a geometry that changes only its markings', () => {
    show(<Board geometry={squareGrid(4, 4, { checkered: true })} tokens={[]} />);
    expect(all('[data-tb-board] text')).toHaveLength(0);
    show(<Board geometry={squareGrid(4, 4, { checkered: true, coords: true })} tokens={[]} />);
    expect(all('[data-tb-board] text')).toHaveLength(8);
  });

  it('gives custom pieces to the View, with a way back to the kit', () => {
    const seen: number[] = [];
    show(<Board geometry={G} tokens={TOKENS} renderToken={(t, px) => { seen.push(px); return t.id === 'a' ? <text>ship</text> : undefined; }} />);
    expect(one('[data-tb-token="a"]').textContent).toBe('ship');
    expect(one('[data-tb-token="b"]').querySelector('circle')).not.toBeNull();
    expect(seen[0]).toBeCloseTo((82 * 40) / 42);
  });
});

describe('the animator', () => {
  it('draws the steps, holds the last frame and hands over without a flash', async () => {
    show(<Stage />);
    const r = run([{ t: 'move', token: 'a', to: 3 }]);
    expect(h().anim.busy).toBe(true);
    expect(drawn()).toBe('a@3:0 b@5:1');
    expect(sounds()).toEqual(['slide']);
    await wait(269);
    expect(r.done).toBe(false);
    await wait(2);
    expect(r.done).toBe(true);
    expect(h().anim.busy).toBe(false);
    expect(sounds()).toEqual(['slide', 'place']);
    await wait(1000);
    expect(drawn()).toBe('a@3:0 b@5:1');
    act(() => h().set([{ id: 'a', cell: 3, side: 0 }, TOKENS[1] as Token]));
    expect(drawn()).toBe('a@3:0 b@5:1');
    await wait(5000);
    expect(drawn()).toBe('a@3:0 b@5:1');
  });

  it('goes to where the View is when that is somewhere else', async () => {
    show(<Stage />);
    run([{ t: 'move', token: 'a', to: 3 }]);
    await wait(100);
    act(() => h().set([{ id: 'a', cell: 9, side: 0 }]));
    expect(drawn()).toBe('a@3:0 b@5:1');
    await wait(200);
    expect(drawn()).toBe('a@9:0');
  });

  it('is not put off by an earlier position of the same chain', async () => {
    show(<Stage />);
    run([{ t: 'move', token: 'a', to: 3 }]);
    run([{ t: 'remove', cell: 5 }]);
    await wait(300);
    act(() => h().set([{ id: 'a', cell: 3, side: 0 }, TOKENS[1] as Token])); // the first step's result, while the second plays
    await wait(400);
    expect(drawn()).toBe('a@3:0');
  });

  it('returns to the old position when the move is rolled back', async () => {
    show(<Stage />);
    run([{ t: 'move', token: 'a', to: 3 }]);
    await wait(400);
    act(() => h().setUntil(1));
    expect(drawn()).toBe('a@0:0 b@5:1');
  });

  it('a new array with the same pieces does not let go; new content does; four seconds do', async () => {
    show(<Stage />);
    run([{ t: 'remove', cell: 5 }]);
    await wait(300);
    act(() => h().set(TOKENS.map((t) => ({ ...t }))));
    expect(drawn()).toBe('a@0:0');
    act(() => h().set([...TOKENS, { id: 'c', cell: 9, side: 0 }]));
    expect(drawn()).toBe('a@0:0 b@5:1 c@9:0');
    run([{ t: 'remove', cell: 5 }]);
    await wait(300);
    expect(drawn()).toBe('a@0:0 c@9:0');
    await wait(4100);
    expect(drawn()).toBe('a@0:0 b@5:1 c@9:0');
  });

  it('plays runs in order', async () => {
    show(<Stage />);
    const first = run([{ t: 'move', token: 'a', to: 3 }]);
    const second = run([{ t: 'flip', cell: 3 }]);
    await wait(275);
    expect([first.done, second.done]).toEqual([true, false]);
    expect(drawn()).toBe('a@3:0 b@5:1');
    await wait(265);
    expect(second.done).toBe(true);
    expect(drawn()).toBe('a@3:1 b@5:1');
  });

  it('skip finishes everything at once, silently', async () => {
    show(<Stage />);
    const first = run([{ t: 'move', token: 'a', to: 3 }, { t: 'remove', cell: 5 }]);
    const second = run([{ t: 'promote', cell: 3 }, { t: 'place', cell: 8, side: 1 }]);
    await wait(50);
    fx.play.mockClear();
    await act(async () => h().anim.skip());
    expect([first.done, second.done]).toEqual([true, true]);
    expect(drawn()).toBe('a@3:0 tb-new-8@8:1');
    await wait(3000);
    expect(fx.play).not.toHaveBeenCalled();
  });

  it('a change of until during a run ends it and lets go', async () => {
    show(<Stage />);
    const r = run([{ t: 'move', token: 'a', to: 3 }]);
    await wait(50);
    await act(async () => h().setUntil(1));
    expect(r.done).toBe(true);
    expect(drawn()).toBe('a@0:0 b@5:1');
  });

  it('always resolves: unknown pieces, no steps, no board, unmounting', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    show(<Stage />);
    const unknown = run([{ t: 'move', token: 'ghost', to: 3 }]);
    const nothing = run([]);
    await wait(20);
    expect([unknown.done, nothing.done]).toEqual([true, true]);
    expect(warn).toHaveBeenCalled();
    const cut = run([{ t: 'move', token: 'a', to: 3 }]);
    await act(async () => root.render(null));
    expect(cut.done).toBe(true);
    const alone = run([{ t: 'move', token: 'a', to: 3 }]);
    await wait(1);
    expect(alone.done).toBe(true);
  });

  it.each([[0.5, 540], [1, 270], [2, 135]] as const)('at speed %s a move takes %s ms', async (speed, ms) => {
    show(<Stage speed={speed} />);
    const r = run([{ t: 'move', token: 'a', to: 3 }]);
    await wait(ms - 2);
    expect(r.done).toBe(false);
    await wait(4);
    expect(r.done).toBe(true);
  });

  it('speed off shows the result at once', async () => {
    show(<Stage speed="off" />);
    const r = run([{ t: 'move', token: 'a', to: 3 }, { t: 'remove', cell: 5 }]);
    expect(drawn()).toBe('a@3:0');
    expect(sounds()).toEqual(['place']);
    await wait(100);
    expect(r.done).toBe(true);
  });

  it('reduced motion shows each group whole, with the changed cells outlined and no paw', async () => {
    fx.reduced = true;
    show(<Stage />);
    const r = run([{ t: 'move', token: 'a', to: 3 }, { t: 'remove', cell: 5, with: true }, { t: 'place', cell: 8, side: 1 }], { paw: 'tide' });
    expect(drawn()).toBe('a@3:0');
    expect(all('[data-tb-mark="last-to"]').map((m) => m.dataset.tbMarkCell).sort()).toEqual(['3', '5']);
    expect(all('[data-tb-extra]')).toHaveLength(0);
    await wait(359);
    expect(r.done).toBe(false);
    await wait(2);
    expect(r.done).toBe(true);
  });

  it('counts a long lap one by one, with a numeral in every pit all the time', async () => {
    const pits = pitBoard(6);
    const start: Token[] = Array.from({ length: 14 }, (_, cell) => ({ id: `p${cell}`, cell, side: 'neutral', count: cell === 2 ? 13 : 0 }));
    show(<Stage start={start} geometry={pits} />);
    const path = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 0, 2];
    const r = run([{ t: 'sow', from: 2, path }], { paw: 'tide' });
    expect(all('[data-tb-extra="paw"]')).toHaveLength(1);
    let last = 0;
    for (let t = 0; t < 1300; t += 50) {
      await wait(50);
      const now = counts().split(',').map(Number);
      expect(now).toHaveLength(14);
      const total = now.reduce((n, c) => n + c, 0);
      expect(total).toBeGreaterThanOrEqual(last);
      expect(total - last).toBeLessThanOrEqual(1);
      last = total;
    }
    await wait(15);
    expect(r.done).toBe(true);
    expect(counts()).toBe('1,0,1,1,1,1,1,1,1,1,1,1,1,1');
    expect(sounds().filter((s) => s === 'tick')).toHaveLength(13);
  });

  it('does not rebuild the buttons while pieces are moving', async () => {
    const describeCell = vi.fn((id: number) => `cell ${id}`);
    show(<Stage describeCell={describeCell} />);
    run([{ t: 'move', token: 'a', to: 3 }, { t: 'flip', cell: 5 }, { t: 'place', cell: 8, side: 1 }], { paw: 'tide' });
    describeCell.mockClear();
    await wait(700); // through all three steps, not yet to the end
    expect(drawn()).toContain('tb-new-8');
    expect(describeCell).not.toHaveBeenCalled();
    await wait(400);
  });

  it('never draws a piece twice during a capture', async () => {
    show(<Stage />);
    run([{ t: 'move', token: 'a', to: 5 }, { t: 'remove', cell: 5, token: 'b', with: true, delay: 100 }]);
    for (let t = 0; t < 400; t += 20) {
      const ids = all('[data-tb-token]').map((e) => e.dataset.tbToken);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBeLessThanOrEqual(2);
      await wait(20);
    }
    expect(drawn()).toBe('a@5:0');
  });

  it('finds the board around it or beside it', async () => {
    for (const layer of ['beside', 'inside'] as const) {
      show(<Stage key={layer} layer={layer} />);
      run([{ t: 'move', token: 'a', to: 3 }]);
      expect(drawn()).toBe('a@3:0 b@5:1');
      await wait(400);
    }
  });

  it('lets go when the board is turned', async () => {
    show(<Stage />);
    const r = run([{ t: 'move', token: 'a', to: 3 }]);
    await act(async () => root.render(<Stage flip />));
    expect(r.done).toBe(true);
    expect(drawn()).toBe('a@0:0 b@5:1');
  });

  it('keeps quiet when asked, and changes single sounds', async () => {
    show(<Stage />);
    run([{ t: 'place', cell: 8, side: 0, sfx: { pitch: 1.2 } }, { t: 'place', cell: 9, side: 0, sfx: false, with: true }], { quiet: true });
    expect(fx.play.mock.calls).toEqual([['place', { volume: 0.6, pitch: 1.2 }]]);
    await wait(300);
  });

  it('draws a line and keeps it while the frame is held', async () => {
    show(<Stage />);
    const r = run([{ t: 'line', cells: [0, 5, 10], side: 0 }]);
    await wait(461);
    expect(r.done).toBe(true);
    expect(all('[data-tb-stroke]')).toHaveLength(1);
    expect(animMs(TOKENS, [{ t: 'line', cells: [0, 5, 10], side: 0 }], G, 1, false)).toBe(460);
    act(() => h().setUntil(2));
    expect(all('[data-tb-stroke]')).toHaveLength(0);
  });
});

describe('stacks', () => {
  const POINTS = pointsBoard();
  const pile = (cell: number, side: 0 | 1, n: number): Token[] => Array.from({ length: n }, (_, i) => ({ id: `${cell}-${i}`, cell, side, stack: i }));
  let played: { el: Element; frames: Keyframe[] }[] = [];
  const proto = Element.prototype as { animate?: unknown };
  const had = proto.animate;
  beforeEach(() => {
    played = [];
    proto.animate = function (this: Element, frames: Keyframe[]) { played.push({ el: this, frames }); return { cancel() {}, finished: Promise.resolve() }; };
  });
  afterEach(() => { proto.animate = had; });
  const numbers = (text: string | null | undefined): number[] => [...(text ?? '').matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]));
  const spot = (id: string): number[] => numbers(one(`[data-tb-token="${id}"]`).getAttribute('transform'));
  /** Where a piece is seen when its newest motion begins or ends. */
  const seen = (id: string, at: 0 | -1): number[] => {
    const frames = played.filter((p) => p.el.parentElement?.getAttribute('data-tb-token') === id).pop()?.frames ?? [];
    const [dx = NaN, dy = NaN] = numbers(String(frames.at(at)?.transform));
    return spot(id).map((v, i) => Math.round(v + (i ? dy : dx)));
  };

  it.each([false, true])('a piece slides from its place in one stack to its place in the next (flipped: %s)', async (flip) => {
    show(<Stage key={String(flip)} start={[...pile(5, 0, 7), ...pile(12, 0, 2)]} geometry={POINTS} flip={flip} />);
    const before = spot('5-6');
    run([{ t: 'move', token: '5-6', to: 12 }], { paw: 'tide' });
    expect(seen('5-6', 0)).toEqual(before.map(Math.round));
    const paw = numbers(one('[data-tb-extra="paw"]').getAttribute('transform'));
    expect(paw).toEqual(spot('5-6'));
    expect(all('[data-tb-height]').map((e) => e.textContent)).toEqual(['6']);
    const landing = spot('5-6');
    await wait(400);
    expect(spot('5-6')).toEqual(landing);
    expect(seen('5-6', -1)).toEqual(landing);
    expect(spot('12-1')[1]).not.toBe(landing[1]);
    expect(all('[data-tb-token]').at(-1)?.dataset.tbToken).not.toBe('12-1');
  });

  it('nothing jumps while one checker hits another', async () => {
    show(<Stage start={[...pile(3, 1, 1), ...pile(8, 0, 3)]} geometry={POINTS} />);
    const base = spot('3-0');
    run([{ t: 'move', token: '8-2', to: 3 }, { t: 'move', token: '3-0', to: 25, with: true, delay: 180 }]);
    expect([spot('8-2'), spot('3-0')]).toEqual([base, base]);
    await wait(185);
    expect(seen('3-0', 0)).toEqual(base);
    expect(spot('8-2')).toEqual(base);
    await wait(500);
    expect([spot('8-2'), spot('3-0')]).toEqual([base, [650, 480]]);
  });

  it('the same position under new ids is taken over without a flicker', async () => {
    show(<Stage start={[...pile(5, 0, 5), ...pile(3, 0, 2)]} geometry={POINTS} />);
    run([{ t: 'move', token: '5-4', to: 3 }]);
    await wait(400);
    const places = (): string[] => all('[data-tb-token]').map((t) => t.getAttribute('transform') ?? '').sort();
    const held = places();
    played = [];
    act(() => h().set([...pile(5, 0, 4), ...pile(3, 0, 3)]));
    expect(places()).toEqual(held);
    expect(played).toHaveLength(0);
  });
});

describe('fingers', () => {
  const pointer = (type: string, x: number, y: number, extra: Record<string, unknown> = {}): void => act(() => {
    const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
    Object.assign(e, { pointerId: 1, isPrimary: true, ...extra });
    one('[data-tb-board]').dispatchEvent(e);
  });
  const click = (x: number, y: number): void => act(() => void one('[data-tb-cell="0"]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: x, clientY: y })));
  const onCell = vi.fn();
  const onDrag = vi.fn();
  const onDragStart = vi.fn();
  beforeEach(() => { onCell.mockClear(); onDrag.mockClear(); onDragStart.mockClear(); });
  const draggable = (): void => show(<Board geometry={G} tokens={TOKENS} onCell={onCell} onDrag={onDrag} onDragStart={onDragStart} canDrag={(c) => c === 0} />);

  it('a drag reports its two cells once and is not also a tap', () => {
    draggable();
    pointer('pointerdown', 40, 40);
    pointer('pointermove', 45, 45);
    expect(all('[data-tb-dragged]')).toHaveLength(0);
    pointer('pointermove', 60, 40);
    expect(onDragStart).toHaveBeenCalledExactlyOnceWith(0);
    expect(one('[data-tb-token="a"]').getAttribute('opacity')).toBe('0.35');
    pointer('pointermove', 200, 40);
    expect(all('[data-tb-mark="selected"]').map((m) => m.dataset.tbMarkCell)).toEqual(['2']);
    pointer('pointerup', 200, 40);
    click(200, 40);
    expect(onDrag).toHaveBeenCalledExactlyOnceWith(0, 2);
    expect(onCell).not.toHaveBeenCalled();
    expect(all('[data-tb-dragged]')).toHaveLength(0);
  });

  it('glides home from outside, from its own cell, and when called off', async () => {
    for (const [end, expected] of [['outside', 0], ['origin', 1], ['cancel', 0], ['second finger', 0]] as const) {
      onDrag.mockClear();
      draggable();
      pointer('pointerdown', 40, 40);
      pointer('pointermove', 200, 40);
      if (end === 'outside') pointer('pointerup', 500, 40);
      if (end === 'origin') pointer('pointerup', 42, 40);
      if (end === 'cancel') pointer('pointercancel', 200, 40);
      if (end === 'second finger') { pointer('pointerdown', 100, 100, { pointerId: 2, isPrimary: false }); pointer('pointerup', 200, 40); }
      expect(onDrag).toHaveBeenCalledTimes(expected);
      expect(all('[data-tb-dragged]')).toHaveLength(1);
      await wait(150);
      expect(all('[data-tb-dragged]')).toHaveLength(0);
    }
    expect(onCell).not.toHaveBeenCalled();
  });

  it('a refused piece glides home, or is simply home with reduced motion', () => {
    for (const reduced of [false, true]) {
      fx.reduced = reduced;
      draggable();
      pointer('pointerdown', 40, 40);
      pointer('pointermove', 200, 40);
      pointer('pointerup', 500, 40);
      expect(one('[data-tb-dragged]').style.transition !== '').toBe(!reduced);
      show(null);
    }
  });

  it('a press that ended off the board does not swallow the next tap', () => {
    show(<Board geometry={G} tokens={TOKENS} onCell={onCell} />);
    pointer('pointerdown', 40, 40); // released where the board never hears of it
    pointer('pointerdown', 120, 40);
    pointer('pointerup', 120, 40);
    click(120, 40);
    expect(onCell).toHaveBeenCalledExactlyOnceWith(1);
  });

  it('a finger is heard once, with or without the click that should follow', async () => {
    const touch = { pointerType: 'touch' };
    draggable();
    const press = (x: number): void => { pointer('pointerdown', x, 120, touch); pointer('pointerup', x + 4, 120, touch); };
    press(120);
    expect(onCell).not.toHaveBeenCalled(); // the click may still come
    click(124, 120);
    await wait(500);
    expect(onCell).toHaveBeenCalledExactlyOnceWith(5);
    press(120);
    await wait(130);
    expect(onCell).toHaveBeenCalledTimes(2);
    click(124, 120); // late: the same tap
    expect(onCell).toHaveBeenCalledTimes(2);
    press(120); // two quick taps without clicks
    press(200);
    await wait(130);
    expect(onCell.mock.calls.slice(2)).toEqual([[5], [6]]);
  });

  it('a mouse, a page that may scroll, and a finger that wandered wait for a real click', async () => {
    draggable();
    pointer('pointerdown', 120, 120, { pointerType: 'mouse' });
    pointer('pointerup', 120, 120, { pointerType: 'mouse' });
    pointer('pointerdown', 120, 120, { pointerType: 'touch' });
    pointer('pointerup', 300, 120, { pointerType: 'touch' });
    show(<Board geometry={G} tokens={TOKENS} onCell={onCell} />);
    pointer('pointerdown', 120, 120, { pointerType: 'touch' });
    pointer('pointerup', 120, 120, { pointerType: 'touch' });
    await wait(500);
    expect(onCell).not.toHaveBeenCalled();
  });

  it('pieces that may not be dragged still take taps', () => {
    draggable();
    pointer('pointerdown', 120, 120);
    pointer('pointermove', 200, 120);
    pointer('pointerup', 200, 120);
    click(200, 120);
    expect(onDragStart).not.toHaveBeenCalled();
    expect(onCell).toHaveBeenCalledExactlyOnceWith(6);
  });

  it('the loupe opens on a held finger and reports where it lifts', async () => {
    const big = squareGrid(13, 13, { on: 'points' });
    show(<Board geometry={big} tokens={[]} onCell={onCell} loupe />);
    const cell = PX / 13;
    pointer('pointerdown', 5, 5);
    pointer('pointerup', 5, 5);
    click(5, 5);
    expect(onCell).toHaveBeenCalledExactlyOnceWith(0);
    pointer('pointerdown', 5, 5);
    await wait(130);
    expect(document.querySelectorAll('[data-tb-loupe]')).toHaveLength(1);
    pointer('pointermove', cell * 2.5, 5);
    expect(fx.tap).toHaveBeenCalled();
    pointer('pointerup', cell * 2.5, 5);
    click(cell * 2.5, 5);
    expect(onCell).toHaveBeenCalledTimes(2);
    expect(onCell).toHaveBeenLastCalledWith(2);
    expect(document.querySelectorAll('[data-tb-loupe]')).toHaveLength(0);
  });

  it('leaving the board closes the loupe with no call', async () => {
    show(<Board geometry={squareGrid(13, 13)} tokens={[]} onCell={onCell} loupe />);
    pointer('pointerdown', 5, 5);
    await wait(130);
    pointer('pointermove', 5, PX + 30);
    expect(document.querySelectorAll('[data-tb-loupe]')).toHaveLength(0);
    pointer('pointerup', 5, PX + 30);
    expect(onCell).not.toHaveBeenCalled();
  });
});

describe('useSelectMove', () => {
  let sel: ReturnType<typeof useSelectMove>;
  const onMove = vi.fn();
  const say = vi.fn();
  function Probe(p: { mine: number[]; locked?: number | null; hints?: boolean; enabled?: boolean }): null {
    sel = useSelectMove({
      canSelect: (c) => p.mine.includes(c), targets: (from) => [{ cell: from + 1 }, { cell: from + 2, capture: true }], onMove, say, locked: p.locked, hints: p.hints, enabled: p.enabled,
      why: (c) => (c === 90 ? 'Not there.' : c === 91 ? { line: 'These two.', pulse: [1, 2] } : null),
    });
    return null;
  }
  const kinds = (): string => sel.marks.map((m) => `${m.kind}@${m.cell}`).join(' ');
  const tap = (c: number): void => act(() => sel.onCell(c));
  beforeEach(() => { onMove.mockClear(); say.mockClear(); });

  it('selects, moves, switches and lets go', () => {
    show(<Probe mine={[10, 20]} />);
    tap(10);
    expect(kinds()).toBe('selected@10 legal@11 capture@12');
    expect(fx.tap).toHaveBeenCalledTimes(1);
    tap(20);
    expect(sel.selected).toBe(20);
    tap(22);
    expect(onMove).toHaveBeenCalledExactlyOnceWith(20, 22);
    expect(sel.selected).toBeNull();
    tap(10); tap(10);
    expect(sel.selected).toBeNull();
    tap(10); tap(55);
    expect(sel.selected).toBeNull();
  });
  it('explains, keeps the selection, and pulses for a moment', async () => {
    show(<Probe mine={[10]} />);
    tap(10); tap(90);
    expect(say).toHaveBeenCalledWith('Not there.');
    expect(sel.selected).toBe(10);
    tap(91);
    expect(say).toHaveBeenLastCalledWith('These two.');
    expect(kinds()).toContain('forced@1 forced@2');
    await wait(901);
    expect(kinds()).not.toContain('forced');
  });
  it('forgets a piece that is gone, obeys a lock, hides only the dots', () => {
    show(<Probe mine={[10]} />);
    tap(10);
    show(<Probe mine={[20]} />);
    expect(sel.selected).toBeNull();
    show(<Probe mine={[20]} locked={30} />);
    tap(20);
    expect(sel.selected).toBe(30);
    show(<Probe mine={[20]} locked={30} hints={false} />);
    expect(kinds()).toBe('selected@30 capture@32');
    show(<Probe mine={[20]} enabled={false} />);
    expect(kinds()).toBe('');
  });
  it('drops a piece on its target, or explains', () => {
    show(<Probe mine={[10]} />);
    act(() => sel.onDragStart(10));
    expect(sel.selected).toBe(10);
    act(() => sel.onDrag(10, 11));
    expect(onMove).toHaveBeenCalledExactlyOnceWith(10, 11);
    act(() => sel.onDrag(10, 90));
    expect(say).toHaveBeenCalledWith('Not there.');
    act(() => sel.onDrag(10, 10));
    act(() => sel.onDrag(77, 78));
    expect(onMove).toHaveBeenCalledTimes(1);
  });
});

describe('EdgeGrid', () => {
  const settled = vi.fn();
  const NONE: (0 | 1 | null)[] = Array.from({ length: 4 }, () => null);
  const draw = (edges: Record<EdgeId, 0 | 1>, boxes = NONE, extra: object = {}): void => show(<EdgeGrid rows={2} cols={2} edges={edges} boxes={boxes} names={['Sam', 'Robin']} onEdge={() => {}} onSettled={settled} {...extra} />);
  beforeEach(() => settled.mockClear());

  it('settles once per change, after the boxes are full, and never on the first render', async () => {
    draw({ 'h:0:0': 0 });
    await wait(1000);
    expect(settled).not.toHaveBeenCalled();
    draw({ 'h:0:0': 0, 'v:0:1': 1 }, [1, 1, null, null]);
    expect(sounds()).toEqual(['slide']);
    await wait(338);
    expect(sounds()).toEqual(['slide', 'splash']);
    expect(settled).not.toHaveBeenCalled();
    await wait(4);
    expect(settled).toHaveBeenCalledTimes(1);
    draw({ 'h:0:0': 0, 'v:0:1': 1 }, [1, 1, null, null]);
    await wait(1000);
    expect(settled).toHaveBeenCalledTimes(1);
  });
  it('a line alone takes 180 ms, an undo the next frame', async () => {
    draw({});
    draw({ 'h:1:0': 0 });
    await wait(178);
    expect(settled).not.toHaveBeenCalled();
    await wait(4);
    expect(settled).toHaveBeenCalledTimes(1);
    draw({});
    await wait(17);
    expect(settled).toHaveBeenCalledTimes(2);
    expect(all('[data-tb-line]')).toHaveLength(0);
  });
  it('two changes in quick succession settle twice', async () => {
    draw({});
    draw({ 'h:1:0': 0 });
    await wait(50);
    draw({ 'h:1:0': 0, 'h:1:1': 1 });
    expect(settled).toHaveBeenCalledTimes(1);
    await wait(200);
    expect(settled).toHaveBeenCalledTimes(2);
  });
  it('speed off settles on the next frame', async () => {
    draw({}, NONE, { speed: 'off' });
    draw({ 'h:1:0': 0 }, NONE, { speed: 'off' });
    await wait(17);
    expect(settled).toHaveBeenCalledTimes(1);
  });
  it('shows the focus as a ring around the line, and as nothing else', () => {
    draw({});
    const hit = one('[data-tb-edge="h:0:1"]');
    expect(hit.style.clipPath).not.toBe('');
    expect(hit.className).toContain('focus-visible:outline-none');
    expect(hit.className).not.toContain('shadow');
  });
  it('labels and reports every line, drawn or not', () => {
    const onEdge = vi.fn();
    draw({ 'v:0:1': 1 }, [null, 0, null, null], { onEdge, last: ['v:0:1'] });
    expect(all('button')).toHaveLength(12);
    expect(all('button[tabindex="0"]')).toHaveLength(1);
    expect(one('[data-tb-edge="v:0:1"]').getAttribute('aria-label')).toBe('left of row 1, box 2: drawn by Robin, last move');
    expect(all('[aria-label="Box row 1, column 2: Sam\'s"]')).toHaveLength(1);
    act(() => one('[data-tb-edge="v:0:1"]').click());
    expect(onEdge).toHaveBeenCalledWith('v:0:1');
    // The middle of the top left box means nothing; the middle of its top line does.
    const u = PX / 240;
    const tap = (x: number, y: number): void => act(() => void one('[data-tb-edge="h:0:0"]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: x * u, clientY: y * u })));
    tap(70, 70);
    expect(onEdge).toHaveBeenCalledTimes(1);
    tap(70, 20);
    expect(onEdge).toHaveBeenLastCalledWith('h:0:0');
  });
});

it('pieces stand alone with a size, and a row counts them', () => {
  show(<><Disc size={33} tone="light" /><PieceRow label="Captured by Sam" pieces={[{ kind: 'P', side: 1, count: 2 }]} /></>);
  expect(one('svg').getAttribute('width')).toBe('33');
  expect(one('[aria-label="Captured by Sam: 2 light pawns"]').textContent).toContain('2');
});

it('applyAnim agrees with what a run leaves on the board', async () => {
  const steps = [{ t: 'move', token: 'a', to: 3 }, { t: 'flip', cell: 5 }] as const;
  show(<Stage />);
  run([...steps]);
  await wait(1000);
  expect(drawn()).toBe(steps.reduce<Token[]>((s, a) => applyAnim(s, a), TOKENS).map((t) => `${t.id}@${t.cell}:${t.side}`).sort().join(' '));
});
