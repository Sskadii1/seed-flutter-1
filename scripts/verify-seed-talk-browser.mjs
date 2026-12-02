import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGatewayServer } from '../services/ai-gateway/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = process.env.SEED_TEST_WEB_DIST || path.join(ROOT, 'apps', 'mobile', 'dist-web');
const EVIDENCE_DIR = process.env.SEED_TEST_EVIDENCE_DIR || path.join(ROOT, 'docs', 'visual-evidence-talk');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      let filePath = path.join(DIST_DIR, reqPath === '/' ? 'index.html' : reqPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath);
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.ws.close();
  }
}

async function evalJs(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (res.exceptionDetails) {
    throw new Error(`JS error: ${JSON.stringify(res.exceptionDetails)}`);
  }
  return res.result?.value;
}

async function snap(cdp, filename) {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const target = path.join(EVIDENCE_DIR, filename);
  fs.writeFileSync(target, Buffer.from(data, 'base64'));
  return target;
}

async function verifyTopicPedagogy(cdp) {
  const helpers = `
    const key = 'seed_korean_learning_state_v1';
    const pause = () => new Promise((resolve) => setTimeout(resolve, 180));
    const press = async (label) => {
      const leaf = [...document.querySelectorAll('div,span')].find((el) =>
        !el.children.length && el.textContent.trim() === label);
      if (!leaf) throw new Error('Missing control: ' + label);
      (leaf.closest('[tabindex="0"], [role="button"], button') || leaf.parentElement).click();
      await pause();
    };
    const type = async (value) => {
      const input = document.querySelector('input[aria-label="Nhập trợ từ"]');
      if (!input) throw new Error('Missing topic particle input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await pause();
    };
    const openTopic = async () => {
      await press('Chào hỏi & Tôi là...');
      await press('Bắt đầu luyện tập');
      await press('Giáo viên (Hán-Việt: Tiên sinh)');
      await press('Kiểm tra');
      await press('Tiếp tục');
    };`;
  const scaffold = await evalJs(cdp, `(async () => {
    ${helpers}
    await press('Lộ trình');
    await openTopic();
    const noAnswerOptions = ![...document.querySelectorAll('[role="button"]')].some((el) =>
      el.textContent.trim() === '는' || el.textContent.trim() === '은');
    await type('은'); await press('Kiểm tra');
    await press('Gợi ý');
    const escalatingHint = document.body.textContent.includes('Chữ này có phụ âm cuối');
    await type('는'); await press('Kiểm tra');
    await press('Thử lại không gợi ý');
    const cleanRetry = document.body.textContent.includes('선생님___ 일찍 와요.') &&
      !document.body.textContent.includes('Đọc lại chữ 저');
    await type('은'); await press('Kiểm tra');
    return { noAnswerOptions, escalatingHint, cleanRetry };
  })()`);
  assert.deepEqual(scaffold, { noAnswerOptions: true, escalatingHint: true, cleanRetry: true });
  await snap(cdp, 'phase2-topic-unaided-retry.png');
  const transfer = await evalJs(cdp, `(async () => {
    ${helpers}
    await press('Tiếp tục');
    const cardKey = 'g-topic-eun-neun::grammar-recognition';
    const repaired = JSON.parse(localStorage.getItem(key));
    await press('Đóng');
    await openTopic();
    await type('는'); await press('Kiểm tra'); await press('Thử ngữ cảnh mới');
    const heldOut = document.body.textContent.includes('오늘___ 수업이 있어요.') &&
      ![...document.querySelectorAll('div,span')].some((el) => !el.children.length && ['Gợi ý', 'Xem đáp án'].includes(el.textContent.trim()));
    await type('은'); await press('Kiểm tra'); await press('Tiếp tục');
    const saved = JSON.parse(localStorage.getItem(key));
    const firstReceipts = Object.values(repaired.learningReceipts);
    const transferReceipt = Object.values(saved.learningReceipts).find((r) => r.outcome === 'TRANSFER_SUCCESS');
    const log = JSON.parse(sessionStorage.getItem('seed_pedagogy_session_v1'));
    await press('Đóng');
    return {
      heldOut, firstReviewCount: repaired.cards[cardKey].reps,
      repairedWithoutProjection: firstReceipts.some((r) => r.outcome === 'GUIDED_REPAIR' && !r.projections.fsrs && !r.projections.bkt),
      transferWithoutReschedule: transferReceipt?.projections.bkt && !transferReceipt.projections.fsrs && saved.cards[cardKey].reps === 2,
      deliveryMetadata: [1, 3].every((level) => log.some((row) => row.assistance === level && row.status === 'presented')),
    };
  })()`);
  assert.deepEqual(transfer, { heldOut: true, firstReviewCount: 1, repairedWithoutProjection: true,
    transferWithoutReschedule: true, deliveryMetadata: true });

  const validSnapshot = await evalJs(cdp, `localStorage.getItem('seed_korean_learning_state_v1')`);
  await evalJs(cdp, `(() => {
    const now = Date.now();
    const id = 'g-topic-eun-neun';
    const legacy = { totalXp: 7, cards: { [id]: { itemId: id, itemType: 'grammar', unitId: 'unit-1', label: 'Chủ đề',
      meaningVi: 'Chủ đề', stage: 2, stability: 4, difficulty: 5, reps: 1, lapses: 0, lastReviewAt: now - 864000000, dueAt: now - 86400000 } } };
    localStorage.setItem('seed_korean_learning_state_v1', JSON.stringify(legacy)); return true;
  })()`);
  await cdp.send('Page.reload');
  await new Promise((resolve) => setTimeout(resolve, 1300));
  const review = await evalJs(cdp, `(async () => {
    ${helpers}
    await press('Ôn tập'); await press('Ôn 1 mục');
    await type('는'); await press('Kiểm tra'); await press('Tiếp tục');
    const saved = JSON.parse(localStorage.getItem(key));
    return { key: Object.keys(saved.cards).join(''), reps: saved.cards['g-topic-eun-neun'].reps,
      receipts: Object.values(saved.learningReceipts).filter((r) => r.projections.fsrs).length,
      provenance: saved.historicalIntegrity };
  })()`);
  assert.deepEqual(review, { key: 'g-topic-eun-neun', reps: 2, receipts: 1, provenance: 'legacy-provenance-incomplete' });
  await evalJs(cdp, `localStorage.setItem('seed_korean_learning_state_v1', ${JSON.stringify(validSnapshot)}); true`);
  console.log('PHASE2_BROWSER_PEDAGOGY_PASSED', JSON.stringify({ scaffold, transfer, review }));
}

