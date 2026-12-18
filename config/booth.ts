/** Booth behaviour. Per-event details (names, date, hashtag, layouts) live in the database and are edited in /admin. */
export const BOOTH = {
  countdownSeconds: 3,
  /** localStorage key that remembers the guest's name on their phone */
  nameKey: "pb:name",
  galleryPollMs: 8000,
} as const;
