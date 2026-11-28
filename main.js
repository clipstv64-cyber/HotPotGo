// Electron main process: opens Hot Pot Go in its own window
const { app, BrowserWindow, Menu, protocol, net, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const tcp = require('net');   // (playing together: a plain connection in the local network)
const os = require('os');

// On PCs with two graphics cards (e.g. Intel + NVIDIA) use the powerful one
app.commandLine.appendSwitch('force_high_performance_gpu');
// Self-test: keep drawing frames even when the window is covered or the screen is off
if (process.env.HOTPOT_SELFTEST) {
  ['disable-renderer-backgrounding', 'disable-background-timer-throttling', 'disable-backgrounding-occluded-windows']
    .forEach((sw) => app.commandLine.appendSwitch(sw));
}

// Own app:// protocol so the game can load its files (models/, textures/)
// with fetch(), which does not work with file://.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

const served = { ok: [], failed: [] };   // for the self-test

// The saved game: restaurant.json in the user's data folder, with the save from before
// beside it as restaurant.backup.json. A self-test neither reads nor writes the player's
// save (HOTPOT_SAVE_DIR gives a test its own folder).
function saveDir() {
  if (process.env.HOTPOT_SAVE_DIR) return process.env.HOTPOT_SAVE_DIR;
  if (process.env.HOTPOT_SELFTEST) return null;
  return path.join(app.getPath('userData'), 'saves');
}
function readText(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch (e) { return null; }
}
function isSave(text) {
  try { return !!JSON.parse(text).state; } catch (e) { return false; }
}
// the input log: what the mouse and the keys did and what the game made of it (kept small)
let logLines = 0;
function serveLog() {
  ipcMain.on('debug:log', (event, text) => {
    if (process.env.HOTPOT_SELFTEST) return;
    try {
      const file = path.join(app.getPath('userData'), 'input-log.txt');
      if (++logLines % 500 === 1 && fs.existsSync(file) && fs.statSync(file).size > 1000000) fs.renameSync(file, file + '.old');   // (the size looked at now and then)
      fs.appendFile(file, new Date().toISOString().slice(11, 23) + ' ' + String(text).slice(0, 400).replace(/[\r\n]+/g, ' ') + '\n', () => {});
    } catch (e) {}
  });
}
function serveSaves() {
  ipcMain.on('save:read', (event) => {
    const dir = saveDir();
    event.returnValue = dir
      ? { main: readText(path.join(dir, 'restaurant.json')), backup: readText(path.join(dir, 'restaurant.backup.json')) }
      : { main: null, backup: null };
  });
  // A save the game could not read is not thrown away: it is put aside under another name.
  ipcMain.on('save:aside', (event) => {
    const dir = saveDir();
    try {
      if (dir) fs.renameSync(path.join(dir, 'restaurant.json'), path.join(dir, 'restaurant.unreadable.json'));
      event.returnValue = !!dir;
    } catch (e) { event.returnValue = false; }
  });
  // Written to a new file first and then renamed over the old one, so a crash in the
  // middle of writing never leaves a half-written save behind.
  ipcMain.on('save:write', (event, text, keepBackup) => {
    const dir = saveDir();
    if (!dir) { event.returnValue = false; return; }
    try {
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, 'restaurant.json'), fresh = file + '.new';
      fs.writeFileSync(fresh, text);
      const old = readText(file);
      if (keepBackup && old && isSave(old)) fs.writeFileSync(path.join(dir, 'restaurant.backup.json'), old);
      fs.renameSync(fresh, file);
      event.returnValue = true;
    } catch (e) {
      console.log('[save] Could not write the saved game: ' + e.message);
      event.returnValue = false;
    }
  });
}

