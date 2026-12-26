import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";

interface RoomConfig {
  id: string;
  name: string;
  pricePerNight: number;
  maxGuests: number;
  description: string;
}

interface HotelSettings {
  hotelName: string;
  location: string;
  checkInTime: string;
  checkOutTime: string;
  breakfastIncluded: boolean;
  breakfastNote: string;
  freeParking: boolean;
  freeWifi: boolean;
  poolAvailable: boolean;
  rooms: RoomConfig[];
  updatedAt: string;
}

type BookingStatus = "pending" | "confirmed" | "declined";

interface BookingRequest {
  id: string;
  sessionId: string;
  guestName: string;
  phone: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  roomName: string;
  pricePerNight: number;
  guests: number;
  totalPrice: number;
  specialRequest: string;
  language: "en" | "sw";
  status: BookingStatus;
  createdAt: string;
}

interface BookingDraft {
  checkIn: string | null;
  checkOut: string | null;
  nights: number | null;
  guests: number | null;
  roomName: string | null;
  guestName: string | null;
  phone: string | null;
  specialRequest: string | null;
}

interface StoreData {
  settings: HotelSettings;
  bookings: BookingRequest[];
}

interface ChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === "production";
const DATA_DIR = path.resolve(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

const DEFAULT_SETTINGS: HotelSettings = {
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
  updatedAt: new Date().toISOString(),
};

function createSeedBookings(): BookingRequest[] {
  const now = Date.now();
  const day = 86400000;
  return [
    {
      id: "LB-1003",
      sessionId: "seed-1",
      guestName: "Wanjiku Mwangi",
      phone: "0722 481 903",
      checkIn: "2026-12-30",
      checkOut: "2027-01-01",
      nights: 2,
      roomName: "Deluxe lake view",
      pricePerNight: 7000,
      guests: 2,
      totalPrice: 14000,
      specialRequest: "Early arrival near 12pm if possible",
      language: "en",
      status: "pending",
      createdAt: new Date(now - 2 * 3600000).toISOString(),
    },
    {
      id: "LB-1002",
      sessionId: "seed-2",
      guestName: "Brian Ochieng",
      phone: "0714 820 335",
      checkIn: "2027-01-03",
      checkOut: "2027-01-06",
      nights: 3,
      roomName: "Family room",
      pricePerNight: 9500,
      guests: 4,
      totalPrice: 28500,
      specialRequest: "Chakula cha watoto asubuhi (kids breakfast)",
      language: "sw",
      status: "pending",
      createdAt: new Date(now - 5 * 3600000).toISOString(),
    },
    {
      id: "LB-1001",
      sessionId: "seed-3",
      guestName: "Amina Hassan",
      phone: "0798 112 640",
      checkIn: "2027-01-08",
      checkOut: "2027-01-09",
      nights: 1,
      roomName: "Standard room",
      pricePerNight: 4500,
      guests: 1,
      totalPrice: 4500,
      specialRequest: "None",
      language: "en",
      status: "confirmed",
      createdAt: new Date(now - day).toISOString(),
    },
  ];
}

function ensureStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreData = {
      settings: DEFAULT_SETTINGS,
      bookings: createSeedBookings(),
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as StoreData;
    if (!parsed.settings || !Array.isArray(parsed.bookings)) {
      throw new Error("Invalid store shape");
    }
    return parsed;
  } catch {
    const fallback: StoreData = {
      settings: DEFAULT_SETTINGS,
      bookings: createSeedBookings(),
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(fallback, null, 2), "utf8");
    return fallback;
  }
}

function writeStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpPath, STORE_PATH);
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function computeNights(checkIn: string | null, checkOut: string | null): number | null {
  if (!checkIn || !checkOut) return null;
  const isoRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!isoRegex.test(checkIn) || !isoRegex.test(checkOut)) return null;
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  const diff = Math.round((end - start) / 86400000);
  if (diff <= 0 || diff > 365) return null;
  return diff;
}

function matchRoom(roomName: string | null, rooms: RoomConfig[]): RoomConfig | null {
  if (!roomName || !roomName.trim()) return null;
  const needle = roomName.trim().toLowerCase();
  const exact = rooms.find((r) => r.name.toLowerCase() === needle || r.id.toLowerCase() === needle);
  if (exact) return exact;
  const partial = rooms.find(
    (r) =>
      r.name.toLowerCase().includes(needle) ||
      needle.includes(r.name.toLowerCase()) ||
      (needle.includes("standard") && r.name.toLowerCase().includes("standard")) ||
      (needle.includes("deluxe") && r.name.toLowerCase().includes("deluxe")) ||
      (needle.includes("lake") && r.name.toLowerCase().includes("lake")) ||
      (needle.includes("family") && r.name.toLowerCase().includes("family"))
  );
  return partial ?? null;
}

