import {
  unit0Data,
  unit1Data,
  type ErrorCategory,
  type Exercise,
  type FsrsCardState,
  type FsrsGrade,
} from '@seed/schema';
import { attachParticle, normalizeKoreanAnswer } from './hangul';
import { autoGradeAttempt, MS_PER_DAY, retrievability } from './fsrs';
import { TOPIC_PARTICLE_TASK_ID } from './concept-catalogue';

export type ExerciseSubmission =
  | { kind: 'option'; optionId: string }
  | { kind: 'text'; text: string }
  | { kind: 'tokens'; tokens: string[] }
  | { kind: 'shadowing_done' };

export type FeedbackEvaluation =
  | { status: 'practice_completed'; revealAnswer: false; explanation: string; requeueAtEnd: false }
  | {
      status: 'prompt_retry';
      revealAnswer: false;
      hint: string;
    }
  | {
      status: 'passed_first_try' | 'passed_self_repair';
      revealAnswer: true;
      explanation: string;
      fsrsGrade: FsrsGrade;
      requeueAtEnd: false;
    }
  | {
      status: 'failed_reveal';
      revealAnswer: true;
      explanation: string;
      correctSummary: string;
      fsrsGrade: 1;
      requeueAtEnd: true;
    };

function validateGuidedPersonalSentence(
  text: string,
  allowedEndings: string[],
  requireTopic: boolean
): { ok: boolean; customHint?: string; ungraded?: boolean } {
  const sentences = text.normalize('NFC').trim().split(/[.!?。\n]+/).map((part) => part.trim()).filter(Boolean);
  const supportedPrefix = /^(?:저는|제 이름은|저의 이름은)\s+/u;
  const introductions: string[] = [];
  const names: string[] = [];
  const occupations: string[] = [];
  for (const sentence of sentences) {
    const ending = [...allowedEndings].sort((a, b) => b.length - a.length).find((candidate) => sentence.endsWith(candidate));
    if (!ending) continue;
    if (/^(저은|이름는|제 이름는)(\s|$)/u.test(sentence)) {
      return { ok: false, customHint: 'Dùng 저는 hoặc 제 이름은 ở đầu câu.' };
    }
    const phrase = sentence.slice(0, -ending.length).replace(supportedPrefix, '').trim();
    const noun = phrase.split(/\s+/).at(-1);
    if (!noun || !/^[가-힣]+$/u.test(noun)) continue;
    if (requireTopic && !supportedPrefix.test(sentence)) continue;
    const expected = attachParticle(noun, '이에요/예요');
    if (noun + ending !== expected) {
      return { ok: false, customHint: `Kiểm tra 받침. Dạng trong mẫu này là ${expected}.` };
    }
    if (/^(제 이름은|저의 이름은)\s/u.test(sentence)) names.push(phrase);
    else introductions.push(phrase);
    if (/(학생|선생님|회사원|교사|의사|간호사|개발자|엔지니어|요리사)$/u.test(phrase)) occupations.push(phrase);
  }
  const name = names[0] ?? introductions.find((phrase) => !occupations.includes(phrase));
  const occupation = occupations.find((phrase) => phrase !== name);
  if (!occupation && introductions.length >= 2 && new Set(introductions).size >= 2 ||
      names.length > 0 && introductions.some((phrase) => phrase !== names[0]) && !occupation) {
    return { ok: false, ungraded: true };
  }
  if (!name || !occupation) {
    return { ok: false, customHint: 'Mẫu luyện gồm hai ý riêng: tên của bạn và nghề nghiệp của bạn.' };
  }
  return { ok: true };
}

export function nextLessonPhase(hasIntro: boolean, hasStory: boolean): 'intro' | 'story' | 'exercises' {
  return hasIntro ? 'intro' : hasStory ? 'story' : 'exercises';
}

