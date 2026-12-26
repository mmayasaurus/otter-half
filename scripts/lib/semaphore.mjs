// A counting semaphore shared by every process on this machine, built on one lock directory of ticket files.
//
// Each participant owns exactly one ticket file with a globally unique name:
//     w-<arrival ms>-<pid>-<nonce>.json    waiting in the queue
//     r-<arrival ms>-<pid>-<nonce>.json    running (holds a slot)
// A waiter promotes itself (atomic rename w- → r-) when it is at the front of the queue and fewer than `slots`
// tickets are running, then VERIFIES by listing the directory again: if more than `slots` tickets are running it
// lost a race, demotes itself and retries. Verified holders never demote, so at most `slots` processes hold the
// semaphore at any time (the last one to rename always sees all the others).
//
// Stale tickets — the owning pid is gone, or the heartbeat (file mtime) is older than `staleMs` — are simply
// unlinked by whoever notices. Because names are unique per owner, removing a dead owner's ticket can never
// remove a live owner's lock, so there is no reclaim race.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, c, formatMs } from './util.mjs';

/** Lock folders of the machine-wide limits: browser-launching scripts, and the two halves of check.mjs. */
// (The OH_*_LOCK_DIR variables are for scripts/test/ only: those tests hold one real slot for all their small runs.)
export const BROWSER_LOCK_DIR = process.env.OH_PLAY_LOCK_DIR || path.join(ROOT, '.tmp', 'play-lock');
export const CHECK_LOCK_DIR = process.env.OH_CHECK_LOCK_DIR || path.join(ROOT, '.tmp', 'check-lock');
/** Type checks take a second or two, unit tests minutes: they have a queue of their own, inside the check folder. */
export const TYPES_LOCK_DIR = path.join(CHECK_LOCK_DIR, 'types');

// Short jobs (one screenshot) do not queue behind minutes-long ones: up to QUICK_LANE of them run ahead of the
// queue. A quick ticket is recognised by its nonce, which starts with QUICK_MARK; other nonces never do.
const QUICK_LANE = 2;
const QUICK_MARK = '00';

const TICKET = /^([wr])-(\d{13})-(\d+)-([0-9a-f]{8})\.json$/;

function pidAlive(pid) {
  if (pid === process.pid) return true;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM'; // exists, owned by someone else
  }
}

/** Read the lock directory, remove stale tickets, and return the live ones sorted by arrival. */
export function readTickets(dir, staleMs, nowMs = Date.now()) {
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  const live = [];
  for (const name of names) {
    const m = name.match(TICKET);
    if (!m) {
      // Half-written temp files of crashed processes: clean up after a generous delay.
      if (name.startsWith('tmp-')) {
        try {
          if (nowMs - fs.statSync(path.join(dir, name)).mtimeMs > staleMs) fs.unlinkSync(path.join(dir, name));
        } catch {
          /* already gone */
        }
      }
      continue;
    }
    const file = path.join(dir, name);
    const pid = Number(m[3]);
    let mtimeMs;
    try {
      mtimeMs = fs.statSync(file).mtimeMs;
    } catch {
      continue; // released while we were looking
    }
    if (!pidAlive(pid) || nowMs - mtimeMs > staleMs) {
      try {
        fs.unlinkSync(file);
      } catch {
        /* someone else reclaimed it first */
      }
      continue;
    }
    live.push({ name, state: m[1] === 'r' ? 'running' : 'waiting', key: `${m[2]}-${m[3].padStart(10, '0')}-${m[4]}`, quick: m[4].startsWith(QUICK_MARK), pid });
  }
  return live.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/** Waiting tickets in the order they will be served: quick jobs while their lane has room, then by arrival. */
export function serveOrder(tickets) {
  const waiting = tickets.filter((t) => t.state === 'waiting');
  const room = Math.max(0, QUICK_LANE - tickets.filter((t) => t.state === 'running' && t.quick).length);
  const ahead = waiting.filter((t) => t.quick).slice(0, room);
  return [...ahead, ...waiting.filter((t) => !ahead.includes(t))];
}

function labelOf(dir, ticket) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, ticket.name), 'utf8')).label || `pid ${ticket.pid}`;
  } catch {
    return `pid ${ticket.pid}`;
  }
}

/** Who holds and who waits right now (for status output). */
export function semaphoreStatus(dir, { staleMs = 120_000 } = {}) {
  const tickets = readTickets(dir, staleMs);
  return {
    running: tickets.filter((t) => t.state === 'running').map((t) => ({ pid: t.pid, label: labelOf(dir, t) })),
    waiting: tickets.filter((t) => t.state === 'waiting').map((t) => ({ pid: t.pid, label: labelOf(dir, t) })),
  };
}

/**
 * Acquire one of `slots` slots; resolves with an idempotent `release()` function.
 *
 * @param {object} o
 * @param {string} o.dir          lock directory (created when missing)
 * @param {number} o.slots        how many holders may run at once
 * @param {string} [o.label]      shown to other waiting processes
 * @param {boolean} [o.quick]     a job of a few seconds: may go ahead of the queue (see QUICK_LANE)
 * @param {(info: { position: number, waiting: number, running: string[] }) => void} [o.onWait]
 *                                called when this process has to queue and whenever its position changes
 * @param {number} [o.timeoutMs]  give up (reject) after this long in the queue; 0 = wait for ever
 * @param {number} [o.staleMs]    a ticket whose heartbeat is older than this is treated as abandoned
 * @param {number} [o.pollMs]     queue polling interval at the front of the queue; further back it is longer
 */
