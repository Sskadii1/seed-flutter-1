import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildBoardContextModel, classifyWonderRegionText, computeDirtyRegions, createEmptyWonderBoard, createWonderTypedStrokes,
  generateHandwrittenStrokesForText, getWonderRegionRole, orchestrateWonderTutor, recognizeHandwritingRegions,
  recognizeWithHybridPipeline, translateStrokes,
} from '../src';

const errorSentence = 'I am agree and go to home.';
const color = '#30241D';

function typed(text: string, y = 90, revision = 1, name = 'text-1') {
  return createWonderTypedStrokes({ boardId: 'test', objectId: name, color, text, startX: 60, startY: y, revision });
}

function tutor(strokes: ReturnType<typeof typed>, mode: 'auto' | 'ko' = 'auto') {
  const board = { ...createEmptyWonderBoard('test'), revision: 3, strokes, targetLanguage: 'ko' as const,
    recognitionLanguageMode: mode, aiMode: 'review' as const };
  const regions = recognizeHandwritingRegions(strokes, board.id, board.revision, { recognitionLanguageMode: mode });
  const context = buildBoardContextModel({ boardId: board.id, revision: board.revision, regions, strokes,
    existingAnnotations: [], existingTeachingCards: [] });
  return { regions, ...orchestrateWonderTutor({ board, regions, context, existingAnnotations: [], existingTeachingCards: [] }) };
}

test('WB01/WB04/WB09/WB12 bilingual practice gives two grounded local corrections with a Korean learning target', () => {
  const a = generateHandwrittenStrokesForText({ boardId: 'test', text: '아', startX: 90, startY: 80, revision: 1, color });
  const result = tutor([...a, ...typed(errorSentence, 245, 2)]);
  assert.deepEqual(result.regions.map((r) => r.language), ['ko', 'en']);
  assert.ok(result.annotationsToAdd.some((note) => note.target_text === '아' && /âm tiết/i.test(note.explanation)));
  const errors = result.annotationsToAdd.filter((note) => note.severity === 'error');
  assert.deepEqual(errors.map((note) => [note.target_text, note.suggested_correction]), [['am agree', 'agree'], ['go to home', 'go home']]);
  assert.ok(errors.every((note) => errorSentence.slice(note.target_span.start, note.target_span.end) === note.target_text));
  assert.ok(errors.every((note) => note.source_stroke_ids.every((id) => result.regions[1].strokeIds.includes(id))));
  assert.ok(result.newEvents.every((event) => !event.verifiedInk && !event.conceptIds.some((id) => id.startsWith('kc_en'))));
});

test('WB05–WB08/WB27 translation pairs, questions and code-switching stay in their own roles', () => {
  const source = [
    '저는 학생이에요.', 'Tôi là sinh viên.', '안녕하세요 = Hello.', '사과 = quả táo.',
    'Tại sao 학생 dùng 이에요?', 'I want to say "I am a student" in Korean.', '저는 coffee를 마셔요.',
  ];
  const result = tutor(source.flatMap((text, index) => typed(text, 100 + 130 * index, index + 1, `text-${index}`)));
  assert.deepEqual(result.regions.map(getWonderRegionRole), [
    'practice', 'notes', 'translation-pair', 'translation-pair', 'grammar-question', 'translation-request', 'code-switching',
  ]);
  assert.equal(result.annotationsToAdd.filter((item) => item.severity === 'error').length, 0);
  assert.ok(result.annotationsToAdd.some((item) => item.target_text.includes('이에요') && item.explanation.includes('phụ âm cuối')));
  const translation = result.regions.find((item) => item.recognizedText === source[5])!;
  assert.equal(result.intentsByRegionId[translation.regionId][0].intent, 'ASK_TRANSLATION');
});

test('Phase 4.2.2 English number and auxiliary feedback is contrastive and scoped to verified forms', () => {
  const mistakes = [
    ['I have two book.', 'books'], ['She has two pen.', 'pens'], ['There are five student.', 'students'],
    ['I bought two apple.', 'apples'], ['I have two child.', 'children'], ['I met two person.', 'people'],
    ['I saw two mouse.', 'mice'], ['I have two furniture.', 'pieces of furniture'],
    ["She don't like coffee.", "doesn't"],
  ];
  for (const [text, correction] of mistakes) {
    const notes = tutor(typed(text)).annotationsToAdd;
    assert.ok(notes.some((note) => note.severity === 'error' && note.suggested_correction === correction), text);
    assert.equal(notes.some((note) => note.severity === 'praise'), false, text);
  }
  for (const text of [
    'I have two books.', 'I have one book.', 'She has two pens.', 'There are five students.',
    'I bought two apples.', 'I have two sheep.', 'I have two fish.', 'I have two pieces of furniture.',
  ]) {
    const notes = tutor(typed(text)).annotationsToAdd;
    assert.ok(notes.some((note) => note.linguistic_verdict?.scope === 'noun-number' &&
      note.linguistic_verdict.verdict === 'VERIFIED_CORRECT'), text);
    assert.equal(notes.some((note) => note.severity === 'error'), false, text);
  }
  assert.ok(tutor(typed('I see several unusual items.')).annotationsToAdd.every((note) => note.severity !== 'praise'));
});

