#!/usr/bin/env node
// node scripts/play.mjs <id> [--hd] [--keep] [--file <scenario>] [--timeout <s>] [--w <px>] [--h <px>]
//                            [--theme light|dark] [--unpaired] [--reduced-motion]
//
// The two-phone harness: creates a fresh Raft, opens two isolated phone browsers signed in as the two
// partners at the module's route and runs the module's e2e.play.mjs. Screenshots land in .shots/<id>/.
// Exit status: 0 passed · 1 the scenario failed · 2 it could not run (usage, servers down, no scenario).
// Everything is documented with examples in docs/api/tooling.md.
import { runPlay } from './lib/harness.mjs';
import { die, intOption, parseArgs } from './lib/util.mjs';

const USAGE = `
usage: node scripts/play.mjs <id> [options]

  <id>              a feature id, a kit id, or a folder that contains an e2e.play.mjs (e.g. src/core/ui)

  --hd              capture at device scale factor 2 (sharper, larger screenshots)
  --keep            keep the screenshots of earlier runs in .shots/<id>/ (they are cleared by default)
  --file <path>     run this scenario file instead of the module's own e2e.play.mjs
                    (a file under .tmp/review-<x>/ saves its screenshots to .shots/review-<x>/)
  --timeout <s>     overall budget in seconds (default 120, or the scenario's \`export const timeout\`)
  --w <px> --h <px> phone viewport (default 390 x 844)
  --theme <t>       light | dark (default: the app's own default)
  --unpaired        only partner A exists; \`b\` is null — to test the not-yet-paired state
  --reduced-motion  emulate prefers-reduced-motion

At most OH_PLAY_MAX (default 5) browser-launching scripts run at once on this machine; the rest queue.
`;

let args;
try {
  args = parseArgs(process.argv.slice(2), {
    hd: 'boolean', keep: 'boolean', file: 'string', timeout: 'string', w: 'string', h: 'string', theme: 'string',
    unpaired: 'boolean', 'reduced-motion': 'boolean', help: 'boolean',
  });
  if (args.help) {
    console.log(USAGE.trim());
    process.exit(0);
  }
  if (args._.length !== 1) throw new Error(args._.length ? 'pass exactly one module id' : 'which module? pass a feature id, a kit id or a folder');
  if (args.theme && !['light', 'dark'].includes(args.theme)) throw new Error('--theme must be light or dark');
} catch (err) {
  die(err.message, USAGE);
}

let options;
try {
  options = {
    id: args._[0],
    file: args.file ?? null,
    hd: Boolean(args.hd),
    keep: Boolean(args.keep),
    timeoutSec: args.timeout ? intOption(args.timeout, 'timeout', { min: 5, max: 900 }) : undefined,
    width: args.w ? intOption(args.w, 'w', { min: 280, max: 1600 }) : undefined,
    height: args.h ? intOption(args.h, 'h', { min: 320, max: 2400 }) : undefined,
    theme: args.theme ?? null,
    unpaired: args.unpaired ? true : undefined,
    reducedMotion: Boolean(args['reduced-motion']),
  };
} catch (err) {
  die(err.message, USAGE);
}

// A second Ctrl-C (or a TERM from play-all) must not leave a browser behind: runPlay's `finally` closes it.
let interrupted = false;
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    if (interrupted) process.exit(130);
    interrupted = true;
    console.error(`\n${signal} received — closing the browser…`);
    setTimeout(() => process.exit(130), 3000).unref();
  });
}

const result = await runPlay(options);
process.exit(result.ok ? 0 : result.infra ? 2 : 1);
