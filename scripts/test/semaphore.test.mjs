// node --test scripts/test/*.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { acquireSlot, readTickets, semaphoreStatus, serveOrder } from '../lib/semaphore.mjs';
import { ROOT, rmrf, uniqueTag } from '../lib/util.mjs';

const WORKER = fileURLToPath(new URL('./helpers/sem-worker.mjs', import.meta.url));

function scratch() {
  const dir = path.join(ROOT, '.tmp', 'tooling', `sem-${uniqueTag()}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function worker(dir, slots, holdMs, logFile, label, mode) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [WORKER, dir, String(slots), String(holdMs), logFile, label, mode ?? 'normal'], { stdio: 'ignore' });
    child.on('close', (code, signal) => resolve({ code, signal }));
  });
}

const readLog = (file) =>
  fs
    .readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));

/** The highest number of holders that overlapped, from start/end events. */
function maxOverlap(events) {
  let now = 0;
  let max = 0;
  for (const e of events.filter((x) => x.event === 'start' || x.event === 'end').sort((a, b) => a.t - b.t || (a.event === 'end' ? -1 : 1))) {
    now += e.event === 'start' ? 1 : -1;
    max = Math.max(max, now);
  }
  return max;
}

test('never more than `slots` holders across processes, and everyone gets a turn', async () => {
  const dir = scratch();
  const lock = path.join(dir, 'lock');
  const log = path.join(dir, 'log.jsonl');
  fs.writeFileSync(log, '');
  const results = await Promise.all(Array.from({ length: 12 }, (_, i) => worker(lock, 3, 150, log, `w${i}`)));
  assert.ok(results.every((r) => r.code === 0), 'every worker exits cleanly');
  const events = readLog(log);
  assert.equal(events.filter((e) => e.event === 'start').length, 12);
  assert.equal(events.filter((e) => e.event === 'end').length, 12);
  assert.ok(maxOverlap(events) <= 3, `max overlap was ${maxOverlap(events)}`);
  assert.equal(maxOverlap(events), 3, 'all three slots are used');
  assert.ok(events.some((e) => e.event.startsWith('wait:')), 'queued workers report their position');
  assert.deepEqual(readTickets(lock, 120_000), [], 'no tickets are left behind');
  rmrf(dir);
});

test('a slot held by a process that died is reclaimed', async () => {
  const dir = scratch();
  const lock = path.join(dir, 'lock');
  const log = path.join(dir, 'log.jsonl');
  fs.writeFileSync(log, '');
  const crashed = await worker(lock, 1, 10, log, 'crasher', 'crash');
  assert.equal(crashed.signal, 'SIGKILL');
  assert.equal(fs.readdirSync(lock).filter((n) => n.startsWith('r-')).length, 1, 'the dead holder left its ticket');
  const release = await acquireSlot({ dir: lock, slots: 1, label: 'next', pollMs: 20, timeoutMs: 5000 });
  assert.deepEqual(fs.readdirSync(lock).filter((n) => n.endsWith('.json')).length, 1, 'only our ticket remains');
  release();
  assert.deepEqual(fs.readdirSync(lock), []);
  rmrf(dir);
});

test('a ticket without a heartbeat is treated as abandoned', async () => {
  const dir = scratch();
  const lock = path.join(dir, 'lock');
  fs.mkdirSync(lock, { recursive: true });
  // A "running" ticket of a live pid (ours) whose heartbeat stopped ten minutes ago.
  const stale = path.join(lock, `r-${String(Date.now() - 600_000).padStart(13, '0')}-${process.pid}-deadbeef.json`);
  fs.writeFileSync(stale, '{}');
  const old = new Date(Date.now() - 600_000);
  fs.utimesSync(stale, old, old);
  const release = await acquireSlot({ dir: lock, slots: 1, pollMs: 20, timeoutMs: 5000, staleMs: 60_000 });
  assert.equal(fs.existsSync(stale), false);
  release();
  rmrf(dir);
});

test('waiters are served in arrival order and see their queue position', async () => {
  const dir = scratch();
  const lock = path.join(dir, 'lock');
  const first = await acquireSlot({ dir: lock, slots: 1, label: 'first' });
  const order = [];
  const positions = [];
  const second = acquireSlot({ dir: lock, slots: 1, label: 'second', pollMs: 20, onWait: (i) => positions.push(['second', i.position, i.running.join()]) }).then((rel) => {
    order.push('second');
    return rel;
  });
  await new Promise((r) => setTimeout(r, 30));
  const third = acquireSlot({ dir: lock, slots: 1, label: 'third', pollMs: 20, onWait: (i) => positions.push(['third', i.position, i.running.join()]) }).then((rel) => {
    order.push('third');
    return rel;
  });
  await new Promise((r) => setTimeout(r, 120));
  const status = semaphoreStatus(lock);
  assert.deepEqual(status.running.map((r) => r.label), ['first']);
  assert.deepEqual(status.waiting.map((r) => r.label), ['second', 'third']);
  assert.deepEqual(positions[0], ['second', 1, 'first']);
  assert.ok(positions.some((p) => p[0] === 'third' && p[1] === 2));
  first();
  (await second)();
  (await third)();
  assert.deepEqual(order, ['second', 'third']);
  assert.deepEqual(fs.readdirSync(lock), []);
  rmrf(dir);
});

test('release is idempotent and a timeout rejects without leaving a ticket', async () => {
  const dir = scratch();
  const lock = path.join(dir, 'lock');
  const release = await acquireSlot({ dir: lock, slots: 1 });
  await assert.rejects(acquireSlot({ dir: lock, slots: 1, pollMs: 20, timeoutMs: 100 }), /gave up/);
  assert.equal(fs.readdirSync(lock).length, 1);
  release();
  release();
  assert.deepEqual(fs.readdirSync(lock), []);
  rmrf(dir);
});

test('quick jobs go ahead of the queue, but never fill it', () => {
  const t = (key, state, quick = false) => ({ key, state, quick });
  const order = (tickets) => serveOrder(tickets).map((x) => x.key);
  const queue = [t('p1', 'waiting'), t('p2', 'waiting'), t('q1', 'waiting', true), t('q2', 'waiting', true), t('q3', 'waiting', true)];
  assert.deepEqual(order(queue), ['q1', 'q2', 'p1', 'p2', 'q3'], 'two at most, the others keep their place');
  assert.deepEqual(order([t('r', 'running', true), ...queue]), ['q1', 'p1', 'p2', 'q2', 'q3']);
  assert.deepEqual(order([t('r', 'running', true), t('s', 'running', true), ...queue]), ['p1', 'p2', 'q1', 'q2', 'q3']);
});
