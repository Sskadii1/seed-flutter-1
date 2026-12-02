import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHROME_PATH, CdpClient, dragMouseStroke, evalJs, snap } from './verify-wonder-board-english.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = process.env.SEED_TEST_WEB_DIST ?? path.join(root, 'apps', 'mobile', 'dist-web');
const evidence = process.env.SEED_TEST_EVIDENCE_DIR ?? fs.mkdtempSync(path.join(os.tmpdir(), 'seed-wonder-multilingual-'));
const before = process.env.SEED_TEST_BEFORE === '1';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const fixtureSentence = 'I am agree and go to home.';
const apiRequests = [];
let mockTutor;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname.startsWith('/api/')) {
    res.setHeader('Content-Type', 'application/json');
    if (url.pathname.endsWith('/health')) return res.end(JSON.stringify({
      ok: true, tutorReady: true, visionReady: false,
      providers: { deepseek: true }, tutorModels: { deepseek: 'fixture-model' },
    }));
    apiRequests.push(url.pathname);
    if (mockTutor && url.pathname.endsWith('/tutor')) return mockTutor(req, res);
    res.writeHead(503);
    return res.end(JSON.stringify({ error: 'FIXTURE_PROVIDER_UNAVAILABLE' }));
  }
  const file = path.resolve(dist, '.' + url.pathname);
  if (file !== dist && !file.startsWith(dist + path.sep)) return res.writeHead(404).end();
  const served = fs.existsSync(file) && fs.statSync(file).isFile() ? file : path.join(dist, 'index.html');
  const mime = { '.js': 'application/javascript', '.html': 'text/html', '.css': 'text/css', '.wav': 'audio/wav' };
  res.setHeader('Content-Type', mime[path.extname(served)] ?? 'application/octet-stream');
  fs.createReadStream(served).pipe(res);
});

