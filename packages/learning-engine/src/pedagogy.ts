import type {
  AdaptiveAiProfile, AssistanceLevel, PedagogyAction, PedagogyMode, PedagogySource, PedagogyStrategy,
} from '@seed/schema';

export const PEDAGOGY_POLICY_VERSION = 'seed-pedagogy-v1';

export const STRATEGY_REGISTRY = {
  WAIT: [0, 'none', ['R20', 'R39']], CONTINUE: [0, 'continue', ['R23', 'R25']],
  NO_ACTION: [0, 'none', ['R20']], ABSTAIN: [0, 'none', ['R34', 'R36', 'R37']],
  DIRECT_TEACHING: [5, 'observe', ['R14', 'R16', 'R17']],
  ELICIT_RETRIEVAL: [0, 'retrieve', ['R01', 'R02', 'R03', 'R04']],
  PROVIDE_HINT: [1, 'repair', ['R14', 'R16']],
  CONTRAST_EXAMPLES: [4, 'understand', ['R08', 'R17']],
  ASK_SELF_EXPLANATION: [0, 'understand', ['R01']],
  REDUCE_ASSISTANCE: [0, 'retrieve', ['R14']],
  OFFER_TRANSFER_TASK: [0, 'transfer', ['R05']],
  RECAST: [5, 'continue', ['R18', 'R19']], EXPLICIT_CORRECTION: [5, 'repair', ['R18', 'R19']],
  ELICIT_SELF_CORRECTION: [1, 'repair', ['R18', 'R19']],
  METALINGUISTIC_FEEDBACK: [3, 'repair', ['R18', 'R19', 'R21']],
  CLARIFY_INTENT: [0, 'continue', ['R18', 'R23']], REPEAT_ERROR: [1, 'repair', ['R18']],
} as const satisfies Record<PedagogyStrategy, readonly [AssistanceLevel, PedagogyAction['opportunity'], readonly string[]]>;

export type PedagogyContext = {
  source: PedagogySource;
  mode: PedagogyMode;
  modality: 'learn' | 'review' | 'board' | 'talk';
  knowledge: 'not-introduced' | 'insufficient' | 'introduced' | 'demonstrated';
  prerequisitesMet: boolean;
  assistance: AssistanceLevel;
  recognition: 'verified' | 'uncertain' | 'unknown' | 'not-applicable';
  judgment: 'confirmed-error' | 'valid' | 'self-repair' | 'no-response' | 'unknown';
  feedback: 'gentle' | 'natural' | 'intensive';
  interaction: 'thinking' | 'speaking' | 'ready';
  now: number;
  help?: 'hint' | 'answer' | 'examples' | 'why' | 'transfer';
  grounded?: boolean;
  communicativeBreakdown?: boolean;
  recurringDifficulty?: boolean;
  repeatingVerifiedFormRequested?: boolean;
  transferAvailable?: boolean;
  componentCueAvailable?: boolean;
};

export function pedagogicalKnowledge(profile: AdaptiveAiProfile, source: PedagogySource, introduced: boolean): PedagogyContext['knowledge'] {
  const evidence = profile.evidenceSkills?.[JSON.stringify([source.conceptId, source.skill])];
  // Require more than one scoped observation. This is a policy heuristic, not a mastery threshold.
  if (evidence && evidence.attempts >= 2 && evidence.pKnown >= 0.65) return 'demonstrated';
  if (evidence || introduced) return 'introduced';
  return 'not-introduced';
}

function actionFor(context: PedagogyContext, strategy: PedagogyStrategy, reason: string,
  timing: PedagogyAction['timing'] = 'AFTER_TURN', assistance: AssistanceLevel = STRATEGY_REGISTRY[strategy][0]): PedagogyAction {
  const [, opportunity, researchIds] = STRATEGY_REGISTRY[strategy];
  const { source, mode, now } = context;
  return {
    id: JSON.stringify([source.sessionId, source.sourceId, source.revision, strategy]),
    policyVersion: PEDAGOGY_POLICY_VERSION, source: { ...source }, mode, assistance,
    timing, opportunity, reason, strategy, researchIds: [...researchIds],
    validity: { createdAt: now, expiresAt: now + (context.modality === 'talk' ? 15_000 : 30 * 60_000) },
  };
}

