// Abnahmetests Greif-/Wurfsystem (läuft im Spiel, siehe run.js). Ausgabe: [T] PASS/FAIL <ID> <Details>
(function(){
  var R = window.__hotpotRestaurant, C = window.__hotpotClock;
  function T(){ console.warn('[T] ' + Array.prototype.map.call(arguments, function(x){ return typeof x === 'string' ? x : JSON.stringify(x); }).join(' ')); }
  function RUN(s){ for (var i = 0; i < Math.round(s * 60); i++){ C.frozen = true; R.update(1 / 60); } }
  function FALL(max){ var t = 0, last = null; while (R.debugFalling() && t < (max || 8)){ var f = R.debugPhys().falling; if (f.length) last = f[f.length - 1]; RUN(1 / 60); t += 1 / 60; } return { t: +t.toFixed(2), last: last }; }
  function res(id, ok, info){ T((ok ? 'PASS ' : 'FAIL ') + id, info === undefined ? '' : info); }
  function need(name){ if (typeof R[name] !== 'function' && typeof R[name] !== 'object'){ throw new Error('Hook fehlt: ' + name); } }
  function test(id, fn){ try { fn(); } catch (e){ res(id, false, 'Fehler: ' + e.message); } finally { try { R.debugReset && R.debugReset(); } catch (e){} } }
  window.__acc = { T: T, RUN: RUN, FALL: FALL, res: res, need: need, test: test };
})();
