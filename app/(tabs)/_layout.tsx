import { Tabs } from 'expo-router';
import React from 'react';
import { TrackProvider } from '../../context/TrackContext'; // <-- EZ VÁLTOZOTT

export default function TabLayout() {
  return (
    <TrackProvider>
      <Tabs screenOptions={{ headerShown: false }}>
        <Tabs.Screen name="index" options={{ title: 'Radar' }} />
        <Tabs.Screen name="settings" options={{ title: 'Bóják' }} />
      </Tabs>
    </TrackProvider>
  );
}