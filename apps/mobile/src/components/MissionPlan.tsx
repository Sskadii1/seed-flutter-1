import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { MissionDefinition } from '@seed/schema';
import { TactileButton } from './SeedArt';

export function MissionPlan({ mission, onClose }: { mission: MissionDefinition; onClose: () => void }) {
  const key = `seed-mission-pilot:${mission.id}:${mission.source.version}`;
  const [checked, setChecked] = useState<string[]>(() => {
    try {
      const saved: unknown = JSON.parse(globalThis.localStorage?.getItem(key) ?? 'null');
      return Array.isArray(saved) ? mission.criteria.filter((entry) => saved.includes(entry.id)).map((entry) => entry.id) : [];
    } catch { return []; }
  });
  const toggle = (id: string) => {
    const next = checked.includes(id) ? checked.filter((record) => record !== id) : [...checked, id];
    setChecked(next);
    try { globalThis.localStorage?.setItem(key, JSON.stringify(next)); } catch { /* The visit still retains the checklist. */ }
  };
  return <View style={{ backgroundColor: '#F5EFE6', padding: 12, gap: 8, borderRadius: 12 }}>
    <Text accessibilityRole="header" style={{ fontWeight: '700' }}>{mission.titleVi}</Text>
    <Text>{mission.scenarioVi}</Text>
    <Text>{mission.learnerRoleVi} {mission.progressionVi}</Text>
    {mission.criteria.map((entry) => (
      <Pressable key={entry.id} accessibilityRole="checkbox" accessibilityState={{ checked: checked.includes(entry.id) }}
        onPress={() => toggle(entry.id)}>
        <Text>{checked.includes(entry.id) ? '☑' : '☐'} {entry.labelVi}</Text>
      </Pressable>
    ))}
    {checked.length === mission.criteria.length && <Text accessibilityLiveRegion="polite">Đã tự đánh dấu hoàn thành nhiệm vụ.</Text>}
    <TactileButton label="Rời nhiệm vụ" variant="outline" onPress={onClose} />
  </View>;
}
