/** Shared face-match / enroll copy for Expo Go, PWA, and native. */

export function formatFaceMatchError(raw?: string | null): string {
  const msg = (raw || "").trim();
  if (!msg) {
    return "Face does not match. Capture again with your enrolled selfie and better lighting.";
  }
  if (/^face does not match/i.test(msg)) return msg;
  if (
    /below the|threshold|similarity|face match\s+\d|does not match|not a match/i.test(
      msg,
    )
  ) {
    return `Face does not match. ${msg}`;
  }
  return msg;
}

export function isFaceMismatchMessage(message: string | null): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes("does not match") ||
    lower.includes("face does not match") ||
    lower.includes("below the") ||
    lower.includes("threshold") ||
    lower.includes("enrolled profile") ||
    lower.includes("face match")
  );
}
