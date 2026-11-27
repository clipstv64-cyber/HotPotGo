#!/usr/bin/env node
// Baut aus tests.json die Self-Test-Schritte und führt sie aus: node acceptance.js [Filter]
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const here = __dirname, lib = fs.readFileSync(path.join(here, 'acc-lib.js'), 'utf8');
const filter = process.argv[2] ? new RegExp(process.argv[2]) : null;
const tests = JSON.parse(fs.readFileSync(path.join(here, 'tests.json'), 'utf8')).filter((t) => !filter || filter.test(t.id));
const steps = [{ js: lib + ';1', step: 0.1 }];
for (const t of tests) {
  steps.push({ js: 'try{ __hotpotRestaurant.debugReset && __hotpotRestaurant.debugReset(); ' + t.view + '; }catch(e){ console.warn("[T] FAIL ' + t.id.replace(/"/g, '') + ' Setup: "+e.message) } 1', step: 0.034 });
  steps.push({ js: 'with(window.__acc){ var R=window.__hotpotRestaurant, C=window.__hotpotClock, ID=' + JSON.stringify(t.id) + '; test(ID, function(){ ' + t.body + ' }); } 1' });
}
const f = require('os').tmpdir() + '/acc-steps.json'; fs.writeFileSync(f, JSON.stringify(steps));
const p = require('child_process').spawn('node', [path.join(here, 'run.js'), f], { env: process.env });
let out = ''; p.stdout.on('data', (d) => { out += d; process.stdout.write(d); });
p.on('close', () => {
  const pass = (out.match(/\[T\] PASS/g) || []).length, fail = (out.match(/\[T\] FAIL/g) || []).length;
  console.log('SUMME: ' + pass + ' PASS, ' + fail + ' FAIL, ' + (tests.length - pass - fail) + ' ohne Ergebnis (von ' + tests.length + ')');
});
