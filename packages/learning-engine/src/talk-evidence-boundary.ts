import type { AdaptiveAiProfile, TalkPedagogicalAction, TalkSessionState } from '@seed/schema';
import { resolveConceptId } from './concept-catalogue';
import { checkPedagogyDelivery, pedagogicalKnowledge, selectPedagogicalAction } from './pedagogy';

export interface TalkTranscription {
  text?: string;
  finished?: boolean;
}

export interface TalkAudioRange {
  start: number;
  end: number;
}

export function createTalkTranscriptTracker(makeId: () => string) {
  let id = makeId();
  let revision = 0;
  let lastFinal: { id: string; revision: number; text: string } | null = null;
  let hasInterim = false;
  let activityStart: number | null = null;
  let lastAudioEnd = -1;
  let resumed = false;
  let canAcceptInitial = true;

  function openTurn() {
    if (lastFinal || hasInterim) id = makeId();
    lastFinal = null;
    hasInterim = false;
    revision += 1;
  }

  return {
    beginActivity(start: number) {
      if (!Number.isFinite(start) || start < 0 || start <= (activityStart ?? -1) || start < lastAudioEnd) return;
      if (lastFinal || (hasInterim && activityStart !== null)) openTurn();
      activityStart = start;
    },
    observe(input: TalkTranscription, interim = false, audio?: TalkAudioRange) {
      const text = typeof input.text === 'string' ? input.text.trim() : '';
      if (!text) return null;
      if (audio && (audio.start < lastAudioEnd || audio.end <= (activityStart ?? -1) ||
          (resumed && activityStart === null))) return null;
      if (interim || input.finished !== true) {
        // An interim without offsets is useful as a caption, but alone cannot
        // disambiguate an unbound final replay after a finalized turn.
        if (lastFinal) openTurn();
        if (!hasInterim) {
          hasInterim = true;
          revision += 1;
        }
        return { id, revision, text, final: false as const };
      }
      if (!audio && !canAcceptInitial) return null;
      if (lastFinal) openTurn();
      if (audio) lastAudioEnd = audio.end;
      canAcceptInitial = false;
      hasInterim = false;
      lastFinal = { id, revision: ++revision, text };
      return { ...lastFinal, final: true as const };
    },
    current() { return hasInterim ? null : lastFinal; },
    reset(resuming = false) {
      openTurn();
      activityStart = null;
      // On resumption the same transcript can be delivered again. Retain the prior
      // offset watermark and require a new voice activity before using resumed input.
      if (!resuming) lastAudioEnd = -1;
      resumed = resuming;
      canAcceptInitial = !resuming;
    },
  };
}

export function approveTalkToolActions(
  actions: TalkPedagogicalAction[],
  source: TalkSessionState,
  current: TalkSessionState,
  sourceStillCurrent: boolean,
  options?: Parameters<typeof adaptTalkFeedback>[2],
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
  ).flatMap((action) => {
    const accepted = adaptTalkFeedback(action, current, options);
    return accepted ? [accepted] : [];
  }).slice(0, 1);
}

export const TOPIC_TALK_PRACTICE = 'topic-particle-practice';

export function adaptTalkFeedback(proposal: TalkPedagogicalAction, session: TalkSessionState, options: {
  profile?: AdaptiveAiProfile; learnerScope?: string; recognitionVerified?: boolean; directHelp?: boolean; now?: number;
} = {}): TalkPedagogicalAction | null {
  const correction = proposal.type === 'RECAST' || proposal.type === 'EXPLAIN_GRAMMAR';
  const optionalSuggestion = proposal.type === 'SUGGEST_NATURAL_EXPRESSION' || proposal.type === 'SUGGEST_REGISTER';
  if (!correction && !optionalSuggestion) return proposal;
  const now = options.now ?? Date.now();
  if (now - proposal.createdAt > 15_000 || proposal.createdAt > now ||
      proposal.sessionId !== session.lifecycleIds.sessionId || proposal.sourceUtteranceId !== session.lifecycleIds.userTurnId ||
      proposal.contextRevision !== session.lifecycleIds.transcriptRevision) return null;
  // The proposal's own confidence is never independent verification of the incoming audio/text.
  if (!options.recognitionVerified || !proposal.evidenceGates.linguisticReliability.passed) return null;
  const source = {
    learnerScope: options.learnerScope ?? 'local-profile-v1', sessionId: proposal.sessionId,
    sourceId: proposal.sourceUtteranceId, revision: proposal.contextRevision,
    conceptId: proposal.conceptId && resolveConceptId(proposal.conceptId), skill: 'spoken-production' as const,
    taskId: null, topic: session.activeTopic, rubricVersion: null,
  };
  const taskMode = session.activeTopic === TOPIC_TALK_PRACTICE;
  const repaired = session.pendingEvents.some((event) => event.kind === 'self_correction' &&
    event.sourceUtteranceId === source.sourceId && event.conceptId === proposal.conceptId);
  const confirmedTurns = new Set(session.pendingEvents.filter((event) => event.confirmed &&
    event.kind === 'confirmed_grammar_error' && event.conceptId === proposal.conceptId).map((event) => event.sourceUtteranceId));
  const choice = selectPedagogicalAction({
    source, modality: 'talk', mode: taskMode ? 'TASK_BASED_CONVERSATION' : 'FREE_CONVERSATION',
    knowledge: options.profile ? pedagogicalKnowledge(options.profile, source, taskMode) : 'insufficient',
    prerequisitesMet: true, assistance: 0, recognition: 'verified',
    judgment: repaired ? 'self-repair' : optionalSuggestion || proposal.isNaturalAlternativeOnly ? 'valid' : 'confirmed-error',
    feedback: session.preferences.correctionIntensity,
    recurringDifficulty: confirmedTurns.size >= 2,
    interaction: session.waitingForUserPause || session.userAudio === 'hesitating' ? 'thinking' : session.userAudio === 'speaking' ? 'speaking' : 'ready',
    help: options.directHelp && !repaired && session.userAudio === 'silent' ? 'answer' : undefined, now,
  });
  const boundary = options.directHelp ? 'ON_REQUEST' : session.userAudio === 'silent' && session.aiAudio !== 'speaking'
    ? choice.timing === 'NATURAL_PAUSE' ? 'NATURAL_PAUSE' : 'AFTER_TURN' : 'SUPPRESSED';
  if (!['RECAST', 'EXPLICIT_CORRECTION', 'METALINGUISTIC_FEEDBACK', 'ELICIT_SELF_CORRECTION', 'PROVIDE_HINT', 'DIRECT_TEACHING'].includes(choice.strategy) ||
      checkPedagogyDelivery(choice, source, boundary, now) !== 'ready') return null;
  if (choice.assistance < 5) {
    return source.conceptId === 'g-topic-eun-neun' ? {
      ...proposal, type: 'PROVIDE_HINT', explanationVi: 'Thử kiểm tra âm cuối của danh từ rồi chọn lại trợ từ chủ đề.',
      hintVi: '', suggestedCorrection: '', exampleKo: '', exampleVi: '',
    } : null;
  }
  return { ...proposal, type: choice.strategy === 'RECAST' ? 'RECAST' : 'EXPLAIN_GRAMMAR' };
}