export function getExerciseCorrectSummary(ex: Exercise): string {
  switch (ex.type) {
    case 'hvpt_minimal_pair': {
      const opt = ex.options.find((o) => o.id === ex.targetOptionId);
      return opt ? `${opt.hangul} (${opt.meaningVi})` : '';
    }
    case 'vocab_mcq':
    case 'context_cloze': {
      const opt = ex.options.find((o) => o.id === ex.targetOptionId);
      return opt ? opt.text : '';
    }
    case 'syllable_builder':
      return ex.expectedSyllable;
    case 'particle_contrast':
      return ex.expectedPair.join(' / ');
    case 'sentence_scramble':
      return ex.expectedSequence.join(' ');
    case 'ime_typing_recall':
    case 'audio_dictation':
      return ex.expectedAnswers[0] ?? '';
    case 'shadowing_speak':
      return ex.targetText;
    case 'guided_personal_output':
      return ex.templateHint;
  }
}

export function checkExerciseCorrectness(
  ex: Exercise,
  submission: ExerciseSubmission
): { isCorrect: boolean; customHint?: string; ungraded?: boolean } {
  switch (ex.type) {
    case 'hvpt_minimal_pair':
    case 'vocab_mcq':
    case 'context_cloze':
      if (ex.type === 'context_cloze' && ex.id === TOPIC_PARTICLE_TASK_ID && submission.kind === 'text') {
        const target = ex.options.find((option) => option.id === ex.targetOptionId);
        return { isCorrect: Boolean(target && matchesTopicParticle(submission.text, target.text)) };
      }
      return {
        isCorrect: submission.kind === 'option' && submission.optionId === ex.targetOptionId,
      };
    case 'particle_contrast': {
      if (submission.kind !== 'option') return { isCorrect: false };
      const chosen = ex.options.find((o) => o.id === submission.optionId);
      if (!chosen) return { isCorrect: false };
      return {
        isCorrect:
          chosen.pair[0] === ex.expectedPair[0] &&
          chosen.pair[1] === ex.expectedPair[1],
      };
    }
    case 'syllable_builder':
      return {
        isCorrect:
          submission.kind === 'text' &&
          normalizeKoreanAnswer(submission.text) === normalizeKoreanAnswer(ex.expectedSyllable),
      };
    case 'sentence_scramble':
      return {
        isCorrect:
          submission.kind === 'tokens' &&
          submission.tokens.length === ex.expectedSequence.length &&
          submission.tokens.every((t, idx) => t === ex.expectedSequence[idx]),
      };
    case 'ime_typing_recall':
    case 'audio_dictation': {
      if (submission.kind !== 'text') return { isCorrect: false };
      const norm = normalizeKoreanAnswer(submission.text);
      return {
        isCorrect: ex.expectedAnswers.some((ans) => normalizeKoreanAnswer(ans) === norm),
      };
    }
    case 'shadowing_speak':
      return { isCorrect: false };
    case 'guided_personal_output': {
      if (submission.kind !== 'text') return { isCorrect: false };
      const res = validateGuidedPersonalSentence(
        submission.text,
        ex.validationRules.mustIncludeAny,
        ex.validationRules.mustIncludeTopicParticle
      );
      return { isCorrect: res.ok, customHint: res.customHint, ungraded: res.ungraded };
    }
  }
}

export function matchesTopicParticle(input: string, expected: string): boolean {
  return input.normalize('NFC').trim() === expected;
}

/**
 * Implements the 2-Step Prompt-First Corrective Feedback Loop (Lyster & Saito, 2010):
 * - First wrong attempt triggers a metalinguistic promptHint WITHOUT revealing the answer.
 * - Successful self-repair on attempt 2 yields FSRS Hard (2).
 * - Second wrong attempt (or explicit reveal) reveals explanation, grades Again (1), and requeues.
 */
