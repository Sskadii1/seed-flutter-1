import React, { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { matchesCurriculumForm } from '@seed/learning-engine';
import { TactileButton } from '../components/SeedArt';

const storageKey = 'seed_research_feasibility_v1';
const day = 86_400_000;
const stages = [
  { id: 'pre', label: 'Trước khi học', prompt: 'Tự giới thiệu. Điền trợ từ trong 저___ 학생이에요.', answer: '는' },
  { id: 'post', label: 'Ngay sau học', prompt: 'Giới thiệu bạn học. Điền trợ từ trong 민준___ 학생이에요.', answer: '은' },
  { id: 'day7', label: 'Nhớ lại ngày 7', prompt: 'Giới thiệu ai đó. Điền trợ từ trong 수아___ 선생님이에요.', answer: '는' },
  { id: 'day28', label: 'Vận dụng ngày 28', prompt: 'Nam uống trà, còn Lan uống nước. Điền trợ từ đối chiếu trong 란___ 물을 마셔요.', answer: '은' },
] as const;
type Result = { itemId: typeof stages[number]['id']; correct: boolean; daysSinceIntervention: number | null };
type Record = { participant: string; consentVersion: 1; results: Result[]; interventionAt?: number };

function readStudyState(): { session: Record | null; unreadable: boolean } {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (value === null) return { session: null, unreadable: false };
    if (value.consentVersion === 1 && typeof value.participant === 'string' &&
        Array.isArray(value.results) && value.results.length <= stages.length &&
        (value.interventionAt === undefined || Number.isFinite(value.interventionAt)) &&
        value.results.every((result: Result, index: number) => result?.itemId === stages[index].id &&
          typeof result.correct === 'boolean' && (result.daysSinceIntervention === null || Number.isInteger(result.daysSinceIntervention)))) {
      return { session: value, unreadable: false };
    }
  } catch { /* The original storage entry is kept for explicit withdrawal. */ }
  return { session: null, unreadable: true };
}

export function ResearchPilotScreen() {
  const [initial] = useState(readStudyState);
  const [unreadable, setUnreadable] = useState(initial.unreadable);
  const [session, setSession] = useState(initial.session);
  const [answer, setAnswer] = useState('');
  const [confirmWithdrawal, setConfirmWithdrawal] = useState(false);
  const [error, setError] = useState('');

  const write = (next: Record) => {
    const save = () => {
      try {
        if (localStorage.getItem(storageKey) !== (session ? JSON.stringify(session) : null)) {
          setError('Hồ sơ đã thay đổi. Hãy tải lại trang trước khi nộp.');
          return;
        }
        localStorage.setItem(storageKey, JSON.stringify(next));
        setSession(next);
        setError('');
        setAnswer('');
      } catch { setError('Không lưu được hồ sơ thử nghiệm trên thiết bị này.'); }
    };
    if (navigator.locks) void navigator.locks.request(storageKey, save);
    else save();
  };
  const withdraw = () => {
    try {
      localStorage.removeItem(storageKey);
      setSession(null);
      setUnreadable(false);
      setAnswer('');
      setConfirmWithdrawal(false);
      setError('');
    } catch { setError('Không xóa được hồ sơ thử nghiệm.'); }
  };
  const stage = stages[session?.results.length ?? 0];
  const intervention = session && stage?.id === 'post' && session.interventionAt === undefined;
  const waitDays = stage?.id === 'day7' ? 7 : stage?.id === 'day28' ? 28 : 0;
  const due = session?.interventionAt === undefined ? 0 : session.interventionAt + waitDays * day;
  const waitingForRecall = waitDays > 0 && Date.now() < due;

  const exportResults = () => {
    if (!session) return;
    const data = { version: 1, participant: session.participant, consentVersion: session.consentVersion, results: session.results };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const download = document.createElement('a');
    download.href = url;
    download.download = 'seed-research-results.json';
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <ScrollView contentContainerStyle={{ padding: 24, gap: 16, maxWidth: 680, alignSelf: 'center' }}>
    <Text accessibilityRole="header" style={{ fontSize: 26, fontWeight: '700' }}>Thử nghiệm học với SEED</Text>
    <Text>Bản thử quy trình nghiên cứu. Tham gia tự nguyện. Thiết bị chỉ lưu mã ngẫu nhiên, lần hoàn thành, kết quả đúng sai và mốc ôn. Bạn có thể rút lui và xóa hồ sơ cục bộ.</Text>
    {error !== '' && <Text accessibilityRole="alert">{error}</Text>}
    {unreadable ? <>
      <Text accessibilityRole="alert">Hồ sơ hiện có không đọc được.</Text>
      <TactileButton label={confirmWithdrawal ? 'Xác nhận xóa hồ sơ cục bộ' : 'Rút lui và xóa hồ sơ'}
        variant="outline" onPress={confirmWithdrawal ? withdraw : () => setConfirmWithdrawal(true)} />
    </> : !session ? <TactileButton label="Đồng ý lưu kết quả cục bộ" onPress={() =>
      write({ participant: crypto.randomUUID(), consentVersion: 1, results: [] })} /> : <>
      {intervention ? <View style={{ gap: 12 }}>
        <Text accessibilityRole="header">Bài học</Text>
        <Text>Gắn 은 sau danh từ kết thúc bằng phụ âm và 는 sau danh từ kết thúc bằng nguyên âm để nêu chủ đề.</Text>
        <Text>하나는 요리사예요. 동생은 의사예요.</Text>
        <TactileButton label="Đã học xong" onPress={() => write({ ...session, interventionAt: Date.now() })} />
      </View> : stage ? <View style={{ gap: 12 }}>
        <Text accessibilityRole="header">{stage.label}</Text>
        {waitingForRecall ? <Text>Mở sau {waitDays} ngày kể từ lúc hoàn thành bài học.</Text> : <>
          <Text>{stage.prompt}</Text>
          <TextInput accessibilityLabel="Câu trả lời" autoCorrect={false} value={answer} onChangeText={setAnswer}
            style={{ borderWidth: 1, padding: 10 }} />
          <TactileButton label="Nộp một lần" disabled={!answer.trim()} onPress={() =>
            write({ ...session, results: [...session.results, {
              itemId: stage.id, correct: matchesCurriculumForm(answer, [stage.answer]),
              daysSinceIntervention: session.interventionAt === undefined ? null : Math.floor((Date.now() - session.interventionAt) / day),
            }] })} />
        </>}
      </View> : <Text>Đã hoàn thành các lượt đánh giá.</Text>}
      <TactileButton label="Xuất kết quả đã bỏ thông tin nhận dạng trực tiếp" variant="outline" onPress={exportResults} />
      <TactileButton label={confirmWithdrawal ? 'Xác nhận xóa hồ sơ cục bộ' : 'Rút lui và xóa hồ sơ'}
        variant="outline" onPress={confirmWithdrawal ? withdraw : () => setConfirmWithdrawal(true)} />
      {confirmWithdrawal && <TactileButton label="Hủy yêu cầu xóa" variant="outline" onPress={() => setConfirmWithdrawal(false)} />}
    </>}
  </ScrollView>;
}
