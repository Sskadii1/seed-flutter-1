import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type {
  AdaptiveAiProfile,
  AdaptivePractice,
  DialogueLine,
  Exercise,
  ExplicitRule,
  GradedMicroStory,
  GrammarPoint,
  VocabItem,
} from '@seed/schema';
import {
  getAdaptivePractice, nextLessonPhase, pedagogicalKnowledge, selectRemedialExercise,
} from '@seed/learning-engine';
import { ExerciseView, type ExerciseCompletion } from '../components/ExerciseView';
import { AdaptiveFormPractice } from '../components/AdaptiveFormPractice';
import { RuleCard } from '../components/RuleCard';
import { GeometricBadge, TactileButton } from '../components/SeedArt';
import { SoundPreview } from '../components/SoundPreview';
import { speakKorean } from '../lib/speech';
import type { ExerciseOutcomeInput, RankerDecision } from '../store/learningStore';

export interface ActiveLessonSession {
  id: string;
  title: string;
  subtitle: string;
  explicitRules: Array<{
    title: string;
    summaryVi: string;
    vietnameseTrap: string;
    examples?: Array<{ ko: string; vi: string }>;
  }>;
  vocabPreview: VocabItem[];
  dialogue?: DialogueLine[];
  microStory?: GradedMicroStory;
  exercises: Exercise[];
  reviewCardKeys?: Record<string, string>;
  eligibleRemedialIds?: string[];
  rankerDecision?: RankerDecision;
  curriculumPilot?: boolean;
  checkpoint?: boolean;
  soundPreviewIds?: readonly string[];
  practiceOnly?: boolean;
}

interface LessonPlayerModalProps {
  session: ActiveLessonSession | null;
  aiProfile: AdaptiveAiProfile;
  learnerScope: string;
  completedLessonIds: readonly string[];
  canOpenTransfer: (transferId: string) => boolean;
  onOpenTransfer: (taskId: string, attemptId: string, sourceId: string) => Promise<boolean>;
  onCurriculumPractice: (modality: 'board' | 'talk', practice: AdaptivePractice, sourceSessionId: string) => void;
  onClose: () => void;
  onRecordExercise: (params: Omit<ExerciseOutcomeInput, 'category'>) => Promise<number | null>;
  onFinishLesson: (lessonId: string) => void;
  onHangulBoard: (sessionId: string) => void;
  onReview: () => void;
}

