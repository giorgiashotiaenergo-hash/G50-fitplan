export function parseSlogansFromText(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function getRandomMotivationSlogan(
  slogans: string[],
  previousSlogan?: string
): string | null {
  if (!slogans || slogans.length === 0) return null;
  if (slogans.length === 1) return slogans[0];

  const candidates = previousSlogan
    ? slogans.filter((s) => s !== previousSlogan)
    : slogans;

  const pool = candidates.length > 0 ? candidates : slogans;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] ?? slogans[0];
}