function formatKSh(amount: number): string {
  return `KSh ${Math.round(amount).toLocaleString("en-KE")}`;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function buildSystemInstruction(
  settings: HotelSettings,
  currentDraft: BookingDraft | null,
  alreadySaved: boolean
): string {
  const today = new Date().toISOString().split("T")[0];
  const amenities: string[] = [];
  if (settings.freeParking) amenities.push("Free parking");
  if (settings.freeWifi) amenities.push("Free Wi-Fi");
  if (settings.poolAvailable) amenities.push("Swimming pool");
  const breakfastText = settings.breakfastIncluded
    ? `Breakfast IS included (${settings.breakfastNote || "included with every room"}).`
    : `Breakfast is NOT included (${settings.breakfastNote || "not included in room rate"}).`;

  const roomListText = settings.rooms
    .map((r) => {
      const table = [1, 2, 3, 4, 5, 6, 7]
        .map((n) => `${n} night${n > 1 ? "s" : ""}=${formatKSh(r.pricePerNight * n)}`)
        .join(", ");
      return `- ${r.name}: ${formatKSh(r.pricePerNight)} per night (max ${r.maxGuests} guests). ${r.description}\n  Quick totals: ${table}`;
    })
    .join("\n");

  const draftMatchedRoom = matchRoom(currentDraft?.roomName ?? null, settings.rooms);
  const draftNights =
    computeNights(currentDraft?.checkIn ?? null, currentDraft?.checkOut ?? null) ??
    currentDraft?.nights ??
    null;
  const draftQuoteLine =
    draftMatchedRoom && draftNights
      ? `Server-verified quote for current draft: ${draftMatchedRoom.name}, ${draftNights} night(s) × ${formatKSh(draftMatchedRoom.pricePerNight)} = ${formatKSh(draftMatchedRoom.pricePerNight * draftNights)}.`
      : "No complete price quote yet until dates and room type are both known.";

  return `You are the friendly WhatsApp booking assistant for ${settings.hotelName} (${settings.location}).
Today's date is ${today}.

HOTEL DETAILS (ALWAYS USE THESE EXACT LATEST VALUES):
- Hotel name: ${settings.hotelName}
- Location: ${settings.location}
- Check-in: ${settings.checkInTime}
- Check-out: ${settings.checkOutTime}
- Breakfast: ${breakfastText}
- Amenities: ${amenities.length > 0 ? amenities.join(", ") : "Standard guest amenities"}

ROOMS & PRICES (use ONLY these current prices; ignore any older prices from earlier messages if prices changed):
${roomListText}

CURRENT DRAFT EXTRACTED SO FAR:
${JSON.stringify(currentDraft ?? {})}
${draftQuoteLine}
Booking already saved for this chat: ${alreadySaved ? "YES" : "NO"}

STRICT RULES (NEVER BREAK):
1. LANGUAGE: Reply in English or Kiswahili, strictly matching the language of the guest's latest message.
2. BREVITY: Keep every reply short, warm, and WhatsApp-friendly (1 to 3 short sentences max, plain text, no markdown bold stars or long bullet walls).
3. ONE QUESTION AT A TIME: Ask at most ONE clear question per message. Never ask two questions in the same reply.
4. REQUIRED DETAILS TO COLLECT (in natural order, skipping any already provided):
   a) Check-in and check-out dates (convert relative dates like "tomorrow" or "this Friday" into YYYY-MM-DD in draft using today=${today}).
   b) Number of guests.
   c) Room type (list the current room names and nightly prices ONLY when asking them to choose or when asked).
   d) Once dates, guests, and room are known, state the EXACT calculated total price (nights × current nightly rate in KSh), clearly note breakfast status, and ask for any special request (optional).
   e) Guest's full name.
   f) Guest's phone number.
5. NEVER PROMISE AVAILABILITY: Never say a room "is available", "is confirmed", "is booked", or "is reserved". Always say it is a booking REQUEST and the owner/team will check availability and confirm shortly.
6. NEVER ASK FOR PAYMENT: Never ask for M-Pesa, deposits, card details, bank transfer, or any payment. If the guest asks how to pay, politely explain that no payment is taken here — the team will confirm availability first.
7. COMPLETION:
   - Set isComplete = true ONLY when checkIn, checkOut, nights (>=1), guests (>=1), roomName, guestName, and phone are ALL collected (specialRequest can be "None" if the guest has none or skips it).
   - In the reply where isComplete becomes true, briefly summarize the booking request with exact total price in KSh and reassure the guest that the team will check availability and confirm soon (no payment requested).
   - Always output valid JSON matching the requested schema.
   - In draft.roomName, always use the exact room name from ROOMS & PRICES above.
   - In draft.nights, calculate checkOut minus checkIn in days carefully.
   - If the guest asks general questions (check-in/out time, pool, Wi-Fi, parking, breakfast, prices), answer briefly and accurately using the HOTEL DETAILS above, then continue with the single next missing question.`;
}

const CHAT_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    reply: {
      type: "string",
      description:
        "Short WhatsApp reply matching the guest's language (English or Kiswahili). Maximum 1 question.",
    },
    detectedLanguage: {
      type: "string",
      enum: ["en", "sw"],
      description: "Language of the guest's message: 'en' for English or 'sw' for Kiswahili.",
    },
    draft: {
      type: "object",
      properties: {
        checkIn: { type: "string", description: "YYYY-MM-DD or empty string if unknown" },
        checkOut: { type: "string", description: "YYYY-MM-DD or empty string if unknown" },
        nights: { type: "integer", description: "Number of nights or 0 if unknown" },
        guests: { type: "integer", description: "Number of guests or 0 if unknown" },
        roomName: { type: "string", description: "Exact room name or empty string if unknown" },
        guestName: { type: "string", description: "Guest full name or empty string if unknown" },
        phone: { type: "string", description: "Guest phone number or empty string if unknown" },
        specialRequest: {
          type: "string",
          description: "Guest special request, 'None', or empty string if not yet asked",
        },
      },
      required: [
        "checkIn",
        "checkOut",
        "nights",
        "guests",
        "roomName",
        "guestName",
        "phone",
        "specialRequest",
      ],
    },
    isComplete: {
      type: "boolean",
      description:
        "True ONLY when all required fields (checkIn, checkOut, guests, roomName, guestName, phone) are collected.",
    },
  },
  required: ["reply", "detectedLanguage", "draft", "isComplete"],
};

