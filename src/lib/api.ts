import type {
  BookingDraft,
  BookingRequest,
  BookingStatus,
  ChatApiResponse,
  HotelSettings,
} from "../types";

export const HERO_IMAGE_URL = "/src/assets/images/lake_breeze_hero_1798276818466.jpg";
export const AVATAR_IMAGE_URL = "/src/assets/images/lake_breeze_avatar_1798276818600.jpg";

export function formatKSh(amount: number): string {
  return `KSh ${Math.round(amount).toLocaleString("en-KE")}`;
}

export function formatDisplayDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const parsed = Date.parse(`${iso}T00:00:00Z`);
  if (Number.isNaN(parsed)) return iso;
  return new Date(parsed).toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatRelativeTime(iso: string): string {
  const diffMin = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return "Yesterday";
  return `${diffDays}d ago`;
}

export function formatClockTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" });
}

export async function fetchSettings(): Promise<HotelSettings> {
  const res = await fetch("/api/settings");
  if (!res.ok) throw new Error("Failed to load hotel settings.");
  return res.json();
}

export async function saveSettings(settings: HotelSettings): Promise<HotelSettings> {
  const res = await fetch("/api/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to save settings.");
  return data;
}

export async function fetchBookings(): Promise<BookingRequest[]> {
  const res = await fetch("/api/bookings");
  if (!res.ok) throw new Error("Failed to load booking requests.");
  return res.json();
}

export async function updateBookingStatus(
  id: string,
  status: BookingStatus
): Promise<BookingRequest> {
  const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to update booking.");
  return data;
}

export async function deleteBooking(id: string): Promise<void> {
  const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Failed to delete booking.");
  }
}

export async function sendChatMessage(payload: {
  sessionId: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  draft: BookingDraft | null;
}): Promise<ChatApiResponse> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Assistant failed to reply.");
  return data;
}