test('Phase 4.2.2 typed Korean uses the same grounded rule as a trusted fixture and preserves valid subject uses', () => {
  for (const [text, expected] of [
    ['저는 사과가 먹어요.', '사과를'], ['저는 커피가 마셔요.', '커피를'],
    ['저는 학생가 아니에요.', '학생이'], ['저는 의사이 아니에요.', '의사가'],
  ]) {
    const committed = tutor(typed(text));
    const fixture = tutor(generateHandwrittenStrokesForText({
      boardId: 'test', text, startX: 60, startY: 90, revision: 1, color,
    }));
    assert.equal(committed.regions[0].providerId, 'typed-ground-truth');
    for (const result of [committed, fixture]) {
      assert.ok(result.annotationsToAdd.some((note) => note.severity === 'error' &&
        note.suggested_correction === expected && note.source_stroke_ids.length > 0), text);
    }
  }
  for (const text of ['저는 사과를 먹어요.', '저는 커피를 마셔요.', '저는 학생이에요.', '저는 의사예요.',
    '저는 학생이 아니에요.', '이건 책이에요.', '사과가 맛있어요.', '학생이 와요.', '커피가 있어요.',
    '저는 친구가 공부해요.', '저는 아이가 사과를 먹어요.']) {
    assert.ok(tutor(typed(text)).annotationsToAdd.every((note) => note.severity !== 'error'), text);
  }
});

test('Phase 4.2.2 short communicative expressions are complete pragmatic units', () => {
  for (const text of ['Hi!', 'Hello!', 'Hi there.', 'Thank you!', 'Sorry!', 'Yes.', 'No.', 'Good morning!', 'Come in!',
    '안녕하세요.', '감사합니다.', '네.', '아니요.', '잘 가요.']) {
    const notes = tutor(typed(text)).annotationsToAdd;
    assert.ok(notes.some((note) => note.learning_concept_ids.some((id) => id.startsWith('wonder:communicative:'))), text);
    assert.ok(notes.every((note) => note.severity === 'info' && !/thêm chủ ngữ/.test(note.explanation)), text);
  }
  const translation = tutor(typed('How do you say "Hi" in Korean?')).annotationsToAdd;
  assert.ok(translation.some((note) => note.target_text === 'Hi' && /안녕하세요.*안녕/.test(note.explanation)));
  assert.equal(tutor(typed('Tôi đang học tiếng Hàn.')).teachingCardsToAdd.length, 0);
});

test('Phase 4.2.2 Vietnamese grapheme geometry maps to the untouched original in NFC and NFD', () => {
  const sample = 'Tôi đang học tiếng Hàn.\nXin chào.\nĐây là quyển sách.\nTại sao 학생 dùng 이에요?\nTôi muốn uống cà phê.\n' +
    'ă â ê ô ơ ư đ Đ.\nẮ Ằ Ẳ Ẵ Ặ.\nẤ Ầ Ẩ Ẫ Ậ.\nẾ Ề Ể Ễ Ệ.\nỐ Ồ Ổ Ỗ Ộ.\nỚ Ờ Ở Ỡ Ợ.\nỨ Ừ Ử Ữ Ự.';
  for (const form of ['NFC', 'NFD'] as const) {
    const original = sample.normalize(form);
    const strokes = typed(original);
    assert.equal(strokes[0].textObjectSource, original);
    const regions = recognizeHandwritingRegions(strokes, 'test', 1, { recognitionLanguageMode: 'auto' });
    assert.equal(regions.map((region) => region.recognizedText).join('\n'), original);
    for (const region of regions) {
      for (const span of region.characterSpans) {
        assert.equal(span.strokeIds.length, 1);
        const glyph = strokes.find(({ id }) => id === span.strokeIds[0])!;
        assert.equal(glyph.textGlyph?.text, region.recognizedText.slice(span.startIndex, span.endIndex).normalize('NFC'));
        assert.ok(glyph.bbox.width > 0 && glyph.bbox.height > 0);
      }
    }
  }
});

