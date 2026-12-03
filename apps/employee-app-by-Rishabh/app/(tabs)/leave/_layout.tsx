import { Stack } from "@/components/nav/Stack";
import { stackScreenOptions } from "@/navigation/screenOptions";

export default function LeaveLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[id]" />
      <Stack.Screen name="history" />
      <Stack.Screen name="holidays" />
      <Stack.Screen name="team" />
    </Stack>
  );
}
