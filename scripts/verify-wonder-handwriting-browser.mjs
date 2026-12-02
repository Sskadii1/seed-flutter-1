import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CHROME_PATH, CdpClient, dragMouseStroke, evalJs, snap } from './verify-wonder-board-english.mjs';

const origins = ['http://127.0.0.1:4173', 'http://localhost:4173'];
const before = process.env.SEED_TEST_BEFORE === '1';
const output = process.env.SEED_TEST_EVIDENCE_DIR ?? fs.mkdtempSync(path.join(os.tmpdir(), 'seed-handwriting-browser-'));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'seed-handwriting-profile-'));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
fs.mkdirSync(output, { recursive: true });
const chrome = spawn(CHROME_PATH, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0',
  `--user-data-dir=${profile}`, '--window-size=1470,930', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let cdp;
try {
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Chrome did not start.')), 10000);
    chrome.stderr.on('data', (chunk) => {
      const match = String(chunk).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    });
  });
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  cdp = new CdpClient(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
  const contentRequests = [];
  cdp.ws.addEventListener('message', (event) => {
    const item = JSON.parse(String(event.data));
    if (item.method !== 'Network.requestWillBeSent' || item.params.request.method !== 'POST') return;
    const endpoint = new URL(item.params.request.url).pathname;
    if (/\/api\/wonder\/(recognize|tutor)$/.test(endpoint)) contentRequests.push(endpoint);
  });
  await cdp.send('Page.enable');
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.setBlockedURLs', { urls: ['*/api/wonder/recognize', '*/api/wonder/tutor'] });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1470, height: 910, deviceScaleFactor: 1, mobile: false });
  const js = (source) => evalJs(cdp, source);
  const waitFor = async (source) => {
    for (let i = 0; i < 48; i++) {
      const result = await js(source).catch(() => null);
      if (result) return result;
      await sleep(150);
    }
    throw new Error('Condition timed out: ' + source);
  };
  const press = (label) => js(`(() => {
    const leaf = [...document.querySelectorAll('div,span')].find(e => e.children.length === 0 &&
      e.getClientRects().length && e.textContent.trim() === ${JSON.stringify(label)});
    if (!leaf) throw new Error('Missing ' + ${JSON.stringify(label)});
    (leaf.closest('[tabindex], [role="button"], button') || leaf.parentElement).click();
  })()`);
  const histories = [];
  for (const [index, origin] of origins.entries()) {
    await cdp.send('Page.navigate', { url: origin + '/' });
    await waitFor("document.body?.innerText.includes('Wonder Board')");
    const initial = await js(`(async () => ({
      origin: location.origin,
      bundle: [...document.scripts].map(s => s.src).find(s => s.includes('/_expo/')),
      workers: (await navigator.serviceWorker?.getRegistrations() ?? []).length,
      hasTestBoard: Boolean(localStorage.getItem('seed_wonder_boards_v2')),
    }))()`);
    assert.equal(initial.hasTestBoard, false);
    await press('Wonder Board');
    await waitFor('Boolean(window.__WONDER_BOARD_TEST__)');
    const state = () => js('window.__WONDER_BOARD_TEST__.getState()');
    const canvas = await js(`document.querySelector('[data-testid="wonder-canvas"]').getBoundingClientRect().toJSON()`);
    const draw = (points) => dragMouseStroke(cdp, points.map(([x,y]) => ({ x: canvas.left + x, y: canvas.top + y })));
    await js(`window.__WONDER_BOARD_TEST__.setAnimationSpeed('instant'); window.__WONDER_BOARD_TEST__.setTargetLanguage('ko');`);
    const h = index === 0 ? 88 : 46;
    const ratio = h / 88;
    const glyph = (pts) => pts.map(([x,y]) => [150 + x * ratio, 130 + y * ratio]);
    await draw(glyph([[0,2],[0,43],[1,88]]));
    await draw(glyph([[46,0],[44,41],[45,87]]));
    await draw(glyph([[0,43],[21,40],[45,42]]));
    const iX = index === 0 ? 58 : 64;
    await draw(glyph([[iX,65],[iX - 1,74],[iX,87]]));
    await sleep(300);
    await draw(glyph([[iX + 5,34],[iX + 5,35]]));
    await waitFor('window.__WONDER_BOARD_TEST__.getState().board.regions.length > 0');
    await sleep(1250);
    const current = await state();
    const preferenceScope = await js(`(() => {
      const saved = JSON.parse(localStorage.getItem('seed_wonder_privacy_v1') || '{}');
      const docs = JSON.parse(localStorage.getItem('seed_wonder_boards_v2') || '[]');
      return { allowCloud: saved.allowCloudAi === true, savedGateway: Boolean(saved.gatewayUrl),
        persistedBoardsV2: Array.isArray(docs) && docs.length > 0, endpointOrigin: new URL('/api/wonder/recognize', location.href).origin };
    })()`);
    assert.equal(preferenceScope.allowCloud, false);
    assert.equal(preferenceScope.savedGateway, false);
    assert.equal(current.board.strokes.length, 5);
    assert.ok(current.board.strokes[4].points.length > 0);
    const hand = current.board.regions.map(({recognizedText, recognitionStatus, language, providerId, strokeIds}) =>
      ({ recognizedText, recognitionStatus, language, providerId, strokes: strokeIds.length }));
    if (!before) {
      const match = hand.find((r) => r.recognizedText === 'Hi' && r.recognitionStatus === 'RECOGNIZED');
      assert.ok(match, JSON.stringify(hand));
      assert.equal(match.strokes, 5);
      assert.equal(match.providerId, 'local-freehand-latin');
      assert.ok(current.board.annotations.every((ann) => ann.severity !== 'error'));
    }
    await snap(cdp, `${before ? 'before' : 'after'}-hi-${index}.png`, output);
    histories.push({ ...initial, ...preferenceScope, targetLanguage: current.board.targetLanguage,
      recognitionLanguageMode: current.board.recognitionLanguageMode ?? 'auto',
      handwriting: hand, strokes: current.board.strokes.map(({ points, bbox }) => ({ points: points.length, bbox })) });
    if (index !== 0) continue;

    await js('window.__WONDER_BOARD_TEST__.clearBoard()');
    await sleep(300);
    await draw(Array.from({ length: 20 }, (_, i) => {
      const angle = i / 19 * Math.PI * 2;
      return [190 + Math.cos(angle) * 33, 155 + Math.sin(angle) * 51];
    }));
    await draw([[262,93],[262,143],[262,215]]);
    await draw([[262,154],[301,154]]);
    await waitFor(`window.__WONDER_BOARD_TEST__.getState().board.annotations.some(a => a.target_text === '아' && a.status === 'active')`);
    await press('Gõ chữ');
    await js(`(() => {
      const input = document.querySelector('[placeholder^="Gõ chữ"]');
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, 'I am agree and go to home.');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await press('Đưa lên bảng');
    await waitFor(`window.__WONDER_BOARD_TEST__.getState().board.annotations.filter(a => a.status === 'active').length === 3`);
    await sleep(800);
    const spatial = await js(`(() => {
      const w = window.__WONDER_BOARD_TEST__;
      const layouts = w.getMeasuredLayouts();
      return w.getState().board.annotations.filter(a => a.status === 'active').map(a => {
        const l = layouts[a.annotation_id];
        const rendered = (type) => Boolean(document.getElementById(type + a.annotation_id) ||
          document.querySelector('[data-testid="' + type + a.annotation_id + '"]'));
        return {target: a.target_text, span: a.target_span, strokes: a.source_stroke_ids.length,
          grounded: a.recognized_text.slice(a.target_span.start,a.target_span.end) === a.target_text,
          cloud: rendered('cloud-path-'), marker: rendered('target-marker-'), connector: rendered('arrow-path-'),
          note: l?.noteVisible, placementReason: l?.placementReason, markerBounds: l?.marker,
          markerInkOverlap: l?.marker ? w.getState().board.strokes.some(s => !s.deleted && s.tool !== 'eraser_pixel' &&
            Math.min(s.bbox.maxX,l.marker.maxX) > Math.max(s.bbox.minX,l.marker.minX) &&
            Math.min(s.bbox.maxY,l.marker.maxY) > Math.max(s.bbox.minY,l.marker.minY)) : false};
      });
    })()`);
    assert.equal(spatial.length, 3);
    if (!before) {
      assert.ok(spatial.filter((a) => a.target !== '아').every((a) => a.grounded && (a.cloud || a.marker)), JSON.stringify(spatial));
      assert.ok(spatial.some((item) => item.target === 'go to home' && item.marker && !item.markerInkOverlap));
    }
    await snap(cdp, `${before ? 'before' : 'after'}-spatial.png`, output);
    histories[0].spatial = spatial;
  }
  assert.equal(new URL(histories[0].bundle).pathname, new URL(histories[1].bundle).pathname);
  assert.deepEqual(contentRequests, []);
  fs.writeFileSync(path.join(output, `${before ? 'before' : 'after'}-trace.json`), JSON.stringify(histories, null, 2));
  console.log('PHASE42_BROWSER', JSON.stringify(histories));
} finally {
  cdp?.close();
  chrome.kill();
}