async function verifyCurriculumPilot(cdp, webPort) {
  const initial = await evalJs(cdp, `localStorage.getItem('seed_korean_learning_state_v1')`);
  assert.equal(await evalJs(cdp, `document.body.textContent.includes('Thử chương trình')`), false);
  await evalJs(cdp, `(() => {
    const key = 'seed_korean_learning_state_v1';
    const fixture = JSON.parse(localStorage.getItem(key));
    fixture.completedLessonIds = [...new Set([...fixture.completedLessonIds, 'u1-l1'])];
    localStorage.setItem(key, JSON.stringify(fixture)); return true;
  })()`);
  const seededBaseline = await evalJs(cdp, `localStorage.getItem('seed_korean_learning_state_v1')`);
  const origin = `http://127.0.0.1:${webPort}`;
  const { identifier } = await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.seedPilotRequests = [];
      const request = window.fetch;
      window.fetch = function(input, options) {
        const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href);
        window.seedPilotRequests.push(url.pathname);
        if (!['127.0.0.1', 'localhost'].includes(url.hostname)) return Promise.reject(new Error('Offline fixture'));
        return request.call(this, input, options);
      };`,
  });
  const navigate = async (suffix = '') => {
    await cdp.send('Page.navigate', { url: origin + '/' + suffix });
    for (let i = 0; i < 35; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 160));
      if (await evalJs(cdp, `document.body?.textContent.includes('Tiếng Hàn Sơ Cấp 1')`)) return;
    }
    throw new Error('Learn map did not render');
  };
  await navigate('?curriculumPilot=1');
  const helpers = `
    const key = 'seed_korean_curriculum_pilot_v1';
    const read = () => JSON.parse(localStorage.getItem(key) ?? localStorage.getItem('seed_korean_learning_state_v1'));
    const pause = () => new Promise((resolve) => setTimeout(resolve, 200));
    const leaf = (label) => [...document.querySelectorAll('div,span')].find((el) =>
      !el.children.length && el.textContent.trim() === label);
    const button = (label) => leaf(label)?.closest('[tabindex], [role="button"], [aria-disabled], button') || leaf(label)?.parentElement;
    const press = async (label) => {
      const control = button(label);
      if (!control) throw new Error('Missing pilot control: ' + label);
      control.click(); await pause();
    };
    const type = async (value) => {
      const input = [...document.querySelectorAll('input')].find((el) => el.offsetWidth > 0);
      if (!input) throw new Error('Missing pilot form input for fixture ' + value + '. ' + document.body.textContent.slice(-430));
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await pause();
    };
    const submit = async (value) => { await type(value); await press('Kiểm tra'); };
    const intro = async () => { if (leaf('Thử tự nhớ')) await press('Thử tự nhớ'); };
    const has = (value) => document.body.textContent.includes(value);
  `;
  const practice = await evalJs(cdp, `(async () => {
    ${helpers}
    const gated = !read().completedLessonIds.includes('pilot-u1-copula') && has('Học trước Luyện 이에요/예요');
    await press('Luyện 이에요/예요');
    const introduced = Boolean(leaf('Thử tự nhớ'));
    await intro();
    const firstAttemptLocked = button('Gợi ý')?.getAttribute('aria-disabled') === 'true';
    await submit('이에요');
    await press('Gợi ý');
    const componentCue = has('âm tiết cuối 사');
    await submit('예요');
    await press('Thử lại không gợi ý');
    const newRetry = has('선생님___') && !leaf('Gợi ý');
    await submit('이에요'); await press('Tiếp tục');
    const copula = read().completedLessonIds.includes('pilot-u1-copula');
    await press('Về lộ trình');
    await press('Luyện 이/가 아니에요'); await intro();
    await submit('가 아니에요'); await press('Thử ngữ cảnh mới');
    const heldOut = has('Bác bỏ lời giới thiệu nhầm') && !leaf('Xem đáp án');
    await submit('대학생이 아니에요.'); await press('Tiếp tục');
    const current = read();
    const receipts = Object.values(current.learningReceipts);
    const repair = receipts.some((item) => item.outcome === 'GUIDED_REPAIR' && !item.projections.bkt &&
      JSON.parse(item.fingerprint).conceptId === 'g-copula-ieyo-yeyo');
    const transfer = receipts.some((item) => item.outcome === 'TRANSFER_SUCCESS' && item.projections.bkt &&
      !item.projections.fsrs && !item.projections.elo && JSON.parse(item.fingerprint).conceptId === 'g-copula-negative');
    await press('Về lộ trình');
    return { gated, introduced, firstAttemptLocked, componentCue, newRetry, copula, heldOut, repair, transfer };
  })()`);
  assert.deepEqual(practice, { gated: true, introduced: true, firstAttemptLocked: true, componentCue: true, newRetry: true,
    copula: true, heldOut: true, repair: true, transfer: true });
  const classroom = await evalJs(cdp, `(async () => {
    ${helpers}
    await press('Đồ vật trong lớp');
    const vocab = ['책', '책상', '의자', '가방', '연필', '시계'].every((word) => leaf(word));
    await press('Bắt đầu luyện tập'); await intro(); await submit('이거');
    await press('Thử ngữ cảnh mới'); await submit('저거'); await press('Tiếp tục');
    const card = read().cards['g-pointing-object::contextual-interpretation']?.reps === 1;
    const receipts = JSON.stringify(read().learningReceipts);
    await press('Viết với 이거/그거/저거');
    const board = has('Chỉ đồ vật theo khoảng cách') && has('Kết thúc bài luyện cục bộ');
    await press('Lộ trình'); await press('Đồ vật trong lớp'); await press('Bắt đầu luyện tập'); await intro();
    await submit('이거'); await press('Tiếp tục');
    const beforeTalk = JSON.stringify(read().learningReceipts);
    await press('Nói với 이거/그거/저거');
    const talk = Boolean(document.querySelector('#seed-talk-start-call')) && has('Chỉ đồ vật theo khoảng cách');
    const noCredit = beforeTalk === JSON.stringify(read().learningReceipts) && receipts !== beforeTalk;
    const noProvider = !window.seedPilotRequests.some((url) => url.includes('/api/') &&
      /vision|tutor|token|delegate|pronunciation/i.test(url));
    return { vocab, card, board, talk, noCredit, noProvider };
  })()`);
  assert.deepEqual(classroom, { vocab: true, card: true, board: true, talk: true, noCredit: true, noProvider: true });
  const checkpoint = await evalJs(cdp, `(async () => {
    ${helpers}
    await press('Lộ trình');
    const cards = JSON.stringify(read().cards); const profile = JSON.stringify(read().aiProfile);
    await press('Checkpoint Unit 1–2');
    await press('가방'); await press('Kiểm tra'); await press('Tiếp tục');
    await submit('의자'); await press('Tiếp tục');
    await submit('예요'); await press('Tiếp tục');
    await submit('이것'); await press('Tiếp tục');
    const result = has('4/4') && has('Hoàn thành 4 hoạt động');
    const unchanged = cards === JSON.stringify(read().cards) && profile === JSON.stringify(read().aiProfile);
    await press('Về lộ trình');
    return { result, unchanged, exposed: has('Bạn đã mở lượt kiểm này.') };
  })()`);
  assert.deepEqual(checkpoint, { result: true, unchanged: true, exposed: true });
  await navigate('?curriculumPilot=1');
  assert.equal(await evalJs(cdp, `document.body.textContent.includes('Bạn đã mở lượt kiểm này.')`), true);
  await evalJs(cdp, `(async () => {
    const section = [...document.querySelectorAll('div,span')].find((el) =>
      !el.children.length && el.textContent.trim() === 'Thử chương trình');
    section?.scrollIntoView({ block: 'start' });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return true;
  })()`);
  await snap(cdp, 'phase25-curriculum-pilot.png');
  await evalJs(cdp, `(() => {
    const key = 'seed_korean_curriculum_pilot_v1';
    const fixture = JSON.parse(localStorage.getItem(key));
    for (const [id, card] of Object.entries(fixture.cards)) {
      card.dueAt = id === 'g-pointing-object::contextual-interpretation' ? Date.now() - 1000 : Date.now() + 864000000;
    }
    localStorage.setItem(key, JSON.stringify(fixture)); return true;
  })()`);
  await navigate('?curriculumPilot=1');
  const review = await evalJs(cdp, `(async () => {
    ${helpers}
    const id = 'g-pointing-object::contextual-interpretation';
    const before = read().cards[id]?.reps;
    await press('Ôn tập'); await press('Ôn 1 mục');
    await submit('이거'); await press('Tiếp tục');
    const state = read();
    return state.cards[id]?.reps === before + 1 && Object.values(state.learningReceipts).some((receipt) => {
      const entry = JSON.parse(receipt.fingerprint);
      return receipt.projections.fsrs && entry.source === 'review' && entry.itemId === id;
    });
  })()`);
  assert.equal(review, true);
  assert.equal(await evalJs(cdp, `localStorage.getItem('seed_korean_learning_state_v1')`), seededBaseline);
  await evalJs(cdp, `localStorage.setItem('seed_korean_learning_state_v1', ${JSON.stringify(initial)}); true`);
  await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  await navigate();
  console.log('PHASE25_CURRICULUM_BROWSER_PASSED', JSON.stringify({ practice, classroom, checkpoint, review }));
}

async function verifyResearchPilot(cdp, webPort) {
  const baseline = await evalJs(cdp, `localStorage.getItem('seed_korean_learning_state_v1')`);
  const origin = `http://127.0.0.1:${webPort}/`;
  await cdp.send('Page.navigate', { url: origin + '?researchPilot=1' });
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const result = await evalJs(cdp, `(async () => {
    const key = 'seed_research_feasibility_v1';
    const pause = () => new Promise((resolve) => setTimeout(resolve, 200));
    const press = async (label) => {
      const leaf = [...document.querySelectorAll('div,span')].find((el) =>
        !el.children.length && el.textContent.trim() === label);
      if (!leaf) throw new Error('Research fixture missing ' + label);
      (leaf.closest('[tabindex], [role="button"], button') || leaf.parentElement).click();
      await pause();
    };
    const submit = async (answer) => {
      const input = document.querySelector('input[aria-label="Câu trả lời"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, answer);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await pause();
      await press('Nộp một lần');
    };
    const emptyBeforeConsent = localStorage.getItem(key) === null;
    await press('Đồng ý lưu kết quả cục bộ');
    await submit('는');
    await press('Đã học xong');
    await submit('은');
    const first = JSON.parse(localStorage.getItem(key));
    const delayed = document.body.textContent.includes('Mở sau 7 ngày') && !document.querySelector('input');
    const originalNow = Date.now;
    const advance = async (days) => {
      Date.now = () => first.interventionAt + days * 86400000 + 2000;
      await press('Rút lui và xóa hồ sơ');
      await press('Hủy yêu cầu xóa');
    };
    await advance(7);
    await submit('는');
    const delayedTransfer = document.body.textContent.includes('Mở sau 28 ngày') && !document.querySelector('input');
    await advance(28);
    await submit('은');
    Date.now = originalNow;
    let exported;
    URL.createObjectURL = (blob) => {
      exported = blob.text().then(JSON.parse);
      return 'blob:fixture';
    };
    HTMLAnchorElement.prototype.click = () => undefined;
    await press('Xuất kết quả đã bỏ thông tin nhận dạng trực tiếp');
    const data = await exported;
    const structuredOnly = data.participant === first.participant && !('interventionAt' in data) &&
      data.results.length === 4 && data.results.every((entry) => entry.correct && !('answer' in entry)) &&
      data.results[2].daysSinceIntervention === 7 && data.results[3].daysSinceIntervention === 28;
    await press('Rút lui và xóa hồ sơ');
    const confirmation = localStorage.getItem(key) !== null;
    await press('Xác nhận xóa hồ sơ cục bộ');
    return { emptyBeforeConsent, delayed, delayedTransfer, structuredOnly, confirmation, withdrawn: localStorage.getItem(key) === null };
  })()`);
  assert.deepEqual(result, { emptyBeforeConsent: true, delayed: true, delayedTransfer: true,
    structuredOnly: true, confirmation: true, withdrawn: true });
  assert.equal(await evalJs(cdp, `localStorage.getItem('seed_korean_learning_state_v1')`), baseline);
  await cdp.send('Page.navigate', { url: origin });
  await new Promise((resolve) => setTimeout(resolve, 1000));
  console.log('PHASE3_RESEARCH_BROWSER_PASSED', JSON.stringify(result));
}

