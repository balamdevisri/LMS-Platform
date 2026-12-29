/** "24 Hours", "32 hrs", "2.5 Hours", "6 hrs 30 mins", "45 min read" → minutes. 0 when unreadable. */
export function parseDurationMinutes(value: unknown): number {
  const text = String(value ?? '').toLowerCase();
  const hours = text.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/);
  const minutes = text.match(/(\d+(?:\.\d+)?)\s*(?:m|min|mins|minute|minutes)\b/);
  return Math.round((hours ? Number(hours[1]) * 60 : 0) + (minutes ? Number(minutes[1]) : 0));
}

/** 45 → "45 min", 120 → "2 hours", 150 → "2 h 30 min" */
export function formatMinutes(total: number): string {
  const minutes = Math.max(0, Math.floor(total));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return h === 1 ? '1 hour' : `${h} hours`;
  return `${h} h ${m} min`;
}

/** Same wording for every duration, or the original text when it cannot be read. */
export function formatDuration(value: unknown): string {
  const minutes = parseDurationMinutes(value);
  return minutes > 0 ? formatMinutes(minutes) : String(value ?? '');
}

/** A pace learners can plan around: "1 hour a day for 24 days". Empty for short courses. */
export function studyPlan(value: unknown): string {
  const days = Math.ceil(parseDurationMinutes(value) / 60);
  return days >= 2 ? `1 hour a day for ${days} days` : '';
}
