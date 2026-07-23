import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';

void SystemUI.setBackgroundColorAsync('#050505');

export default function RootLayout() {
  return (
    <>
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />
      <StatusBar style="light" backgroundColor="#050505" />
    </>
  );
}
