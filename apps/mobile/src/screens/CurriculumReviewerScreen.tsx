import React, { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { beginnerJourney, curriculumPilot, getLearningObjective, matchesCurriculumForm } from '@seed/learning-engine';
import { SoundPreview } from '../components/SoundPreview';
import { TactileButton } from '../components/SeedArt';

const issueKey = 'seed-curriculum-review-issues-v1';

export function CurriculumReviewerScreen() {
  const [selected, setSelected] = useState(curriculumPilot.practices[0]?.taskId ?? 'sound');
  const [response, setResponse] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [reviewer, setReviewer] = useState('');
  const [issue, setIssue] = useState('');
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const practice = curriculumPilot.practices.find((entry) => entry.taskId === selected);
  const mission = beginnerJourney.missions.find((entry) => entry.id === selected);
  const objective = practice && getLearningObjective(practice.taskId, true);
  const source = practice?.source ?? mission?.source ?? beginnerJourney.soundLab.source;
  const rubricVersion = practice?.rubricVersion ?? mission?.rubricVersion ?? getLearningObjective(beginnerJourney.soundLab.taskId)?.rubricVersion;
  const changeSelection = (id: string) => {
    setSelected(id);
    setResponse('');
    setShowKey(false);
    setIssue('');
    setSaved(false);
    setSaveError(false);
  };
  const recordIssue = () => {
    try {
      const existing: unknown = JSON.parse(localStorage.getItem(issueKey) ?? '[]');
      if (!Array.isArray(existing)) throw new Error('Unreadable review log');
      localStorage.setItem(issueKey, JSON.stringify([...existing, {
        reviewer: reviewer.trim(), scope: selected, issue: issue.trim(), contentVersion: source.version,
        rubricVersion, recordedAt: new Date().toISOString(), decision: 'issue-reported',
      }]));
      setIssue('');
      setSaved(true);
      setSaveError(false);
    } catch { setSaveError(true); }
  };
  return <ScrollView contentContainerStyle={{ padding: 24, gap: 12, maxWidth: 980, alignSelf: 'center', width: '100%' }}>
    <Text accessibilityRole="header" style={{ fontWeight: '700', fontSize: 26 }}>Duyệt học liệu SEED</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {curriculumPilot.practices.map((entry) =>
        <TactileButton key={entry.taskId} label={entry.titleVi} variant="outline" onPress={() => changeSelection(entry.taskId)} />)}
      {beginnerJourney.missions.map((entry) =>
        <TactileButton key={entry.id} label={entry.titleVi} variant="outline" onPress={() => changeSelection(entry.id)} />)}
      <TactileButton label="Âm mẫu Sound Lab" variant="outline" onPress={() => changeSelection('sound')} />
    </View>
    <View style={{ padding: 16, borderRadius: 12, backgroundColor: '#F5EFE6', gap: 8 }}>
      <Text style={{ fontWeight: '700' }}>{practice?.titleVi ?? mission?.titleVi ?? beginnerJourney.soundLab.titleVi}</Text>
      <Text>{source.status} · {source.rights} · {source.version} · {rubricVersion}</Text>
      {practice && <>
        <Text>{practice.objectiveVi}</Text>
        <Text>Tiên quyết {objective?.prerequisites.join(' · ') || 'chưa có bài bắt buộc'}</Text>
        <Text>{practice.grammar.selectionVi} {practice.grammar.scopeVi}</Text>
        {practice.grammar.examples.map((entry) => <Text key={entry.ko}>{entry.ko} · {entry.vi}</Text>)}
        <Text>{practice.training.promptVi}</Text>
        <TextInput accessibilityLabel="Thử câu trả lời" value={response} onChangeText={setResponse} style={{ borderWidth: 1, padding: 8 }} />
        <TactileButton label="Kiểm tra và xem đáp án" variant="outline" onPress={() => setShowKey(true)} />
        {showKey && <>
          {response.trim() !== '' && <Text>{matchesCurriculumForm(response, practice.training.answers)
            ? 'Đáp án nằm trong rubric.' : 'Đáp án nằm ngoài tập đã khai báo. Hãy xem xét nếu đây là biến thể hợp lệ.'}</Text>}
          <Text>{practice.training.answers.join(' / ')} · {practice.training.explanationVi}</Text>
          <Text>Gợi ý theo thứ tự · {[practice.cues.goal, practice.cues.component, practice.cues.rule, practice.cues.contrast].filter(Boolean).join(' → ')}</Text>
          <Text>Thử lại · {practice.retry.promptVi} · {practice.retry.answers.join(' / ')}</Text>
          <Text>Transfer · {practice.transfer.promptVi} · {practice.transfer.answers.join(' / ')}</Text>
        </>}
      </>}
      {mission && <>
        <Text>{mission.scenarioVi} {mission.objectiveVi}</Text>
        <Text>{mission.rubricVi}</Text>
        <Text>{mission.alternatives.join(' · ')}</Text>
        <Text>{mission.transferVi}</Text>
      </>}
      {!practice && !mission && <>
        <Text>{beginnerJourney.stimulusSource.generator} · {beginnerJourney.stimulusSource.validation}</Text>
        <SoundPreview stimulusIds={beginnerJourney.stimuli.map((entry) => entry.id)} />
      </>}
    </View>
    <TextInput accessibilityLabel="Mã người duyệt" placeholder="Mã người duyệt" maxLength={120}
      value={reviewer} onChangeText={setReviewer} style={{ borderWidth: 1, padding: 8 }} />
    <TextInput accessibilityLabel="Vấn đề cần sửa" placeholder="Vấn đề cần sửa" multiline maxLength={2500}
      value={issue} onChangeText={(value) => { setIssue(value); setSaved(false); }} style={{ borderWidth: 1, padding: 8 }} />
    <TactileButton label="Lưu vấn đề trên máy này" disabled={!reviewer.trim() || !issue.trim()} onPress={recordIssue} />
    {saved && <Text accessibilityLiveRegion="polite">Đã lưu vấn đề kèm phiên bản học liệu và rubric.</Text>}
    {saveError && <Text accessibilityRole="alert">Chưa lưu được vấn đề. Kiểm tra quyền lưu của trình duyệt.</Text>}
  </ScrollView>;
}
