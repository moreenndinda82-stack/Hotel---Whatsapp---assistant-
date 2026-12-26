import React, { useEffect, useRef, useState } from "react";
import {
  CheckCheck,
  Info,
  RotateCcw,
  Send,
  X,
  AlertCircle,
  ArrowRight,
  Waves,
  Wifi,
  Car,
  Coffee,
  Clock,
} from "lucide-react";
import type {
  BookingDraft,
  BookingRequest,
  ChatMessage,
  ChatQuote,
  HotelSettings,
} from "../types";
import {
  AVATAR_IMAGE_URL,
  HERO_IMAGE_URL,
  formatClockTime,
  formatDisplayDate,
  formatKSh,
} from "../lib/api";

interface ChatPageProps {
  settings: HotelSettings;
  messages: ChatMessage[];
  draft: BookingDraft;
  quote: ChatQuote;
  isSending: boolean;
  error: string | null;
  lastSavedBooking: BookingRequest | null;
  onSendMessage: (text: string) => void;
  onRetry: () => void;
  onResetChat: () => void;
  onGoToDashboard: () => void;
}

const STARTER_PROMPTS = [
  "Hi, I'd like to book a room for 2 nights",
  "Habari, nataka kuweka nafasi ya chumba",
  "What are your room prices and check-in time?",
  "Mna bwawa la kuogelea na Wi-Fi ya bure?",
];

