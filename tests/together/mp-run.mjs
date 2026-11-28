// Test tool for playing together: starts two games at once (a host and one who joins), each with its own list of
// steps ({ js, step, wait, shot }), prints their LOG lines (H: host, C: joined) and keeps their screenshots.
//   node mp-run.mjs <repo> <host.json> <client.json> <outDir>
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const [repo, hostFile, clientFile, outDir] = process.argv.slice(2);
const electron = path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe');
fs.mkdirSync(outDir, { recursive: true });
function start(tag, file){
  const sc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const dir = path.join(outDir, tag); fs.mkdirSync(dir, { recursive: true });
  const env = { ...process.env, HOTPOT_SELFTEST: '1', HOTPOT_SELFTEST_NOPERF: '1', HOTPOT_SELFTEST_WAIT: String(sc.loadWait || 12000),
    HOTPOT_SELFTEST_DIR: dir, HOTPOT_SELFTEST_STEPS: JSON.stringify(sc.steps), HOTPOT_SAVE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'hpmp-' + tag + '-')) };
  const p = spawn(electron, ['--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'hpmpud-' + tag + '-')), repo], { env });
  let buf = '';
  const feed = (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0){ const l = buf.slice(0, i); buf = buf.slice(i + 1); if (/game:error|LOG /.test(l) && !/WrongDocument/.test(l)) console.log(tag + ': ' + l.replace(/^.*?\[game:(error|warning)\] /, '').trim()); } };
  p.stdout.on('data', feed); p.stderr.on('data', feed);
  return new Promise((done) => { const t = setTimeout(() => { console.log(tag + ': TIMEOUT'); p.kill(); }, 230000); p.on('close', () => { clearTimeout(t); done(); }); });
}
await Promise.all([start('H', hostFile), start('C', clientFile)]);
console.log('done; shots in ' + outDir);