function serveAppFiles() {
  protocol.handle('app', async (request) => {
    const { pathname } = new URL(request.url);
    const file = path.normalize(path.join(__dirname, decodeURIComponent(pathname)));
    if (!file.startsWith(__dirname + path.sep)) {
      served.failed.push(pathname);
      return new Response('Not found', { status: 404 });
    }
    const res = await net.fetch(pathToFileURL(file).toString());
    (res.ok ? served.ok : served.failed).push(pathname);
    return res;
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 800,
    minHeight: 450,
    backgroundColor: '#bfe3ff',
    // a self-test window takes no keys and does not come to the front, so nobody plays in it by mistake
    title: process.env.HOTPOT_SELFTEST ? 'Hot Pot Go – automatic test (closes by itself)' : 'Hot Pot Go',
    show: !process.env.HOTPOT_SELFTEST,
    focusable: !process.env.HOTPOT_SELFTEST,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  if (process.env.HOTPOT_SELFTEST) {
    win.on('page-title-updated', (event) => event.preventDefault());
    win.showInactive();
  }
  const query = (process.env.HOTPOT_QUERY || '') + (process.env.HOTPOT_SELFTEST ? (process.env.HOTPOT_QUERY ? '&' : '?') + 'selftest=1' : '');   // (a self-test skips the title screen)
  win.loadURL('app://game/index.html' + query);   // query: test settings only

  // F11 = full screen, F12 = developer tools (development only)
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    } else if (input.key === 'F12' && !app.isPackaged) {
      win.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  // Never open external pages in the game window
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  // back to the title screen (the pause card's main menu): the game page loaded again, from here
  ipcMain.removeAllListeners('app:restart');
  ipcMain.on('app:restart', (event) => { if (event.sender === win.webContents){ netStop(); win.webContents.reload(); } });

  // Playing together in the local network. One game is the host (it listens, up to three others join it),
  // the others connect to its address. Messages are lines of JSON text; this side only passes them on
  // between the game page and the connection, the game itself decides what they mean (restaurant.js).
  let netServer = null, netClient = null, netPeers = new Map(), netNext = 2;
  const NET_MAX_LINE = 4e6, NET_MAX_PEERS = 3, NET_MAX_RATE = 400, NET_MAX_WAITING = 8e6;
  let netJoining = null;   // (a connection being made)
  const netWrite = (sock, line) => { if (sock.writableLength > NET_MAX_WAITING) sock.destroy(); else sock.write(line + '\n'); };   // (one who does not read is let go)
  const netTell = (msg) => { if (!win.isDestroyed()) win.webContents.send('net:event', msg); };
  function netWire(sock, id, gone){
    let buf = '', since = 0, count = 0;
    sock.setEncoding('utf8'); sock.setNoDelay(true);
    sock.on('data', (d) => {
      buf += d;
      if (buf.length > NET_MAX_LINE){ sock.destroy(); return; }   // (no line is that long: not ours)
      let i;
      while ((i = buf.indexOf('\n')) >= 0){
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        const now = Date.now(); if (now - since > 1000){ since = now; count = 0; }
        if (++count > NET_MAX_RATE){ sock.destroy(); return; }   // (more lines a second than a game sends: not ours)
        if (line) netTell({ type: 'msg', from: id, line });
      }
    });
    sock.on('error', () => {});
    sock.on('close', gone);
  }
  function netStop(){
    if (netJoining){ netJoining.destroy(); netJoining = null; }
    if (netClient){ netClient.destroy(); netClient = null; }
    for (const s of netPeers.values()) s.destroy();
    netPeers.clear();
    if (netServer){ netServer.close(); netServer = null; }
  }
  function netAddresses(){
    const out = [];
    // (the home network's addresses first; adapters of virtual machines and tunnels are left out)
    for (const [name, list] of Object.entries(os.networkInterfaces())){
      if (/vEthernet|WSL|Virtual|VMware|Hyper-V|Loopback|Tailscale|ZeroTier|TAP|VPN|Bluetooth/i.test(name)) continue;
      for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
    }
    out.sort((a, b) => (/^192\.168\./.test(b) ? 1 : 0) - (/^192\.168\./.test(a) ? 1 : 0));
    return out;
  }
  ['net:host', 'net:join'].forEach((ch) => ipcMain.removeHandler(ch));
  ['net:send', 'net:stop'].forEach((ch) => ipcMain.removeAllListeners(ch));
  ipcMain.handle('net:host', (event, port) => new Promise((done) => {
    if (event.sender !== win.webContents || !(port >= 1024 && port <= 65535)){ done({ ok: false, error: 'not possible' }); return; }
    netStop(); netNext = 2;
    const server = tcp.createServer((sock) => {
      if (netPeers.size >= NET_MAX_PEERS){ sock.destroy(); return; }
      const id = 'p' + (netNext++);
      netPeers.set(id, sock);
      netWire(sock, id, () => { if (netPeers.get(id) === sock){ netPeers.delete(id); netTell({ type: 'leave', from: id }); } });
      netTell({ type: 'join', from: id });
    });
    netServer = server;   // (known at once: closing in between closes it too)
    server.on('error', (err) => { if (netServer === server) netServer = null; done({ ok: false, error: String(err && err.code || err) }); });
    server.listen(port, () => { if (netServer !== server){ server.close(); done({ ok: false, error: 'closed' }); return; } done({ ok: true, port, addresses: netAddresses() }); });
  }));
  ipcMain.handle('net:join', (event, host, port) => new Promise((done) => {
    if (event.sender !== win.webContents || typeof host !== 'string' || !/^[A-Za-z0-9.:-]{1,80}$/.test(host) || !(port >= 1024 && port <= 65535)){ done({ ok: false, error: 'not possible' }); return; }
    netStop();
    const sock = tcp.connect({ host, port });
    netJoining = sock;
    let settled = false;
    const fail = (why) => { if (settled) return; settled = true; if (netJoining === sock) netJoining = null; sock.destroy(); done({ ok: false, error: why }); };
    const timer = setTimeout(() => fail('no answer'), 6000);
    sock.once('error', (err) => { clearTimeout(timer); fail(String(err && err.code || err)); });
    sock.once('connect', () => {
      clearTimeout(timer); if (settled) return; settled = true;
      if (netJoining !== sock){ sock.destroy(); done({ ok: false, error: 'closed' }); return; }   // (stopped meanwhile)
      netJoining = null; netClient = sock;
      netWire(sock, 'host', () => { if (netClient === sock){ netClient = null; netTell({ type: 'leave', from: 'host' }); } });
      done({ ok: true });
    });
  }));
  // a line to the host (joined), to one who joined (to: 'p2' ...) or to all of them (to: null)
  ipcMain.on('net:send', (event, to, line) => {
    if (event.sender !== win.webContents || typeof line !== 'string' || line.length > NET_MAX_LINE || line.indexOf('\n') >= 0) return;
    if (netClient){ netWrite(netClient, line); return; }
    if (to){ const s = netPeers.get(to); if (s) netWrite(s, line); return; }
    for (const s of netPeers.values()) netWrite(s, line);
  });
  // one who joined is shown the door (the wrong code, another version)
  ipcMain.removeAllListeners('net:kick');
  ipcMain.on('net:kick', (event, id) => { if (event.sender !== win.webContents) return; const s = netPeers.get(String(id)); if (s) s.destroy(); });
  ipcMain.on('net:stop', (event) => { if (event.sender === win.webContents) netStop(); });
  win.on('closed', netStop);

  // In development: show errors from the game in the terminal
  if (!app.isPackaged) {
    win.webContents.on('console-message', (e) => {
      if (e.level === 'error' || e.level === 'warning') console.log(`[game:${e.level}] ${e.message}`);
    });
  }

  // Self-test (HOTPOT_SELFTEST=1): after loading, count what was loaded, then quit
  if (process.env.HOTPOT_SELFTEST) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        const result = {
          models: served.ok.filter((p) => p.startsWith('/models/')).length,
          textures: served.ok.filter((p) => p.startsWith('/textures/')).length,
          failed: served.failed,
        };
        if (!process.env.HOTPOT_SELFTEST_NOPERF)
        // Performance: frames per second, draw calls and triangles per frame, graphics card in use
        result.perf = await win.webContents.executeJavaScript(`new Promise((done) => {
          const P = WebGL2RenderingContext.prototype, s = { calls: 0, tris: 0 };
          const wrap = (name, countArg, instArg) => { const f = P[name]; P[name] = function (...a) {
            s.calls++; s.tris += (a[countArg] / 3) * (instArg !== undefined ? a[instArg] : 1); return f.apply(this, a); }; };
          wrap('drawElements', 1); wrap('drawArrays', 2); wrap('drawElementsInstanced', 1, 4); wrap('drawArraysInstanced', 2, 3);
          let frames = 0; const t0 = performance.now();
          const tick = () => { frames++; if (performance.now() - t0 < 4000) requestAnimationFrame(tick); else {
            const gl = document.createElement('canvas').getContext('webgl2'), dbg = gl.getExtension('WEBGL_debug_renderer_info');
            done({ fps: Math.round(frames / ((performance.now() - t0) / 1000)), callsPerFrame: Math.round(s.calls / frames),
                   trisPerFrame: Math.round(s.tris / frames), gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?' }); } };
          requestAnimationFrame(tick);
        })`);
        console.log('[selftest] ' + JSON.stringify(result));
        // Steps: HOTPOT_SELFTEST_STEPS='[{ js, step, wait, shot }, ...]' - run JavaScript in the game, advance the
        // frozen game clock by `step` seconds, wait `wait` ms, save a screenshot as <shot>.png in HOTPOT_SELFTEST_DIR
        if (process.env.HOTPOT_SELFTEST_STEPS && process.env.HOTPOT_SELFTEST_DIR) {
          const steps = JSON.parse(process.env.HOTPOT_SELFTEST_STEPS);
          for (const st of steps) {
            if (st.js) await win.webContents.executeJavaScript(st.js);
            if (st.step) {
              await win.webContents.executeJavaScript(`new Promise((done) => { const c = window.__hotpotClock; c.frozen = true; c.pending += ${Number(st.step)};
                const tick = () => (c.pending > 0 ? requestAnimationFrame(tick) : requestAnimationFrame(() => requestAnimationFrame(done))); tick(); })`);
            }
            if (st.wait) await new Promise((r) => setTimeout(r, st.wait));
            if (st.shot) {
              const img = await win.webContents.capturePage();
              require('fs').writeFileSync(path.join(process.env.HOTPOT_SELFTEST_DIR, st.shot + '.png'), img.toPNG());
            }
          }
        }
        // Views: HOTPOT_SELFTEST_VIEWS='[[x, z, yaw, pitch], ...]' and HOTPOT_SELFTEST_DIR
        if (process.env.HOTPOT_SELFTEST_VIEWS && process.env.HOTPOT_SELFTEST_DIR) {
          const views = JSON.parse(process.env.HOTPOT_SELFTEST_VIEWS);
          for (let i = 0; i < views.length; i++) {
            const [vx, vz, yaw, pitch, action] = views[i];   // optional action: JavaScript to run in the game first
            await win.webContents.executeJavaScript(`window.__hotpotView(${vx},${vz},${yaw},${pitch || 0})`);
            if (action) await win.webContents.executeJavaScript(action);
            await new Promise((r) => setTimeout(r, 900));
            console.log(`[view ${i + 1}] ` + JSON.stringify(await win.webContents.executeJavaScript('window.__hotpotCam && window.__hotpotCam()')));
            const img = await win.webContents.capturePage();
            require('fs').writeFileSync(path.join(process.env.HOTPOT_SELFTEST_DIR, `view${i + 1}.png`), img.toPNG());
          }
        }
        if (process.env.HOTPOT_SELFTEST_SHOT) {
          const img = await win.webContents.capturePage();
          require('fs').writeFileSync(process.env.HOTPOT_SELFTEST_SHOT, img.toPNG());
        }
        app.quit();
      }, Number(process.env.HOTPOT_SELFTEST_WAIT || 15000));
    });
  }
}

Menu.setApplicationMenu(null);

app.whenReady().then(() => {
  serveAppFiles();
  serveSaves();
  serveLog();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
