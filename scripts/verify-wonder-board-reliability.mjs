import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CHROME_PATH, CdpClient, dragMouseStroke, evalJs, snap } from './verify-wonder-board-english.mjs';

const port = Number(process.env.SEED_TEST_WEB_PORT || 4173);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'seed-reliability-profile-'));
const evidence = process.env.SEED_TEST_EVIDENCE_DIR ?? fs.mkdtempSync(path.join(os.tmpdir(), 'seed-reliability-evidence-'));
fs.mkdirSync(evidence, { recursive: true });
const chrome = spawn(CHROME_PATH, ['--headless=new', '--disable-gpu', '--no-first-run',
  '--remote-debugging-port=0', '--window-size=1440,950', '--user-data-dir=' + profile, 'about:blank'],
{ stdio: ['ignore', 'ignore', 'pipe'] });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const trace = [];
const clients = [];
let devToolsPort;
let providerPosts = 0;

async function tab(targetPort) {
  const raw = await fetch('http://127.0.0.1:' + targetPort + '/json/new?about:blank', { method: 'PUT' });
  const target = await raw.json();
  const cdp = new CdpClient(target.webSocketDebuggerUrl);
  clients.push(cdp);
  await cdp.send('Page.enable');
  await cdp.send('Network.enable');
  await cdp.send('Network.setBlockedURLs', { urls: ['*/api/wonder/recognize', '*/api/wonder/tutor'] });
  cdp.ws.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data));
    if (message.method === 'Network.requestWillBeSent' && message.params.request.method === 'POST' &&
        /\/api\/wonder\/(?:recognize|tutor)$/.test(message.params.request.url)) providerPosts += 1;
  });
  const js = (source) => evalJs(cdp, source);
  const wait = async (condition, label = condition) => {
    for (let attempt = 0; attempt < 70; attempt += 1) {
      const observed = await js(condition).catch(() => null);
      if (observed) return observed;
      await sleep(100);
    }
    throw new Error('Timed out: ' + label);
  };
  const selector = (label) => '(() => [...document.querySelectorAll("div,span")].find(el => el.children.length === 0 && ' +
    'el.getClientRects().length && el.textContent.trim() === ' + JSON.stringify(label) + '))()';
  const press = async (label) => {
    await wait('Boolean(' + selector(label) + ')');
    await js('(() => {const leaf = ' + selector(label) + '; (leaf.closest("[tabindex],[role=button],button") || leaf.parentElement).click();})()');
  };
  const fill = async (placeholder, value) => {
    const query = '[placeholder^="' + placeholder + '"]';
    await wait('Boolean(document.querySelector(' + JSON.stringify(query) + '))');
    await js('document.querySelector(' + JSON.stringify(query) + ').focus()');
    await cdp.send('Input.insertText', { text: value });
  };
  const state = () => js('window.__WONDER_BOARD_TEST__.getState().board');
  const status = () => 'document.querySelector("[data-testid=wonder-save-state]")?.innerText';
  const saved = () => wait(status() + ' === "Đã lưu bảng"');
  const canvas = () => js('document.querySelector("[data-testid=wonder-canvas]").getBoundingClientRect().toJSON()');
  const draw = async (positions) => {
    const { left, top } = await canvas();
    await dragMouseStroke(cdp, positions.map(([x, y]) => ({ x: left + x, y: top + y })));
  };
  const openBoard = async (origin, reload = false) => {
    if (reload) {
      await js('window.__reliabilityPageBeforeReload = true');
      await cdp.send('Page.reload');
      await wait('!window.__reliabilityPageBeforeReload && document.readyState !== "loading"');
    } else await cdp.send('Page.navigate', { url: origin });
    await press('Wonder Board');
    await wait('Boolean(window.__WONDER_BOARD_TEST__ && document.querySelector("[data-testid=wonder-canvas]"))');
  };
  const create = async (title) => {
    await press((await state()).title);
    await fill('Tên bảng mới', title);
    await press('Tạo bảng');
    await wait('window.__WONDER_BOARD_TEST__?.getState().board.title === ' + JSON.stringify(title));
  };
  const switchTo = async (title) => {
    const current = await state();
    if (current.title === title) return;
    await press(current.title);
    await press(title);
    await wait('window.__WONDER_BOARD_TEST__?.getState().board.title === ' + JSON.stringify(title));
  };
  const commit = async (text) => {
    if (!await js('Boolean(document.querySelector("[placeholder^=\\"Gõ chữ Hàn\\"]"))')) await press('Gõ chữ');
    await fill('Gõ chữ Hàn', text);
    await press('Đưa lên bảng');
    await press('Ẩn ô gõ');
  };
  const injectWriteFailure = (key) => js('(() => {' +
    'window.originalBoardPut ??= IDBObjectStore.prototype.put;' +
    'IDBObjectStore.prototype.put = function (value, key) {' +
    'if (this.name === "snapshots" && key === ' + JSON.stringify(key) +
    ') throw new DOMException("QA only", "QuotaExceededError"); return window.originalBoardPut.apply(this, arguments); }; })()');
  const restoreWrites = () => js('IDBObjectStore.prototype.put = window.originalBoardPut; true');
  return { cdp, js, wait, press, state, status, saved, draw, openBoard, create, switchTo, commit, injectWriteFailure, restoreWrites };
}

