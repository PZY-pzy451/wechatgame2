import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const edge = process.env.EDGE_PATH ??
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = Number(process.env.CDP_PORT ?? 9331);
const requestedUrl = process.argv[2] ?? 'http://127.0.0.1:7456/';
const output = resolve(process.argv[3] ?? '.artifacts/qa/web-capture.png');
const reportOutput = process.env.CAPTURE_REPORT_PATH === undefined
  ? null
  : resolve(process.env.CAPTURE_REPORT_PATH);
const settleMs = Number(process.env.CAPTURE_WAIT_MS ?? 500);
const targetPhase = process.env.CAPTURE_PHASE;
const targetWave = parseTargetWave(process.env.CAPTURE_WAVE);
const openSettings = process.env.CAPTURE_SETTINGS === '1';
const growthChoiceIndex = parseGrowthChoiceIndex(process.env.CAPTURE_GROWTH_CHOICE_INDEX);
const captureUrl = new URL(requestedUrl);
captureUrl.searchParams.set('qa', '1');
if (openSettings) captureUrl.searchParams.set('settings', '1');
const url = captureUrl.toString();
const captureTimeoutMs = Number(process.env.CAPTURE_TIMEOUT_MS ?? 60000);
const profile = resolve(`.artifacts/cdp-profile-${String(process.pid)}`);
await mkdir(dirname(output), { recursive: true });
await mkdir(profile, { recursive: true });

const browserProcess = spawn(edge, [
  '--headless=new',
  '--hide-scrollbars',
  '--no-first-run',
  '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader',
  `--remote-debugging-port=${String(port)}`,
  `--user-data-dir=${profile}`,
  '--window-size=1280,720',
  'about:blank',
], { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore'] });

try {
  await waitForEndpoint(`http://127.0.0.1:${String(port)}/json/version`, 15000);
  const target = await fetch(`http://127.0.0.1:${String(port)}/json/new?${encodeURIComponent(url)}`, {
    method: 'PUT',
  }).then((response) => response.json());
  if (typeof target.webSocketDebuggerUrl !== 'string') {
    throw new Error('Edge DevTools did not provide a page WebSocket URL');
  }
  const cdp = await createCdpClient(target.webSocketDebuggerUrl);
  const errors = [];
  cdp.on('Runtime.exceptionThrown', (event) => errors.push({
    type: 'runtime',
    message: event.exceptionDetails?.exception?.description ?? event.exceptionDetails?.text ?? 'Runtime exception',
    url: event.exceptionDetails?.url,
  }));
  cdp.on('Log.entryAdded', (event) => {
    if (event.entry?.level === 'error') errors.push({
      type: event.entry.source ?? 'log',
      message: event.entry.text ?? 'Log error',
      url: event.entry.url,
    });
  });
  cdp.on('Runtime.consoleAPICalled', (event) => {
    if (event.type === 'error') errors.push({
      type: 'console',
      message: event.args?.map((arg) => arg.value ?? arg.description).join(' ') ?? 'Console error',
    });
  });
  cdp.on('Network.responseReceived', (event) => {
    if ((event.response?.status ?? 0) >= 400) errors.push({
      type: 'network',
      message: `HTTP ${String(event.response.status)}`,
      url: event.response.url,
    });
  });
  await Promise.all([
    cdp.send('Page.enable'),
    cdp.send('Runtime.enable'),
    cdp.send('Log.enable'),
    cdp.send('Network.enable'),
  ]);
  await cdp.send('Page.navigate', { url });
  await waitForQaBridge(cdp, 20000);
  if (targetPhase !== undefined || targetWave !== null) {
    await waitForState(cdp, targetPhase, targetWave, captureTimeoutMs);
    await pauseQaSimulation(cdp);
  }
  if (new URL(url).searchParams.get('graybox') !== '1') await waitForArtLoaded(cdp, 20000);
  const viewport = await readViewport(cdp);
  if (openSettings) {
    if (!await waitForSettingsVisible(cdp, 2500)) {
      throw new Error('settings panel did not open in explicit QA settings mode');
    }
  }
  if (growthChoiceIndex !== null) {
    const beforeChoice = await readQaBridge(cdp);
    if (beforeChoice?.phase !== 'GrowthChoice') {
      throw new Error('growth choice capture requires the GrowthChoice phase');
    }
    await clickGrowthChoice(cdp, viewport, growthChoiceIndex);
  }
  await delay(settleMs);
  const qa = await readQaBridge(cdp);
  const screenshot = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  });
  await writeFile(output, Buffer.from(screenshot.data, 'base64'));
  if (reportOutput !== null) {
    const report = await readPlaytestReport(cdp);
    await mkdir(dirname(reportOutput), { recursive: true });
    await writeFile(reportOutput, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  }
  console.log(JSON.stringify({ output, reportOutput, viewport, qa, errors }, null, 2));
  await cdp.close();
} finally {
  browserProcess.kill();
}

async function waitForSettingsVisible(cdp, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const result = await readQaBridge(cdp);
    if (result?.settingsVisible === true) return true;
    await delay(50);
  }
  return false;
}