export function LessonPlayerModal({
  session,
  aiProfile,
  learnerScope,
  completedLessonIds,
  canOpenTransfer,
  onOpenTransfer,
  onCurriculumPractice,
  onClose,
  onRecordExercise,
  onFinishLesson,
  onHangulBoard,
  onReview,
}: LessonPlayerModalProps) {
  const [phase, setPhase] = useState<'intro' | 'exercises' | 'story' | 'done'>('intro');
  const [queue, setQueue] = useState<Exercise[]>([]);
  const [idx, setIdx] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [firstTryPasses, setFirstTryPasses] = useState(0);
  const [totalCompleted, setTotalCompleted] = useState(0);
  const [remedialCount, setRemedialCount] = useState(0);
  const [instanceId, setInstanceId] = useState('');
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const completedIndices = React.useRef(new Set<number>());
  const pendingIndices = React.useRef(new Set<number>());
  const activeSessionRef = React.useRef(session);
  activeSessionRef.current = session;

  React.useEffect(() => {
    if (session) {
      const hasIntro = session.explicitRules.length > 0 || session.vocabPreview.length > 0 || Boolean(session.soundPreviewIds?.length);
      setPhase(nextLessonPhase(hasIntro, Boolean(session.dialogue || session.microStory)));
      setInstanceId(globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
      completedIndices.current.clear();
      pendingIndices.current.clear();
      setVerifiedCount(0);
      setSaveFailed(false);
      setQueue([...session.exercises]);
      setIdx(0);
      setSessionXp(0);
      setFirstTryPasses(0);
      setTotalCompleted(0);
      setRemedialCount(0);
    }
  }, [session]);

  if (!session) return null;

  const currentExercise = queue[idx];
  const practice = getAdaptivePractice(currentExercise?.id, session.curriculumPilot);
  const practiceSource = practice ? {
    learnerScope, sessionId: instanceId, sourceId: `${instanceId}:${idx}`, revision: 0,
    conceptId: practice.conceptId, skill: practice.skill, taskId: practice.taskId,
    topic: practice.conceptId, rubricVersion: practice.rubricVersion,
  } : null;
  const handoffPractice = session.exercises.map((exercise) => getAdaptivePractice(exercise.id, session.curriculumPilot)).find(Boolean);
  const progressPct = Math.round(((idx + 1) / Math.max(1, queue.length)) * 100);

  const handleExerciseComplete = async (res: ExerciseCompletion) => {
    if (!currentExercise || completedIndices.current.has(idx) || pendingIndices.current.has(idx)) return;
    pendingIndices.current.add(idx);
    const repeated = queue.slice(0, idx).some((exercise) => exercise.id === currentExercise.id);
    const outcome = repeated && res.outcome === 'INDEPENDENT_SUCCESS' ? 'ASSISTED_SUCCESS'
      : repeated && res.outcome === 'INDEPENDENT_ERROR' ? 'COMPLETION_ONLY' : res.outcome;
    const earned = await onRecordExercise({
      exercise: currentExercise,
      source: session.reviewCardKeys?.[currentExercise.id] ? 'review' : 'learn',
      sourceId: session.id,
      reviewCardKey: session.reviewCardKeys?.[currentExercise.id],
      ...res,
      outcome,
      assistance: repeated ? 'model' : res.assistance ?? 'none',
    });
    if (activeSessionRef.current !== session) return;
    pendingIndices.current.delete(idx);
    if (earned === null) {
      setSaveFailed(true);
      return;
    }
    setSaveFailed(false);
    completedIndices.current.add(idx);
    setSessionXp((x) => x + earned);
    setTotalCompleted((c) => c + 1);
    if (outcome === 'INDEPENDENT_SUCCESS' || outcome === 'INDEPENDENT_ERROR') {
      setVerifiedCount((count) => count + 1);
      if (outcome === 'INDEPENDENT_SUCCESS') setFirstTryPasses((p) => p + 1);
    }

    let nextQueue = queue;
    if (res.requeueAtEnd && !session.checkpoint && !session.reviewCardKeys?.[currentExercise.id] && queue.length < session.exercises.length + 4) {
      // Offer a scoped scaffold and retry after the lesson's remaining tasks.
      if (remedialCount < 2) {
        const scaffold = selectRemedialExercise(currentExercise, aiProfile, session.eligibleRemedialIds ?? session.exercises.map((ex) => ex.id));
        if (scaffold && !queue.some((q) => q.id === scaffold.id)) {
          nextQueue = [...queue, scaffold, currentExercise];
          setRemedialCount((r) => r + 1);
        } else {
          nextQueue = [...queue, currentExercise];
        }
      } else {
        nextQueue = [...queue, currentExercise];
      }
      setQueue(nextQueue);
    }

    if (idx + 1 < nextQueue.length) {
      setIdx(idx + 1);
    } else {
      if (!session.practiceOnly && !session.checkpoint && !session.reviewCardKeys && session.id !== 'smart-daily' && session.id !== 'interleaved-drill') onFinishLesson(session.id);
      setPhase('done');
    }
  };

  return (
    <Modal visible={Boolean(session)} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>Đóng</Text>
          </Pressable>
          <View style={styles.progressWrap}>
            <Text style={styles.topTitle} numberOfLines={1}>
              {session.title}
            </Text>
            {phase === 'exercises' && (
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
              </View>
            )}
          </View>
          <View style={styles.xpBadge}>
            <GeometricBadge name="xp" size={20} />
            <Text style={styles.xpPill}>+{sessionXp}</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {phase === 'intro' && (
            <View>
              {session.explicitRules.map((r, i) => (
                <RuleCard
                  key={i}
                  title={r.title}
                  summaryVi={r.summaryVi}
                  vietnameseTrap={r.vietnameseTrap}
                  examples={r.examples}
                />
              ))}

              {session.vocabPreview.length > 0 && (
                <View style={styles.vocabBox}>
                  <Text style={styles.vocabHeader}>{session.curriculumPilot ? 'Từ vựng mới' : 'Từ vựng mới (chạm để nghe)'}</Text>
                  {session.vocabPreview.map((v, vIdx) => (
                    <Pressable
                      key={v.id}
                      style={[styles.vocabRow, vIdx === 0 && styles.vocabRowFirst]}
                      onPress={session.curriculumPilot ? undefined : () => speakKorean(v.hangul)}
                    >
                      <View style={styles.vocabTop}>
                        <Text style={styles.vocabKo}>{v.hangul}</Text>
                        <Text style={styles.badgeBatchim}>
                          {v.hasBatchim ? 'Có patchim' : 'Không patchim'}
                        </Text>
                      </View>
                      <Text style={styles.vocabVi}>{v.meaningVi}</Text>
                      {v.hanja && (
                        <Text style={styles.hanjaNote}>Hán–Việt: {v.hanja.hanViet}</Text>
                      )}
                    </Pressable>
                  ))}
                </View>
              )}

              {session.soundPreviewIds && <SoundPreview stimulusIds={session.soundPreviewIds} />}
              <TactileButton
                label="Bắt đầu luyện tập"
                variant="caramel"
                onPress={() => setPhase(nextLessonPhase(false, Boolean(session.dialogue || session.microStory)))}
              />
            </View>
          )}

          {phase === 'exercises' && currentExercise && (
            <View>
              <Text style={styles.stepLabel}>
                Câu {idx + 1} / {queue.length}
              </Text>
              {saveFailed && <Text>Chưa lưu được lượt học. Hãy thử tiếp tục lại.</Text>}
              {practice && practiceSource ? <AdaptiveFormPractice key={practiceSource.sourceId} source={practiceSource}
                practice={practice} review={Boolean(session.reviewCardKeys?.[currentExercise.id])}
                knowledge={pedagogicalKnowledge(aiProfile, practiceSource,
                  completedLessonIds.includes(practice.lessonId) || completedLessonIds.includes(session.id) ||
                  Boolean(session.reviewCardKeys?.[currentExercise.id]) ||
                  (session.id === practice.lessonId && session.explicitRules.length > 0))}
                transferAvailable={canOpenTransfer(practice.transfer.id)}
                onOpenTransfer={() => onOpenTransfer(practice.taskId, practiceSource.sourceId, session.id)}
                onComplete={handleExerciseComplete} /> :
                <ExerciseView key={`${instanceId}:${idx}`} attemptId={`${instanceId}:${idx}`}
                  exercise={currentExercise} assessmentOnly={session.checkpoint}
                  curriculumPilot={session.curriculumPilot} onComplete={handleExerciseComplete} />}
            </View>
          )}

          {phase === 'story' && (
            <View style={styles.storyContainer}>
              {session.dialogue && (
                <View style={styles.storyCard}>
                  <Text style={styles.storyTitle}>Hội thoại</Text>
                  {session.dialogue.map((line, i) => (
                    <Pressable
                      key={i}
                      style={styles.storyLine}
                      onPress={() => speakKorean(line.ko)}
                    >
                      <Text style={styles.speakerTag}>{line.speaker}</Text>
                      <Text style={styles.storyKo}>{line.ko}</Text>
                      <Text style={styles.storyVi}>{line.vi}</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              {session.microStory && (
                <View style={styles.storyCard}>
                  <Text style={styles.storyTitle}>{session.microStory.titleVi}</Text>
                  {session.microStory.lines.map((line, i) => (
                    <Pressable
                      key={i}
                      style={styles.storyLine}
                      onPress={() => speakKorean(line.ko)}
                    >
                      <Text style={styles.storyKo}>{line.ko}</Text>
                      <Text style={styles.storyVi}>{line.vi}</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              <TactileButton
                label="Bắt đầu luyện tập"
                variant="caramel"
                onPress={() => setPhase('exercises')}
              />
            </View>
          )}

          {phase === 'done' && (
            <View style={styles.doneCard}>
              <GeometricBadge name="star" size={44} />
              <Text style={styles.doneTitle}>Hoàn thành {totalCompleted} hoạt động</Text>
              <View style={styles.summaryRow}>
                <View style={styles.summaryBox}>
                  <Text style={styles.summaryVal}>+{sessionXp} XP</Text>
                  <Text style={styles.summaryLbl}>Điểm nhớ</Text>
                </View>
                <View style={styles.summaryBox}>
                  <Text style={styles.summaryVal}>
                    {verifiedCount ? `${firstTryPasses}/${verifiedCount}` : '—'}
                  </Text>
                  <Text style={styles.summaryLbl}>Đúng lần đầu</Text>
                </View>
              </View>
              {!session.reviewCardKeys && handoffPractice && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <TactileButton label={`Viết với ${handoffPractice.grammar.form}`} variant="sand" onPress={() => onCurriculumPractice('board', handoffPractice, instanceId)} />
                  <TactileButton label={`Nói với ${handoffPractice.grammar.form}`} variant="sand" onPress={() => onCurriculumPractice('talk', handoffPractice, instanceId)} />
                </View>
              )}
              {session.curriculumPilot && (session.id === 'u0-l1' || session.practiceOnly) &&
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {session.id === 'u0-l1' &&
                    <TactileButton label="Thử viết Hangul trên Board" variant="sand" onPress={() => onHangulBoard(instanceId)} />}
                  <TactileButton label="Xem lịch ôn" variant="outline" onPress={onReview} />
                </View>}
              <TactileButton
                label="Về lộ trình"
                variant="caramel"
                onPress={onClose}
                style={{ width: '100%' }}
              />
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export function buildRuleListFromUnit0(rule: ExplicitRule) {
  return [rule];
}

export function buildRuleListFromGrammar(points: GrammarPoint[]) {
  return points.map((g) => ({
    title: `${g.pattern} — ${g.meaningVi}`,
    summaryVi: g.explicitRuleVi,
    vietnameseTrap: g.vietnameseL1Trap,
    examples: g.examples,
  }));
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EAE2D6',
    gap: 12,
  },
  closeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  closeText: { fontSize: 13, fontWeight: '600', color: '#5C4D42' },
  progressWrap: { flex: 1, gap: 6 },
  topTitle: { fontSize: 14.5, fontWeight: '600', color: '#2C221E' },
  progressTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: '#EEF6F0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3E7B52',
    borderRadius: 999,
  },
  xpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE2D6',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  xpPill: { color: '#8D6B4C', fontWeight: '700', fontSize: 13 },
  body: { padding: 20, maxWidth: 680, width: '100%', alignSelf: 'center' },
  vocabBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1.5,
    borderBottomWidth: 3.5,
    borderColor: '#EAE2D6',
    marginBottom: 16,
    gap: 10,
  },
  vocabHeader: { fontSize: 14, fontWeight: '700', color: '#5C4D42' },
  vocabRow: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3EEE6',
    gap: 2,
  },
  vocabRowFirst: { borderTopWidth: 0, paddingTop: 2 },
  vocabTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  vocabKo: { fontSize: 18, fontWeight: '700', color: '#2C221E' },
  badgeBatchim: { fontSize: 12, fontWeight: '500', color: '#8C7A6B' },
  vocabVi: { fontSize: 14, color: '#4A3B32' },
  hanjaNote: { fontSize: 12.5, color: '#3E7B52', fontWeight: '600' },
  stepLabel: { fontSize: 13, fontWeight: '600', color: '#8C7A6B', marginBottom: 10 },
  storyContainer: { gap: 14 },
  storyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1.5,
    borderBottomWidth: 3.5,
    borderColor: '#EAE2D6',
    gap: 10,
  },
  storyTitle: { fontSize: 17, fontWeight: '700', color: '#2C221E' },
  storyLine: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3EEE6',
    gap: 2,
  },
  speakerTag: { fontSize: 12, fontWeight: '700', color: '#3E7B52' },
  storyKo: { fontSize: 16.5, fontWeight: '600', color: '#2C221E' },
  storyVi: { fontSize: 14, color: '#5C4D42' },
  doneCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1.5,
    borderBottomWidth: 3.5,
    borderColor: '#EAE2D6',
    gap: 16,
  },
  doneTitle: { fontSize: 22, fontWeight: '700', color: '#2C221E' },
  summaryRow: { flexDirection: 'row', gap: 12, width: '100%' },
  summaryBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderColor: '#EAE2D6',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    alignItems: 'center',
    gap: 4,
  },
  summaryVal: { fontSize: 20, fontWeight: '700', color: '#2C221E' },
  summaryLbl: { fontSize: 13, color: '#6B584B' },
});
