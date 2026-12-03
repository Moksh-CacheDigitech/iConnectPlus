import { Stack } from "@/components/nav/Stack";
import { stackScreenOptions } from "@/navigation/screenOptions";

export default function PayslipsLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[id]" />
      <Stack.Screen name="history" />
      <Stack.Screen name="breakdown" />
      <Stack.Screen name="tax" />
    </Stack>
  );
}
