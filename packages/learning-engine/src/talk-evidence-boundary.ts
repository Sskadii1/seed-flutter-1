import type { TalkPedagogicalAction, TalkSessionState } from '@seed/schema';

export interface TalkTranscription {
  text?: string;
  finished?: boolean;
}

export function createTalkTranscriptTracker(makeId: () => string) {
  let id = makeId();
  let revision = 0;
  let lastFinal: { id: string; revision: number; text: string } | null = null;
  let hasInterim = false;
  return {
    observe(input: TalkTranscription, interim = false) {
      const text = input.text?.trim();
      if (!text) return null;
      if (interim || input.finished !== true) {
        if (!hasInterim) {
          hasInterim = true;
          if (lastFinal) id = makeId();
          revision += 1;
        }
        return { id, revision, text, final: false as const };
      }
      if (!hasInterim && lastFinal?.text === text) return null;
      if (!hasInterim && lastFinal) id = makeId();
      hasInterim = false;
      lastFinal = { id, revision: ++revision, text };
      return { ...lastFinal, final: true as const };
    },
    current() { return hasInterim ? null : lastFinal; },
    invalidate() {
      hasInterim = false;
      lastFinal = null;
      id = makeId();
      revision += 1;
    },
  };
}

export function approveTalkToolActions(
  actions: TalkPedagogicalAction[],
  source: TalkSessionState,
  current: TalkSessionState,
  sourceStillCurrent: boolean
): TalkPedagogicalAction[] {
  if (!sourceStillCurrent || source.lifecycleIds.sessionId !== current.lifecycleIds.sessionId ||
      source.lifecycleIds.userTurnId !== current.lifecycleIds.userTurnId ||
      source.activeTopic !== current.activeTopic) return [];
  return actions.filter((action) =>
    action.sessionId === source.lifecycleIds.sessionId &&
    action.sourceUtteranceId === source.lifecycleIds.userTurnId &&
    action.contextRevision === source.lifecycleIds.transcriptRevision &&
    action.intendedTiming === 'immediate' &&
    !['RECORD_VERIFIED_LEARNING_EVIDENCE', 'CREATE_REVIEW_ITEM', 'REQUEST_ACOUSTIC_ASSESSMENT'].includes(action.type) &&
    (current.preferences.correctionIntensity !== 'gentle' || action.type !== 'EXPLAIN_GRAMMAR' || action.priority <= 1) &&
    !current.pendingEvents.some((event) =>
      event.sourceUtteranceId === action.sourceUtteranceId &&
      event.kind === 'self_correction' && event.conceptId === action.conceptId) &&
    // Delegated text proposals do not establish the reliability of a transcript.
    (!['RECAST', 'EXPLAIN_GRAMMAR'].includes(action.type) ||
      (action.evidenceGates.recognitionReliability.passed &&
        action.evidenceGates.recognitionReliability.confidence !== null &&
        action.evidenceGates.linguisticReliability.passed))
  ).slice(0, 1);
}
