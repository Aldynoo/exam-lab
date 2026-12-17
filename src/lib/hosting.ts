/** True when running on Cursor app hosting (private/team gate). */
export function isCursorHosted(): boolean {
  return Boolean(process.env.CURSOR_APP_ID?.trim());
}

/** Local npm run / self-host (Vercel, school server, etc.) without Cursor Apps. */
export function isSelfHostedOrLocal(): boolean {
  return !isCursorHosted();
}
