export interface RoomConfig {
  id: string;
  name: string;
  pricePerNight: number;
  maxGuests: number;
  description: string;
}

export interface HotelSettings {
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

export type BookingStatus = "pending" | "confirmed" | "declined";

export interface BookingRequest {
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

export interface BookingDraft {
  checkIn: string | null;
  checkOut: string | null;
  nights: number | null;
  guests: number | null;
  roomName: string | null;
  guestName: string | null;
  phone: string | null;
  specialRequest: string | null;
}

export interface ChatQuote {
  pricePerNight: number | null;
  totalPrice: number | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  savedBooking?: BookingRequest | null;
}

export interface ChatApiResponse {
  reply: string;
  detectedLanguage: "en" | "sw";
  draft: BookingDraft;
  quote: ChatQuote;
  isComplete: boolean;
  savedBooking: BookingRequest | null;
}

export type AppPage = "chat" | "dashboard" | "settings";
