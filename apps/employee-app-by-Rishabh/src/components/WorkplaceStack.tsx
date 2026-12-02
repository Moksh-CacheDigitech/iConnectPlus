import { Stack } from "@/components/nav/Stack";
import { stackScreenOptions } from "@/navigation/screenOptions";

export function WorkplaceStack({
  screens,
}: {
  screens: { name: string; title?: string; headerShown?: boolean }[];
}) {
  return (
    <Stack screenOptions={stackScreenOptions}>
      {screens.map((s) => (
        <Stack.Screen key={s.name} name={s.name} />
      ))}
    </Stack>
  );
}
