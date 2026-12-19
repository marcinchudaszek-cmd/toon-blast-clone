/** Lives: lost with a level, they grow back one by one. */
export const MAX_LIVES = 5;
export const LIFE_MS = 20 * 60_000;

export interface Lives { count: number; /** When the life now growing started to grow. */ since: number }

/** Lives at `now`, and how long until the next one (0 when full). */
export function livesNow(saved: Lives, now = Date.now()): Lives & { nextIn: number } {
  if (saved.count >= MAX_LIVES) return { count: MAX_LIVES, since: now, nextIn: 0 };
  // A clock set back must not freeze the refill
  const since = Math.min(saved.since, now);
  const grown = Math.floor((now - since) / LIFE_MS);
  const count = Math.min(MAX_LIVES, saved.count + grown);
  if (count >= MAX_LIVES) return { count, since: now, nextIn: 0 };
  const start = since + grown * LIFE_MS;
  return { count, since: start, nextIn: start + LIFE_MS - now };
}

export function loseLife(saved: Lives, now = Date.now()): Lives {
  const { count, since } = livesNow(saved, now);
  return { count: Math.max(0, count - 1), since };
}
