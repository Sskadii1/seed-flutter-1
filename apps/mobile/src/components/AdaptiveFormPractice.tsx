import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { AdaptivePractice, AssistanceLevel, LearningOutcome, PedagogyAction, PedagogySource } from '@seed/schema';
import {
  checkPedagogyDelivery, matchesCurriculumForm, pedagogicalAssistance, selectPedagogicalAction, type PedagogyContext,
} from '@seed/learning-engine';
import type { ExerciseCompletion } from './ExerciseView';
import { HangulKeyboard } from './HangulKeyboard';
import { TactileButton } from './SeedArt';

type Props = {
  practice: AdaptivePractice; source: PedagogySource; knowledge: PedagogyContext['knowledge'];
  review: boolean; transferAvailable: boolean; onComplete: (completion: ExerciseCompletion) => void;
  onOpenTransfer: () => Promise<boolean>;
};
type Stage = 'introduction' | 'training' | 'retry-ready' | 'retry' | 'transfer-ready' | 'transfer' | 'done';

// Session metadata only. Eviction cannot affect the learner snapshot or receipt ledger.
function logDelivery(decision: PedagogyAction, status: 'presented' | 'responded', response?: string) {
  try {
    const key = 'seed_pedagogy_session_v1';
    const storage = globalThis.sessionStorage;
    if (!storage) return;
    const value: unknown = JSON.parse(storage.getItem(key) ?? '[]');
    const history = Array.isArray(value) ? value : [];
    const entry = { id: decision.id, policy: decision.policyVersion, concept: decision.source.conceptId,
      mode: decision.mode, strategy: decision.strategy, reason: decision.reason, timing: decision.timing,
      assistance: decision.assistance, status, response };
    if (history.some((row) => row?.id === entry.id && row.status === status && row.response === response)) return;
    storage.setItem(key, JSON.stringify([...history.slice(-99), entry]));
  } catch {
    // Optional process metadata is independent of saving the exercise.
  }
}