fs.mkdirSync(evidence, { recursive: true });
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'seed-wonder-multilingual-chrome-'));
const chrome = spawn(CHROME_PATH, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0',
  `--user-data-dir=${profile}`, '--window-size=1470,930', origin,
], { stdio: ['ignore', 'ignore', 'pipe'] });
let cdp;
try {
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Chrome did not start.')), 10000);
    chrome.stderr.on('data', (chunk) => {
      const match = String(chunk).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
      if (match) { clearTimeout(timeout); resolve(match[1]); }
    });
  });
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  cdp = new CdpClient(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1470, height: 910, deviceScaleFactor: 1, mobile: false });
  const js = (source) => evalJs(cdp, source);
  const press = (label) => js(`(() => {
    const node = [...document.querySelectorAll('div,span')].find((el) => el.children.length === 0 &&
      el.getClientRects().length && el.textContent.trim() === ${JSON.stringify(label)});
    if (!node) throw new Error('Missing control: ' + ${JSON.stringify(label)});
    (node.closest('[tabindex], [role="button"], button') || node.parentElement).click();
  })()`);
  const waitFor = async (probe, message) => {
    for (let i = 0; i < 60; i++) {
      const result = await js(probe).catch(() => null);
      if (result) return result;
      await sleep(120);
    }
    assert.fail(message);
  };
  const state = () => js('window.__WONDER_BOARD_TEST__.getState()');
  await waitFor("document.body?.textContent.includes('Wonder Board')", 'Learn loaded');
  await press('Wonder Board');
  await waitFor('Boolean(window.__WONDER_BOARD_TEST__)', 'Board loaded');
  await js(`(() => { const w = window.__WONDER_BOARD_TEST__; w.setTargetLanguage('ko'); w.setAnimationSpeed('instant'); })()`);
  const canvas = await js(`document.querySelector('[data-testid="wonder-canvas"]').getBoundingClientRect().toJSON()`);
  const draw = (points) => dragMouseStroke(cdp, points.map(([x,y]) => ({ x: canvas.left + x, y: canvas.top + y })));
  await draw(Array.from({ length: 20 }, (_, i) => {
    const angle = i / 19 * Math.PI * 2;
    return [190 + Math.cos(angle) * 33, 155 + Math.sin(angle) * 51];
  }));
  await draw([[262, 93], [262, 143], [262, 215]]);
  await draw([[262, 154], [301, 154]]);
  const first = await waitFor(`window.__WONDER_BOARD_TEST__.getState().board.annotations.find(a => a.status === 'active' && a.target_text === '아')`,
    'Actual pointer ink produced the 아 annotation');
  await press('Gõ chữ');
  const commitText = (value) => js(`(() => {
    const input = document.querySelector('[placeholder^="Gõ chữ"]');
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  const findRegion = (text) =>
    waitFor(`window.__WONDER_BOARD_TEST__.getState().board.regions.find(r => r.recognizedText === ${JSON.stringify(text)})`, 'Expected region ' + text);
  const changeMode = async (mode) => {
    await press('Cài đặt');
    await js(`document.querySelector('[data-testid="wonder-recognition-${mode}"]').click()`);
    await press('Cài đặt');
  };
  const selectRegion = async (item) => {
    await press('Chọn');
    await sleep(80);
    const { minX, minY, maxY } = item.bbox;
    const x = minX + Math.min(180, item.bbox.width + 5);
    await draw([[minX - 8, minY - 10], [x, minY - 10], [x, maxY + 7], [minX - 8, maxY + 7], [minX - 8, minY - 10]]);
    await waitFor("document.body.innerText.includes('Sửa chữ')", 'Whole typed object selected by lasso');
  };
  await commitText(fixtureSentence);
  await press('Đưa lên bảng');
  await waitFor(`window.__WONDER_BOARD_TEST__.getState().board.regions.some(r => r.recognizedText === ${JSON.stringify(fixtureSentence)})`,
    'Committed text reached perception');
  await sleep(900);
  const typed = await state();
  const region = typed.board.regions.find((r) => r.recognizedText === fixtureSentence);
  const annotations = typed.board.annotations.filter((a) => a.status === 'active');
  assert.equal(region.language, 'en');
  assert.equal(region.provenance, 'typed_vector');
  assert.ok(annotations.some((a) => a.annotation_id === first.annotation_id));
  if (before) {
    assert.equal(annotations.filter((a) => a.severity === 'error').length, 0);
    await snap(cdp, 'before-typed-korean.png', evidence);
    console.log('PHASE41_BEFORE_TYPED', JSON.stringify({
      modality: region.provenance, language: region.language, recognition: region.recognitionStatus,
      completeness: region.completeness, teacher: typed.board.teacherState, pending: typed.board.deferredActions?.length,
      existingKoreanAnnotation: first.annotation_id, errors: [], requests: apiRequests,
    }));
    await press('Chấm ngay');
    await sleep(900);
    assert.equal((await state()).board.annotations.filter((a) => a.severity === 'error').length, 0);
  } else {
    const errors = annotations.filter((a) => a.severity === 'error');
    assert.deepEqual(errors.map((a) => [a.target_text, a.suggested_correction]).sort(), [
      ['am agree', 'agree'], ['go to home', 'go home'],
    ]);
    assert.ok(errors.every((a) => a.target_span && region.recognizedText.slice(a.target_span.start, a.target_span.end) === a.target_text));
    assert.ok(errors.every((a) => a.source_stroke_ids.every((id) => region.strokeIds.includes(id))));
    await snap(cdp, 'after-typed-korean-target.png', evidence);

    await changeMode('ko');
    await waitFor("document.body.innerText.includes('ngoài phạm vi')", 'Strict mode announces excluded regions');
    const strict = await js('window.__WONDER_BOARD_TEST__.getRuntimeTrace()');
    assert.ok(strict.some((entry) => entry.language === 'en' && entry.reason === 'OUTSIDE_RECOGNITION_SCOPE'));
    await snap(cdp, 'after-strict-korean.png', evidence);
    await changeMode('auto');
    await press('Chấm ngay');
    await waitFor(`window.__WONDER_BOARD_TEST__.getRuntimeTrace().some(r => r.mode === 'auto' && r.language === 'en' && r.state === 'ANNOTATED')`,
      'Manual review leaves English in the analysis scope');

    await selectRegion(region);
    await press('Phóng chữ');
    const resized = await waitFor(`window.__WONDER_BOARD_TEST__.getState().board.regions.find(r =>
      r.regionId === ${JSON.stringify(region.regionId)} && r.bbox.width > ${region.bbox.width + 10})`, 'Typed resize updates bounds');
    assert.equal(resized.contentRevision, region.contentRevision);
    await press('Sửa chữ');
    assert.equal(await js(`document.querySelector('[placeholder^="Gõ chữ"]').value`), fixtureSentence);
    await commitText('I agree and go home.');
    await press('Lưu chữ');
    const edited = await findRegion('I agree and go home.');
    assert.equal(edited.textObjectId, region.textObjectId);
    assert.notEqual(edited.contentRevision, region.contentRevision);
    assert.equal((await state()).board.annotations.filter((a) => a.status === 'active' && a.severity === 'error').length, 0);
    await selectRegion(edited);
    await press('Xóa chữ');
    await waitFor(`!window.__WONDER_BOARD_TEST__.getState().board.regions.some(r => r.textObjectId === ${JSON.stringify(edited.textObjectId)})`,
      'Delete retracts the typed region');
    await press('Hoàn tác');
    await findRegion('I agree and go home.');
    await press('Làm lại');
    await waitFor(`!window.__WONDER_BOARD_TEST__.getState().board.regions.some(r => r.textObjectId === ${JSON.stringify(edited.textObjectId)})`,
      'Redo restores typed deletion');
    const stillKorean = (await state()).board.annotations.find((a) => a.status === 'active' && a.target_text === '아');
    assert.equal(stillKorean.annotation_id, first.annotation_id);
    assert.equal(stillKorean.created_at, first.created_at);

    await js(`window.__WONDER_BOARD_TEST__.insertSample(${JSON.stringify(fixtureSentence)}, 'tutor', 70, 340)`);
    const trusted = await findRegion(fixtureSentence);
    assert.equal(trusted.provenance, 'fixture_sample');
    assert.deepEqual((await state()).board.annotations.filter((a) => a.status === 'active' && a.severity === 'error')
      .map((a) => a.target_text).sort(), ['am agree', 'go to home']);
    await snap(cdp, 'after-handwriting-shaped-fixture.png', evidence);
    assert.deepEqual(apiRequests, [], 'Local-only typed, mixed, settings, manual action and retry did not call a provider');

    const pending = [];
    mockTutor = async (req, res) => {
      let bytes = '';
      for await (const chunk of req) bytes += chunk;
      const body = JSON.parse(bytes);
      pending.push({ body, res });
    };
    const waitRequest = async (index) => {
      for (let i = 0; i < 50; i++) {
        if (pending[index]) return pending[index];
        await sleep(110);
      }
      assert.fail('Expected isolated tutor request ' + index);
    };
    const action = (body, target, suggestedCorrection = '') => ({
      regionId: body.regions[0].regionId, sourceRevision: body.revision, targetText: target,
      type: 'WRITE_EXPLANATION', explanation: 'Phản hồi từ fixture', suggestedCorrection, hint: '', semanticTarget: 'phrase',
    });
    const sendReply = ({ res }, actions) => res.end(JSON.stringify({ actions, providerId: 'fixture-tutor' }));
    await js(`window.__WONDER_BOARD_TEST__.clearBoard(); window.__WONDER_BOARD_TEST__.setGatewayConfig(${JSON.stringify(origin)});`);
    await sleep(230);
    const initialQuestion = 'How do you say "open the door" in Korean?';
    const editedQuestion = 'How do you say "close the window" in Korean?';
    await commitText(initialQuestion);
    await press('Đưa lên bảng');
    const firstRequest = await waitRequest(0);
    assert.equal(firstRequest.body.intent, 'translate');
    assert.equal(firstRequest.body.regions.length, 1);
    assert.equal(firstRequest.body.envelope.regionId, firstRequest.body.regions[0].regionId);
    const pendingRegion = await findRegion(initialQuestion);
    await selectRegion(pendingRegion);
    await press('Sửa chữ');
    await commitText(editedQuestion);
    await press('Lưu chữ');
    const secondRequest = await waitRequest(1);
    assert.notEqual(firstRequest.body.envelope.requestId, secondRequest.body.envelope.requestId);
    assert.notEqual(firstRequest.body.envelope.contentRevision, secondRequest.body.envelope.contentRevision);
    sendReply(firstRequest, [action(firstRequest.body, 'open the door')]);
    sendReply(secondRequest, [action(secondRequest.body, 'close the window', '창문을 닫아요.')]);
    await waitFor(`window.__WONDER_BOARD_TEST__.getState().board.annotations.some(a =>
      a.status === 'active' && a.target_text === 'close the window' && a.severity === 'info')`,
      'Current localized provider hint appeared');
    assert.ok(!(await state()).board.annotations.some((a) => a.status === 'active' && a.target_text === 'open the door'));

    await commitText('How do you say "read the book" in Korean?');
    await press('Đưa lên bảng');
    const modeRequest = await waitRequest(2);
    await changeMode('ko');
    sendReply(modeRequest, [action(modeRequest.body, 'read the book')]);
    await waitFor("document.body.innerText.includes('ngoài phạm vi')", 'Mode change reached strict state');
    assert.ok(!(await state()).board.annotations.some((a) => a.status === 'active' && a.target_text === 'read the book'));
    await changeMode('auto');
    const retry = await waitRequest(3);
    assert.notEqual(retry.body.envelope.requestId, modeRequest.body.envelope.requestId);
    retry.res.writeHead(503).end(JSON.stringify({ error: 'SIMULATED_FAILURE' }));
    await waitFor("window.__WONDER_BOARD_TEST__.getRuntimeTrace().some(r => r.state === 'FAILED' && r.reason === 'TUTOR_UNAVAILABLE')",
      'Provider failure is visible and terminal for this revision');
    assert.ok(!(await state()).board.annotations.some((a) => a.status === 'active' && a.target_text === 'read the book'));
    const traceText = JSON.stringify(await js('window.__WONDER_BOARD_TEST__.getRuntimeTrace()'));
    assert.ok(!traceText.includes(editedQuestion) && !traceText.includes('read the book'));
    console.log('PHASE41_BROWSER_PASSED typed, checked offsets, two errors, strict mode, resize, edit, delete, undo/redo, handwriting-shaped fixture, stale provider, provider failure');
  }
  if (before) assert.deepEqual(apiRequests, [], 'Local-only did not call any provider route');
} finally {
  cdp?.close();
  chrome.kill();
  server.closeAllConnections();
  server.close();
}
