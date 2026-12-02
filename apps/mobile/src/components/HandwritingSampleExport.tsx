import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import type { WonderRecognitionRegion, WonderStroke } from '@seed/schema';
import { mergeBoundingBoxes } from '@seed/learning-engine';
import { renderObservationWindowSnapshot } from '../lib/wonderGateway';
import { TactileButton } from './SeedArt';

export function HandwritingSampleExport({ strokes, regions = [] }: { strokes: WonderStroke[]; regions?: WonderRecognitionRegion[] }) {
  const [writerId, setWriterId] = useState(() => crypto.randomUUID());
  const [text, setText] = useState('');
  const [input, setInput] = useState<'mouse' | 'touch' | 'pen'>('mouse');
  const [consentedSelection, setConsentedSelection] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const selection = JSON.stringify(strokes.map(({ id, revision }) => [id, revision]));
  const consent = consentedSelection === selection;
  const exportSample = () => {
    if (!consent || !text.trim() || !strokes.length) return;
    const sampleId = crypto.randomUUID();
    const firstPointAt = strokes[0].points[0].t;
    const ids = new Set(strokes.map((stroke) => stroke.id));
    const crop = renderObservationWindowSnapshot(strokes, mergeBoundingBoxes(strokes.map((stroke) => stroke.bbox)));
    const sample = {
      schemaVersion: 'seed-handwriting-intake-v1', sampleId, writerId,
      rights: { consentVersion: 'local-handwriting-v2', rawStrokes: true, crop: true, localResearch: true, provider: false, publication: false },
      device: { input, platform: navigator.platform, pixelRatio: window.devicePixelRatio },
      label: { writerIntendedText: text.trim().normalize('NFC'), status: 'PENDING_INDEPENDENT_REVIEW' },
      split: 'development-only',
      crop: crop ? { png: crop.imageDataUrl, transform: crop.cropTransform } : null,
      recognition: regions.filter((region) => region.strokeIds.some((id) => ids.has(id))).map((region) => ({
        regionId: region.regionId, revision: region.contentRevision, status: region.recognitionStatus,
        language: region.language, script: region.script, method: region.providerId,
        fullySelected: region.strokeIds.every((id) => ids.has(id)),
        strokeIds: region.strokeIds.filter((id) => ids.has(id)),
      })),
      strokes: strokes.map(({ id, points, width, tool, transform }) => ({
        id, width, tool, transform,
        points: points.map((point) => ({ ...point, t: point.t - firstPointAt })),
      })),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `seed-handwriting-${sampleId}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    setText('');
    setConsentedSelection(null);
    setStatus('Đã yêu cầu tải tệp mẫu. Mỗi lần xuất cần đồng ý lại.');
  };
  return <View style={{ gap: 8 }}>
    <Text style={{ fontWeight: '700' }}>Mẫu chữ viết tự nguyện</Text>
    <Text>Khoanh nét vừa viết bằng Lasso rồi mở Cài đặt. Chỉ chọn nội dung bạn đồng ý dùng trong nghiên cứu cục bộ.</Text>
    <Text>{strokes.length} nét viết tay được chọn · Mã người viết {writerId}</Text>
    <TactileButton label="Tạo mã cho người viết khác" variant="outline" onPress={() => {
      setWriterId(crypto.randomUUID());
      setConsentedSelection(null);
      setText('');
      setStatus('');
    }} />
    <TextInput accessibilityLabel="Chữ dự định viết" placeholder="Chữ dự định viết" value={text} maxLength={120}
      style={{ borderWidth: 1, padding: 8 }} onChangeText={setText} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      {(['mouse', 'touch', 'pen'] as const).map((device) =>
        <TactileButton key={device} label={{ mouse: 'Chuột', touch: 'Cảm ứng', pen: 'Bút' }[device]}
          variant={device === input ? 'caramel' : 'outline'} onPress={() => setInput(device)} />)}
    </View>
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: consent }}
      onPress={() => setConsentedSelection(consent ? null : selection)}>
      <Text>{consent ? '☑' : '☐'} Tôi đồng ý xuất các nét đã chọn và nhãn tôi nhập vào tệp cục bộ để đánh giá nhận dạng.</Text>
    </Pressable>
    <Text>Tệp còn chứa ảnh crop của nét đã chọn và thông tin kỹ thuật nhận dạng. Phạm vi đồng ý chỉ dành cho đánh giá cục bộ. Bạn có thể xóa tệp và yêu cầu người giữ bản sao xóa cùng.</Text>
    <TactileButton label="Tải tệp mẫu nét viết" disabled={!consent || !text.trim() || !strokes.length} onPress={exportSample} />
    {status !== '' && <Text accessibilityLiveRegion="polite">{status}</Text>}
  </View>;
}