const idbSnapshot = (key = 'primary', mutation = '') => '(new Promise((resolve, reject) => {' +
  'const open = indexedDB.open("seed-wonder-board"); open.onerror = () => reject(open.error); open.onsuccess = () => {' +
  'const db = open.result; const tx = db.transaction("snapshots", ' + (mutation ? '"readwrite"' : '"readonly"') + ');' +
  'const store = tx.objectStore("snapshots"); const req = store.get(' + JSON.stringify(key) + ');' +
  'let result; req.onsuccess = () => { result = req.result;' + mutation + '};' +
  'tx.oncomplete = () => { db.close(); resolve(result && {version:result.version, generation:result.generation,' +
  'boards:result.boards.map(({board}) => ({id:board.id,title:board.title,strokes:board.strokes.map(stroke => stroke.id)}))});};' +
  'tx.onabort = () => { db.close(); reject(tx.error);}; }; }))';

try {
  devToolsPort = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Chrome did not start')), 10000);
    chrome.stderr.on('data', (chunk) => {
      const match = String(chunk).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
      if (match) { clearTimeout(timer); resolve(Number(match[1])); }
    });
  });
  const primary = await tab(devToolsPort);
  const origin = 'http://127.0.0.1:' + port + '/';
  await primary.openBoard(origin);
  const foreground = await primary.js('[...document.scripts].map(s => s.src).find(src => src.includes("/_expo/"))');
  const titlePrefix = 'Reliability QA';
  const markers = [];
  for (let index = 1; index <= 11; index += 1) {
    if (index > 1) await primary.create(titlePrefix + ' ' + index);
    await primary.press('AI: Bật');
    await primary.draw([[100 + index, 136], [122 + index, 136], [140 + index, 136]]);
    await primary.saved();
    const board = await primary.state();
    markers.push({ id: board.id, title: board.title, stroke: board.strokes[0].id });
    if ([1, 5, 8, 9, 10, 11].includes(index)) {
      await primary.openBoard(origin, true);
      const storage = await primary.js(idbSnapshot());
      assert.equal(storage.boards.length, index);
      for (const marker of markers) {
        const record = storage.boards.find(({ id }) => id === marker.id);
        assert.equal(record?.title, marker.title);
        assert.ok(record.strokes.includes(marker.stroke));
      }
      trace.push({ case: 'boards-after-reload', count: index, independentMarkers: markers.length });
    }
  }

  const boardTitle = markers.at(-1).title;
  await primary.switchTo(boardTitle);
  for (const waitMs of [0, 1000, 3000, 10000]) {
    const prior = (await primary.state()).strokes.length;
    await primary.draw([[250, 100 + prior * 14], [290, 100 + prior * 14]]);
    await primary.saved();
    if (waitMs) await sleep(waitMs);
    const id = (await primary.state()).strokes.at(-1).id;
    await primary.openBoard(origin, true);
    await primary.switchTo(boardTitle);
    assert.ok((await primary.state()).strokes.some((stroke) => stroke.id === id));
    trace.push({ case: 'stroke-after-saved-reload', waitMs });
  }
  await snap(primary.cdp, 'boards-reload.png', evidence);

  await primary.draw([[120, 300], [150, 300], [185, 300]]);
  await primary.draw([[230, 280], [230, 320], [230, 350]]);
  const [horizontal, vertical] = (await primary.state()).strokes.slice(-2);
  await primary.press('Tẩy nét');
  await primary.draw([[145, 300], [146, 301]]);
  let edited = (await primary.state()).strokes;
  assert.equal(edited.find(({ id }) => id === horizontal.id).deleted, true);
  await primary.press('Hoàn tác');
  edited = (await primary.state()).strokes;
  assert.ok(!edited.find(({ id }) => id === horizontal.id).deleted);
  assert.deepEqual(edited.find(({ id }) => id === vertical.id), vertical);
  await snap(primary.cdp, 'erase-undo.png', evidence);
  await primary.press('Làm lại');
  assert.equal((await primary.state()).strokes.find(({ id }) => id === horizontal.id).deleted, true);
  await primary.press('Phấn');
  await primary.saved();
  trace.push({ case: 'undo-erase', restoredTarget: true, unrelatedStrokeUnchanged: true, redo: true });

  await primary.injectWriteFailure('primary');
  const persistedBefore = await primary.js(idbSnapshot());
  await primary.draw([[340, 275], [376, 275]]);
  await primary.wait(primary.status() + '.startsWith("Chưa lưu được bảng")');
  const pending = (await primary.state()).strokes.at(-1).id;
  assert.deepEqual(await primary.js(idbSnapshot()), persistedBefore);
  await snap(primary.cdp, 'failed-save.png', evidence);
  const pendingReload = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Reload was not guarded during an unsaved write')), 5000);
    function dialogOpened(event) {
      const message = JSON.parse(String(event.data));
      if (message.method !== 'Page.javascriptDialogOpening') return;
      clearTimeout(timer);
      primary.cdp.ws.removeEventListener('message', dialogOpened);
      resolve(message.params.type);
    }
    primary.cdp.ws.addEventListener('message', dialogOpened);
  });
  const reloadWhilePending = primary.cdp.send('Page.reload');
  assert.equal(await pendingReload, 'beforeunload');
  await primary.cdp.send('Page.handleJavaScriptDialog', { accept: false });
  await reloadWhilePending;
  assert.ok((await primary.state()).strokes.some(({ id }) => id === pending));
  await primary.restoreWrites();
  await primary.press('Thử lưu lại');
  await primary.saved();
  assert.ok((await primary.js(idbSnapshot())).boards.at(-1).strokes.includes(pending));
  trace.push({ case: 'primary-quota-and-retry', persistedUnchangedOnFailure: true, memoryRetained: true, pendingReloadGuarded: true });

  await primary.injectWriteFailure('backup');
  await primary.draw([[344, 304], [381, 304]]);
  await primary.saved();
  const backupFailureMarker = (await primary.state()).strokes.at(-1).id;
  await primary.openBoard(origin, true);
  await primary.switchTo(boardTitle);
  assert.ok((await primary.state()).strokes.some(({ id }) => id === backupFailureMarker));
  trace.push({ case: 'backup-failure-valid-primary', retained: true });

  const peer = await tab(devToolsPort);
  await peer.openBoard(origin);
  await peer.switchTo(boardTitle);
  await primary.draw([[344, 340], [381, 340]]);
  await primary.saved();
  const firstWriter = (await primary.state()).strokes.at(-1).id;
  await peer.draw([[344, 370], [381, 370]]);
  await peer.wait(peer.status() + '.includes("tab khác")');
  const rejectedWriter = (await peer.state()).strokes.at(-1).id;
  const fixed = (await primary.js(idbSnapshot())).boards.at(-1).strokes;
  assert.ok(fixed.includes(firstWriter) && !fixed.includes(rejectedWriter));
  trace.push({ case: 'stale-other-tab', firstWriterRetained: true, secondWriterWarned: true });

  const secondary = await tab(devToolsPort);
  await secondary.openBoard('http://localhost:' + port + '/');
  const alternate = await secondary.js('[...document.scripts].map(s => s.src).find(src => src.includes("/_expo/"))');
  assert.equal(new URL(foreground).pathname, new URL(alternate).pathname);
  assert.equal((await secondary.state()).strokes.length, 0);
  await secondary.commit('I have two book.\n저는 사과가 먹어요.\nHi!');
  const startMark = Date.now();
  await secondary.press('Chấm ngay');
  await secondary.wait('window.__WONDER_BOARD_TEST__.getState().board.annotations.some(a => a.suggested_correction === "books" && a.severity === "error")');
  await secondary.wait('window.__WONDER_BOARD_TEST__.getState().board.annotations.some(a => a.suggested_correction === "사과를" && a.severity === "error")');
  await secondary.wait('window.__WONDER_BOARD_TEST__.getState().board.annotations.some(a => a.target_text === "Hi!" && a.explanation.includes("lời chào"))');
  assert.ok((await secondary.state()).annotations.every((a) => a.severity !== 'praise'));
  await secondary.wait('document.querySelector("[data-testid=wonder-svg-overlay]")?.textContent.includes("book → books")');
  const observedCorrectionMs = Date.now() - startMark;
  await snap(secondary.cdp, 'grammar-and-greeting.png', evidence);
  await secondary.saved();
  await secondary.openBoard('http://localhost:' + port + '/', true);
  assert.ok((await secondary.state()).strokes.some((stroke) => stroke.textObjectSource?.includes('사과가')));
  trace.push({ case: 'localhost-typed-grammar-and-greeting', correct: true, persistedAfterAnnotation: true, originsIsolated: true,
    observedCorrectionMs, bundle: new URL(alternate).pathname });

  await secondary.create('Unicode QA');
  const vietnamese = 'Tôi đang học tiếng Hàn. Xin chào.\nĐây là quyển sách.\nă â ê ô ơ ư đ Đ.\nẮ Ằ Ẳ Ẵ Ặ.';
  await secondary.commit(vietnamese.normalize('NFD'));
  await secondary.saved();
  assert.equal((await secondary.state()).strokes[0].textObjectSource, vietnamese.normalize('NFD'));
  await secondary.cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: evidence });
  await secondary.press('Lưu ảnh');
  const png = path.join(evidence, 'unicode-qa.png');
  for (let attempt = 0; attempt < 50 && !fs.existsSync(png); attempt += 1) await sleep(100);
  const pngData = fs.readFileSync(png);
  assert.equal(pngData.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.ok(pngData.length > 6000);
  await snap(secondary.cdp, 'unicode-screen.png', evidence);
  trace.push({ case: 'unicode-png-download', bytes: pngData.length, source: 'NFD', scope: 'visible viewport' });

  await secondary.press('Chọn');
  await secondary.draw([[56, 69], [600, 69], [600, 280], [56, 280], [57, 69]]);
  await secondary.wait('document.body.innerText.includes("Sửa chữ")');
  const beforeResize = (await secondary.state()).strokes[0];
  await secondary.press('Phóng chữ');
  assert.ok((await secondary.state()).strokes[0].textGlyph.fontSize > beforeResize.textGlyph.fontSize);
  await secondary.press('Hoàn tác');
  assert.deepEqual((await secondary.state()).strokes[0].bbox, beforeResize.bbox);
  trace.push({ case: 'lasso-typed-resize-undo', sourcePreserved: true });

  const findControl = (selector) => 'document.querySelector(' + JSON.stringify(selector) + ')';
  const zoomToggle = findControl('[aria-label^="Thu phóng,"]');
  for (const level of [45, 75, 92, 100, 150, 200]) {
    await secondary.js(zoomToggle + '.click()');
    const preset = findControl('[aria-label="Thu phóng ' + level + '%"]');
    await secondary.wait('Boolean(' + preset + ')');
    await secondary.js(preset + '.click()');
    await secondary.wait('window.__WONDER_BOARD_TEST__.getState().board.viewport.scale === ' + level / 100);
  }
  await secondary.js(zoomToggle + '.click()');
  await secondary.press('Về gốc');
  for (const [width, height] of [[1440, 900], [1024, 768], [1180, 820], [820, 1180], [390, 844]]) {
    await secondary.cdp.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: false,
    });
    await secondary.wait('innerWidth === ' + width);
    assert.ok(await secondary.js('(() => {const control=' + zoomToggle +
      ';const bounds=control.getBoundingClientRect();return bounds.right <= innerWidth && bounds.bottom <= innerHeight})()'));
  }
  await snap(secondary.cdp, 'mobile-toolbar.png', evidence);
  await secondary.cdp.send('Emulation.clearDeviceMetricsOverride');
  trace.push({ case: 'zoom-and-viewports', zooms: [45, 75, 92, 100, 150, 200], viewports: 5 });

  await secondary.press('Xóa bảng');
  await secondary.press('Hủy');
  assert.ok((await secondary.state()).strokes.length > 0);
  await secondary.press('Xóa bảng');
  await secondary.press('Xác nhận xóa');
  await secondary.saved();
  assert.equal((await secondary.state()).strokes.length, 0);
  await secondary.switchTo('Bảng học tiếng Hàn #1');
  assert.ok((await secondary.state()).strokes.length > 0);
  trace.push({ case: 'clear-confirmation', cancelPreserved: true, clearedTestBoardOnly: true });

  const priorBackup = await primary.js(idbSnapshot('backup'));
  assert.equal(priorBackup.version, 1);
  await primary.js(idbSnapshot('primary', 'result.version = 999; store.put(result, "primary");'));
  await primary.openBoard(origin, true);
  await primary.wait(primary.status() + '.includes("Cần phục hồi")');
  assert.equal((await primary.js(idbSnapshot())).version, 999);
  await snap(primary.cdp, 'recovery-read-only.png', evidence);
  trace.push({ case: 'unsupported-storage-with-backup', readOnly: true, originalPreserved: true });

  await primary.js(idbSnapshot('primary', 'result.version = 1; result.boards[0].board.strokes[0].points = null; store.put(result, "primary");'));
  await primary.openBoard(origin, true);
  await primary.wait(primary.status() + '.includes("Cần phục hồi")');
  const fallback = await primary.state();
  assert.ok(fallback.strokes.every((stroke) => Array.isArray(stroke.points)));
  assert.equal(await primary.js('(async () => {const db=await new Promise((resolve) => {' +
    'const request=indexedDB.open("seed-wonder-board"); request.onsuccess=()=>resolve(request.result);});' +
    'return new Promise((resolve) => {const request=db.transaction("snapshots").objectStore("snapshots").get("primary");' +
    'request.onsuccess=()=>{db.close();resolve(request.result.boards[0].board.strokes[0].points === null);};});})()'), true);
  trace.push({ case: 'corrupt-primary-valid-backup', backupDisplayed: true, originalPreserved: true });

  assert.equal(providerPosts, 0);
  fs.writeFileSync(path.join(evidence, 'reliability-trace.json'), JSON.stringify({ trace, providerPosts }, null, 2) + '\n');
  console.log('WONDER_RELIABILITY_BROWSER_PASSED', evidence);
} finally {
  for (const client of clients) client.close();
  chrome.kill();
}
