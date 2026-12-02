import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { WonderStroke } from '@seed/schema';
import {
  buildBoardContextModel, computeStrokeBoundingBox, createEmptyWonderBoard,
  generateHandwrittenStrokesForText, recognizeHandwritingRegions, recognizeWithHybridPipeline,
  orchestrateWonderTutor, WonderRecognitionCache, type HandwritingRecognitionProvider,
} from '../src';

const boardId = 'phase42-raw';
const ink = '#30241D';

function rawPaths(paths: readonly (readonly (readonly [number, number])[])[], scale = 1): WonderStroke[] {
  return paths.map((path, index) => {
    const points = path.map(([x, y], point) => ({ x: x * scale, y: y * scale, t: index * 30 + point, pressure: 0.55 }));
    return { points, id: `path-${index}`, bbox: computeStrokeBoundingBox(points), boardId, color: ink,
      width: 3.4, tool: 'chalk', transform: { dx: 0, dy: 0 }, createdAt: index * 30, revision: 1, provenance: 'freehand_ink' };
  });
}

const unevenGreeting = [
  [[0, 2], [0, 43], [1, 88]], [[46, 0], [44, 41], [45, 87]], [[0, 43], [21, 40], [45, 42]],
  [[59, 65], [58, 74], [59, 87]], [[64, 34], [64, 35]],
] as const;

function local(strokes: WonderStroke[], targetLanguage: 'ko' | 'en' = 'ko') {
  return recognizeHandwritingRegions(strokes, boardId, 1, { targetLanguage,
    recognitionLanguageMode: 'auto', separateHangulOccurrences: true });
}

test('Phase 4.2 raw strokes preserve an uneven uppercase glyph and a late detached mark at multiple scales', () => {
  for (const scale of [0.45, 0.52, 1, 1.6]) {
    const strokes = rawPaths(unevenGreeting, scale);
    const earlier = local(strokes.slice(0, -1));
    assert.ok(!earlier.some((region) => region.recognizedText === 'Hi'));
    const [result] = local(strokes);
    assert.equal(result.recognitionStatus, 'RECOGNIZED', JSON.stringify({ scale, result }));
    assert.equal(result.recognizedText, 'Hi');
    assert.equal(result.providerId, 'local-freehand-latin');
    assert.deepEqual(result.characterSpans.map(({ strokeIds }) => strokeIds.length), [3, 2]);
    assert.ok(result.characterSpans[1].strokeIds.includes(strokes[4].id));
  }
});

test('Phase 4.2 raw dotted i and j and a barred I have distinct physical anchors', () => {
  const cases = [
    ['i', [[[16, 18], [16, 50]], [[19, 5]]]],
    ['j', [[[27, 18], [27, 46], [19, 57], [12, 54]], [[28, 7]]]],
    ['I', [[[13, 6], [44, 6]], [[29, 6], [29, 61]], [[13, 61], [44, 61]]]],
  ] as const;
  for (const [target, paths] of cases) {
    const strokes = rawPaths(paths);
    const result = local(strokes, 'en');
    assert.equal(result[0].recognizedText, target);
    assert.equal(result[0].characterSpans[0].strokeIds.length, paths.length);
  }
  const tap = local(rawPaths([[[3, 3]]]));
  assert.notEqual(tap[0].recognitionStatus, 'RECOGNIZED');
});

function distance<T>(a: T[], b: T[]): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (const [i, left] of a.entries()) {
    const next = [i + 1];
    for (const [j, right] of b.entries()) next.push(Math.min(previous[j + 1] + 1, next[j] + 1, previous[j] + Number(left !== right)));
    previous = next;
  }
  return previous.at(-1)!;
}

