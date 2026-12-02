import React from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  buildDueReviewQueue,
  selectAdaptivePractice,
  MS_PER_DAY,
  nextInterval,
  retrievability,
  resolveReviewTask,
} from '@seed/learning-engine';
import { getEffectiveNow, type SeedLearningState } from '../store/learningStore';
import { GeometricBadge, TactileButton } from '../components/SeedArt';
import type { ActiveLessonSession } from './LessonPlayerModal';

interface ReviewQueueScreenProps {
  state: SeedLearningState;
  pilot?: boolean;
  onStartSession: (session: ActiveLessonSession) => void;
}

export function ReviewQueueScreen({ state, onStartSession, pilot = false }: ReviewQueueScreenProps) {
  const { width } = useWindowDimensions();
  const isPhone = width < 640;
  const now = getEffectiveNow(state);
  const reviewCards = pilot ? state.cards : Object.fromEntries(Object.entries(state.cards).filter(([key, card]) =>
    resolveReviewTask(card, key) || !resolveReviewTask(card, key, true)));
  const cards = Object.values(reviewCards)
    .map((card) => {
      const elapsedDays = Math.max(0, (now - card.lastReviewAt) / MS_PER_DAY);
      const r = retrievability(elapsedDays, card.stability);
      return { card, elapsedDays, r, nextDays: nextInterval(card.stability, 0.9) };
    })
    .sort((a, b) => a.r - b.r);

  const due = buildDueReviewQueue(reviewCards, now, 8, pilot);
  const listening = selectAdaptivePractice({ cards: state.cards, profile: state.aiProfile,
    completedLessonIds: state.completedLessonIds, now, intent: 'listening' });

  const startHvptContrastDrill = () => {
    if (!listening.selections.length) return;
    onStartSession({
      id: 'interleaved-drill',
      title: 'Luyện đối chiếu',
      subtitle: 'Phân biệt các âm đã học',
      explicitRules: [],
      vocabPreview: [],
      exercises: listening.selections.map(({ task }) => task.exercise),
      reviewCardKeys: Object.fromEntries(listening.selections.flatMap(({ task, reviewCardKey }) =>
        reviewCardKey ? [[task.exercise.id, reviewCardKey]] : [])),
      rankerDecision: { policyVersion: listening.policyVersion, intent: listening.intent,
        eligibleIds: listening.eligibleIds, occurredAt: now,
        selections: listening.selections.map(({ task, reason }) => ({ taskId: task.exercise.id, reason })) },
      eligibleRemedialIds: listening.eligibleIds,
    });
  };

  const startDueReview = () => {
    if (due.queue.length === 0) return;
    onStartSession({
      id: 'fsrs-due-review',
      title: 'Ôn tập đến hạn',
      subtitle: 'Các mục có bài ôn phù hợp',
      curriculumPilot: pilot,
      explicitRules: [],
      vocabPreview: [],
      exercises: due.queue.map(({ task }) => task.exercise),
      reviewCardKeys: Object.fromEntries(due.queue.map(({ task, cardKey }) => [task.exercise.id, cardKey])),
    });
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, isPhone && styles.containerPhone]}>
      <View style={styles.banner}>
        <View style={styles.bannerTop}>
          <GeometricBadge name="brain" size={34} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.title}>Ôn tập</Text>
            <Text style={styles.subtitle}>
              {due.dueCount ? `${due.dueCount} mục đến hạn · ${due.queue.length} trong phiên này` : 'Chưa có mục đến hạn'}
            </Text>
          </View>
        </View>
        <View style={styles.btnRow}>
          {due.queue.length > 0 && <TactileButton
            label={`Ôn ${due.queue.length} mục`}
            variant="caramel"
            onPress={startDueReview}
            disabled={Boolean(state.recovery)}
          />}
          {listening.selections.length > 0 && <TactileButton
            label="Luyện nghe đối chiếu"
            variant="sand"
            onPress={startHvptContrastDrill}
            disabled={Boolean(state.recovery)}
          />}
        </View>
        {due.deferredCount > 0 && <Text style={styles.subtitle}>{due.deferredCount} mục chờ phiên tiếp theo</Text>}
        {due.pending.map(({ cardKey, reason }) => (
          <Text key={cardKey} style={styles.subtitle}>
            {state.cards[cardKey].label} · {reason === 'shared-task'
              ? 'Trùng bài ôn trong phiên này' : 'Chờ ghép bài phù hợp với kỹ năng'}
          </Text>
        ))}
      </View>

      {cards.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>{state.recovery ? 'Chưa đọc được thẻ ôn đã lưu' : 'Chưa có từ nào được lưu'}</Text>
          <Text style={styles.emptyBody}>
            {state.recovery ? 'Khôi phục hồ sơ để tiếp tục ôn tập.' : 'Hoàn thành bài đầu tiên để hệ thống bắt đầu lên lịch ôn.'}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {cards.map(({ card, r, nextDays }) => {
            const pct = Math.round(r * 100);
            const isDue = card.dueAt <= now;
            return (
              <View key={card.itemId} style={styles.cardRow}>
                <View style={styles.stagePill}>
                  <Text style={styles.stagePillText}>Nấc {card.stage}</Text>
                </View>
                <View style={styles.cardLeft}>
                  <Text style={styles.cardWord}>{card.label}</Text>
                  <Text style={styles.cardMeaning}>{card.meaningVi}</Text>
                </View>
                <Text style={styles.nextText}>+{nextDays}d</Text>
                <View style={[styles.rBadge, isDue ? styles.rDue : styles.rSafe]}>
                  <Text style={[styles.rText, isDue ? styles.rTextDue : styles.rTextSafe]}>
                    {pct}%
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 16, maxWidth: 960, width: '100%', alignSelf: 'center' },
  containerPhone: { padding: 14, paddingBottom: 24, gap: 12 },
  banner: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1.5,
    borderBottomWidth: 3.5,
    borderColor: '#EAE2D6',
    gap: 16,
  },
  bannerTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  title: { fontSize: 21, fontWeight: '700', color: '#2C221E' },
  subtitle: { fontSize: 14, color: '#6B584B' },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    borderColor: '#EAE2D6',
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#2C221E' },
  emptyBody: { fontSize: 14, color: '#6B584B', textAlign: 'center' },
  list: { gap: 10 },
  cardRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#EAE2D6',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stagePill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  stagePillText: { fontSize: 12.5, fontWeight: '600', color: '#6A4E35' },
  cardLeft: { flex: 1, gap: 2 },
  cardWord: { fontSize: 16.5, fontWeight: '700', color: '#2C221E' },
  cardMeaning: { fontSize: 13.5, color: '#5C4D42' },
  nextText: { fontSize: 13, color: '#8C7A6B', fontWeight: '500' },
  rBadge: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  rDue: { backgroundColor: '#FEF2F2' },
  rSafe: { backgroundColor: '#EEF6F0' },
  rText: { fontSize: 13, fontWeight: '700' },
  rTextDue: { color: '#B91C1C' },
  rTextSafe: { color: '#2D5D3D' },
});