export function evaluateExerciseSubmission(params: {
  exercise: Exercise;
  submission: ExerciseSubmission;
  attemptNumber: 1 | 2;
  forceReveal?: boolean;
  responseTimeMs?: number;
}): FeedbackEvaluation {
  const { exercise, submission, attemptNumber, forceReveal = false, responseTimeMs = 5000 } = params;
  if (exercise.type === 'shadowing_speak') {
    return { status: 'practice_completed', revealAnswer: false, requeueAtEnd: false,
      explanation: 'Đã hoàn thành lượt luyện nhắc lại.' };
  }

  if (forceReveal) {
    return {
      status: 'failed_reveal',
      revealAnswer: true,
      explanation: exercise.explicitExplanation,
      correctSummary: getExerciseCorrectSummary(exercise),
      fsrsGrade: 1,
      requeueAtEnd: true,
    };
  }

  const check = checkExerciseCorrectness(exercise, submission);
  if (check.ungraded) {
    return { status: 'practice_completed', revealAnswer: false, requeueAtEnd: false,
      explanation: 'Đã lưu lượt luyện. Mẫu chấm hiện tại chưa bao phủ cách giới thiệu này.' };
  }
  if (check.isCorrect) {
    const wrongAttempts = attemptNumber === 1 ? 0 : 1;
    const grade = autoGradeAttempt({
      wrongAttempts,
      usedReveal: false,
      stage: exercise.stage,
      responseTimeMs,
    });
    return {
      status: attemptNumber === 1 ? 'passed_first_try' : 'passed_self_repair',
      revealAnswer: true,
      explanation: exercise.explicitExplanation,
      fsrsGrade: grade,
      requeueAtEnd: false,
    };
  }

  if (attemptNumber === 1) {
    return {
      status: 'prompt_retry',
      revealAnswer: false,
      hint: check.customHint ?? exercise.promptHint,
    };
  }

  return {
    status: 'failed_reveal',
    revealAnswer: true,
    explanation: exercise.explicitExplanation,
    correctSummary: getExerciseCorrectSummary(exercise),
    fsrsGrade: 1,
    requeueAtEnd: true,
  };
}

export function inferExerciseErrorCategory(ex: Exercise): ErrorCategory {
  if (ex.type === 'hvpt_minimal_pair') return ex.contrastCategory === 'liaison' ? 'batchim_nl' : ex.contrastCategory;
  if (ex.type === 'particle_contrast' || (ex.targetGrammarIds && ex.targetGrammarIds.length > 0)) {
    return 'particles';
  }
  return 'general';
}

export function getAllExercises(): Exercise[] {
  const u0 = unit0Data.lessons.flatMap((l) => l.exercises);
  const u1 = unit1Data.lessons.flatMap((l) => l.exercises);
  return [...u0, ...u1];
}

/**
 * Builds an interleaved smart practice queue prioritizing due FSRS cards,
 * Vietnamese L1 contrast drills (HVPT + particles), and unlearned items.
 */
export function buildDailySmartSession(
  cards: FsrsCardState[],
  now = Date.now(),
  maxItems = 8
): Exercise[] {
  const all = getAllExercises();
  const dueIds = new Set(
    cards
      .filter((c) => {
        const elapsed = Math.max(0, (now - c.lastReviewAt) / MS_PER_DAY);
        return c.dueAt <= now || retrievability(elapsed, c.stability) < 0.9;
      })
      .sort((a, b) => {
        const ra = retrievability((now - a.lastReviewAt) / MS_PER_DAY, a.stability);
        const rb = retrievability((now - b.lastReviewAt) / MS_PER_DAY, b.stability);
        return ra - rb;
      })
      .map((c) => c.itemId)
  );

  const dueExercises: Exercise[] = all.filter(
    (ex) => ex.targetVocabIds?.some((id) => dueIds.has(id)) ?? false
  );
  const contrastExercises: Exercise[] = all.filter(
    (ex) => ex.type === 'hvpt_minimal_pair' || ex.type === 'particle_contrast' || ex.type === 'context_cloze'
  );
  const remaining: Exercise[] = all.filter(
    (ex) => !dueExercises.includes(ex) && !contrastExercises.includes(ex)
  );

  const picked: Exercise[] = [];
  const seen = new Set<string>();
  const pushUnique = (list: Exercise[], limit: number) => {
    for (const ex of list) {
      if (picked.length >= maxItems || limit <= 0) break;
      if (!seen.has(ex.id)) {
        seen.add(ex.id);
        picked.push(ex);
        limit--;
      }
    }
  };

  pushUnique(dueExercises, 3);
  pushUnique(contrastExercises, 3);
  pushUnique(remaining, maxItems - picked.length);

  return picked;
}
