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
    await new Promise((r) => setTimeout(r, 900));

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
