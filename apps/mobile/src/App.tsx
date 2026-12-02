import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type {
  AdaptivePractice,
  MissionDefinition,
  TalkLearningEvent,
  TalkWonderBoardPayload,
  WonderLearningEvent,
} from '@seed/schema';
import {
  boardObservation,
  talkObservation,
  inferExerciseErrorCategory,
  LESSON_RUBRIC_VERSION,
  curriculumPilot,
  buildCurriculumCue,
  type CurriculumModalityCue,
  getAdaptivePractice,
  getLearningObjective,
  isMissionEligible,
  isCurriculumAvailable,
  isLocalCurriculumPilot,
  meetsLessonPrerequisites,
} from '@seed/learning-engine';
import { injectWebTypography } from './lib/typography';
import {
  applyExerciseOutcome,
  loadLearningState,
  markLessonCompleted,
  commitLearningObservation,
  recordRankerDecision,
  hasCurriculumExposure,
  reserveCurriculumCheckpoint,
  reserveCurriculumTransfer,
  withLearnerLock,
  getCurriculumPilotStorage,
  hasLegacyCurriculumPilotHistory,
  type ExerciseOutcomeInput,
  type SeedLearningState,
} from './store/learningStore';
import { GeometricBadge, type BadgeName } from './components/SeedArt';
import { LearnMapScreen } from './screens/LearnMapScreen';
import { ReviewQueueScreen } from './screens/ReviewQueueScreen';
import { DictionaryScreen } from './screens/DictionaryScreen';
import { RetentionDashboardScreen } from './screens/RetentionDashboardScreen';
import { AiTutorScreen } from './screens/AiTutorScreen';
import { WonderBoardScreen } from './screens/WonderBoardScreen';
import { SeedTalkScreen } from './screens/SeedTalkScreen';
import { ResearchPilotScreen } from './screens/ResearchPilotScreen';
import { CurriculumReviewerScreen } from './screens/CurriculumReviewerScreen';
import { buildSoundLabSession } from './screens/beginnerSessions';
import { LessonPlayerModal, type ActiveLessonSession } from './screens/LessonPlayerModal';
import { buildMangaCoachingBubble } from './lib/aiTutor';

type TabKey = 'learn' | 'talk' | 'board' | 'review' | 'dict' | 'stats' | 'chat';

const TABS: Array<{ key: TabKey; label: string; mobileLabel: string; badge: BadgeName }> = [
  { key: 'learn', label: 'Lộ trình', mobileLabel: 'Lộ trình', badge: 'sprout' },
  { key: 'talk', label: 'SEED Talk', mobileLabel: 'Talk', badge: 'talk' },
  { key: 'board', label: 'Wonder Board', mobileLabel: 'Bảng AI', badge: 'board' },
  { key: 'review', label: 'Ôn tập', mobileLabel: 'Ôn tập', badge: 'brain' },
  { key: 'dict', label: 'Từ điển', mobileLabel: 'Từ điển', badge: 'book' },
  { key: 'stats', label: 'Thống kê', mobileLabel: 'Thống kê', badge: 'chart' },
  { key: 'chat', label: 'Hỏi đáp AI', mobileLabel: 'Hỏi AI', badge: 'chat' },
];

export default function App() {
  const location = globalThis.location;
  if (location && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    const query = new URLSearchParams(location.search);
    if (query.get('researchPilot') === '1') return <ResearchPilotScreen />;
    if (query.get('reviewerPilot') === '1') return <CurriculumReviewerScreen />;
  }
  return <LearnerApp />;
}

