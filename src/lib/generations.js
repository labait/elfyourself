export const GENERATIONS_COOKIE = "elfyourself-generations";
export const MAX_GENERATIONS_PER_DAY = 3;

function todayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function secondsUntilEndOfUtcDay(now = new Date()) {
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(60, Math.floor((end - now.getTime()) / 1000));
}

export function readGenerationState() {
  if (typeof document === "undefined") {
    return { date: todayKey(), count: 0, remaining: MAX_GENERATIONS_PER_DAY };
  }

  const raw = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${GENERATIONS_COOKIE}=`));

  const today = todayKey();
  if (!raw) {
    return { date: today, count: 0, remaining: MAX_GENERATIONS_PER_DAY };
  }

  const value = decodeURIComponent(raw.slice(GENERATIONS_COOKIE.length + 1));
  const match = /^(\d{4}-\d{2}-\d{2}):(\d+)$/.exec(value);

  if (!match || match[1] !== today) {
    return { date: today, count: 0, remaining: MAX_GENERATIONS_PER_DAY };
  }

  const count = Math.min(MAX_GENERATIONS_PER_DAY, Math.max(0, Number(match[2]) || 0));
  return {
    date: today,
    count,
    remaining: Math.max(0, MAX_GENERATIONS_PER_DAY - count),
  };
}

export function writeGenerationState(count, date = todayKey()) {
  const safeCount = Math.min(MAX_GENERATIONS_PER_DAY, Math.max(0, Number(count) || 0));
  const value = encodeURIComponent(`${date}:${safeCount}`);
  const maxAge = secondsUntilEndOfUtcDay();
  document.cookie = `${GENERATIONS_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
}