async function readViewport(cdp) {
  const result = await cdp.send('Runtime.evaluate', {
    expression: `(() => {
      const canvas = document.querySelector('canvas');
      const rect = canvas?.getBoundingClientRect();
      return {
        innerWidth,
        innerHeight,
        devicePixelRatio,
        canvas: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,
      };
    })()`,
    returnByValue: true,
  });
  const viewport = result.result?.value;
  if (viewport?.canvas === null || viewport?.canvas === undefined) {
    throw new Error('Cocos canvas was not found');
  }
  return viewport;
}

async function waitForArtLoaded(cdp, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const result = await readQaBridge(cdp);
    if (result?.artMode !== undefined && result.artMode !== 'graybox') return result;
    await delay(100);
  }
  throw new Error(`runtime art did not become available within ${String(timeoutMs)}ms`);
}

async function waitForQaBridge(cdp, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const result = await readQaBridge(cdp);
    if (result !== null) return result;
    await delay(250);
  }
  throw new Error(`QA bridge did not become available within ${String(timeoutMs)}ms`);
}

async function readQaBridge(cdp) {
  const result = await cdp.send('Runtime.evaluate', {
    expression: `(() => {
      const qa = globalThis.__SHANHAI_QA__;
      if (!qa) return null;
      const snapshot = qa.snapshot;
      return {
        phase: snapshot.match.phase,
        teamIds: snapshot.teamIds,
        wave: snapshot.match.waveNumber,
        threat: snapshot.match.threatLevel,
        nextThreat: snapshot.nextThreatLevel,
        winnerId: snapshot.winnerId,
        centerObjectiveOwnerId: snapshot.centerObjectiveOwnerId,
        survivingCoreIds: snapshot.survivingCoreIds,
        monsters: snapshot.monsters.length,
        events: snapshot.events.length,
        playtestTelemetry: snapshot.playtestTelemetry,
        blueDeposited: snapshot.players.blue.totalDeposited,
        completedBuildings: snapshot.buildings.filter((building) => building.level > 0).length,
        pendingBlueGrowthRoutes: snapshot.pendingGrowthChoices.blue.map((choice) => choice.route),
        playerStates: Object.fromEntries(snapshot.teamIds.map((teamId) => {
          const player = snapshot.players[teamId];
          return [teamId, {
            botIntent: player.botIntent,
            botIntentTargetId: player.botIntentTargetId,
            buildPriority: player.buildPriority,
            catchupActive: player.catchupActive,
            catchupGatherMultiplier: player.catchupGatherMultiplier
          }];
        })),
        blue: {
          position: snapshot.players.blue.position,
          hp: snapshot.players.blue.hp,
          coreHp: snapshot.players.blue.coreHp,
          respawnRemaining: snapshot.players.blue.respawnRemaining,
        },
        red: {
          position: snapshot.players.red.position,
          hp: snapshot.players.red.hp,
          coreHp: snapshot.players.red.coreHp,
          respawnRemaining: snapshot.players.red.respawnRemaining,
        },
        pooledNodes: qa.pooledNodes,
        spritePools: qa.spritePools,
        artMode: qa.artMode,
        artError: qa.artError,
        animationFallbacks: Array.from(qa.animationFallbacks ?? [], (entry) => String(entry)),
        animationHybrids: Array.from(qa.animationHybrids ?? [], (entry) => String(entry)),
        settingsVisible: qa.settingsVisible,
        feedbackAudio: qa.feedbackAudio,
        adaptiveAudio: qa.adaptiveAudio,
        accessibility: qa.accessibility
      };
    })()`,
    returnByValue: true,
  });
  return result.result?.value ?? null;
}

