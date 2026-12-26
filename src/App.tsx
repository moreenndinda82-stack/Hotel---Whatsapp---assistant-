import { useCallback, useEffect, useState } from "react";
import { LayoutList, MessageCircle, Settings, CheckCircle2, AlertCircle } from "lucide-react";
import type {
  AppPage,
  BookingDraft,
  BookingRequest,
  BookingStatus,
  ChatMessage,
  ChatQuote,
  HotelSettings,
} from "./types";
import {
  deleteBooking,
  fetchBookings,
  fetchSettings,
  saveSettings,
  sendChatMessage,
  updateBookingStatus,
} from "./lib/api";
import { ChatPage } from "./components/ChatPage";
import { DashboardPage } from "./components/DashboardPage";
import { SettingsPage } from "./components/SettingsPage";

const INITIAL_SETTINGS: HotelSettings = {
  hotelName: "Lake Breeze Guest House",
  location: "Naivasha, Kenya",
  checkInTime: "12:00 PM",
  checkOutTime: "10:00 AM",
  breakfastIncluded: true,
  breakfastNote: "Full breakfast included for all rooms",
  freeParking: true,
  freeWifi: true,
  poolAvailable: true,
  rooms: [
    {
      id: "standard",
      name: "Standard room",
      pricePerNight: 4500,
      maxGuests: 2,
      description: "Cozy garden-facing double room with en-suite bathroom.",
    },
    {
      id: "deluxe-lake-view",
      name: "Deluxe lake view",
      pricePerNight: 7000,
      maxGuests: 2,
      description: "Spacious veranda suite overlooking Lake Naivasha.",
    },
    {
      id: "family",
      name: "Family room",
      pricePerNight: 9500,
      maxGuests: 4,
      description: "Two-bedroom suite ideal for families and small groups.",
    },
  ],
  updatedAt: "",
};

const EMPTY_DRAFT: BookingDraft = {
  checkIn: null,
  checkOut: null,
  nights: null,
  guests: null,
  roomName: null,
  guestName: null,
  phone: null,
  specialRequest: null,
};

const EMPTY_QUOTE: ChatQuote = {
  pricePerNight: null,
  totalPrice: null,
};

function makeSessionId(): string {
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function makeWelcomeMessage(hotelName: string): ChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    role: "assistant",
    content: `Hello! Welcome to ${hotelName}. I can help you send a booking request in English or Kiswahili. What dates would you like to stay?`,
    timestamp: new Date().toISOString(),
  };
}

interface ToastNotice {
  kind: "success" | "error";
  text: string;
}