test('Phase 4.2 raw vector benchmark reports nominated Latin, Hangul and mixed cases separately', () => {
  const groups = {
    Latin: ['Hi', 'hi', 'HI', 'Hello', 'I', 'i', 'j', 'go', 'Jo', 'cat go', 'milk', 'school'],
    Hangul: ['아', '어', '오', '우', '가', '카', '까', '자', '커', '나무', '독학'],
    Mixed: ['Hi 아', '사과 = quả táo', '안녕하세요 = Hello', '아 I am agree and go to home.', 'Tại sao 학생 dùng 이에요?'],
  };
  for (const [label, targets] of Object.entries(groups)) {
    const totals = { cases: targets.length, exact: 0, covered: 0, grounded: 0, characterEdits: 0, characters: 0,
      wordEdits: 0, words: 0, falseCorrectionsOnCleanInput: 0 };
    const cases = targets.map((target) => {
      const strokes = generateHandwrittenStrokesForText({
        boardId, text: target, startX: 70, startY: 80, revision: 1, color: ink, provenance: 'freehand_ink',
      }).map(({ fixtureHintText: _removed, ...stroke }) => stroke);
      const regions = local(strokes, label === 'Latin' ? 'en' : 'ko');
      const accepted = regions.filter((region) => region.recognitionStatus === 'RECOGNIZED');
      const observed = accepted.map((region) => region.recognizedText).join(' ');
      const words = (text: string) => text.match(/\S+/gu) ?? [];
      totals.covered += Number(accepted.length > 0);
      totals.exact += Number(observed === target);
      totals.characterEdits += distance(Array.from(target), Array.from(observed));
      totals.characters += Array.from(target).length;
      totals.wordEdits += distance(words(target), words(observed));
      totals.words += words(target).length;
      const source = new Set(strokes.map((stroke) => stroke.id));
      totals.grounded += Number(accepted.length > 0 && accepted.every((region) =>
        region.spans.length > 0 && region.spans.every((span) => span.strokeIds.length && span.strokeIds.every((id) => source.has(id)))));
      const board = { ...createEmptyWonderBoard(boardId), revision: 1, strokes, regions };
      const existing = { existingAnnotations: [], existingTeachingCards: [] };
      const context = buildBoardContextModel({ ...existing, boardId, revision: 1, regions, strokes });
      const result = orchestrateWonderTutor({ ...existing, board, regions, context });
      if (!target.includes('am agree') && result.annotationsToAdd.some((ann) => ann.severity === 'error')) {
        totals.falseCorrectionsOnCleanInput++;
      }
      return [target, observed || null];
    });
    assert.equal(totals.grounded, totals.covered);
    assert.equal(totals.falseCorrectionsOnCleanInput, 0);
    if (label === 'Latin') assert.ok(totals.exact >= 7);
    console.log('PHASE42_RAW_VECTOR_METRICS', JSON.stringify({ label, ...totals, cases }));
  }
});

test('Phase 4.2 Vision adapters preserve verbatim gates, respect timeout and stop duplicate attempts', async () => {
  const strokes = rawPaths(unevenGreeting);
  const cache = new WonderRecognitionCache();
  let requests = 0;
  let responseMode: 'conflict' | 'normalized' | 'stale' | 'timeout' = 'conflict';
  const visionProvider: HandwritingRecognitionProvider = {
    id: 'contract-fixture', kind: 'multimodal_vision',
    capabilities: { supportsFreehandKorean: true, supportsFreehandVietnamese: true, supportsMixedLanguage: true,
      supportsWordPositioning: true, requiresNetwork: true },
    async recognizeRegion({ signal, revision }) {
      requests++;
      if (responseMode === 'timeout') await new Promise<void>((resolve) => {
        if (signal?.aborted) resolve();
        else signal?.addEventListener('abort', () => resolve(), { once: true });
      });
      return { status: 'RECOGNIZED', recognizedText: responseMode === 'stale' || responseMode === 'timeout' ? 'Hi' : 'He',
        rawTranscription: responseMode === 'normalized' ? 'Hi' : undefined,
        revision: responseMode === 'stale' ? revision - 1 : revision,
        language: 'en', confidence: 0.98, alternatives: [], providerId: 'contract-fixture', latencyMs: 5 };
    },
  };
  const params = { strokes, visionProvider, boardId, revision: 5, recognitionLanguageMode: 'auto' as const,
    cloudConsentGranted: true, preferLocalWhenVerified: true };
  const guarded = await recognizeWithHybridPipeline({ ...params, visionFirst: false, cache });
  assert.equal(guarded.apiCallsMade, 0);
  assert.equal(guarded.regions[0].recognizedText, 'Hi');
  for (const [mode, reason] of [['conflict', 'LOCAL_VISION_DISAGREEMENT'], ['normalized', 'VISION_VERBATIM_MISMATCH'],
    ['stale', 'VISION_STALE_RESULT'], ['timeout', 'VISION_STALE_RESULT']] as const) {
    responseMode = mode;
    const controller = new AbortController();
    if (mode === 'timeout') setTimeout(() => controller.abort(), 20);
    const result = await recognizeWithHybridPipeline({ ...params, visionFirst: true, signal: controller.signal });
    assert.equal(result.regions[0].recognitionStatus, 'AMBIGUOUS', mode);
    assert.equal(result.regions[0].spans.length, 0, mode);
    assert.equal(result.diagnostics[0].fallbackReason, reason);
  }
  responseMode = 'conflict';
  const once = await recognizeWithHybridPipeline({ ...params, visionFirst: true, cache });
  const again = await recognizeWithHybridPipeline({ ...params, visionFirst: true, cache });
  assert.equal(once.apiCallsMade, 1);
  assert.equal(again.apiCallsMade, 0);
  const revoked = await recognizeWithHybridPipeline({ ...params, cloudConsentGranted: false });
  assert.equal(revoked.apiCallsMade, 0);
  assert.equal(requests, 5);
});
