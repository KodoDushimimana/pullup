export type PostKind = "happy_hour" | "event" | "deal";

export const KIND_LABEL: Record<PostKind, string> = {
  happy_hour: "Happy hour",
  event: "Event",
  deal: "Deal",
};

export const KIND_COLOR: Record<PostKind, string> = {
  happy_hour: "text-amber",
  event: "text-violet",
  deal: "text-mint",
};

/** "17:30:00" -> "5:30 PM" */
export function timeLabel(t: string | null): string | null {
  if (!t) return null;
  const [hStr, mStr] = t.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${suffix}` : `${h12} ${suffix}`;
}

export function timeRange(start: string | null, end: string | null): string | null {
  const s = timeLabel(start);
  const e = timeLabel(end);
  if (s && e) return `${s}–${e}`;
  if (s) return `From ${s}`;
  if (e) return `Until ${e}`;
  return null;
}

const KAMPALA_OFFSET_MS = 3 * 60 * 60 * 1000; // East Africa Time, no daylight saving

/** The last 6 AM in Kampala: statuses set before it count as stale. */
export function barDayStart(now = new Date()): Date {
  const local = new Date(now.getTime() + KAMPALA_OFFSET_MS);
  const six = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 6);
  const startLocal = local.getTime() >= six ? six : six - 24 * 60 * 60 * 1000;
  return new Date(startLocal - KAMPALA_OFFSET_MS);
}

export type OpenState = "open" | "closed" | "unknown";

export function openState(isOpen: boolean, updatedAt: string | null, now = new Date()): OpenState {
  if (!updatedAt || new Date(updatedAt) < barDayStart(now)) return "unknown";
  return isOpen ? "open" : "closed";
}

export function timeAgo(iso: string, now = new Date()): string {
  const s = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function mediaUrl(path: string | null): string | null {
  if (!path) return null;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media/${path}`;
}

/** Normalises Ugandan phone numbers to +256XXXXXXXXX, or returns null. */
export function normaliseUgPhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, "");
  let m = digits.match(/^\+256(\d{9})$/) || digits.match(/^256(\d{9})$/) || digits.match(/^0(\d{9})$/);
  if (!m) m = digits.match(/^(7\d{8})$/);
  return m ? `+256${m[1]}` : null;
}

export function waLink(phone: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}`;
}
