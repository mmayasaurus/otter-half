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
    live.push({ name, state: m[1] === 'r' ? 'running' : 'waiting', key: `${m[2]}-${m[3].padStart(10, '0')}-${m[4]}`, pid });
  }
  return live.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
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
 * @param {(info: { position: number, waiting: number, running: string[] }) => void} [o.onWait]
 *                                called when this process has to queue and whenever its position changes
 * @param {number} [o.timeoutMs]  give up (reject) after this long in the queue; 0 = wait for ever
 * @param {number} [o.staleMs]    a ticket whose heartbeat is older than this is treated as abandoned
 * @param {number} [o.pollMs]     queue polling interval
 */
export async function acquireSlot({ dir, slots, label = '', onWait, timeoutMs = 0, staleMs = 120_000, pollMs = 250 }) {
  if (!Number.isInteger(slots) || slots < 1) throw new Error('slots must be a positive whole number');
  fs.mkdirSync(dir, { recursive: true });
  const id = `${String(Date.now()).padStart(13, '0')}-${process.pid}-${randomBytes(4).toString('hex')}`;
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
      const waiting = tickets.filter((t) => t.state === 'waiting');
      let index = waiting.findIndex((t) => t.name === waitingName);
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
      await new Promise((r) => setTimeout(r, pollMs * (0.75 + Math.random() * 0.5)));
    }
  } catch (err) {
    release();
    throw err;
  }
}
