const OFFSET_MS = 5 * 3600_000; // O'zbekiston: UTC+5, yozgi vaqt yo'q
const DAY_MS = 24 * 3600_000;

// Konteyner UTC'da ishlaydi: `setHours(0)` bilan "bugungi tushum" Toshkentda 05:00 da nolga
// tushardi va tungi buyurtmalar kechagi kunga yozilardi.
export function startOfTashkentDay(now = new Date()): Date {
  const local = now.getTime() + OFFSET_MS;
  return new Date(local - (local % DAY_MS) - OFFSET_MS);
}
