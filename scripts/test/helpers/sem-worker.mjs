// Child process used by semaphore.test.mjs: takes a slot, holds it for a while, logs start/end.
import fs from 'node:fs';
import { acquireSlot } from '../../lib/semaphore.mjs';

const [dir, slots, holdMs, logFile, label = 'worker', mode = 'normal'] = process.argv.slice(2);
const log = (event) => fs.appendFileSync(logFile, `${JSON.stringify({ event, label, pid: process.pid, t: Date.now() })}\n`);

const release = await acquireSlot({
  dir,
  slots: Number(slots),
  label,
  pollMs: 25,
  onWait: (info) => log(`wait:${info.position}/${info.waiting}`),
});
log('start');
if (mode === 'crash') process.kill(process.pid, 'SIGKILL'); // dies holding the slot, without cleanup
await new Promise((r) => setTimeout(r, Number(holdMs)));
log('end');
release();