export default function App() {
  const [page, setPage] = useState<AppPage>("chat");
  const [settings, setSettings] = useState<HotelSettings>(INITIAL_SETTINGS);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [isLoadingBookings, setIsLoadingBookings] = useState(true);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  // Chat session state kept in App so switching tabs preserves the guest's conversation
  const [sessionId, setSessionId] = useState<string>(() => makeSessionId());
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    makeWelcomeMessage(INITIAL_SETTINGS.hotelName),
  ]);
  const [draft, setDraft] = useState<BookingDraft>(EMPTY_DRAFT);
  const [quote, setQuote] = useState<ChatQuote>(EMPTY_QUOTE);
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastSavedBooking, setLastSavedBooking] = useState<BookingRequest | null>(null);

  const showToast = useCallback((kind: "success" | "error", text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3400);
  }, []);

  const refreshBookings = useCallback(async () => {
    try {
      const data = await fetchBookings();
      setBookings(data);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Could not load bookings.");
    } finally {
      setIsLoadingBookings(false);
    }
  }, [showToast]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const loadedSettings = await fetchSettings();
        if (!mounted) return;
        setSettings(loadedSettings);
        setMessages((prev) => {
          if (prev.length === 1 && prev[0].id.startsWith("welcome-")) {
            return [makeWelcomeMessage(loadedSettings.hotelName)];
          }
          return prev;
        });
      } catch {
        // Keep initial defaults visibly usable
      }
      if (mounted) {
        await refreshBookings();
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshBookings]);

  const pendingCount = bookings.filter((b) => b.status === "pending").length;

  const executeChatTurn = useCallback(
    async (historyForApi: ChatMessage[]) => {
      setIsSending(true);
      setChatError(null);
      try {
        const response = await sendChatMessage({
          sessionId,
          messages: historyForApi.map((m) => ({ role: m.role, content: m.content })),
          draft,
        });
        setDraft(response.draft);
        setQuote(response.quote);

        const assistantMsg: ChatMessage = {
          id: `asst-${Date.now()}`,
          role: "assistant",
          content: response.reply,
          timestamp: new Date().toISOString(),
          savedBooking: response.savedBooking,
        };
        setMessages((prev) => [...prev, assistantMsg]);

        if (response.savedBooking) {
          setLastSavedBooking(response.savedBooking);
          showToast("success", `Booking request ${response.savedBooking.id} saved.`);
          await refreshBookings();
        }
      } catch (err) {
        setChatError(
          err instanceof Error ? err.message : "Failed to reach the assistant."
        );
      } finally {
        setIsSending(false);
      }
    },
    [draft, refreshBookings, sessionId, showToast]
  );

  const handleSendMessage = useCallback(
    (text: string) => {
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        content: text,
        timestamp: new Date().toISOString(),
      };
      const updated = [...messages, userMsg];
      setMessages(updated);
      void executeChatTurn(updated);
    },
    [executeChatTurn, messages]
  );

  const handleRetryChat = useCallback(() => {
    if (messages.length === 0 || isSending) return;
    void executeChatTurn(messages);
  }, [executeChatTurn, isSending, messages]);

  const handleResetChat = useCallback(() => {
    setSessionId(makeSessionId());
    setDraft(EMPTY_DRAFT);
    setQuote(EMPTY_QUOTE);
    setChatError(null);
    setLastSavedBooking(null);
    setMessages([makeWelcomeMessage(settings.hotelName)]);
    setPage("chat");
  }, [settings.hotelName]);

  const handleUpdateBookingStatus = useCallback(
    async (id: string, status: BookingStatus) => {
      setUpdatingBookingId(id);
      try {
        const updated = await updateBookingStatus(id, status);
        setBookings((prev) => prev.map((b) => (b.id === id ? updated : b)));
        showToast(
          "success",
          status === "confirmed"
            ? `Confirmed ${updated.guestName}'s request.`
            : status === "declined"
              ? `Declined ${updated.guestName}'s request.`
              : `Moved ${updated.guestName}'s request back to pending.`
        );
      } catch (err) {
        showToast("error", err instanceof Error ? err.message : "Could not update booking.");
      } finally {
        setUpdatingBookingId(null);
      }
    },
    [showToast]
  );

  const handleDeleteBooking = useCallback(
    async (id: string) => {
      setUpdatingBookingId(id);
      try {
        await deleteBooking(id);
        setBookings((prev) => prev.filter((b) => b.id !== id));
        showToast("success", "Booking request removed.");
      } catch (err) {
        showToast("error", err instanceof Error ? err.message : "Could not delete booking.");
      } finally {
        setUpdatingBookingId(null);
      }
    },
    [showToast]
  );

  const handleSaveSettings = useCallback(
    async (updated: HotelSettings) => {
      setIsSavingSettings(true);
      try {
        const saved = await saveSettings(updated);
        setSettings(saved);
        showToast("success", "Hotel settings saved and synced with chat.");
        setMessages((prev) => {
          if (prev.length === 1 && prev[0].id.startsWith("welcome-")) {
            return [makeWelcomeMessage(saved.hotelName)];
          }
          return prev;
        });
      } finally {
        setIsSavingSettings(false);
      }
    },
    [showToast]
  );

  const isChatView = page === "chat";

  return (
    <div className="flex h-[100dvh] flex-col bg-[#F3F6F4] text-[#111B21]">
      {/* Desktop Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="hidden h-16 shrink-0 items-center justify-between gap-8 border-b border-[#DCE5E0] bg-white px-6 md:flex">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => setPage("chat")}
          className="font-display text-[17px] font-bold tracking-tight text-[#075E54] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Hotel WhatsApp Assistant
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Main navigation" className="flex items-center gap-7 text-sm font-medium">
          <button
            type="button"
            onClick={() => setPage("chat")}
            className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
              page === "chat"
                ? "text-[#075E54] font-semibold"
                : "text-[#54656F] hover:text-[#111B21]"
            }`}
          >
            Guest Chat
            {page === "chat" && (
              <span className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#075E54]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setPage("dashboard");
              void refreshBookings();
            }}
            className={`relative py-1 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              page === "dashboard"
                ? "text-[#075E54] font-semibold"
                : "text-[#54656F] hover:text-[#111B21]"
            }`}
          >
            Owner Dashboard{pendingCount > 0 ? ` (${pendingCount})` : ""}
            {page === "dashboard" && (
              <span className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#075E54]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setPage("settings")}
            className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
              page === "settings"
                ? "text-[#075E54] font-semibold"
                : "text-[#54656F] hover:text-[#111B21]"
            }`}
          >
            Hotel Settings
            {page === "settings" && (
              <span className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#075E54]" />
            )}
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          onClick={handleResetChat}
          className="rounded-xl bg-[#075E54] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#064c44] whitespace-nowrap shrink-0"
        >
          New Chat
        </button>
      </header>

      {/* Main Content Area */}
      <main
        className={`flex-1 min-h-0 pb-16 md:pb-0 ${
          isChatView ? "overflow-hidden" : "overflow-y-auto"
        }`}
      >
        {page === "chat" && (
          <ChatPage
            settings={settings}
            messages={messages}
            draft={draft}
            quote={quote}
            isSending={isSending}
            error={chatError}
            lastSavedBooking={lastSavedBooking}
            onSendMessage={handleSendMessage}
            onRetry={handleRetryChat}
            onResetChat={handleResetChat}
            onGoToDashboard={() => {
              setPage("dashboard");
              void refreshBookings();
            }}
          />
        )}

        {page === "dashboard" && (
          <DashboardPage
            settings={settings}
            bookings={bookings}
            isLoading={isLoadingBookings}
            updatingId={updatingBookingId}
            onUpdateStatus={handleUpdateBookingStatus}
            onDelete={handleDeleteBooking}
            onGoToChat={() => setPage("chat")}
          />
        )}

        {page === "settings" && (
          <SettingsPage
            settings={settings}
            isSaving={isSavingSettings}
            onSaveSettings={handleSaveSettings}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (3 Thumb-Friendly Tabs) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-3 border-t border-[#DCE5E0] bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        <button
          type="button"
          onClick={() => setPage("chat")}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors ${
            page === "chat" ? "text-[#075E54]" : "text-[#667781]"
          }`}
        >
          <MessageCircle className="h-5 w-5" strokeWidth={page === "chat" ? 2.4 : 1.9} />
          <span className="text-[11px] font-medium leading-none">Guest Chat</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPage("dashboard");
            void refreshBookings();
          }}
          className={`relative flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors ${
            page === "dashboard" ? "text-[#075E54]" : "text-[#667781]"
          }`}
        >
          <LayoutList className="h-5 w-5" strokeWidth={page === "dashboard" ? 2.4 : 1.9} />
          <span className="text-[11px] font-medium leading-none tabular-nums">
            Requests{pendingCount > 0 ? ` (${pendingCount})` : ""}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setPage("settings")}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors ${
            page === "settings" ? "text-[#075E54]" : "text-[#667781]"
          }`}
        >
          <Settings className="h-5 w-5" strokeWidth={page === "settings" ? 2.4 : 1.9} />
          <span className="text-[11px] font-medium leading-none">Settings</span>
        </button>
      </nav>

      {/* Non-blocking Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 top-20 z-50 flex max-w-sm items-center gap-2 rounded-xl border px-4 py-2.5 text-sm shadow-md ${
            toast.kind === "success"
              ? "border-[#CBE4D6] bg-white text-[#075E54]"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {toast.kind === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1F8A5B]" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