async function verifyBeginnerJourney(cdp, webPort) {
  const profile = 'seed_korean_curriculum_pilot_v1';
  const ordinary = 'seed_korean_learning_state_v1';
  const origin = `http://127.0.0.1:${webPort}/`;
  const snapshot = await evalJs(cdp, `[${JSON.stringify(profile)}, ${JSON.stringify(ordinary)}].map((key) => localStorage.getItem(key))`);
  const navigate = async (query = '') => {
    await cdp.send('Page.navigate', { url: origin + query });
    await new Promise((resolve) => setTimeout(resolve, 1100));
  };
  const helpers = `
    const read = () => JSON.parse(localStorage.getItem(${JSON.stringify(profile)}));
    const pause = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms));
    const control = (label) => {
      const scope = document.querySelector('[role="dialog"]') ?? document;
      const leaf = [...scope.querySelectorAll('div,span')].findLast((el) =>
        !el.children.length && el.getClientRects().length && el.textContent.trim() === label);
      if (!leaf) throw new Error('Missing beginner control ' + label + '\\n' + document.body.innerText.slice(-1050));
      return leaf.closest('[role="button"],[role="checkbox"],[tabindex],[aria-disabled],button') || leaf.parentElement;
    };
    const press = async (label) => { control(label).click(); await pause(); };
    const type = async (label, value) => {
      const input = [...document.querySelectorAll('input, textarea')].find((el) => el.getAttribute('aria-label') === label);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true })); await pause();
    };
    const has = (value) => document.body.innerText.includes(value);
  `;
  const run = (body) => evalJs(cdp, `(async () => { ${helpers} ${body} })()`);
  assert.equal(await run(`return !has('Mở Sound Lab') && !has('Nhiệm vụ giao tiếp');`), true);
  await evalJs(cdp, `
    localStorage.removeItem(${JSON.stringify(profile)});
    localStorage.removeItem(${JSON.stringify(ordinary)});
    true
  `);
  await navigate('?curriculumPilot=1');
  const firstSession = await run(`
    const noBeforeOnboarding = (read()?.totalXp ?? 0) === 0;
    await press('Mới bắt đầu');
    const selfReportIsPreference = !Object.keys(read()?.learningReceipts ?? {}).length;
    await press('Bắt đầu học');
    const instruction = has('Âm tiết Hangul luôn cần phụ âm đầu + nguyên âm');
    await press('Nghe 어');
    await press('Bắt đầu luyện tập');
    const waitForAudio = control('어').getAttribute('aria-disabled') === 'true' &&
      control('Kiểm tra').getAttribute('aria-disabled') === 'true';
    await press('Nghe câu hỏi');
    await pause(600);
    const audioPlayed = has('Đã nghe âm mẫu tổng hợp.');
    await press('어'); await press('Kiểm tra'); await press('Tiếp tục');
    await press('Nghe câu hỏi'); await pause(600);
    await press('으'); await press('Kiểm tra'); await press('Tiếp tục');
    await press('ㄴ'); await press('ㅗ'); await press('Kiểm tra');
    const prompted = has('Gợi ý tự sửa');
    await press('Xóa'); await press('ㅇ'); await press('ㅗ'); await press('Kiểm tra');
    await press('Tiếp tục');
    if (!has('Thử viết Hangul trên Board')) {
      await press('ㅇ'); await press('ㅗ'); await press('Kiểm tra'); await press('Tiếp tục');
    }
    const learned = read();
    const stored = Object.values(learned.learningReceipts);
    const listening = stored.some((receipt) => {
      const observation = JSON.parse(receipt.fingerprint);
      return observation.skill === 'listening-discrimination' && observation.conceptId === 'p-vowel-eo-o' &&
        receipt.outcome === 'INDEPENDENT_SUCCESS' && receipt.projections.fsrs;
    });
    const guided = stored.some((receipt) => receipt.outcome === 'GUIDED_REPAIR' &&
      !receipt.projections.bkt && !receipt.projections.elo && !receipt.projections.fsrs);
    const noSpeaking = Object.keys(learned.aiProfile.evidenceSkills).every((key) => !key.includes('spoken-production'));
    await press('Thử viết Hangul trên Board');
    const board = has('Thử viết một khối Hangul');
    const handoffUnchanged = JSON.stringify(read().learningReceipts) === JSON.stringify(learned.learningReceipts);
    return { noBeforeOnboarding, selfReportIsPreference, instruction, waitForAudio, audioPlayed, prompted, listening, guided, noSpeaking, board, handoffUnchanged };
  `);
  assert.deepEqual(firstSession, {
    noBeforeOnboarding: true, selfReportIsPreference: true, instruction: true, waitForAudio: true, audioPlayed: true, prompted: true,
    listening: true, guided: true, noSpeaking: true, board: true, handoffUnchanged: true,
  });
  const canvas = await evalJs(cdp, `document.querySelector('[data-testid="wonder-canvas"]').getBoundingClientRect().toJSON()`);
  const drag = async (points) => {
    for (const [index, point] of points.entries()) {
      await cdp.send('Input.dispatchMouseEvent', {
        type: index === 0 ? 'mousePressed' : 'mouseMoved', button: 'left', buttons: 1,
        x: canvas.left + point[0], y: canvas.top + point[1], clickCount: index === 0 ? 1 : 0,
      });
    }
    const [x, y] = points.at(-1);
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', button: 'left', clickCount: 1, x: canvas.left + x, y: canvas.top + y,
    });
  };
  await drag([[340, 220], [359, 246], [381, 224]]);
  await run(`await press('Chọn');`);
  await drag([[315, 185], [425, 185], [425, 280], [315, 280], [315, 185]]);
  const sampleExport = await run(`
    await press('Cài đặt');
    const selected = has('1 nét viết tay được chọn');
    await type('Chữ dự định viết', 'fixture CDP');
    const optIn = control('Tải tệp mẫu nét viết').getAttribute('aria-disabled') === 'true';
    let data;
    const createURL = URL.createObjectURL;
    const click = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = (blob) => { data = blob.text().then(JSON.parse); return 'blob:handwriting-fixture'; };
    HTMLAnchorElement.prototype.click = () => {};
    await press('☐ Tôi đồng ý xuất các nét đã chọn và nhãn tôi nhập vào tệp cục bộ để đánh giá nhận dạng.');
    await press('Tải tệp mẫu nét viết');
    URL.createObjectURL = createURL;
    HTMLAnchorElement.prototype.click = click;
    const exported = await data;
    return {
      selected, optIn, valid: exported?.strokes.length === 1 && exported.strokes[0].points.length > 1 &&
        exported.label.writerIntendedText === 'fixture CDP' && exported.label.status === 'PENDING_INDEPENDENT_REVIEW' &&
        exported.rights.localResearch && !exported.rights.provider && !exported.rights.publication &&
        exported.split === 'development-only' && exported.rights.crop &&
        exported.crop.png.startsWith('data:image/png;base64,') && exported.crop.transform.pixelWidth >= 96,
    };
  `);
  assert.deepEqual(sampleExport, { selected: true, optIn: true, valid: true });
  await run(`
    const fixture = read();
    for (const [key, card] of Object.entries(fixture.cards)) {
      card.dueAt = key === 'p-vowel-eo-o::listening-discrimination' ? Date.now() - 1000 : Date.now() + 864000000;
    }
    fixture.completedLessonIds = [...new Set([...fixture.completedLessonIds, 'u1-l1', 'u1-l2', 'u1-l3',
      'pilot-u1-copula', 'pilot-u2-classroom', 'pilot-u2-object-question', 'pilot-u2-object-determiner'])];
    localStorage.setItem(${JSON.stringify(profile)}, JSON.stringify(fixture));
  `);
  await navigate('?curriculumPilot=1');
  const followup = await run(`
    const key = 'p-vowel-eo-o::listening-discrimination';
    const oldReps = read().cards[key]?.reps;
    await press('Ôn tập'); await press('Ôn 1 mục');
    await press('Nghe câu hỏi'); await pause(600);
    await press('어'); await press('Kiểm tra'); await press('Tiếp tục'); await press('Về lộ trình');
    const exactReview = read().cards[key]?.reps === oldReps + 1;
    await press('Lộ trình');
    const beforeMission = JSON.stringify(read());
    await press('Gặp bạn mới');
    const optionalContext = !has('Khi bạn bắt đầu cuộc gọi, Talk sẽ gửi bối cảnh nhiệm vụ');
    await press('Dùng bối cảnh nhiệm vụ cho cuộc gọi kế tiếp');
    const consent = has('Khi bạn bắt đầu cuộc gọi, Talk sẽ gửi bối cảnh nhiệm vụ');
    await press('Tắt chia sẻ bối cảnh nhiệm vụ');
    await press('☐ Tôi đã chào.');
    await press('☐ Tôi đã hỏi hoặc giới thiệu tên.');
    await press('☐ Tôi đã nói hoặc trả lời về một thông tin cá nhân hư cấu.');
    const finishedMission = has('Đã tự đánh dấu hoàn thành nhiệm vụ.');
    await press('Rời nhiệm vụ');
    await press('Lộ trình');
    const returnedToLearn = has('Mở Sound Lab') && !has('Đã tự đánh dấu hoàn thành nhiệm vụ.');
    await press('Đồ vật thất lạc trong lớp');
    const classroomContext = has('Người đối thoại giữ một quyển sách');
    await press('Rời nhiệm vụ');
    await press('Mở Sound Lab');
    const soundInTalk = has('Nghe phân biệt 어 và 오') && has('Bắt đầu luyện tập');
    await press('Đóng');
    await press('Lộ trình');
    const unchangedLearning = JSON.stringify(read()) === beforeMission;
    return { exactReview, optionalContext, consent, finishedMission, returnedToLearn, classroomContext, soundInTalk, unchangedLearning };
  `);
  assert.deepEqual(followup, { exactReview: true, optionalContext: true, consent: true, finishedMission: true, returnedToLearn: true,
    classroomContext: true, soundInTalk: true, unchangedLearning: true });
  const beforeReview = await evalJs(cdp, `localStorage.getItem(${JSON.stringify(profile)})`);
  await navigate('?reviewerPilot=1');
  const reviewer = await run(`
    await press('Kiểm tra và xem đáp án');
    const transfer = has('Transfer');
    await type('Mã người duyệt', 'reviewer-fixture');
    await type('Vấn đề cần sửa', 'Kiểm tra cách giải thích.');
    await press('Lưu vấn đề trên máy này');
    const log = JSON.parse(localStorage.getItem('seed-curriculum-review-issues-v1'));
    return transfer && log.length === 1 && log[0].reviewer === 'reviewer-fixture' &&
      Boolean(log[0].contentVersion && log[0].rubricVersion && log[0].scope) && log[0].decision === 'issue-reported';
  `);
  assert.equal(reviewer, true);
  assert.equal(await evalJs(cdp, `localStorage.getItem(${JSON.stringify(profile)})`), beforeReview);
  assert.equal(await evalJs(cdp, `localStorage.getItem(${JSON.stringify(ordinary)})`), null);
  await snap(cdp, 'phase4-reviewer.png');
  await evalJs(cdp, `
    const restore = (key, value) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value);
    restore(${JSON.stringify(profile)}, ${JSON.stringify(snapshot[0])});
    restore(${JSON.stringify(ordinary)}, ${JSON.stringify(snapshot[1])});
    true
  `);
  await navigate();
  console.log('PHASE4_BEGINNER_BROWSER_PASSED', JSON.stringify({ firstSession, sampleExport, followup, reviewer }));
}

