import { Stack } from "@/components/nav/Stack";
import { stackScreenOptions } from "@/navigation/screenOptions";

export default function AttendanceLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" />
      <Stack.Screen name="history" />
      <Stack.Screen name="correction" />
      <Stack.Screen name="wfh" />
      <Stack.Screen name="on-duty" />
      <Stack.Screen name="compoff" />
    </Stack>
  );
}