export function selectPedagogicalAction(context: PedagogyContext): PedagogyAction {
  const choose = (strategy: PedagogyStrategy, reason: string,
    timing?: PedagogyAction['timing'], assistance?: AssistanceLevel) => actionFor(context, strategy, reason, timing, assistance);
  const { mode, modality, judgment, knowledge, help, recognition, assistance } = context;
  const conversation = mode === 'FREE_CONVERSATION' || mode === 'TASK_BASED_CONVERSATION';
  if (modality === 'board' && !context.grounded) return choose('ABSTAIN', 'target-unbound', 'SUPPRESSED');
  if (mode === 'INDEPENDENT_ASSESSMENT' || mode === 'TRANSFER_ASSESSMENT') {
    return choose('NO_ACTION', 'assessment-without-coaching', 'SUPPRESSED');
  }
  if (help === 'answer') return choose('DIRECT_TEACHING', 'requested-explanation', 'ON_REQUEST');
  if (help === 'examples' && modality !== 'talk') return choose('CONTRAST_EXAMPLES', 'requested-examples', 'ON_REQUEST');
  if (help === 'why') return choose('ASK_SELF_EXPLANATION', 'optional-reflection', 'ON_REQUEST');
  if (context.interaction !== 'ready') return choose('WAIT', 'allow-learner-turn', 'SUPPRESSED');
  if (judgment === 'self-repair') return choose(conversation ? 'CONTINUE' : 'REDUCE_ASSISTANCE', 'repair-already-complete');
  if (recognition === 'uncertain' || recognition === 'unknown') {
    return choose(context.communicativeBreakdown ? 'CLARIFY_INTENT' : 'ABSTAIN', 'recognition-unverified',
      context.communicativeBreakdown ? 'NATURAL_PAUSE' : 'SUPPRESSED');
  }
  if (help === 'transfer' && context.transferAvailable && context.prerequisitesMet && assistance === 0) {
    return choose('OFFER_TRANSFER_TASK', 'held-out-target-available', 'AFTER_TASK');
  }
  if (judgment === 'valid') return choose(conversation ? 'CONTINUE' : 'NO_ACTION', 'valid-response');
  if (conversation && judgment !== 'confirmed-error') return choose('CONTINUE', 'follow-meaning');
  if (mode === 'EXPLORATION' && !help) return choose('NO_ACTION', 'free-exploration', 'SUPPRESSED');
  if (conversation && context.communicativeBreakdown) return choose('CLARIFY_INTENT', 'meaning-needs-clarification', 'NATURAL_PAUSE');
  if (mode === 'FREE_CONVERSATION' && context.feedback !== 'intensive' && !context.recurringDifficulty) {
    return choose(context.feedback === 'gentle' ? 'NO_ACTION' : 'RECAST', 'preserve-conversation',
      context.feedback === 'gentle' ? 'SESSION_REVIEW' : 'NATURAL_PAUSE');
  }
  if (knowledge === 'not-introduced' || !context.prerequisitesMet) {
    return choose(judgment === 'confirmed-error' ? 'EXPLICIT_CORRECTION' : 'DIRECT_TEACHING', 'teach-before-retrieval');
  }
  if (help === 'hint' || judgment === 'confirmed-error' || judgment === 'no-response') {
    const timing = conversation ? 'NATURAL_PAUSE' : 'AFTER_TURN';
    if (context.repeatingVerifiedFormRequested && judgment === 'confirmed-error') return choose('REPEAT_ERROR', 'highlight-verified-form', timing);
    if (assistance >= 3) return choose('EXPLICIT_CORRECTION', 'reveal-after-support', timing);
    if (assistance === 1 && context.componentCueAvailable) return choose('PROVIDE_HINT', 'focused-component-cue', timing, 2);
    if (assistance >= 1 || context.recurringDifficulty) return choose('METALINGUISTIC_FEEDBACK', 'name-relevant-rule', timing);
    if (knowledge === 'demonstrated' && judgment === 'confirmed-error') return choose('ELICIT_SELF_CORRECTION', 'allow-self-repair', timing);
    return choose('PROVIDE_HINT', 'minimal-useful-cue', timing);
  }
  return choose('ELICIT_RETRIEVAL', 'previously-introduced-target');
}

export type PedagogyDelivery = 'ready' | 'deferred' | 'suppressed' | 'expired' | 'duplicate';

export function checkPedagogyDelivery(action: PedagogyAction, current: PedagogySource,
  boundary: PedagogyAction['timing'], now: number, delivered?: ReadonlySet<string>): PedagogyDelivery {
  if (delivered?.has(action.id)) return 'duplicate';
  if (now > action.validity.expiresAt || action.timing === 'EXPIRED' ||
      (Object.keys(action.source) as (keyof PedagogySource)[]).some((key) => action.source[key] !== current[key])) return 'expired';
  if (action.timing === 'SUPPRESSED') return 'suppressed';
  return action.timing === boundary ? 'ready' : 'deferred';
}

export function pedagogicalAssistance(level: AssistanceLevel): 'none' | 'prompt' | 'model' {
  return level === 0 ? 'none' : level === 5 ? 'model' : 'prompt';
}