async function readPlaytestReport(cdp) {
  const result = await cdp.send('Runtime.evaluate', {
    expression: `(() => {
      const exporter = globalThis.__SHANHAI_QA__?.exportPlaytestReport;
      if (typeof exporter !== 'function') return null;
      return exporter();
    })()`,
    returnByValue: true,
  });
  const report = result.result?.value ?? null;
  if (report === null) throw new Error('QA playtest report exporter is unavailable');
  return report;
}

async function pauseQaSimulation(cdp) {
  const result = await cdp.send('Runtime.evaluate', {
    expression: `globalThis.__SHANHAI_QA__?.setSimulationTimeScale?.(0) ?? false`,
    returnByValue: true,
  });
  if (result.result?.value !== true) throw new Error('QA simulation pause was rejected');
}

function parseGrowthChoiceIndex(value) {
  if (value === undefined) return null;
  const index = Number(value);
  if (!Number.isInteger(index) || index < 0 || index > 2) {
    throw new RangeError(`CAPTURE_GROWTH_CHOICE_INDEX must be 0, 1 or 2; received ${String(value)}`);
  }
  return index;
}

function parseTargetWave(value) {
  if (value === undefined) return null;
  const wave = Number(value);
  if (!Number.isInteger(wave) || wave < 1) {
    throw new RangeError(`CAPTURE_WAVE must be a positive integer; received ${String(value)}`);
  }
  return wave;
}

async function clickGrowthChoice(cdp, viewport, index) {
  const scale = Math.min(viewport.canvas.width / 1280, viewport.canvas.height / 720);
  const designX = (index - 1) * 300;
  const designY = -20;
  const x = viewport.canvas.x + viewport.canvas.width / 2 + designX * scale;
  const y = viewport.canvas.y + viewport.canvas.height / 2 - designY * scale;
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x,
    y,
    button: 'left',
    clickCount: 1,
  });
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x,
    y,
    button: 'left',
    clickCount: 1,
  });
  await delay(16);
}

async function waitForState(cdp, expectedPhase, expectedWave, timeoutMs) {
  const started = Date.now();
  let lastQa = null;
  while (Date.now() - started < timeoutMs) {
    lastQa = await readQaBridge(cdp);
    const phaseMatches = expectedPhase === undefined || lastQa?.phase === expectedPhase;
    const waveMatches = expectedWave === null || lastQa?.wave === expectedWave;
    if (phaseMatches && waveMatches) return lastQa;
    await delay(50);
  }
  throw new Error(
    `state phase=${String(expectedPhase)} wave=${String(expectedWave)} was not reached within ${String(timeoutMs)}ms; last QA state: ${JSON.stringify(lastQa)}`,
  );
}

async function waitForEndpoint(endpoint, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(endpoint);
      if (response.ok) return;
    } catch {
      // The browser process is still starting.
    }
    await delay(100);
  }
  throw new Error(`DevTools endpoint did not start within ${String(timeoutMs)}ms`);
}

function delay(milliseconds) {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));
}

async function createCdpClient(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl);
  await new Promise((resolveOpen, rejectOpen) => {
    socket.addEventListener('open', resolveOpen, { once: true });
    socket.addEventListener('error', rejectOpen, { once: true });
  });
  let serial = 0;
  const pending = new Map();
  const listeners = new Map();
  socket.addEventListener('message', (message) => {
    const payload = JSON.parse(String(message.data));
    if (typeof payload.id === 'number') {
      const handler = pending.get(payload.id);
      if (handler === undefined) return;
      pending.delete(payload.id);
      if (payload.error) handler.reject(new Error(payload.error.message));
      else handler.resolve(payload.result ?? {});
      return;
    }
    for (const listener of listeners.get(payload.method) ?? []) listener(payload.params ?? {});
  });
  return {
    send(method, params = {}) {
      const id = ++serial;
      return new Promise((resolveSend, rejectSend) => {
        pending.set(id, { resolve: resolveSend, reject: rejectSend });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
    on(method, listener) {
      const existing = listeners.get(method) ?? [];
      existing.push(listener);
      listeners.set(method, existing);
    },
    close() {
      socket.close();
    },
  };
}