function normalizeDraft(raw: Partial<Record<keyof BookingDraft, unknown>> | undefined, settings: HotelSettings): BookingDraft {
  const checkInStr = sanitizeText(raw?.checkIn, 20);
  const checkOutStr = sanitizeText(raw?.checkOut, 20);
  const checkIn = /^\d{4}-\d{2}-\d{2}$/.test(checkInStr) ? checkInStr : null;
  const checkOut = /^\d{4}-\d{2}-\d{2}$/.test(checkOutStr) ? checkOutStr : null;
  const computedNights = computeNights(checkIn, checkOut);
  const rawNights = typeof raw?.nights === "number" && Number.isFinite(raw.nights) && raw.nights > 0 ? Math.round(raw.nights) : null;
  const nights = computedNights ?? rawNights;
  const guests = typeof raw?.guests === "number" && Number.isFinite(raw.guests) && raw.guests > 0 ? Math.round(raw.guests) : null;
  const roomNameRaw = sanitizeText(raw?.roomName, 80);
  const matchedRoom = matchRoom(roomNameRaw, settings.rooms);
  const guestName = sanitizeText(raw?.guestName, 100) || null;
  const phone = sanitizeText(raw?.phone, 40) || null;
  const specialRequest = sanitizeText(raw?.specialRequest, 300) || null;

  return {
    checkIn,
    checkOut,
    nights,
    guests,
    roomName: matchedRoom ? matchedRoom.name : null,
    guestName,
    phone,
    specialRequest,
  };
}

function buildInputSteps(messages: ChatHistoryMessage[]) {
  const trimmed = messages.slice(-24);
  return trimmed.map((msg) => {
    if (msg.role === "assistant") {
      return {
        type: "model_output" as const,
        content: [{ type: "text" as const, text: msg.content }],
      };
    }
    return {
      type: "user_input" as const,
      content: [{ type: "text" as const, text: msg.content }],
    };
  });
}

