import { useMemo, useState } from "react";
import { Check, Search, Trash2, X, MessageSquare, RotateCcw } from "lucide-react";
import type { BookingRequest, BookingStatus, HotelSettings } from "../types";
import { formatDisplayDate, formatKSh, formatRelativeTime } from "../lib/api";

interface DashboardPageProps {
  settings: HotelSettings;
  bookings: BookingRequest[];
  isLoading: boolean;
  updatingId: string | null;
  onUpdateStatus: (id: string, status: BookingStatus) => void;
  onDelete: (id: string) => void;
  onGoToChat: () => void;
}

type StatusFilter = "all" | BookingStatus;

export function DashboardPage({
  settings,
  bookings,
  isLoading,
  updatingId,
  onUpdateStatus,
  onDelete,
  onGoToChat,
}: DashboardPageProps) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = bookings.length;
    const pending = bookings.filter((b) => b.status === "pending").length;
    const confirmedList = bookings.filter((b) => b.status === "confirmed");
    const confirmedValue = confirmedList.reduce((acc, b) => acc + b.totalPrice, 0);
    return {
      total,
      pending,
      confirmed: confirmedList.length,
      confirmedValue,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (filter !== "all" && b.status !== filter) return false;
      if (!q) return true;
      return (
        b.guestName.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.roomName.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.specialRequest.toLowerCase().includes(q)
      );
    });
  }, [bookings, filter, search]);

  const filterOptions: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: "all", label: "All", count: bookings.length },
    { key: "pending", label: "Pending", count: stats.pending },
    { key: "confirmed", label: "Confirmed", count: stats.confirmed },
    {
      key: "declined",
      label: "Declined",
      count: bookings.filter((b) => b.status === "declined").length,
    },
  ];

  const getStatusDisplay = (status: BookingStatus) => {
    if (status === "confirmed") {
      return {
        label: "Confirmed",
        className: "text-[#166534] bg-[#DCFCE7]",
      };
    }
    if (status === "declined") {
      return {
        label: "Declined",
        className: "text-[#991B1B] bg-[#FEE2E2]",
      };
    }
    return {
      label: "Pending",
      className: "text-[#92400E] bg-[#FEF3C7]",
    };
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111B21] sm:text-[28px]">
            Owner Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#54656F]">
            Booking requests from {settings.hotelName} WhatsApp chat
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToChat}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 self-start rounded-xl border border-[#CBE0D4] bg-white px-4 py-2 text-sm font-medium text-[#075E54] transition-colors hover:bg-[#EDF7F1] whitespace-nowrap shrink-0 sm:self-auto"
        >
          <MessageSquare className="h-4 w-4" />
          Open Guest Chat
        </button>
      </div>

      {/* 4-Column Summary Strip */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#DCE5E0] bg-white px-4 py-4 sm:px-5">
          <p className="text-xs font-medium text-[#54656F]">Total requests</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#111B21] tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DCE5E0] bg-white px-4 py-4 sm:px-5">
          <p className="text-xs font-medium text-[#54656F]">Pending review</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#92400E] tabular-nums">
            {stats.pending}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DCE5E0] bg-white px-4 py-4 sm:px-5">
          <p className="text-xs font-medium text-[#54656F]">Confirmed</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#075E54] tabular-nums">
            {stats.confirmed}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DCE5E0] bg-white px-4 py-4 sm:px-5">
          <p className="text-xs font-medium text-[#54656F]">Confirmed value</p>
          <p className="mt-1.5 font-display text-xl font-bold text-[#111B21] tabular-nums sm:text-2xl">
            {formatKSh(stats.confirmedValue)}
          </p>
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Filter booking requests"
          className="inline-flex w-full items-center gap-1 overflow-x-auto rounded-xl bg-[#E8EFEA] p-1 sm:w-auto"
        >
          {filterOptions.map((opt) => {
            const active = filter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(opt.key)}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:flex-initial tabular-nums ${
                  active
                    ? "bg-white text-[#075E54] shadow-sm"
                    : "text-[#54656F] hover:text-[#111B21]"
                }`}
              >
                {opt.label} ({opt.count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667781]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest, phone, or room"
            aria-label="Search booking requests"
            className="min-h-[42px] w-full rounded-xl border border-[#DCE5E0] bg-white pl-10 pr-3.5 text-sm text-[#111B21] placeholder:text-[#667781] focus:border-[#128C7E] focus:outline-none"
          />
        </div>
      </div>

      {/* Requests List */}
      <div className="mt-5 overflow-hidden rounded-2xl border border-[#DCE5E0] bg-white">
        {isLoading ? (
          <div className="divide-y divide-[#EEF2F0]">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse p-5">
                <div className="h-4 w-44 rounded bg-[#E8EFEA]" />
                <div className="mt-2.5 h-3 w-72 max-w-full rounded bg-[#F0F4F2]" />
              </div>
            ))}
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-display text-base font-semibold text-[#111B21]">
              {bookings.length === 0
                ? "No booking requests yet"
                : "No matching booking requests"}
            </p>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#54656F]">
              {bookings.length === 0
                ? "Start a conversation in the Guest Chat and finish a booking to see requests appear here."
                : "Try changing the status filter or clearing your search query."}
            </p>
            {bookings.length === 0 ? (
              <button
                type="button"
                onClick={onGoToChat}
                className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#075E54] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#064c44]"
              >
                Start a guest chat
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setSearch("");
                }}
                className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#DCE5E0] px-4 py-2 text-sm font-medium text-[#111B21] hover:bg-[#F5F9F7]"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#E7EFEA]">
            {filteredBookings.map((booking) => {
              const statusMeta = getStatusDisplay(booking.status);
              const isBusy = updatingId === booking.id;
              const isConfirmingDelete = confirmDeleteId === booking.id;

              return (
                <article
                  key={booking.id}
                  className="p-4 sm:p-5 transition-colors hover:bg-[#FAFDFB]"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    {/* Booking Details */}
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <h3 className="font-display text-base font-semibold text-[#111B21]">
                          {booking.guestName}
                        </h3>
                        <span className="text-sm text-[#54656F] tabular-nums">
                          {booking.phone}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#3B4A54]">
                        <span className="font-medium text-[#111B21]">
                          {booking.roomName}
                        </span>
                        <span aria-hidden="true" className="text-[#9AA8A1]">
                          ·
                        </span>
                        <span className="tabular-nums">
                          {formatDisplayDate(booking.checkIn)} –{" "}
                          {formatDisplayDate(booking.checkOut)}
                        </span>
                        <span aria-hidden="true" className="text-[#9AA8A1]">
                          ·
                        </span>
                        <span className="tabular-nums">
                          {booking.nights} {booking.nights === 1 ? "night" : "nights"}
                        </span>
                        <span aria-hidden="true" className="text-[#9AA8A1]">
                          ·
                        </span>
                        <span className="tabular-nums">
                          {booking.guests} {booking.guests === 1 ? "guest" : "guests"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#54656F]">
                        <span className="tabular-nums">Ref {booking.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{booking.language === "sw" ? "Kiswahili chat" : "English chat"}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeTime(booking.createdAt)}</span>
                        {booking.specialRequest && booking.specialRequest !== "None" && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#111B21]">
                              Note: {booking.specialRequest}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Total & Actions */}
                    <div className="flex flex-col gap-3 border-t border-[#EEF2F0] pt-3 sm:flex-row sm:items-center sm:justify-between lg:border-t-0 lg:pt-0 lg:gap-5">
                      <div className="lg:text-right">
                        <p className="font-display text-lg font-bold text-[#075E54] tabular-nums">
                          {formatKSh(booking.totalPrice)}
                        </p>
                        <p className="text-xs text-[#54656F] tabular-nums">
                          {formatKSh(booking.pricePerNight)} / night
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {booking.status === "pending" ? (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onUpdateStatus(booking.id, "confirmed")}
                              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#075E54] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#064c44] disabled:opacity-50 whitespace-nowrap"
                            >
                              <Check className="h-4 w-4" />
                              Confirm
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onUpdateStatus(booking.id, "declined")}
                              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50 whitespace-nowrap"
                            >
                              <X className="h-4 w-4" />
                              Decline
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onUpdateStatus(booking.id, "pending")}
                              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#DCE5E0] bg-white px-3.5 py-2 text-xs font-medium text-[#54656F] transition-colors hover:bg-[#F5F9F7] hover:text-[#111B21] disabled:opacity-50 whitespace-nowrap"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Mark pending
                            </button>
                            {booking.status === "declined" ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onUpdateStatus(booking.id, "confirmed")}
                                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#075E54] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#064c44] disabled:opacity-50 whitespace-nowrap"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onUpdateStatus(booking.id, "declined")}
                                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 whitespace-nowrap"
                              >
                                <X className="h-3.5 w-3.5" />
                                Decline
                              </button>
                            )}
                          </>
                        )}

                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setConfirmDeleteId(null);
                                onDelete(booking.id);
                              }}
                              className="min-h-[40px] rounded-xl bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[40px] rounded-xl border border-[#DCE5E0] px-2.5 text-xs font-medium text-[#54656F] hover:bg-[#F5F9F7]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(booking.id)}
                            aria-label={`Delete booking request for ${booking.guestName}`}
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#667781] transition-colors hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
