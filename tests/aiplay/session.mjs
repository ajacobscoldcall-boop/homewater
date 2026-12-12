#!/usr/bin/env node
// AI play harness: play the built game one short turn at a time (README.md).
//   node tests/aiplay/session.mjs start [--port 4300] [--quality low|medium|high] [--viewport 1280x720|phone] [--url-params "debug=1"] [--out dir]
//   node tests/aiplay/session.mjs act [--keys "W,D"] [--seconds 1.5] [--press "Escape"] [--click "Play"] [--type "Name"] [--tap x,y] [--drag x1,y1,x2,y2] [--hold-touch x,y] [--keep]
//   node tests/aiplay/session.mjs look | release | stop
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync, openSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const [cmd, ...rest] = process.argv.slice(2);
const opts = {};
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (!a.startsWith('--')) continue;
  const key = a.slice(2);
  const next = rest[i + 1];
  const val = next !== undefined && !next.startsWith('--') ? (i++, next) : true;
  // Repeatable options (--click a --click b) collect into a list.
  if (opts[key] !== undefined) opts[key] = [].concat(opts[key], val);
  else opts[key] = val;
}
const OUT = resolve(opts.out ?? process.env.AIPLAY_OUT ?? join(HERE, 'out'));

function session() {
  const f = join(OUT, 'session.json');
  if (!existsSync(f)) throw new Error(`no session (${f}): run "session.mjs start" first`);
  return JSON.parse(readFileSync(f, 'utf8'));
}

async function call(path, body) {
  const { ctl } = session();
  const r = await fetch(`http://127.0.0.1:${ctl}${path}`, { method: 'POST', body: body ? JSON.stringify(body) : '' });
  const t = await r.text();
  console.log(t);
  if (!r.ok) process.exitCode = 1;
}

async function start() {
  mkdirSync(OUT, { recursive: true });
  const port = Number(opts.port ?? 4300);
  const a = [join(HERE, 'server.mjs'), '--port', String(port), '--ctl', String(opts.ctl ?? port + 1), '--quality', String(opts.quality ?? 'low'), '--viewport', String(opts.viewport ?? '1280x720'), '--out', OUT];
  if (opts['url-params']) a.push('--url-params', String(opts['url-params']));
  if (opts.speech) a.push('--speech', '1');
  const logFd = openSync(join(OUT, 'server.log'), 'a');
  const child = spawn(process.execPath, a, { detached: true, stdio: ['ignore', logFd, logFd] });
  child.unref();
  // Wait for the control server, then show the first screen.
  for (let i = 0; i < 240; i++) {
    await new Promise((r) => setTimeout(r, 500));
    try {
      const s = JSON.parse(readFileSync(join(OUT, 'session.json'), 'utf8'));
      if (s.pid !== child.pid) continue;
      const r = await fetch(`http://127.0.0.1:${s.ctl}/ping`, { method: 'POST' });
      if (r.ok) {
        console.log(`started (server pid ${child.pid}); log ${join(OUT, 'server.log')}`);
        return call('/look');
      }
    } catch {
      // not ready
    }
  }
  console.error(`the session did not start; see ${join(OUT, 'server.log')}`);
  process.exitCode = 1;
}

try {
  if (cmd === 'start') await start();
  else if (cmd === 'act') await call('/act', opts);
  else if (cmd === 'look') await call('/look');
  else if (cmd === 'release') await call('/release');
  else if (cmd === 'stop') await call('/stop');
  else {
    console.log('usage: session.mjs start|act|look|release|stop [options] (see tests/aiplay/README.md)');
    process.exitCode = 2;
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