function LearnerApp() {
  const { width } = useWindowDimensions();
  const pilot = isLocalCurriculumPilot(globalThis.location) && isCurriculumAvailable(curriculumPilot.source, 'pilot');
  const isWide = width >= 820;
  const [activeTab, setActiveTab] = useState<TabKey>('learn');
  const [learnerStorage] = useState(() => pilot ? getCurriculumPilotStorage() : undefined);
  const [state, setState] = useState<SeedLearningState>(() => loadLearningState(learnerStorage));
  const learnerRef = useRef(state);
  const withProfileLock = <Result,>(commit: () => Result) => withLearnerLock(commit, pilot);
  const [activeSession, setActiveSession] = useState<ActiveLessonSession | null>(null);
  const [bubbleDismissed, setBubbleDismissed] = useState(false);
  const [focusCoachingSeq, setFocusCoachingSeq] = useState(0);
  const [boardFullscreen, setBoardFullscreen] = useState(false);
  const [incomingTalkPayload, setIncomingTalkPayload] = useState<TalkWonderBoardPayload | null>(null);
  const [topicTalkPractice, setTopicTalkPractice] = useState(false);
  const [mission, setMission] = useState<MissionDefinition | null>(null);
  const [curriculumCue, setCurriculumCue] = useState<{ modality: 'board' | 'talk'; cue: CurriculumModalityCue } | null>(null);
  const [talkCallStatus, setTalkCallStatus] = useState<{
    active: boolean;
    micActive: boolean;
    muted: boolean;
  }>({ active: false, micActive: false, muted: false });
  const [externalEndTalkSeq, setExternalEndTalkSeq] = useState(0);

  const coaching = buildMangaCoachingBubble(state);

  useEffect(() => {
    injectWebTypography();
  }, []);

  const publishLearner = (next: SeedLearningState) => {
    if (next === learnerRef.current) return;
    learnerRef.current = next;
    setState(next);
  };

  const handleRecordExercise = (params: Omit<ExerciseOutcomeInput, 'category'>) =>
    withProfileLock(() => {
      const result = applyExerciseOutcome(learnerRef.current, {
        ...params,
        category: inferExerciseErrorCategory(params.exercise),
      }, learnerStorage);
      publishLearner(result.nextState);
      const gated = params.sourceId === curriculumPilot.checkpoint.id ||
        (params.practiceRubricVersion && params.practiceRubricVersion !== LESSON_RUBRIC_VERSION);
      return result.status === 'storage_error' || result.status === 'conflict' ||
        (gated && result.status !== 'accepted' && result.status !== 'duplicate')
        ? null : result.xpEarned;
    });

  const handleStartLesson = (next: ActiveLessonSession) => {
    if (learnerRef.current.recovery) return;
    if (next.curriculumPilot && !pilot) return;
    if (next.checkpoint) {
      void withProfileLock(() => {
        const result = reserveCurriculumCheckpoint(learnerRef.current, Date.now(), learnerStorage);
        publishLearner(result.nextState);
        if (result.status === 'accepted') setActiveSession(next);
      });
      return;
    }
    const pilotLesson = curriculumPilot.lessons.find((entry) => entry.id === next.id);
    if (pilotLesson && (!pilot || !meetsLessonPrerequisites(pilotLesson.prerequisiteLessons, learnerRef.current.completedLessonIds))) return;
    setActiveSession(next);
    const decision = next.rankerDecision;
    if (decision) void withProfileLock(() => publishLearner(recordRankerDecision(learnerRef.current, decision, learnerStorage)));
  };

  const handleOpenTransfer = (taskId: string, attemptId: string, sourceId: string) => withProfileLock(() => {
    if (!getAdaptivePractice(taskId, pilot)) return false;
    const result = reserveCurriculumTransfer(learnerRef.current, taskId, attemptId, sourceId, Date.now(), learnerStorage);
    publishLearner(result.nextState);
    return result.status === 'accepted';
  }).catch(() => false);

  const handleFinishLesson = (lessonId: string) => {
    void withProfileLock(() => publishLearner(markLessonCompleted(learnerRef.current, lessonId, learnerStorage)));
    setBubbleDismissed(false);
  };

  const handleSelectTab = (tab: TabKey) => {
    if (curriculumCue && curriculumCue.modality !== tab) setCurriculumCue(null);
    setActiveTab(tab);
    if (tab === 'chat') {
      setBubbleDismissed(true);
    }
    if (tab !== 'board') {
      setBoardFullscreen(false);
    }
  };

  const handleRecordWonderEvents = (events: WonderLearningEvent[]) => {
    void withProfileLock(() => {
      let current = learnerRef.current;
      for (const event of events) {
        if (current.recordedWonderEventKeys?.includes(event.idempotencyKey ?? event.eventId)) continue;
        current = commitLearningObservation(current, boardObservation(current.learnerScope!, event), learnerStorage).nextState;
      }
      publishLearner(current);
    });
  };

  const handleRecordTalkEvents = (events: TalkLearningEvent[]) => {
    void withProfileLock(() => {
      let current = learnerRef.current;
      for (const event of events) {
        if (current.recordedTalkEventKeys?.includes(event.idempotencyKey ?? event.eventId)) continue;
        current = commitLearningObservation(current, talkObservation(current.learnerScope!, event), learnerStorage).nextState;
      }
      publishLearner(current);
    });
  };

  const handleOpenWonderBoardFromTalk = (payload: TalkWonderBoardPayload) => {
    setCurriculumCue(null);
    setIncomingTalkPayload(payload);
    setActiveTab('board');
  };

  const handleCurriculumPractice = (modality: 'board' | 'talk', practice: AdaptivePractice, sourceSessionId: string) => {
    setActiveSession(null);
    if (practice.taskId !== 'u1-l1-ex2') {
      if (!pilot) return;
      setTopicTalkPractice(false);
      setIncomingTalkPayload(null);
      setMission(null);
      setCurriculumCue({ modality, cue: buildCurriculumCue(practice, sourceSessionId) });
      setActiveTab(modality);
      return;
    }
    setCurriculumCue(null);
    if (modality === 'talk') {
      setMission(null);
      setTopicTalkPractice(true);
      setActiveTab('talk');
      return;
    }
    const createdAt = Date.now();
    handleOpenWonderBoardFromTalk({
      payloadId: `topic-practice-${createdAt}`, sourceUtteranceId: 'u1-l1-ex2',
      titleVi: 'Viết một câu với 은 hoặc 는', originalKo: '이름',
      explanationVi: 'Chọn một người hoặc đồ vật làm chủ đề rồi tự viết một câu. Kiểm tra âm cuối của danh từ.',
      conceptIds: ['g-topic-eun-neun'], createdAt,
    });
  };

  const handleHangulBoard = (sourceSessionId: string) => {
    const objective = getLearningObjective('u0-l1-ex3');
    if (!pilot || !objective) return;
    setActiveSession(null);
    setIncomingTalkPayload(null);
    setCurriculumCue({ modality: 'board', cue: {
      conceptId: objective.conceptId, objectiveVi: 'Thử viết một khối Hangul',
      missionVi: 'Viết 오 bằng ㅇ ở trên và ㅗ ở dưới. Sau đó thử đổi nguyên âm và viết một khối khác.',
      introducedWords: ['오'],
      handoff: { objectiveId: objective.id, sourceSessionId, contentVersion: objective.contentVersion,
        skill: 'written-production', intent: 'optional-practice', userInitiated: true },
    } });
    setActiveTab('board');
  };

  const handleMission = (next: MissionDefinition) => {
    if (!isMissionEligible(next, pilot, learnerRef.current.completedLessonIds)) return;
    setTopicTalkPractice(false);
    setCurriculumCue(null);
    setMission(next);
    setActiveTab('talk');
  };

  const openAiWithCoaching = () => {
    setBubbleDismissed(true);
    setActiveTab('chat');
    setFocusCoachingSeq((n) => n + 1);
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root}>
        <StatusBar style="dark" />
        {state.recovery && (
          <View style={styles.recoveryBanner} accessibilityRole="alert">
            <Text style={styles.recoveryText}>
              {state.recovery.status === 'degraded'
                ? 'Hồ sơ học cần phục hồi. Bạn đang xem phần dữ liệu còn đọc được. Tiến độ tạm thời chỉ đọc.'
                : 'Chưa thể đọc hồ sơ học đã lưu. Tiến độ tạm thời chỉ đọc. Tải lại sau khi khôi phục dữ liệu.'}
            </Text>
          </View>
        )}
        <View style={[styles.shell, isWide && styles.shellWide]}>
          {isWide && !(activeTab === 'board' && boardFullscreen) && (
            <View style={styles.sidebar}>
              <View style={styles.brandBlock}>
                <View style={styles.brandMark}>
                  <Text style={styles.brandMarkText}>S</Text>
                </View>
                <Text style={styles.brand}>SEED</Text>
              </View>

              <View style={styles.sideNav}>
                {TABS.map((t) => {
                  const active = activeTab === t.key;
                  return (
                    <View
                      key={t.key}
                      style={[
                        styles.sideItemGroup,
                        t.key === 'chat' && styles.sideItemGroupChat,
                      ]}
                    >
                      <Pressable
                        style={[styles.sideItem, active && styles.sideItemActive]}
                        onPress={() => handleSelectTab(t.key)}
                      >
                        <GeometricBadge name={t.badge} size={30} />
                        <Text style={[styles.sideText, active && styles.sideTextActive]}>
                          {t.label}
                        </Text>
                      </Pressable>

                      {t.key === 'chat' &&
                        activeTab !== 'chat' &&
                        activeTab !== 'board' &&
                        activeTab !== 'talk' &&
                        !bubbleDismissed && (
                        <View nativeID="seed-manga-popup" style={styles.mangaBubbleWrap}>
                          <View style={styles.mangaBubbleTailTop} />
                          <View style={styles.mangaBubbleTopRow}>
                            <View style={styles.mangaBadge}>
                              <Text style={styles.mangaBadgeText}>NHẬN XÉT AI</Text>
                            </View>
                            <Pressable
                              style={styles.mangaDismissBtn}
                              onPress={() => setBubbleDismissed(true)}
                            >
                              <Text style={styles.mangaDismissText}>{'\u00D7'}</Text>
                            </Pressable>
                          </View>

                          <Pressable
                            nativeID="seed-manga-body"
                            style={styles.mangaBubbleBody}
                            onPress={openAiWithCoaching}
                          >
                            <Text style={styles.mangaHeadline}>{coaching.headlineVi}</Text>
                            <Text style={styles.mangaAdvice}>
                              Cần cải thiện: {coaching.actionSummaryVi}
                            </Text>
                            <Text style={styles.mangaCta}>Xem cách khắc phục -&gt;</Text>
                          </Pressable>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>

              {state.recovery?.status !== 'recovery-required' && <View style={styles.sideFooter}>
                <View style={styles.statChip}>
                  <GeometricBadge name="streak" size={22} />
                  <Text style={styles.statChipText}>{state.streakDays} ngày</Text>
                </View>
                <View style={styles.statChip}>
                  <GeometricBadge name="xp" size={22} />
                  <Text style={styles.statChipText}>{state.totalXp} XP</Text>
                </View>
              </View>}
            </View>
          )}

          <View style={styles.content}>
            {!isWide && !(activeTab === 'board' && boardFullscreen) && (
              <View nativeID="seed-mobile-header" style={styles.mobileHeader}>
                <View style={styles.mobileBrandRow}>
                  <View style={styles.brandMarkSmall}>
                    <Text style={styles.brandMarkTextSmall}>S</Text>
                  </View>
                  <Text style={styles.brandMobile}>SEED</Text>
                </View>
                {state.recovery?.status !== 'recovery-required' && <View style={styles.mobileStats}>
                  <View style={styles.mobilePill}>
                    <GeometricBadge name="streak" size={18} />
                    <Text style={styles.mobilePillText}>{state.streakDays}</Text>
                  </View>
                  <View style={styles.mobilePill}>
                    <GeometricBadge name="xp" size={18} />
                    <Text style={styles.mobilePillText}>{state.totalXp}</Text>
                  </View>
                </View>}
              </View>
            )}

            <View style={styles.screenArea}>
              {activeTab !== 'talk' && talkCallStatus.active && (
                <View nativeID="seed-talk-active-banner" style={styles.activeCallBanner}>
                  <Text style={styles.activeCallText}>
                    Cuộc gọi SEED Talk đang mở • {talkCallStatus.muted ? 'Mic đang tắt' : 'Mic đang bật'}
                  </Text>
                  <View style={styles.activeCallActions}>
                    <Pressable
                      style={styles.activeCallReturnBtn}
                      onPress={() => setActiveTab('talk')}
                    >
                      <Text style={styles.activeCallReturnText}>Quay lại cuộc gọi</Text>
                    </Pressable>
                    <Pressable
                      style={styles.activeCallEndBtn}
                      onPress={() => setExternalEndTalkSeq((n) => n + 1)}
                    >
                      <Text style={styles.activeCallEndText}>Kết thúc</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {activeTab === 'learn' && state.recovery?.status !== 'recovery-required' && (
                <LearnMapScreen state={state} pilot={pilot} onStartSession={handleStartLesson} onMission={handleMission} />
              )}
              {(activeTab === 'talk' || talkCallStatus.active) && (
                <View
                  style={
                    activeTab === 'talk'
                      ? styles.talkTabVisible
                      : styles.talkTabBackground
                  }
                >
                  <SeedTalkScreen
                    learningState={state}
                    topicPractice={topicTalkPractice}
                    curriculumCue={curriculumCue?.modality === 'talk' ? curriculumCue.cue : undefined}
                    mission={mission}
                    onDismissMission={() => setMission(null)}
                    onOpenSoundLab={pilot ? () => {
                      const sound = buildSoundLabSession(pilot, learnerRef.current.completedLessonIds);
                      if (sound) handleStartLesson(sound);
                    } : undefined}
                    onDismissCurriculumCue={() => setCurriculumCue(null)}
                    onDismissTopicPractice={() => setTopicTalkPractice(false)}
                    onRecordTalkEvents={handleRecordTalkEvents}
                    onOpenWonderBoard={handleOpenWonderBoardFromTalk}
                    onCallActiveChange={setTalkCallStatus}
                    externalEndCallSeq={externalEndTalkSeq}
                  />
                </View>
              )}
              {activeTab === 'review' && state.recovery?.status !== 'recovery-required' && (
                <ReviewQueueScreen state={state} pilot={pilot} onStartSession={handleStartLesson} />
              )}
              {activeTab === 'dict' && <DictionaryScreen />}
              {activeTab === 'stats' && (pilot || hasLegacyCurriculumPilotHistory(state)) && (
                <View style={styles.recoveryBanner}>
                  <Text style={styles.recoveryText}>{pilot
                    ? 'Thống kê hồ sơ thử nghiệm.'
                    : 'Hồ sơ lịch sử chứa kết quả thử nghiệm từ phiên bản trước. Các chỉ số tổng hợp của hồ sơ này có lẫn dữ liệu thử nghiệm.'}</Text>
                </View>
              )}
              {activeTab === 'stats' && state.recovery?.status !== 'recovery-required' && (
                <RetentionDashboardScreen
                  state={state}
                />
              )}
              {activeTab === 'chat' && (
                <AiTutorScreen state={state} focusCoachingSeq={focusCoachingSeq} />
              )}
              {activeTab === 'board' && (
                <WonderBoardScreen
                  aiProfile={state.aiProfile}
                  topicExposure={{ introduced: state.completedLessonIds.includes('u1-l1'),
                    learnerScope: state.learnerScope ?? 'local-profile-v1',
                    focusConceptId: curriculumCue?.modality === 'board' ? curriculumCue.cue.conceptId : undefined,
                    focusIntroduced: state.completedLessonIds.includes('pilot-u1-copula') }}
                  curriculumCue={curriculumCue?.modality === 'board' ? curriculumCue.cue : undefined}
                  enableSampleExport={pilot}
                  onDismissCurriculumCue={() => setCurriculumCue(null)}
                  sidebarCollapsed={boardFullscreen}
                  onToggleSidebar={() => setBoardFullscreen((v) => !v)}
                  onRecordLearningEvents={handleRecordWonderEvents}
                  incomingTalkPayload={incomingTalkPayload}
                  onConsumeTalkPayload={() => setIncomingTalkPayload(null)}
                />
              )}
            </View>

            {!isWide && activeTab !== 'chat' && activeTab !== 'board' && activeTab !== 'talk' && !bubbleDismissed && (
              <View style={styles.mobileMangaWrap}>
                <View nativeID="seed-manga-mobile" style={styles.mobileMangaBubble}>
                  <View style={styles.mangaBubbleTopRow}>
                    <View style={styles.mangaBadge}>
                      <Text style={styles.mangaBadgeText}>NHẬN XÉT AI</Text>
                    </View>
                    <Pressable
                      style={styles.mangaDismissBtn}
                      onPress={() => setBubbleDismissed(true)}
                    >
                      <Text style={styles.mangaDismissText}>{'\u00D7'}</Text>
                    </Pressable>
                  </View>
                  <Pressable
                    nativeID="seed-manga-body"
                    style={styles.mangaBubbleBody}
                    onPress={openAiWithCoaching}
                  >
                    <Text style={styles.mangaHeadline} numberOfLines={2}>
                      {coaching.headlineVi}
                    </Text>
                    <Text style={styles.mangaAdvice} numberOfLines={2}>
                      Cần cải thiện: {coaching.actionSummaryVi}
                    </Text>
                    <Text style={styles.mangaCta}>Mở Hỏi đáp AI -&gt;</Text>
                  </Pressable>
                  <View style={styles.mangaBubbleTailBottom} />
                </View>
              </View>
            )}

            {!isWide && !(activeTab === 'board' && boardFullscreen) && (
              <View nativeID="seed-mobile-bottom-bar" style={styles.bottomBar}>
                {TABS.map((t) => {
                  const active = activeTab === t.key;
                  return (
                    <Pressable
                      key={t.key}
                      style={[styles.bottomTab, active && styles.bottomTabActive]}
                      onPress={() => handleSelectTab(t.key)}
                    >
                      <GeometricBadge name={t.badge} size={22} />
                      <Text
                        style={[styles.bottomText, active && styles.bottomTextActive]}
                        numberOfLines={1}
                      >
                        {t.mobileLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        </View>

        <LessonPlayerModal
          session={activeSession}
          aiProfile={state.aiProfile}
          learnerScope={state.learnerScope ?? 'local-profile-v1'}
          completedLessonIds={state.completedLessonIds}
          canOpenTransfer={(transferId) => !hasCurriculumExposure(state, transferId)}
          onOpenTransfer={handleOpenTransfer}
          onCurriculumPractice={handleCurriculumPractice}
          onClose={() => setActiveSession(null)}
          onRecordExercise={handleRecordExercise}
          onFinishLesson={handleFinishLesson}
          onHangulBoard={handleHangulBoard}
          onReview={() => { setActiveSession(null); handleSelectTab('review'); }}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  recoveryBanner: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#FFF1CD' },
  recoveryText: { color: '#553600', fontSize: 14 },
  root: { flex: 1, minHeight: 0, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  shell: { flex: 1, minHeight: 0, overflow: 'hidden' },
  shellWide: { flexDirection: 'row' },
  sidebar: {
    width: 236,
    backgroundColor: '#FFFFFF',
    borderRightWidth: 1,
    borderRightColor: '#EAE4DC',
    padding: 20,
    justifyContent: 'space-between',
    zIndex: 50,
    overflow: 'visible',
  },
  brandBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 20,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3EEE6',
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#3E7B52',
    borderWidth: 1,
    borderBottomWidth: 3,
    borderColor: '#2D5D3D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  brandMarkSmall: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#3E7B52',
    borderWidth: 1,
    borderBottomWidth: 2.5,
    borderColor: '#2D5D3D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkTextSmall: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  brand: { fontSize: 20, fontWeight: '700', color: '#2C221E', letterSpacing: 0.4 },
  sideNav: { gap: 6, flex: 1, overflow: 'visible', zIndex: 60 },
  sideItemGroup: {
    position: 'relative',
    overflow: 'visible',
  },
  sideItemGroupChat: {
    zIndex: 80,
  },
  sideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  sideItemActive: {
    backgroundColor: '#F2F7F3',
    borderColor: '#C5DFCD',
  },
  sideText: { fontSize: 14.5, fontWeight: '600', color: '#6B584B' },
  sideTextActive: { color: '#244A32', fontWeight: '700' },
  sideFooter: {
    flexDirection: 'row',
    gap: 8,
  },
  statChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE2D6',
    borderRadius: 12,
    padding: 8,
  },
  statChipText: { fontSize: 12.5, fontWeight: '600', color: '#2C221E' },
  content: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden', backgroundColor: '#FFFFFF', zIndex: 1 },
  mobileHeader: {
    flexDirection: 'row',
    flexShrink: 0,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EAE4DC',
  },
  mobileBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMobile: { fontSize: 17, fontWeight: '700', color: '#2C221E' },
  mobileStats: { flexDirection: 'row', gap: 8 },
  mobilePill: {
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
  mobilePillText: { fontSize: 12.5, fontWeight: '600', color: '#2C221E' },
  screenArea: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  talkTabVisible: { flex: 1, minHeight: 0 },
  talkTabBackground: { display: 'none' },
  activeCallBanner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#EEF6F0',
    borderBottomWidth: 1,
    borderBottomColor: '#B8D4C0',
  },
  activeCallText: { fontSize: 12.5, fontWeight: '700', color: '#244A32' },
  activeCallActions: { flexDirection: 'row', gap: 8 },
  activeCallReturnBtn: {
    backgroundColor: '#3E7B52',
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  activeCallReturnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  activeCallEndBtn: {
    backgroundColor: '#C84B64',
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  activeCallEndText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  bottomBar: {
    flexDirection: 'row',
    flexShrink: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EAE4DC',
    paddingTop: 6,
    paddingBottom: 8,
    paddingHorizontal: 4,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 3,
    borderRadius: 10,
  },
  bottomTabActive: {
    backgroundColor: '#F2F7F3',
  },
  bottomText: { fontSize: 10.5, fontWeight: '600', color: '#8C7A6B' },
  bottomTextActive: { color: '#2D5D3D', fontWeight: '700' },
  mangaBubbleWrap: {
    position: 'absolute',
    top: 46,
    left: 0,
    width: 340,
    zIndex: 100,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 2,
    borderBottomWidth: 4.5,
    borderRightWidth: 3.5,
    borderColor: '#2C221E',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
    shadowColor: '#2C221E',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 10,
  },
  mangaBubbleTailTop: {
    position: 'absolute',
    top: -7,
    left: 21,
    width: 12,
    height: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderColor: '#2C221E',
    transform: [{ rotate: '45deg' }],
  },
  mangaBubbleTailBottom: {
    position: 'absolute',
    bottom: -7,
    right: 22,
    width: 12,
    height: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderColor: '#2C221E',
    transform: [{ rotate: '45deg' }],
  },
  mangaBubbleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  mangaBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
    backgroundColor: '#F2F7F3',
    borderWidth: 1,
    borderColor: '#3E7B52',
  },
  mangaBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2D5D3D',
  },
  mangaDismissBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DFD2C0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mangaDismissText: {
    fontSize: 14,
    lineHeight: 16,
    fontWeight: '700',
    color: '#57463D',
  },
  mangaBubbleBody: {
    gap: 5,
    flexShrink: 1,
  },
  mangaHeadline: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#2C221E',
    lineHeight: 19,
    flexShrink: 1,
  },
  mangaAdvice: {
    fontSize: 12.5,
    color: '#57463D',
    lineHeight: 18,
    flexShrink: 1,
  },
  mangaCta: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3E7B52',
    marginTop: 2,
  },
  mobileMangaWrap: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    paddingTop: 4,
    backgroundColor: '#FFFFFF',
  },
  mobileMangaBubble: {
    position: 'relative',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderRightWidth: 3,
    borderColor: '#2C221E',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 5,
  },
});
