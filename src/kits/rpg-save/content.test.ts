// The real binding to rpg-content. This file must not import './testing': that loads the core, and the point is who does it here.
import { expect, it, vi } from 'vitest';
import { createContentPort } from './content';

it('has the helpers ready by the time it hands out an index', async () => {
  const port = createContentPort();
  const heard = vi.fn();
  port.subscribe(heard);
  expect(port.get()).toBeUndefined();
  expect(port.chapters.length).toBeGreaterThan(0);
  const c = await port.load([]);
  expect(port.get()).toBe(c);
  expect(heard).toHaveBeenCalledTimes(1);
  const known = port.knownSkillsAt(c, 'breakwater', 1);
  expect(known.length).toBeGreaterThan(0);
  for (const id of port.defaultLoadout(c, 'breakwater', 1)) expect(known).toContain(id);
  expect(port.defaultOrders(c, 'breakwater', 1).rules.length).toBeGreaterThan(0);
});