async function main() {
  assert.equal(
    fs.existsSync(path.join(DIST_DIR, 'index.html')),
    true,
    'dist-web must exist before running browser check'
  );
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

  const { server: staticSrv, port: webPort } = await startStaticServer();
  // Configure DeepSeek-ONLY (no Gemini key) on ephemeral test port to verify strict NO-SILENT-DOWNGRADE
  const gwSrv = createGatewayServer({
    openaiKey: '',
    geminiKey: '',
    deepseekKey: 'mock-deepseek-only-never-leak',
    authToken: '',
    fetchImpl: async () => new Response('{}', { status: 503 }),
  });
  await new Promise((resolve) => gwSrv.listen(0, '127.0.0.1', resolve));
  const gwPort = gwSrv.address().port;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seed-talk-chrome-'));
  const chromeProc = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
      '--remote-debugging-port=0',
      `--user-data-dir=${tmpDir}`,
      '--window-size=1280,840',
      `http://127.0.0.1:${webPort}`,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let cdp = null;
  try {
    const wsUrl = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timed out waiting for Chrome DevTools WS')), 15000);
      const onData = (chunk) => {
        const text = chunk.toString();
        const match = text.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) {
          clearTimeout(timeout);
          resolve(match[1]);
        }
      };
      chromeProc.stderr.on('data', onData);
      chromeProc.stdout.on('data', onData);
    });

    const pagesResp = await fetch(`http://127.0.0.1:${new URL(wsUrl).port}/json/list`);
    const pages = await pagesResp.json();
    const pageWs = pages.find((p) => p.type === 'page')?.webSocketDebuggerUrl;
    assert.ok(pageWs, 'Chrome page WebSocket target must exist');

    cdp = new CdpClient(pageWs);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Log.enable');

    const consoleErrors = [];
    cdp.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.method === 'Runtime.exceptionThrown') {
        consoleErrors.push(JSON.stringify(msg.params));
      }
    });

    await new Promise((r) => setTimeout(r, 1800));

    // Point SEED Talk to our isolated test gateway
    await evalJs(
      cdp,
      `localStorage.setItem('seed_talk_gateway_url_v1', 'http://127.0.0.1:${gwPort}'); true;`
    );

    const demoIntegrity = await evalJs(cdp, `(async () => {
      const press = (label) => {
        const leaf = [...document.querySelectorAll('div,span')].find((el) =>
          !el.children.length && (el.textContent || '').trim() === label);
        if (!leaf) return false;
        (leaf.closest('[tabindex="0"], [role="button"], button') || leaf.parentElement).click();
        return true;
      };
      const key = 'seed_korean_learning_state_v1';
      const before = JSON.stringify({ totalXp: 27, cards: {}, attempts: [], completedLessonIds: ['u0-l1'] });
      localStorage.setItem(key, before);
      const statsOpened = press('Thống kê');
      await new Promise((resolve) => setTimeout(resolve, 150));
      const demoOpened = press('Mô phỏng 30 ngày');
      await new Promise((resolve) => setTimeout(resolve, 150));
      const isolated = document.body.textContent.includes('Mô phỏng với dữ liệu mẫu');
      return { statsOpened, demoOpened, isolated, preserved: localStorage.getItem(key) === before };
    })()`);
    assert.deepEqual(demoIntegrity, { statsOpened: true, demoOpened: true, isolated: true, preserved: true });
    console.log('PHASE1_BROWSER_DEMO_ISOLATION', JSON.stringify(demoIntegrity));

    const lessonIntegrity = await evalJs(cdp, `(async () => {
      const pause = () => new Promise((resolve) => setTimeout(resolve, 180));
      const press = (label) => {
        const leaf = [...document.querySelectorAll('*')].find((el) =>
          !el.children.length && (el.textContent || '').trim() === label);
        if (!leaf) throw new Error('Missing control: ' + label);
        (leaf.closest('[tabindex="0"], [role="button"], button') || leaf.parentElement).click();
      };
      const body = () => document.body.textContent;
      press('Lộ trình');
      await pause();
      press('Hội thoại, Truyện ngắn & Tự giới thiệu');
      await pause();
      press('Bắt đầu luyện tập');
      await pause();
      const storyVisible = body().includes('Hội thoại') && body().includes('민준 씨는 회사원이에요.');
      const questionVisibleBeforeInput = body().includes('Theo câu chuyện ngắn vừa nghe/đọc, nghề nghiệp');
      press('Bắt đầu luyện tập');
      await pause();
      press('Nhân viên công ty (회사원)');
      await pause();
      press('Kiểm tra');
      await pause();
      press('Tiếp tục');
      await pause();
      const key = 'seed_korean_learning_state_v1';
      const before = JSON.parse(localStorage.getItem(key));
      press('Hoàn thành lượt luyện');
      await pause();
      const shadowingMessage = body().includes('Đã hoàn thành lượt luyện nhắc lại.');
      press('Tiếp tục');
      await pause();
      const after = JSON.parse(localStorage.getItem(key));
      const completion = Object.values(after.learningReceipts).find((receipt) => receipt.outcome === 'COMPLETION_ONLY');
      press('Đóng');
      await pause();
      return {
        storyVisible, questionVisibleBeforeInput, shadowingMessage,
        unchangedModel: JSON.stringify(before.aiProfile) === JSON.stringify(after.aiProfile),
        unchangedCards: JSON.stringify(before.cards) === JSON.stringify(after.cards),
        completion: Boolean(completion?.projections.engagement && !completion?.projections.fsrs)
      };
    })()`);
    assert.deepEqual(lessonIntegrity, { storyVisible: true, questionVisibleBeforeInput: false,
      shadowingMessage: true, unchangedModel: true, unchangedCards: true, completion: true });
    console.log('PHASE1_BROWSER_LESSON_INTEGRITY', JSON.stringify(lessonIntegrity));

    // Navigate to SEED Talk tab
    const clickedTalk = await evalJs(
      cdp,
      `(() => {
        const el = Array.from(document.querySelectorAll('*')).find(
          (n) => n.children.length === 0 && n.textContent && n.textContent.trim() === 'SEED Talk'
        );
        if (!el) return false;
        (el.closest('[tabindex="0"], [role="button"], button') || el).click();
        return true;
      })()`
    );
    assert.equal(clickedTalk, true, 'Must navigate to SEED Talk tab');
    await new Promise((r) => setTimeout(r, 950));

    const talkRendered = await evalJs(
      cdp,
      `(() => {
        const canvas = document.querySelector('#seed-talk-screen canvas');
        const rect = canvas ? canvas.getBoundingClientRect() : null;
        const voiceSelector = document.querySelector('#seed-talk-voice-selector');
        return {
          hasScreen: Boolean(document.querySelector('#seed-talk-screen')),
          hasStartBtn: Boolean(document.querySelector('#seed-talk-start-call')),
          hasVoiceSelector: Boolean(voiceSelector),
          initialVoice: voiceSelector?.querySelector('[aria-checked="true"]')?.id || '',
          hasIdleVoiceCaption: Boolean(document.querySelector('#seed-talk-orb-state')),
          hasVoiceText: Boolean(voiceSelector?.textContent.replaceAll('‹', '').replaceAll('›', '').trim()),
          hasGeminiSetup: Boolean(document.querySelector('#seed-talk-gemini-setup')),
          gateText: document.querySelector('#seed-talk-provider-gate')?.textContent || '',
          subtitlesDefaultVisible: Boolean(document.querySelector('#seed-talk-subtitles')),
          orbWidth: rect ? Math.round(rect.width) : 0,
          orbHeight: rect ? Math.round(rect.height) : 0,
          leakedKey: document.body.textContent.includes('mock-deepseek-only-never-leak'),
        };
      })()`
    );
    assert.equal(talkRendered.hasScreen, true);
    assert.equal(talkRendered.hasStartBtn, true);
    assert.equal(talkRendered.hasVoiceSelector, true);
    assert.equal(talkRendered.initialVoice, 'seed-talk-voice-yuna');
    assert.equal(talkRendered.hasIdleVoiceCaption, false);
    assert.equal(talkRendered.hasVoiceText, false);
    assert.equal(talkRendered.hasGeminiSetup, true);
    assert.ok(talkRendered.gateText.includes('Cần cấu hình kết nối'));
    assert.doesNotMatch(talkRendered.gateText, /gemini/i);
    assert.equal(talkRendered.subtitlesDefaultVisible, false, 'Subtitles must be hidden by default');
    assert.ok(talkRendered.orbWidth >= 180 && talkRendered.orbHeight >= 180, 'Fluid Voice Orb canvas must render large');
    assert.equal(talkRendered.leakedKey, false, 'Provider secret must never leak into DOM');

    // Cycle Voice Selection: Yuna -> Haru -> Min -> Yuna
    await evalJs(cdp, `document.querySelector('#seed-talk-voice-next').click(); true;`);
    await new Promise((r) => setTimeout(r, 150));
    const voice2 = await evalJs(cdp, `document.querySelector('#seed-talk-voice-selector [aria-checked="true"]')?.id`);
    assert.equal(voice2, 'seed-talk-voice-haru');

    await evalJs(cdp, `document.querySelector('#seed-talk-voice-next').click(); true;`);
    await new Promise((r) => setTimeout(r, 150));
    const voice3 = await evalJs(cdp, `document.querySelector('#seed-talk-voice-selector [aria-checked="true"]')?.id`);
    assert.equal(voice3, 'seed-talk-voice-min');

    await evalJs(cdp, `document.querySelector('#seed-talk-voice-prev').click(); true;`);
    await evalJs(cdp, `document.querySelector('#seed-talk-voice-prev').click(); true;`);
    await new Promise((r) => setTimeout(r, 200));
    await snap(cdp, 'talk-01-desktop-idle.png');

    // Start Call WITHOUT legacy opt-in -> MUST open real mic & stay honestly blocked (NO silent DeepSeek downgrade!)
    await evalJs(cdp, `document.querySelector('#seed-talk-start-call').click(); true;`);
    for (let i = 0; i < 30; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      if (await evalJs(cdp, `Boolean(document.querySelector('#seed-talk-error-banner'))`)) break;
    }

    const activeState = await evalJs(
      cdp,
      `(() => {
        const stream = window.__seedTalkActiveStream;
        const tracks = stream ? stream.getAudioTracks() : [];
        return {
          trackCount: tracks.length,
          readyState: tracks[0]?.readyState || 'none',
          enabled: tracks[0]?.enabled ?? null,
          hasEndBtn: Boolean(document.querySelector('#seed-talk-end-call')),
          connLabel: document.querySelector('#seed-talk-connection-label')?.textContent?.trim() || '',
          errorBanner: document.querySelector('#seed-talk-error-banner')?.textContent || '',
          subtitlesHidden: !document.querySelector('#seed-talk-subtitles'),
        };
      })()`
    );
    assert.equal(activeState.trackCount, 1, 'Real MediaStream audio track must be active');
    assert.equal(activeState.readyState, 'live');
    assert.equal(activeState.enabled, true);
    assert.equal(activeState.hasEndBtn, true);
    assert.equal(activeState.errorBanner, 'Micro đã bật. Cuộc gọi cần được cấu hình trước khi kết nối.');
    assert.equal(activeState.connLabel, 'Chưa kết nối');
    assert.equal(activeState.subtitlesHidden, true, 'Subtitles must stay hidden until toggled on');
    await snap(cdp, 'talk-02-desktop-mic-active.png');

    // Toggle subtitles on demand
    await evalJs(cdp, `document.querySelector('#seed-talk-subtitles-btn').click(); true;`);
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(await evalJs(cdp, `Boolean(document.querySelector('#seed-talk-subtitles'))`), true);
    await evalJs(cdp, `document.querySelector('#seed-talk-subtitles-btn').click(); true;`);

    // Mute toggles actual MediaStreamTrack.enabled = false
    await evalJs(cdp, `document.querySelector('#seed-talk-mute-btn').click(); true;`);
    await new Promise((r) => setTimeout(r, 250));
    const mutedState = await evalJs(
      cdp,
      `(() => ({
        enabled: window.__seedTalkActiveStream?.getAudioTracks?.()[0]?.enabled,
        orbLabel: document.querySelector('#seed-talk-orb-state')?.textContent || '',
      }))()`
    );
    assert.equal(mutedState.enabled, false, 'Mute must disable live MediaStreamTrack');
    assert.equal(mutedState.orbLabel, 'Micro đang tắt');

    // Open Assist Sheet and jump to Wonder Board while call remains active
    await evalJs(cdp, `document.querySelector('#seed-talk-assist-btn').click(); true;`);
    await new Promise((r) => setTimeout(r, 250));
    await evalJs(cdp, `document.querySelector('#seed-talk-assist-wonder-btn').click(); true;`);
    await new Promise((r) => setTimeout(r, 700));
    const bannerVisible = await evalJs(
      cdp,
      `Boolean(document.querySelector('#seed-talk-active-banner'))`
    );
    assert.equal(bannerVisible, true, 'Active call banner must stay visible on Wonder Board');
    await snap(cdp, 'talk-03-wonder-board-handoff.png');

    // Return to SEED Talk & End Call -> must stop MediaStreamTrack completely
    await evalJs(
      cdp,
      `(() => {
        const el = Array.from(document.querySelectorAll('#seed-talk-active-banner *')).find(
          (n) => n.children.length === 0 && n.textContent && n.textContent.trim() === 'Quay lại cuộc gọi'
        );
        if (el) (el.closest('[tabindex="0"], [role="button"], button') || el).click();
        return Boolean(el);
      })()`
    );
    await new Promise((r) => setTimeout(r, 300));
    await evalJs(cdp, `document.querySelector('#seed-talk-end-call').click(); true;`);
    await new Promise((r) => setTimeout(r, 400));

    const endedState = await evalJs(
      cdp,
      `(() => {
        const tracks = window.__seedTalkActiveStream ? window.__seedTalkActiveStream.getAudioTracks() : [];
        return {
          readyState: tracks[0]?.readyState || 'stopped',
          hasStartBtn: Boolean(document.querySelector('#seed-talk-start-call')),
        };
      })()`
    );
    assert.equal(endedState.readyState, 'ended', 'End Call must stop MediaStreamTrack completely');
    assert.equal(endedState.hasStartBtn, true);

    // Open Settings & Developer Diagnostics panel
    await evalJs(cdp, `document.querySelector('#seed-talk-settings-btn').click(); true;`);
    await new Promise((r) => setTimeout(r, 200));
    await evalJs(cdp, `document.querySelector('#seed-talk-diagnostics-toggle').click(); true;`);
    await new Promise((r) => setTimeout(r, 200));
    const diagText = await evalJs(cdp, `document.querySelector('#seed-talk-diagnostics-panel')?.textContent || ''`);
    assert.ok(diagText.includes('transport:'), 'Diagnostics must display the transport');
    assert.doesNotMatch(diagText, /gemini/i);
    assert.ok(!diagText.includes('mock-deepseek-only-never-leak'), 'Diagnostics must never print secrets');
    await evalJs(cdp, `document.querySelector('#seed-talk-settings-btn').click(); true;`);
    await new Promise((r) => setTimeout(r, 200));

    // Mobile viewport check (390px)
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await new Promise((r) => setTimeout(r, 400));
    const mobileOk = await evalJs(
      cdp,
      `document.documentElement.scrollWidth <= window.innerWidth + 2`
    );
    assert.equal(mobileOk, true, 'Mobile SEED Talk layout must not overflow horizontally');
    await snap(cdp, 'talk-04-mobile-responsive.png');

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 820, deviceScaleFactor: 1, mobile: false });
    await verifyTopicPedagogy(cdp);
    await verifyCurriculumPilot(cdp, webPort);
    await verifyResearchPilot(cdp, webPort);
    await verifyBeginnerJourney(cdp, webPort);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

    // The isolated browser profile already has a v1 learner snapshot from the lesson above.
    const corruptSnapshot = await evalJs(cdp, `(() => {
      const key = 'seed_korean_learning_state_v1';
      const before = JSON.parse(localStorage.getItem(key));
      const raw = JSON.stringify({ ...before, totalXp: 73, cards: null });
      localStorage.setItem(key, raw);
      return raw;
    })()`);
    await cdp.send('Page.reload');
    let recoveryView;
    for (let i = 0; i < 40; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      recoveryView = await evalJs(cdp, `(() => {
        const text = document.body.textContent;
        const mobileStats = document.querySelector('#seed-mobile-header');
        return {
          warning: text.includes('Hồ sơ học cần phục hồi'),
          xp: [...(mobileStats?.querySelectorAll('div, span') ?? [])].some((el) =>
            !el.children.length && el.textContent.trim() === '73'),
          learn: text.includes('Lộ trình'),
        };
      })()`);
      if (recoveryView.warning && recoveryView.xp && recoveryView.learn) break;
    }
    await snap(cdp, 'learning-recovery-cards-null.png');
    assert.deepEqual(recoveryView, { warning: true, xp: true, learn: true }, 'Recoverable learner snapshot must load Learn with a visible warning and retained XP');
    assert.equal(await evalJs(cdp, `localStorage.getItem('seed_korean_learning_state_v1')`), corruptSnapshot);
    console.log('PHASE1_1_BROWSER_RECOVERY_PASSED');

    assert.equal(consoleErrors.length, 0, `Unexpected runtime errors: ${consoleErrors.join('\n')}`);
    console.log('SEED_TALK_V3_BROWSER_VERIFICATION_PASSED');
  } finally {
    cdp?.close();
    chromeProc.kill('SIGKILL');
    await new Promise((r) => setTimeout(r, 250));
    await new Promise((r) => staticSrv.close(r));
    await new Promise((r) => gwSrv.close(r));
    try {
      if (path.dirname(path.resolve(tmpDir)) === path.resolve(os.tmpdir()) &&
          path.basename(tmpDir).startsWith('seed-talk-chrome-')) {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    } catch {
      // Ignore Windows Crashpad lock during headless exit
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