export async function acquireSlot({ dir, slots, label = '', quick = false, onWait, timeoutMs = 0, staleMs = 120_000, pollMs = 250 }) {
  if (!Number.isInteger(slots) || slots < 1) throw new Error('slots must be a positive whole number');
  fs.mkdirSync(dir, { recursive: true });
  const random = randomBytes(4).toString('hex');
  const nonce = quick ? QUICK_MARK + random.slice(2) : random.replace(new RegExp(`^${QUICK_MARK}`), '01');
  const id = `${String(Date.now()).padStart(13, '0')}-${process.pid}-${nonce}`;
  const waitingName = `w-${id}.json`;
  const runningName = `r-${id}.json`;
  const waitingFile = path.join(dir, waitingName);
  const runningFile = path.join(dir, runningName);
  const body = JSON.stringify({ pid: process.pid, label, since: new Date().toISOString() });
  let current = null; // the file that currently represents us

  const createWaiting = () => {
    const tmp = path.join(dir, `tmp-${id}`);
    fs.writeFileSync(tmp, body);
    fs.renameSync(tmp, waitingFile);
    current = waitingFile;
  };
  const remove = () => {
    for (const f of [waitingFile, runningFile]) {
      try {
        fs.unlinkSync(f);
      } catch {
        /* not there */
      }
    }
    current = null;
  };
  const heartbeat = setInterval(() => {
    if (!current) return;
    const t = new Date();
    try {
      fs.utimesSync(current, t, t);
    } catch {
      /* the ticket moved or was reclaimed; the acquire loop recreates it */
    }
  }, Math.max(1000, Math.floor(staleMs / 8)));
  heartbeat.unref();
  const onExit = () => remove();
  process.on('exit', onExit);

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    clearInterval(heartbeat);
    process.off('exit', onExit);
    remove();
  };

  const started = Date.now();
  let lastReport = '';
  try {
    createWaiting();
    for (;;) {
      let tickets = readTickets(dir, staleMs);
      const running = tickets.filter((t) => t.state === 'running');
      const waiting = serveOrder(tickets);
      const index = waiting.findIndex((t) => t.name === waitingName);
      if (index === -1) {
        // Our ticket vanished (reclaimed after a long pause of this process): queue again.
        createWaiting();
        continue;
      }
      const free = slots - running.length;
      if (index < free) {
        try {
          fs.renameSync(waitingFile, runningFile);
          current = runningFile;
        } catch {
          createWaiting();
          continue;
        }
        tickets = readTickets(dir, staleMs);
        if (tickets.filter((t) => t.state === 'running').length <= slots) return release;
        // Lost a race with another waiter: step back into the queue (keeping our place) and try again.
        try {
          fs.renameSync(runningFile, waitingFile);
          current = waitingFile;
        } catch {
          createWaiting();
        }
        await new Promise((r) => setTimeout(r, 20 + Math.random() * pollMs));
        continue;
      }
      if (onWait) {
        const info = { position: index + 1, waiting: waiting.length, running: running.map((t) => labelOf(dir, t)) };
        const signature = `${info.position}/${info.waiting}/${info.running.join(',')}`;
        if (signature !== lastReport) {
          lastReport = signature;
          onWait(info);
        }
      }
      if (timeoutMs > 0 && Date.now() - started > timeoutMs) {
        throw new Error(`gave up after waiting ${Math.round(timeoutMs / 1000)}s for a free slot`);
      }
      // Everyone polls the same folder, so whoever is far from the front looks less often.
      const wait = pollMs * Math.min(32, 1 + 2 * Math.max(0, index - free));
      await new Promise((r) => setTimeout(r, wait * (0.75 + Math.random() * 0.5)));
    }
  } catch (err) {
    release();
    throw err;
  }
}

/** A limit from the environment (OH_PLAY_MAX, OH_CHECK_MAX), or its default when unset or unusable. */
export function slotsFromEnv(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n >= 1 && n <= 64 ? n : fallback;
}

/**
 * Take one of the machine-wide slots in `dir`. While waiting, one line with the queue position is printed at once
 * and then every 20 s, so the caller can see the process is alive.
 *
 * @param {object} o
 * @param {string} o.dir      BROWSER_LOCK_DIR or CHECK_LOCK_DIR
 * @param {number} o.slots
 * @param {string} o.label    shown to the others in the queue
 * @param {string} o.noun     what is being waited for, e.g. 'browser slots'
 * @param {boolean} [o.quick] see acquireSlot
 * @param {(line: string) => void} [o.log]
 */
export async function acquireMachineSlot({ dir, slots, label, noun, quick = false, log = console.log }) {
  const started = Date.now();
  let last = null;
  let timer = null;
  const say = () => {
    const waited = Math.round((Date.now() - started) / 1000);
    if (waited >= 20) return log(c.dim(`  queued: position ${last.position} of ${last.waiting}, ${formatMs(waited * 1000)} so far`));
    const shown = last.running.slice(0, 6).join(', ') + (last.running.length > 6 ? ', …' : '');
    return log(c.dim(`  queued: position ${last.position} of ${last.waiting} waiting for one of ${slots} ${noun}${shown ? ` — running: ${shown}` : ''}`));
  };
  try {
    return await acquireSlot({
      dir,
      slots,
      label,
      quick,
      onWait: (info) => {
        last = info;
        if (timer) return;
        say();
        timer = setInterval(say, 20_000);
      },
    });
  } finally {
    if (timer) clearInterval(timer);
  }
}