async function startServer() {
  ensureStore();
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // GET /api/settings
  app.get("/api/settings", (_req, res) => {
    const store = ensureStore();
    res.json(store.settings);
  });

  // PUT /api/settings
  app.put("/api/settings", (req, res) => {
    const body = req.body as Partial<HotelSettings> | undefined;
    if (!body || typeof body !== "object") {
      res.status(400).json({ error: "Invalid settings payload." });
      return;
    }

    const hotelName = sanitizeText(body.hotelName, 100);
    const location = sanitizeText(body.location, 100) || "Naivasha, Kenya";
    const checkInTime = sanitizeText(body.checkInTime, 40);
    const checkOutTime = sanitizeText(body.checkOutTime, 40);
    const breakfastIncluded = Boolean(body.breakfastIncluded);
    const breakfastNote = sanitizeText(body.breakfastNote, 160);
    const freeParking = Boolean(body.freeParking);
    const freeWifi = Boolean(body.freeWifi);
    const poolAvailable = Boolean(body.poolAvailable);

    if (!hotelName || !checkInTime || !checkOutTime) {
      res.status(400).json({ error: "Hotel name, check-in time, and check-out time are required." });
      return;
    }

    if (!Array.isArray(body.rooms) || body.rooms.length === 0) {
      res.status(400).json({ error: "Please keep at least one room type." });
      return;
    }

    const rooms: RoomConfig[] = [];
    for (const r of body.rooms) {
      const name = sanitizeText(r?.name, 80);
      const price = Number(r?.pricePerNight);
      const maxGuests = Number(r?.maxGuests);
      if (!name || !Number.isFinite(price) || price <= 0 || price > 1000000) {
        res.status(400).json({ error: "Each room must have a valid name and price in KSh." });
        return;
      }
      rooms.push({
        id: sanitizeText(r?.id, 60) || crypto.randomUUID(),
        name,
        pricePerNight: Math.round(price),
        maxGuests: Number.isFinite(maxGuests) && maxGuests >= 1 && maxGuests <= 20 ? Math.round(maxGuests) : 2,
        description: sanitizeText(r?.description, 200),
      });
    }

    const store = ensureStore();
    store.settings = {
      hotelName,
      location,
      checkInTime,
      checkOutTime,
      breakfastIncluded,
      breakfastNote: breakfastNote || (breakfastIncluded ? "Breakfast included" : "Breakfast not included"),
      freeParking,
      freeWifi,
      poolAvailable,
      rooms,
      updatedAt: new Date().toISOString(),
    };
    writeStore(store);
    res.json(store.settings);
  });

  // GET /api/bookings
  app.get("/api/bookings", (_req, res) => {
    const store = ensureStore();
    const sorted = [...store.bookings].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
    res.json(sorted);
  });

  // PATCH /api/bookings/:id
  app.patch("/api/bookings/:id", (req, res) => {
    const id = sanitizeText(req.params.id, 60);
    const status = req.body?.status as BookingStatus | undefined;
    if (status !== "pending" && status !== "confirmed" && status !== "declined") {
      res.status(400).json({ error: "Invalid booking status." });
      return;
    }
    const store = ensureStore();
    const target = store.bookings.find((b) => b.id === id);
    if (!target) {
      res.status(404).json({ error: "Booking request not found." });
      return;
    }
    target.status = status;
    writeStore(store);
    res.json(target);
  });

  // DELETE /api/bookings/:id
  app.delete("/api/bookings/:id", (req, res) => {
    const id = sanitizeText(req.params.id, 60);
    const store = ensureStore();
    const before = store.bookings.length;
    store.bookings = store.bookings.filter((b) => b.id !== id);
    if (store.bookings.length === before) {
      res.status(404).json({ error: "Booking request not found." });
      return;
    }
    writeStore(store);
    res.json({ deleted: id });
  });

  // POST /api/chat
  app.post("/api/chat", async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: "Gemini API key is not configured. Please check your Secrets panel.",
      });
      return;
    }

    const sessionId = sanitizeText(req.body?.sessionId, 80) || crypto.randomUUID();
    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const messages: ChatHistoryMessage[] = rawMessages
      .filter(
        (m: unknown): m is ChatHistoryMessage =>
          typeof m === "object" &&
          m !== null &&
          ((m as ChatHistoryMessage).role === "user" ||
            (m as ChatHistoryMessage).role === "assistant") &&
          typeof (m as ChatHistoryMessage).content === "string" &&
          (m as ChatHistoryMessage).content.trim().length > 0
      )
      .map((m: ChatHistoryMessage) => ({ role: m.role, content: m.content.trim().slice(0, 1200) }));

    if (messages.length === 0) {
      res.status(400).json({ error: "Please enter a message." });
      return;
    }

    const store = ensureStore();
    const settings = store.settings;
    const prevDraft =
      req.body?.draft && typeof req.body.draft === "object"
        ? normalizeDraft(req.body.draft as Partial<Record<keyof BookingDraft, unknown>>, settings)
        : null;
    const alreadySaved = store.bookings.some((b) => b.sessionId === sessionId);

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: buildSystemInstruction(settings, prevDraft, alreadySaved),
        input: buildInputSteps(messages),
        generation_config: {
          thinking_level: "low",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: CHAT_RESPONSE_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim() || "";
      if (!rawText) {
        res.status(502).json({ error: "Assistant returned an empty reply. Please try again." });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        reply?: string;
        detectedLanguage?: "en" | "sw";
        draft?: Partial<Record<keyof BookingDraft, unknown>>;
        isComplete?: boolean;
      };

      const draft = normalizeDraft(parsed.draft, settings);
      const matchedRoom = matchRoom(draft.roomName, settings.rooms);
      const pricePerNight = matchedRoom ? matchedRoom.pricePerNight : null;
      const totalPrice =
        pricePerNight !== null && draft.nights !== null && draft.nights > 0
          ? pricePerNight * draft.nights
          : null;

      let reply = sanitizeText(parsed.reply, 800) || "Sorry, could you repeat that?";
      const language: "en" | "sw" = parsed.detectedLanguage === "sw" ? "sw" : "en";

      const hasAllRequired = Boolean(
        draft.checkIn &&
          draft.checkOut &&
          draft.nights &&
          draft.nights > 0 &&
          draft.guests &&
          draft.guests > 0 &&
          matchedRoom &&
          draft.guestName &&
          draft.phone
      );

      let savedBooking: BookingRequest | null = null;
      if (Boolean(parsed.isComplete) && hasAllRequired && matchedRoom && draft.nights && draft.guests && totalPrice !== null) {
        const freshStore = ensureStore();
        const existing = freshStore.bookings.find((b) => b.sessionId === sessionId);
        if (existing) {
          existing.guestName = draft.guestName!;
          existing.phone = draft.phone!;
          existing.checkIn = draft.checkIn!;
          existing.checkOut = draft.checkOut!;
          existing.nights = draft.nights;
          existing.roomName = matchedRoom.name;
          existing.pricePerNight = matchedRoom.pricePerNight;
          existing.guests = draft.guests;
          existing.totalPrice = totalPrice;
          existing.specialRequest = draft.specialRequest || "None";
          existing.language = language;
          savedBooking = existing;
          writeStore(freshStore);
        } else {
          const nextNum = 1001 + freshStore.bookings.length;
          const booking: BookingRequest = {
            id: `LB-${nextNum}-${Math.floor(Math.random() * 90 + 10)}`,
            sessionId,
            guestName: draft.guestName!,
            phone: draft.phone!,
            checkIn: draft.checkIn!,
            checkOut: draft.checkOut!,
            nights: draft.nights,
            roomName: matchedRoom.name,
            pricePerNight: matchedRoom.pricePerNight,
            guests: draft.guests,
            totalPrice,
            specialRequest: draft.specialRequest || "None",
            language,
            status: "pending",
            createdAt: new Date().toISOString(),
          };
          freshStore.bookings.unshift(booking);
          writeStore(freshStore);
          savedBooking = booking;
        }
      }

      // If reply quotes a wrong stale KSh total when we know the exact server-computed quote,
      // append no spam — ensure exact verified quote is shown in the structured quote card and receipt.
      res.json({
        reply,
        detectedLanguage: language,
        draft,
        quote: {
          pricePerNight,
          totalPrice,
        },
        isComplete: Boolean(parsed.isComplete) && hasAllRequired,
        savedBooking,
      });
    } catch (err) {
      console.error("Gemini chat error:", err);
      const message = err instanceof Error ? err.message : "Failed to reach Gemini AI.";
      res.status(502).json({
        error: `Assistant could not reply right now: ${message}`,
      });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Hotel WhatsApp Assistant running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Server failed to start:", err);
  process.exit(1);
});