export function AdaptiveFormPractice({ practice, source, knowledge, review, transferAvailable, onComplete, onOpenTransfer }: Props) {
  const turn = useRef(0);
  const first = useRef<{ outcome: LearningOutcome; level: AssistanceLevel; at: number } | null>(null);
  const [assistance, setAssistance] = useState<AssistanceLevel>(0);
  const [answer, setAnswer] = useState('');
  const [tokens, setTokens] = useState<string[]>([]);
  const [keyboard, setKeyboard] = useState(false);
  const [followup, setFollowup] = useState<{ outcome: LearningOutcome; level: AssistanceLevel }>();
  const [transfer, setTransfer] = useState<ExerciseCompletion['transferResponse']>();
  const [feedback, setFeedback] = useState('');
  const [opening, setOpening] = useState(false);
  const pendingOpen = useRef(false);
  const makeDecision = (fields: Partial<PedagogyContext> = {}) => selectPedagogicalAction({
    source: { ...source, revision: turn.current }, mode: review ? 'REVIEW' : knowledge === 'not-introduced' ? 'TEACH_NEW_CONCEPT' : 'INDEPENDENT_RETRIEVAL',
    modality: review ? 'review' : 'learn', knowledge, prerequisitesMet: true, assistance,
    recognition: 'not-applicable', judgment: 'unknown', feedback: 'natural', interaction: 'ready',
    now: Date.now(), transferAvailable, componentCueAvailable: Boolean(practice.cues.component), ...fields,
  });
  const [decision, setDecision] = useState(() => makeDecision());
  const [stage, setStage] = useState<Stage>(() => decision.strategy === 'DIRECT_TEACHING' ? 'introduction' : 'training');
  useEffect(() => { logDelivery(decision, 'presented'); }, [decision]);

  const show = (next: PedagogyAction) => {
    const current = { ...source, revision: turn.current };
    if (checkPedagogyDelivery(next, current, next.timing, Date.now()) === 'ready') setDecision(next);
  };
  const clearInput = () => { setAnswer(''); setTokens([]); };
  const help = (request: 'hint' | 'answer' | 'examples', judgment: PedagogyContext['judgment']) => {
    turn.current += 1;
    const next = makeDecision({ help: request, judgment, mode: 'DIRECT_HELP_REQUEST',
      knowledge: knowledge === 'not-introduced' ? 'introduced' : knowledge });
    show(next);
    setAssistance((old) => Math.max(old, next.assistance) as AssistanceLevel);
    if (next.assistance === 5) {
      if (!first.current) first.current = { outcome: 'NO_RESPONSE', level: 5, at: Date.now() };
      setFeedback(`${practice.training.answers.join(' / ')}. ${practice.training.explanationVi}`);
      setStage('retry-ready');
    } else {
      setFeedback(request === 'examples' ? practice.cues.contrast
        : next.assistance === 2 ? practice.cues.component ?? practice.cues.rule
        : next.assistance <= 1 ? practice.cues.goal : practice.cues.rule);
    }
  };

  const submitTraining = () => {
    const correct = matchesCurriculumForm(answer, practice.training.answers);
    const isFirst = first.current === null;
    if (isFirst) first.current = { at: Date.now(), level: assistance, outcome: assistance === 0
      ? correct ? 'INDEPENDENT_SUCCESS' : 'INDEPENDENT_ERROR'
      : correct ? 'ASSISTED_SUCCESS' : 'COMPLETION_ONLY' };
    logDelivery(decision, 'responded', correct ? (assistance ? 'assisted' : 'independent') : 'error');
    if (!correct) {
      help('hint', 'confirmed-error');
      return;
    }
    if (!isFirst) setFollowup({ outcome: 'GUIDED_REPAIR', level: assistance });
    setFeedback(practice.training.explanationVi);
    turn.current += 1;
    if (assistance) {
      show(makeDecision({ judgment: 'self-repair' }));
      setStage('retry-ready');
    } else if (isFirst && !review && transferAvailable) {
      show(makeDecision({ help: 'transfer', judgment: 'valid' }));
      setStage('transfer-ready');
    } else setStage('done');
  };

  const submitNewItem = () => {
    if (stage === 'transfer') {
      const verified = matchesCurriculumForm(answer, practice.transfer.answers);
      setTransfer({ answer, occurredAt: Date.now() });
      logDelivery(decision, 'responded', verified ? 'transfer-correct' : 'transfer-error');
      setFeedback(`${verified ? 'Đúng.' : 'Chưa đúng.'} ${practice.transfer.explanationVi}`);
    } else {
      const correct = matchesCurriculumForm(answer, practice.retry.answers);
      logDelivery(decision, 'responded', correct ? 'unaided-practice-retry' : 'retry-error');
      setFeedback(`${correct ? 'Đúng.' : 'Chưa đúng.'} ${practice.retry.explanationVi}`);
    }
    setStage('done');
  };

  const finish = () => {
    const initial = first.current;
    if (!initial) return;
    onComplete({ attemptId: source.sourceId, firstObservedAt: initial.at, outcome: initial.outcome,
      assistance: pedagogicalAssistance(initial.level), wrongAttempts: initial.outcome === 'INDEPENDENT_ERROR' ? 1 : 0,
      followupOutcome: followup?.outcome, followupAssistance: followup && pedagogicalAssistance(followup.level),
      transferResponse: transfer, practiceRubricVersion: practice.rubricVersion, requeueAtEnd: false });
  };

  if (stage === 'introduction') return <View style={styles.panel}>
    <Text style={styles.prompt}>{practice.titleVi}</Text>
    <Text>{practice.grammar.selectionVi}</Text>
    {practice.grammar.examples.map(({ ko, vi }) => <Text key={ko}>{ko} {vi}</Text>)}
    <TactileButton label="Thử tự nhớ" onPress={() => {
      turn.current += 1;
      show(makeDecision({ knowledge: 'introduced', mode: 'INDEPENDENT_RETRIEVAL' }));
      setStage('training');
    }} />
  </View>;

  const answering = stage === 'training' || stage === 'retry' || stage === 'transfer';
  const awaitingFirstAttempt = practice.source.origin !== 'seed-phase2-baseline' && first.current === null;
  const openTransfer = async () => {
    if (pendingOpen.current) return;
    pendingOpen.current = true;
    setOpening(true);
    try {
      if (await onOpenTransfer()) {
        clearInput(); setFeedback(''); setStage('transfer');
      } else {
        setFeedback('Chưa mở được bài ở ngữ cảnh mới. Bạn có thể lưu lượt luyện hiện tại.');
        setStage('done');
      }
    } finally {
      pendingOpen.current = false;
      setOpening(false);
    }
  };
  return <View style={styles.panel}>
    {answering && <>
      <Text style={styles.prompt}>{stage === 'training' ? practice.training.promptVi : stage === 'retry' ? practice.retry.promptVi : practice.transfer.promptVi}</Text>
      <TextInput value={answer} editable autoCorrect={false} accessibilityLabel={practice.inputLabel} style={styles.input}
        onChangeText={(value) => { setAnswer(value); setTokens([]); }} />
      <TactileButton label={keyboard ? 'Ẩn bàn phím Hàn' : 'Bàn phím Hàn'} variant="sand" onPress={() => setKeyboard(!keyboard)} />
      {keyboard && <HangulKeyboard tokens={tokens} onChangeTokens={(next, composed) => { setTokens(next); setAnswer(composed); }} />}
      <TactileButton label="Kiểm tra" disabled={!answer.trim()} onPress={stage === 'training' ? submitTraining : submitNewItem} />
    </>}
    {feedback !== '' && <Text accessibilityLiveRegion="polite">{feedback}</Text>}
    {stage === 'training' && <View style={styles.actions}>
      <TactileButton label="Gợi ý" variant="sand" disabled={awaitingFirstAttempt} onPress={() => help('hint', 'no-response')} />
      <TactileButton label="So sánh ví dụ" variant="sand" disabled={awaitingFirstAttempt} onPress={() => help('examples', 'no-response')} />
      <TactileButton label="Xem đáp án" variant="sand" onPress={() => help('answer', 'no-response')} />
    </View>}
    {stage === 'retry-ready' && <TactileButton label="Thử lại không gợi ý" variant="sand" onPress={() => {
      clearInput(); setFeedback(''); setAssistance(0); turn.current += 1;
      show(makeDecision({ assistance: 0, knowledge: 'introduced', judgment: 'self-repair' }));
      setStage('retry');
    }} />}
    {stage === 'transfer-ready' && <TactileButton label="Thử ngữ cảnh mới" variant="sand" disabled={opening} onPress={openTransfer} />}
    {stage === 'done' && !transfer && <TactileButton label="Tự giải thích" variant="sand" onPress={() => {
      turn.current += 1;
      show(makeDecision({ help: 'why' }));
      setFeedback('Bạn có thể giải thích vì sao mình chọn dạng đó, hoặc tự nêu một ví dụ khác.');
    }} />}
    {(stage === 'retry-ready' || stage === 'transfer-ready' || stage === 'done') && <TactileButton label="Tiếp tục" disabled={opening} onPress={finish} />}
  </View>;
}

const styles = StyleSheet.create({
  panel: { gap: 12, padding: 16, borderRadius: 16, backgroundColor: '#F5EFE6' },
  prompt: { fontSize: 19, fontWeight: '700', color: '#30241D' },
  input: { padding: 12, borderWidth: 1, borderColor: '#B3A59A', borderRadius: 9, backgroundColor: '#FFFFFF', fontSize: 22 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
