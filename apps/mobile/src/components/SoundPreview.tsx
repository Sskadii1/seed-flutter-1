import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { beginnerJourney } from '@seed/learning-engine';
import { TactileButton } from './SeedArt';

export function SoundPreview({ stimulusIds }: { stimulusIds: readonly string[] }) {
  const player = useRef<HTMLAudioElement | null>(null);
  const [failure, setFailure] = useState(false);
  useEffect(() => () => { player.current?.pause(); }, []);

  const play = async (asset: string) => {
    player.current?.pause();
    if (typeof Audio === 'undefined') {
      setFailure(true);
      return;
    }
    const current = new Audio(asset);
    player.current = current;
    setFailure(false);
    try { await current.play(); } catch { if (player.current === current) setFailure(true); }
  };

  return <View style={{ gap: 8, marginVertical: 12 }}>
    <Text>Âm mẫu tổng hợp</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {beginnerJourney.stimuli.filter((item) => stimulusIds.includes(item.id)).map((item) =>
        <TactileButton key={item.id} label={`Nghe ${item.ko}`} variant="outline"
          onPress={() => void play(item.asset)} />)}
    </View>
    {failure && <Text accessibilityRole="alert">Thiết bị chưa phát được âm mẫu.</Text>}
  </View>;
}
