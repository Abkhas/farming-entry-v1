// Capture the four submission screenshots from a locally served game/ using headless
// Chrome over CDP. Writes JPEGs under screenshots/ and reports console errors.
//
//   node tools/shoot.mjs [--base http://127.0.0.1:8080] [--out screenshots]

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const get = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const base = get('base', 'http://127.0.0.1:8080');
const outDir = resolve(get('out', 'screenshots'));
const only = get('only', '');
const SHOTS = ['cover', 'economy', 'loop', 'scale'].filter((s) => !only || s === only);

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
].find((p) => existsSync(p));
if (!CHROME) {
  console.error('shoot: Chrome not found');
  process.exit(1);
}

const port = 9300 + Math.floor(Math.random() * 400);
const profile = resolve('.tmp-chrome-profile');
rmSync(profile, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=1280,720',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function killChrome() {
  try {
    spawn('taskkill', ['/F', '/T', '/PID', String(chrome.pid)], { stdio: 'ignore' });
  } catch {
    chrome.kill();
  }
}

async function browserWs() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      const info = await res.json();
      if (info.webSocketDebuggerUrl) return info.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await sleep(150);
  }
  throw new Error('chrome did not expose a debugging endpoint');
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve: res, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.code})`));
        else res(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }

  send(method, params = {}, sessionId) {
    this.id += 1;
    const id = this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((res, reject) => {
      this.pending.set(id, { resolve: res, reject });
      this.ws.send(JSON.stringify(payload));
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`timeout: ${method}`));
        }
      }, 20000);
    });
  }
}

function connect(url) {
  return new Promise((res, reject) => {
    const ws = new WebSocket(url);
    ws.addEventListener('open', () => res(new Cdp(ws)));
    ws.addEventListener('error', () => reject(new Error('ws error')));
  });
}

async function main() {
  const wsUrl = await browserWs();
  const browser = await connect(wsUrl);
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });

  const send = (method, params) => browser.send(method, params, sessionId);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 720,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.__errors = [];
      window.addEventListener('error', (e) => window.__errors.push(String(e.message) + '\n' + (e.error && e.error.stack ? e.error.stack : '')));
      window.addEventListener('unhandledrejection', (e) => window.__errors.push(String(e.reason)));
      window.__ready = false;
      requestAnimationFrame(() => requestAnimationFrame(() => { window.__ready = true; }));`,
  });

  const results = [];
  for (const shot of SHOTS) {
    const url = `${base}/index.html?shot=${shot}`;
    await send('Page.navigate', { url });
    await sleep(900);
    const check = await send('Runtime.evaluate', {
      expression: 'JSON.stringify({ready: window.__ready, errors: window.__errors, canvas: !!document.getElementById("game")})',
      returnByValue: true,
    });
    const info = JSON.parse(check.result.value ?? '{}');
    if (info.errors?.length) {
      console.error(`shoot: ${shot} page errors:`, info.errors);
    }
    if (!info.canvas) throw new Error(`${shot}: canvas missing`);

    let quality = 92;
    let data;
    let bytes;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const shotRes = await send('Page.captureScreenshot', {
        format: 'jpeg',
        quality,
        captureBeyondViewport: false,
        fromSurface: true,
      });
      data = Buffer.from(shotRes.data, 'base64');
      bytes = data.length;
      if (bytes <= 262144) break;
      quality -= 8;
    }
    const file = join(outDir, `${shot}.jpg`);
    writeFileSync(file, data);
    results.push({ shot, file, bytes, quality, errors: info.errors ?? [] });
    console.log(`shoot: ${shot} -> ${file} (${(bytes / 1024).toFixed(1)} KiB, q${quality})`);
  }

  await browser.send('Target.closeTarget', { targetId });
  browser.ws.close();
  killChrome();
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // Chrome may still hold the profile directory; it is ignored by git.
  }

  const bad = results.filter((r) => r.bytes > 262144 || r.errors.length);
  if (bad.length) {
    console.error('shoot: problems:', bad.map((b) => `${b.shot} ${b.bytes} bytes ${b.errors.join('; ')}`).join(' | '));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('shoot: failed:', err.message);
  killChrome();
  process.exitCode = 1;
});