export function ChatPage({
  settings,
  messages,
  draft,
  quote,
  isSending,
  error,
  lastSavedBooking,
  onSendMessage,
  onRetry,
  onResetChat,
  onGoToDashboard,
}: ChatPageProps) {
  const [inputValue, setInputValue] = useState("");
  const [showInfoSheet, setShowInfoSheet] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isSending, error]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isSending) return;
    onSendMessage(trimmed);
    setInputValue("");
    inputRef.current?.focus();
  };

  const hasDraftDetails = Boolean(
    draft.checkIn ||
      draft.checkOut ||
      draft.guests ||
      draft.roomName ||
      draft.guestName ||
      draft.phone
  );

  const showStarters = messages.length <= 1 && !isSending;

  const hotelOverviewContent = (
    <div className="flex flex-col gap-5">
      <div className="relative h-44 w-full overflow-hidden rounded-2xl bg-[#075E54]">
        {!heroImgFailed ? (
          <img
            src={HERO_IMAGE_URL}
            alt={`${settings.hotelName} veranda overlooking Lake Naivasha`}
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#075E54] to-[#128C7E] text-white">
            <Waves className="h-8 w-8 opacity-80" />
            <span className="mt-2 text-sm font-medium">{settings.hotelName}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 text-white">
          <p className="font-display text-base font-semibold leading-tight">
            {settings.hotelName}
          </p>
          <p className="mt-0.5 text-xs text-white/85">{settings.location}</p>
        </div>
      </div>

      {/* Live Check-in & Amenities */}
      <div className="space-y-3 border-b border-[#E3EAE6] pb-4 text-sm">
        <div className="flex items-center justify-between text-[#111B21]">
          <span className="flex items-center gap-2 text-[#54656F]">
            <Clock className="h-4 w-4 text-[#128C7E]" />
            Check-in / Check-out
          </span>
          <span className="font-medium tabular-nums">
            {settings.checkInTime} · {settings.checkOutTime}
          </span>
        </div>

        <div className="flex items-start justify-between gap-3 text-[#111B21]">
          <span className="flex items-center gap-2 text-[#54656F] shrink-0">
            <Coffee className="h-4 w-4 text-[#128C7E]" />
            Breakfast
          </span>
          <span className="text-right text-xs font-medium text-[#111B21]">
            {settings.breakfastIncluded ? "Included" : "Not included"}
            {settings.breakfastNote ? ` · ${settings.breakfastNote}` : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-xs text-[#54656F]">
          {settings.freeParking && (
            <span className="inline-flex items-center gap-1.5">
              <Car className="h-3.5 w-3.5 text-[#128C7E]" />
              Free parking
            </span>
          )}
          {settings.freeWifi && (
            <span className="inline-flex items-center gap-1.5">
              <Wifi className="h-3.5 w-3.5 text-[#128C7E]" />
              Free Wi-Fi
            </span>
          )}
          {settings.poolAvailable && (
            <span className="inline-flex items-center gap-1.5">
              <Waves className="h-3.5 w-3.5 text-[#128C7E]" />
              Pool access
            </span>
          )}
        </div>
      </div>

      {/* Room Rates */}
      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-[#111B21]">Current room rates</h3>
          <span className="text-xs text-[#54656F]">Per night</span>
        </div>
        <div className="divide-y divide-[#EEF2F0]">
          {settings.rooms.map((room) => (
            <button
              key={room.id}
              type="button"
              onClick={() => {
                setShowInfoSheet(false);
                if (!isSending) {
                  onSendMessage(`I'm interested in the ${room.name}`);
                }
              }}
              className="group flex w-full items-start justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[#F5F9F7] -mx-2 px-2 rounded-lg"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#111B21] group-hover:text-[#075E54] truncate">
                  {room.name}
                </p>
                <p className="mt-0.5 text-xs text-[#54656F]">
                  Up to {room.maxGuests} guests
                  {settings.breakfastIncluded ? " · Breakfast included" : ""}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-[#075E54] tabular-nums">
                {formatKSh(room.pricePerNight)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Live Request Draft */}
      {hasDraftDetails && (
        <div className="border-t border-[#E3EAE6] pt-4 space-y-2.5">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-semibold text-[#111B21]">Request summary</h3>
            <span className="text-xs text-[#54656F]">
              {lastSavedBooking ? "Saved" : "In progress"}
            </span>
          </div>
          <dl className="space-y-1.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-[#54656F]">Dates</dt>
              <dd className="font-medium text-[#111B21] text-right tabular-nums">
                {draft.checkIn ? formatDisplayDate(draft.checkIn) : "—"}
                {draft.checkOut ? ` → ${formatDisplayDate(draft.checkOut)}` : ""}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#54656F]">Nights</dt>
              <dd className="font-medium text-[#111B21] tabular-nums">
                {draft.nights ? `${draft.nights}` : "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#54656F]">Guests</dt>
              <dd className="font-medium text-[#111B21] tabular-nums">
                {draft.guests ? `${draft.guests}` : "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#54656F]">Room</dt>
              <dd className="font-medium text-[#111B21] text-right">
                {draft.roomName || "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#54656F]">Guest</dt>
              <dd className="font-medium text-[#111B21] text-right">
                {draft.guestName || "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#54656F]">Phone</dt>
              <dd className="font-medium text-[#111B21] tabular-nums">
                {draft.phone || "—"}
              </dd>
            </div>
            {quote.totalPrice !== null && (
              <div className="flex justify-between gap-2 border-t border-[#E3EAE6] pt-2 text-sm">
                <dt className="font-medium text-[#111B21]">Estimated total</dt>
                <dd className="font-bold text-[#075E54] tabular-nums">
                  {formatKSh(quote.totalPrice)}
                </dd>
              </div>
            )}
          </dl>
          <p className="text-[11px] leading-relaxed text-[#54656F]">
            Requests are confirmed by the owner after checking availability. No payment is requested in chat.
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl gap-6 lg:px-6 lg:py-5">
      {/* Main WhatsApp Chat Panel */}
      <section
        aria-label="Guest WhatsApp chat"
        className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-white lg:rounded-2xl lg:border lg:border-[#DCE5E0] lg:shadow-sm"
      >
        {/* Authentic WhatsApp Deep Green Top Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 bg-[#075E54] px-3.5 py-2.5 text-white sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[#128C7E] ring-1 ring-white/25">
              {!avatarImgFailed ? (
                <img
                  src={AVATAR_IMAGE_URL}
                  alt={settings.hotelName}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarImgFailed(true)}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-sm font-bold text-white">
                  {settings.hotelName.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-[15px] font-semibold leading-snug text-white">
                {settings.hotelName}
              </h2>
              <p className="truncate text-xs text-emerald-100/90">
                {settings.location} · English &amp; Kiswahili
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setShowInfoSheet(true)}
              aria-label="Hotel rates and details"
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 lg:hidden"
            >
              <Info className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onResetChat}
              title="Start new conversation"
              aria-label="Start new conversation"
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10"
            >
              <RotateCcw className="h-[18px] w-[18px]" />
            </button>
          </div>
        </header>

        {/* Scrollable Message Thread */}
        <div className="wa-wallpaper flex-1 overflow-y-auto px-3 py-4 sm:px-6">
          <div className="mx-auto flex max-w-2xl flex-col gap-2.5">
            <div className="flex justify-center pb-1">
              <span className="rounded-lg bg-white/90 px-3 py-1 text-[11px] font-medium text-[#54656F] shadow-[0_1px_1px_rgba(0,0,0,0.06)]">
                Today
              </span>
            </div>

            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div key={msg.id} className="flex flex-col gap-2">
                  <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`relative max-w-[85%] sm:max-w-[78%] rounded-xl px-3.5 py-2 text-[14.5px] leading-[1.45] text-[#111B21] shadow-[0_1px_1px_rgba(11,20,26,0.1)] ${
                        isUser
                          ? "bg-[#D9FDD3] rounded-tr-sm"
                          : "bg-white rounded-tl-sm"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                      <div
                        className={`mt-1 flex items-center gap-1 text-[10.5px] leading-none text-[#667781] tabular-nums ${
                          isUser ? "justify-end" : "justify-end"
                        }`}
                      >
                        <span>{formatClockTime(msg.timestamp)}</span>
                        {isUser && (
                          <CheckCheck
                            className="h-3.5 w-3.5 text-[#53BDEB]"
                            aria-label="Sent"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Inline Saved Booking Request Receipt Card */}
                  {msg.savedBooking && (
                    <div className="flex justify-start">
                      <div className="w-full max-w-[92%] sm:max-w-sm overflow-hidden rounded-xl border border-[#CBE4D6] bg-white shadow-sm">
                        <div className="flex items-center justify-between bg-[#EDF7F1] px-4 py-2.5 border-b border-[#DCECE3]">
                          <div>
                            <p className="text-xs font-semibold text-[#075E54]">
                              Booking request saved
                            </p>
                            <p className="text-[11px] text-[#54656F] tabular-nums">
                              Ref {msg.savedBooking.id} · Pending confirmation
                            </p>
                          </div>
                        </div>
                        <dl className="divide-y divide-[#F0F4F2] px-4 py-1 text-xs">
                          <div className="flex justify-between gap-3 py-2">
                            <dt className="text-[#54656F]">Guest</dt>
                            <dd className="font-medium text-[#111B21] text-right">
                              {msg.savedBooking.guestName} ·{" "}
                              <span className="tabular-nums">{msg.savedBooking.phone}</span>
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3 py-2">
                            <dt className="text-[#54656F]">Stay</dt>
                            <dd className="font-medium text-[#111B21] text-right tabular-nums">
                              {formatDisplayDate(msg.savedBooking.checkIn)} –{" "}
                              {formatDisplayDate(msg.savedBooking.checkOut)} (
                              {msg.savedBooking.nights}{" "}
                              {msg.savedBooking.nights === 1 ? "night" : "nights"})
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3 py-2">
                            <dt className="text-[#54656F]">Room &amp; Guests</dt>
                            <dd className="font-medium text-[#111B21] text-right">
                              {msg.savedBooking.roomName} · {msg.savedBooking.guests}{" "}
                              {msg.savedBooking.guests === 1 ? "guest" : "guests"}
                            </dd>
                          </div>
                          {msg.savedBooking.specialRequest &&
                            msg.savedBooking.specialRequest !== "None" && (
                              <div className="flex justify-between gap-3 py-2">
                                <dt className="text-[#54656F]">Special request</dt>
                                <dd className="font-medium text-[#111B21] text-right">
                                  {msg.savedBooking.specialRequest}
                                </dd>
                              </div>
                            )}
                          <div className="flex justify-between gap-3 py-2.5 text-sm">
                            <dt className="font-semibold text-[#111B21]">Total estimate</dt>
                            <dd className="font-bold text-[#075E54] tabular-nums">
                              {formatKSh(msg.savedBooking.totalPrice)}
                            </dd>
                          </div>
                        </dl>
                        <div className="border-t border-[#E6EFEA] bg-[#F8FBF9] px-4 py-2.5">
                          <button
                            type="button"
                            onClick={onGoToDashboard}
                            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#075E54] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#064c44]"
                          >
                            View in Owner Dashboard
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Typing Indicator */}
            {isSending && (
              <div className="flex justify-start" aria-live="polite" aria-label="Typing">
                <div className="flex items-center gap-1.5 rounded-xl rounded-tl-sm bg-white px-4 py-3 shadow-[0_1px_1px_rgba(11,20,26,0.1)]">
                  <span className="typing-dot-1 h-2 w-2 rounded-full bg-[#667781]" />
                  <span className="typing-dot-2 h-2 w-2 rounded-full bg-[#667781]" />
                  <span className="typing-dot-3 h-2 w-2 rounded-full bg-[#667781]" />
                </div>
              </div>
            )}

            {/* Real Error Notice with Retry */}
            {error && (
              <div className="flex justify-center pt-1">
                <div className="flex max-w-md items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                  <span className="flex-1">{error}</span>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="shrink-0 font-semibold text-red-700 underline hover:text-red-900"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}

            {/* Bilingual Quick Starter Buttons */}
            {showStarters && (
              <div className="flex flex-wrap gap-2 pt-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSendMessage(prompt)}
                    className="rounded-xl border border-[#CBE0D4] bg-white/95 px-3 py-2 text-left text-xs font-medium text-[#075E54] shadow-[0_1px_1px_rgba(0,0,0,0.04)] transition-colors hover:bg-[#EAF6EF] min-h-[40px]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        </div>

        {/* Sticky Composer Bar */}
        <form
          onSubmit={handleSubmit}
          className="flex shrink-0 items-center gap-2.5 border-t border-[#DFDDD6] bg-[#F0F2F5] px-3 py-2.5 sm:px-4"
        >
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Message in English or Kiswahili..."
            disabled={isSending}
            className="min-h-[44px] flex-1 rounded-full border border-transparent bg-white px-4 text-[15px] text-[#111B21] placeholder:text-[#667781] shadow-[0_1px_1px_rgba(11,20,26,0.06)] focus:border-[#128C7E] focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || isSending}
            aria-label="Send message"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#075E54] text-white transition-colors hover:bg-[#064c44] disabled:bg-[#9FB5AD] disabled:cursor-not-allowed"
          >
            <Send className="h-[18px] w-[18px] translate-x-[-1px]" />
          </button>
        </form>
      </section>

      {/* Desktop Right Side Stay Overview Panel */}
      <aside
        aria-label="Hotel information and booking draft"
        className="hidden h-full w-[340px] shrink-0 overflow-y-auto rounded-2xl border border-[#DCE5E0] bg-white p-5 lg:block xl:w-[376px]"
      >
        {hotelOverviewContent}
      </aside>

      {/* Mobile Hotel Info Bottom Sheet */}
      {showInfoSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setShowInfoSheet(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Hotel details"
            className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl bg-white px-5 pb-8 pt-3 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D5DDD9]" />
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#111B21]">
                Hotel rates &amp; info
              </h2>
              <button
                type="button"
                onClick={() => setShowInfoSheet(false)}
                aria-label="Close hotel info"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#54656F] hover:bg-[#F0F4F2]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {hotelOverviewContent}
          </div>
        </div>
      )}
    </div>
  );
}
