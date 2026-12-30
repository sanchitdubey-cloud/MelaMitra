const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

export function todayIST(): string {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function daysFromTodayIST(offsetDays: number): string {
  return new Date(Date.now() + IST_OFFSET_MS + offsetDays * DAY_MS).toISOString().slice(0, 10);
}
