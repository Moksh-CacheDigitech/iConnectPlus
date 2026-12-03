/** App Review / local demo accounts that may re-test face match freely. */
const REVIEW_DEMO_EMAILS = new Set([
  "review.employee@iconnectplus.in",
  "review.manager@iconnectplus.in",
]);

export function isReviewDemoUser(email: string | null | undefined): boolean {
  const value = (email || "").trim().toLowerCase();
  if (!value) return false;
  if (REVIEW_DEMO_EMAILS.has(value)) return true;
  return value.startsWith("review.") && value.endsWith("@iconnectplus.in");
}
