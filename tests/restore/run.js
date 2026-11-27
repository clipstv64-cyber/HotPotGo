#!/usr/bin/env node
// Startet Hot Pot Go headless (Electron-Self-Test) mit einer Schrittliste und gibt die Testzeilen fortlaufend aus.
// Aufruf: node run.js steps.json  — Schritt: { js, step, wait, shot }; Testausgabe im Spiel: console.warn('[T] ...')
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const repo = process.env.REPO || path.resolve(__dirname, '../..');
const steps = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const dir = process.env.OUT || fs.mkdtempSync('/tmp/hpshots-');
const env = Object.assign({}, process.env, { HOTPOT_SELFTEST: '1', HOTPOT_SELFTEST_NOPERF: '1', HOTPOT_SELFTEST_WAIT: process.env.WAIT || '25000',
  HOTPOT_SELFTEST_DIR: dir, HOTPOT_SELFTEST_STEPS: JSON.stringify(steps), HOTPOT_SAVE_DIR: fs.mkdtempSync('/tmp/hpsave-') });
const p = spawn('xvfb-run', ['-a', '-s', '-screen 0 1280x800x24', path.join(repo, 'node_modules/.bin/electron'), '--no-sandbox', '--ignore-gpu-blocklist',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', repo], { env });
let buf = '';
function feed(d){ buf += d; let i; while ((i = buf.indexOf('\n')) >= 0){ const l = buf.slice(0, i); buf = buf.slice(i + 1);
  if (/\[T\]|\[game:error\]|\[selftest\]/.test(l)) console.log(l.replace(/^.*?\[game:warning\] /, '')); } }
p.stdout.on('data', feed); p.stderr.on('data', feed);
const kill = setTimeout(() => { console.log('RUN ERROR timeout'); p.kill('SIGKILL'); }, Number(process.env.TIMEOUT || 1500000));
p.on('close', (c) => { clearTimeout(kill); console.log('[runner] beendet, code ' + c); });
