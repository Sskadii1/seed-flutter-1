import type {
  LearningObservation, LearningOutcome, TalkLearningEvent, WonderLearningEvent,
  WonderRecognitionRegion, WonderStroke,
} from '@seed/schema';
import { CONCEPTS, resolveConceptId } from './concept-catalogue';
import { LEARNING_POLICY_VERSION, VERIFIED_PRODUCTION_RUBRIC } from './learning-evidence';

export function boardObservation(
  learnerScope: string, event: WonderLearningEvent
): LearningObservation {
  const canonical = [...new Set(event.conceptIds.map(resolveConceptId).filter((id) => id !== null))];
  const conceptId = canonical.length === 1 ? canonical[0] : null;
  const verified = event.verifiedInk === true && conceptId !== null;
  const independent = event.eventType === 'successful_independent_usage' &&
    event.evidenceKind === 'independent_usage' && verified;
  const outcome: LearningOutcome =
    event.eventType === 'recognition_uncertainty' ? 'RECOGNITION_UNCERTAIN'
      : event.evidenceKind === 'copied_answer' ? 'DEMONSTRATION_REPETITION'
      : event.evidenceKind === 'guided_self_correction' ? 'GUIDED_REPAIR'
      : event.eventType === 'self_correction_completed' ? 'SELF_CORRECTION'
      : independent ? 'INDEPENDENT_SUCCESS'
      : event.eventType === 'exercise_completed' ? 'COMPLETION_ONLY' : 'EXPOSURE';
  return {
    learnerScope, source: 'board', sourceId: event.boardId,
    attemptId: event.sourceRegionId ?? event.idempotencyKey ?? event.eventId,
    revision: event.sourceRevision ?? 0, finality: 'final',
    conceptId, skill: 'written-production', itemId: null, taskId: null, assessment: 'production',
    recognition: verified ? 'verified' : 'unknown', targetVerified: verified,
    assistance: independent ? 'none' : event.evidenceKind === 'copied_answer' ? 'model' : 'unknown',
    outcome, provenance: verified ? 'verified-ink' : 'activity',
    rubricVersion: verified ? VERIFIED_PRODUCTION_RUBRIC : null, policyVersion: LEARNING_POLICY_VERSION,
    occurredAt: event.timestamp, consent: 'local-learning-metadata', retention: 'metadata-only',
    novelTask: false, recallRating: null,
  };
}

// With an explicitly supplied target, a user-confirmed, independently written exact
// vocabulary form can be assessed. Confirmation alone never verifies open grammar.
export function bindBoardEvidence(
  event: WonderLearningEvent, regions: WonderRecognitionRegion[], strokes: WonderStroke[], revision: number
): WonderLearningEvent {
  if (!event.confirmed || event.evidenceKind !== 'independent_usage' ||
      event.eventType !== 'successful_independent_usage') return event;
  const concept = event.conceptIds.length === 1 ? resolveConceptId(event.conceptIds[0]) : null;
  const target = concept ? CONCEPTS.get(concept) : undefined;
  if (target?.kind !== 'vocab') return event;
  const normalized = (text: string) => text.trim().normalize('NFC');
  const matches = regions.filter((region) => region.boardId === event.boardId &&
    region.revision === revision && region.recognitionStatus === 'RECOGNIZED' &&
    region.completeness === 'complete' && region.provenance === 'user_confirmed' &&
    normalized(region.recognizedText) === normalized(event.recognizedText) &&
    normalized(region.recognizedText) === normalized(target.label) && region.strokeIds.length > 0 &&
    region.strokeIds.every((id) => strokes.some((s) => s.id === id && !s.deleted && s.provenance === 'freehand_ink')));
  return matches.length === 1
    ? { ...event, sourceRegionId: matches[0].regionId, sourceRevision: matches[0].contentRevision, verifiedInk: true }
    : event;
}

export function talkObservation(
  learnerScope: string, event: TalkLearningEvent
): LearningObservation {
  const conceptId = resolveConceptId(event.conceptId);
  let outcome: LearningOutcome = 'RECOGNITION_UNCERTAIN';
  if (event.kind === 'repetition_after_demo') outcome = 'DEMONSTRATION_REPETITION';
  if (event.kind === 'correct_with_hint') outcome = 'ASSISTED_SUCCESS';
  if (event.kind === 'self_correction') outcome = 'SELF_CORRECTION';
  return {
    learnerScope, source: 'talk', sourceId: event.sessionId, attemptId: event.sourceUtteranceId,
    revision: event.sourceRevision ?? 0, finality: event.finality ?? 'unknown',
    conceptId, skill: 'spoken-production', itemId: null, taskId: null, assessment: 'production',
    recognition: 'unknown', targetVerified: false,
    assistance: outcome === 'DEMONSTRATION_REPETITION' ? 'model' : outcome === 'ASSISTED_SUCCESS' ? 'prompt' : 'unknown',
    outcome, provenance: 'provider-transcript', rubricVersion: null,
    policyVersion: LEARNING_POLICY_VERSION, occurredAt: event.timestamp,
    consent: 'local-learning-metadata', retention: 'metadata-only', novelTask: false, recallRating: null,
  };
}
