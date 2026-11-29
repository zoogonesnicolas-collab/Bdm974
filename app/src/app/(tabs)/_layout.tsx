import { Tabs } from 'expo-router/js-tabs';
import TabBar from '@/components/TabBar';
import { C } from '@/lib/theme';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }} tabBar={p => <TabBar {...p} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="carte" />
      <Tabs.Screen name="journal" />
      <Tabs.Screen name="communaute" />
      <Tabs.Screen name="plus" />
    </Tabs>
  );
}