test('Phase 4.2.2 renderer strokes and raw hint metadata do not produce a fixture transcript', () => {
  const fake = generateHandwrittenStrokesForText({ boardId: 'test', text: '아', startX: 100, startY: 100,
    revision: 1, color });
  assert.equal(recognizeHandwritingRegions(fake.map((stroke) => ({ ...stroke, provenance: 'rendering_fixture' })),
    'test', 1).length, 0);
  const raw = fake.map((stroke) => ({ ...stroke, provenance: 'freehand_ink' as const, fixtureHintText: '안녕하세요.' }));
  const regions = recognizeHandwritingRegions(raw, 'test', 1);
  assert.ok(regions.every((region) => region.recognizedText !== '안녕하세요.' && region.providerId !== 'fixture-assisted-v2'));
});

test('WB10/WB11 explicit text keeps offsets across pasted lines, double spaces, resize and move', () => {
  const strokes = typed('  I am  agree.\n\n사과 = quả táo.', 100);
  const first = tutor(strokes);
  const [english, korean] = first.regions;
  assert.equal(english.recognizedText, '  I am  agree.');
  assert.equal(korean.textObjectOffset, 16);
  assert.equal(english.textObjectId, korean.textObjectId);
  assert.ok(english.characterSpans.every((span) => span.strokeIds.length && span.bbox.width > 0));
  const correction = first.annotationsToAdd.find((item) => item.severity === 'error')!;
  assert.equal(correction.target_text, 'am  agree');
  const moved = translateStrokes(strokes, new Set(strokes.map((item) => item.id)), 21, 35, 4);
  const updated = tutor(moved).regions;
  assert.equal(updated[0].regionId, english.regionId);
  assert.equal(updated[0].contentRevision, english.contentRevision);
  assert.ok(Math.abs(updated[0].bbox.minX - english.bbox.minX - 21) < 1e-8);
  assert.equal(computeDirtyRegions(first.regions, updated).geometryOnlyRegionIds.length, 2);
});

test('WB17/WB23/WB24/WB25/WB28 ambiguity and strict scope are explicit without OCR for committed text', async () => {
  const board = createEmptyWonderBoard('test');
  const ink = typed(errorSentence);
  const annotated = generateHandwrittenStrokesForText({ boardId: board.id, text: '안녕하세요.', startX: 20, startY: 200,
    revision: 1, color, provenance: 'ai_teaching' });
  const result = await recognizeWithHybridPipeline({
    boardId: board.id, revision: 2, strokes: [...ink, ...annotated], recognitionLanguageMode: 'ko',
    cloudConsentGranted: false, noProviderReason: 'CLOUD_CONSENT_DISABLED',
  });
  assert.equal(result.regions.length, 1);
  assert.equal(result.regions[0].providerId, 'typed-ground-truth');
  assert.equal(result.diagnostics[0].fallbackReason, 'OUTSIDE_RECOGNITION_SCOPE');
  assert.equal(result.apiCallsMade, 0);
  assert.equal(tutor(ink, 'ko').annotationsToAdd.length, 0);
  assert.equal(tutor(ink, 'auto').annotationsToAdd.filter((item) => item.severity === 'error').length, 2);
  assert.equal(classifyWonderRegionText('an').language, 'unknown');
  assert.equal(classifyWonderRegionText('no').language, 'unknown');
  assert.equal(classifyWonderRegionText('x + 4 = 6').script, 'math');
  assert.equal(classifyWonderRegionText('42').script, 'numeric');
});

test('WB22 repeated text has distinct object and target anchors and the handwritten fixture provides no acoustic or mastery evidence', () => {
  const repeated = tutor([...typed(errorSentence, 70, 1, 'first'), ...typed(errorSentence, 260, 2, 'second')]);
  const targets = repeated.annotationsToAdd.filter((item) => item.severity === 'error');
  assert.equal(targets.length, 4);
  assert.equal(new Set(targets.map((item) => item.annotation_id)).size, 4);
  const shape = generateHandwrittenStrokesForText({ boardId: 'test', text: errorSentence, startX: 80, startY: 110,
    revision: 1, color, provenance: 'fixture_sample' });
  const trusted = tutor(shape);
  assert.equal(trusted.regions[0].provenance, 'fixture_sample');
  assert.ok(trusted.annotationsToAdd.some((item) => item.target_text === 'go to home'));
  const unlabelled = tutor(shape.map((stroke) => ({ ...stroke, fixtureHintText: undefined, provenance: 'freehand_ink' })));
  assert.ok(unlabelled.regions.every((region) => region.recognitionStatus !== 'RECOGNIZED'));
  assert.equal(unlabelled.annotationsToAdd.filter((item) => item.severity === 'error').length, 0);
});
