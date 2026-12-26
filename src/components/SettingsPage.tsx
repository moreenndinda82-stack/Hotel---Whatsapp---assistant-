import React, { useEffect, useState } from "react";
import { Plus, Save, Trash2, CheckCircle2, AlertCircle } from "lucide-react";
import type { HotelSettings, RoomConfig } from "../types";
import { formatKSh } from "../lib/api";

interface SettingsPageProps {
  settings: HotelSettings;
  isSaving: boolean;
  onSaveSettings: (updated: HotelSettings) => Promise<void>;
}

export function SettingsPage({
  settings,
  isSaving,
  onSaveSettings,
}: SettingsPageProps) {
  const [form, setForm] = useState<HotelSettings>(settings);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const isDirty =
    JSON.stringify({ ...form, updatedAt: "" }) !==
    JSON.stringify({ ...settings, updatedAt: "" });

  const updateRoom = (index: number, patch: Partial<RoomConfig>) => {
    setSavedNotice(false);
    setForm((prev) => ({
      ...prev,
      rooms: prev.rooms.map((room, i) => (i === index ? { ...room, ...patch } : room)),
    }));
  };

  const addRoom = () => {
    setSavedNotice(false);
    setForm((prev) => ({
      ...prev,
      rooms: [
        ...prev.rooms,
        {
          id: `room-${Date.now()}`,
          name: "New room",
          pricePerNight: 5500,
          maxGuests: 2,
          description: "",
        },
      ],
    }));
  };

  const removeRoom = (index: number) => {
    if (form.rooms.length <= 1) {
      setError("Keep at least one room type so guests can request a stay.");
      return;
    }
    setError(null);
    setSavedNotice(false);
    setForm((prev) => ({
      ...prev,
      rooms: prev.rooms.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    if (!form.hotelName.trim()) {
      setError("Please enter a hotel name.");
      return;
    }
    if (!form.checkInTime.trim() || !form.checkOutTime.trim()) {
      setError("Please enter both check-in and check-out times.");
      return;
    }
    for (const room of form.rooms) {
      if (!room.name.trim()) {
        setError("Every room must have a name.");
        return;
      }
      if (!Number.isFinite(room.pricePerNight) || room.pricePerNight <= 0) {
        setError(`Enter a valid nightly price for "${room.name}".`);
        return;
      }
    }

    try {
      await onSaveSettings(form);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:py-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#111B21] sm:text-[28px]">
          Hotel Settings
        </h1>
        <p className="mt-1 text-sm text-[#54656F]">
          Changes saved here immediately update the room prices, breakfast details, and times used by the Guest Chat assistant.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {/* Property Details */}
        <section className="rounded-2xl border border-[#DCE5E0] bg-white p-5 sm:p-6">
          <h2 className="font-display text-base font-semibold text-[#111B21]">
            Property details
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="hotel-name"
                className="block text-xs font-medium text-[#54656F]"
              >
                Hotel name
              </label>
              <input
                id="hotel-name"
                type="text"
                value={form.hotelName}
                onChange={(e) => {
                  setSavedNotice(false);
                  setForm((p) => ({ ...p, hotelName: e.target.value }));
                }}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D4DFD9] bg-white px-3.5 text-sm text-[#111B21] focus:border-[#128C7E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="hotel-location"
                className="block text-xs font-medium text-[#54656F]"
              >
                Location
              </label>
              <input
                id="hotel-location"
                type="text"
                value={form.location}
                onChange={(e) => {
                  setSavedNotice(false);
                  setForm((p) => ({ ...p, location: e.target.value }));
                }}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D4DFD9] bg-white px-3.5 text-sm text-[#111B21] focus:border-[#128C7E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="checkin-time"
                className="block text-xs font-medium text-[#54656F]"
              >
                Check-in time
              </label>
              <input
                id="checkin-time"
                type="text"
                value={form.checkInTime}
                placeholder="e.g. 12:00 PM"
                onChange={(e) => {
                  setSavedNotice(false);
                  setForm((p) => ({ ...p, checkInTime: e.target.value }));
                }}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D4DFD9] bg-white px-3.5 text-sm text-[#111B21] tabular-nums focus:border-[#128C7E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="checkout-time"
                className="block text-xs font-medium text-[#54656F]"
              >
                Check-out time
              </label>
              <input
                id="checkout-time"
                type="text"
                value={form.checkOutTime}
                placeholder="e.g. 10:00 AM"
                onChange={(e) => {
                  setSavedNotice(false);
                  setForm((p) => ({ ...p, checkOutTime: e.target.value }));
                }}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D4DFD9] bg-white px-3.5 text-sm text-[#111B21] tabular-nums focus:border-[#128C7E] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Breakfast & Amenities */}
        <section className="rounded-2xl border border-[#DCE5E0] bg-white p-5 sm:p-6">
          <h2 className="font-display text-base font-semibold text-[#111B21]">
            Breakfast &amp; amenities
          </h2>

          <div className="mt-4 space-y-4">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 border-b border-[#EEF2F0] pb-4">
              <div>
                <p className="text-sm font-medium text-[#111B21]">Breakfast included</p>
                <p className="text-xs text-[#54656F]">
                  Include breakfast in nightly room rates quoted to guests
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.breakfastIncluded}
                onChange={(e) => {
                  setSavedNotice(false);
                  setForm((p) => ({ ...p, breakfastIncluded: e.target.checked }));
                }}
                className="h-5 w-5 accent-[#075E54] rounded cursor-pointer"
              />
            </label>

            <div>
              <label
                htmlFor="breakfast-note"
                className="block text-xs font-medium text-[#54656F]"
              >
                Breakfast note
              </label>
              <input
                id="breakfast-note"
                type="text"
                value={form.breakfastNote}
                placeholder="e.g. Full breakfast included for all rooms"
                onChange={(e) => {
                  setSavedNotice(false);
                  setForm((p) => ({ ...p, breakfastNote: e.target.value }));
                }}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D4DFD9] bg-white px-3.5 text-sm text-[#111B21] focus:border-[#128C7E] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-[#E5ECE8] px-3.5 py-2.5 text-sm text-[#111B21] hover:bg-[#F7FBF9]">
                <input
                  type="checkbox"
                  checked={form.freeParking}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((p) => ({ ...p, freeParking: e.target.checked }));
                  }}
                  className="h-4 w-4 accent-[#075E54]"
                />
                Free parking
              </label>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-[#E5ECE8] px-3.5 py-2.5 text-sm text-[#111B21] hover:bg-[#F7FBF9]">
                <input
                  type="checkbox"
                  checked={form.freeWifi}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((p) => ({ ...p, freeWifi: e.target.checked }));
                  }}
                  className="h-4 w-4 accent-[#075E54]"
                />
                Free Wi-Fi
              </label>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-[#E5ECE8] px-3.5 py-2.5 text-sm text-[#111B21] hover:bg-[#F7FBF9]">
                <input
                  type="checkbox"
                  checked={form.poolAvailable}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((p) => ({ ...p, poolAvailable: e.target.checked }));
                  }}
                  className="h-4 w-4 accent-[#075E54]"
                />
                Swimming pool
              </label>
            </div>
          </div>
        </section>

        {/* Rooms & Pricing */}
        <section className="rounded-2xl border border-[#DCE5E0] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#111B21]">
                Rooms &amp; nightly rates
              </h2>
              <p className="mt-0.5 text-xs text-[#54656F]">
                Prices in Kenyan Shillings (KSh) per night
              </p>
            </div>
            <button
              type="button"
              onClick={addRoom}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBE0D4] bg-white px-3.5 py-2 text-xs font-semibold text-[#075E54] transition-colors hover:bg-[#EDF7F1] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Add room
            </button>
          </div>

          <div className="mt-4 divide-y divide-[#E7EFEA]">
            {form.rooms.map((room, idx) => (
              <div key={room.id} className="py-5 first:pt-2 last:pb-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <label
                        htmlFor={`room-name-${room.id}`}
                        className="block text-xs font-medium text-[#54656F]"
                      >
                        Room name
                      </label>
                      <input
                        id={`room-name-${room.id}`}
                        type="text"
                        value={room.name}
                        onChange={(e) => updateRoom(idx, { name: e.target.value })}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D4DFD9] bg-white px-3 text-sm text-[#111B21] focus:border-[#128C7E] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label
                        htmlFor={`room-price-${room.id}`}
                        className="block text-xs font-medium text-[#54656F]"
                      >
                        Price per night (KSh)
                      </label>
                      <input
                        id={`room-price-${room.id}`}
                        type="number"
                        min={100}
                        step={100}
                        value={room.pricePerNight}
                        onChange={(e) =>
                          updateRoom(idx, {
                            pricePerNight: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D4DFD9] bg-white px-3 text-sm font-medium text-[#075E54] tabular-nums focus:border-[#128C7E] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label
                        htmlFor={`room-max-${room.id}`}
                        className="block text-xs font-medium text-[#54656F]"
                      >
                        Max guests
                      </label>
                      <input
                        id={`room-max-${room.id}`}
                        type="number"
                        min={1}
                        max={20}
                        value={room.maxGuests}
                        onChange={(e) =>
                          updateRoom(idx, {
                            maxGuests: Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                          })
                        }
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D4DFD9] bg-white px-3 text-sm text-[#111B21] tabular-nums focus:border-[#128C7E] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-12">
                      <label
                        htmlFor={`room-desc-${room.id}`}
                        className="block text-xs font-medium text-[#54656F]"
                      >
                        Short description
                      </label>
                      <input
                        id={`room-desc-${room.id}`}
                        type="text"
                        value={room.description}
                        placeholder="Optional short note for guests"
                        onChange={(e) => updateRoom(idx, { description: e.target.value })}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D4DFD9] bg-white px-3 text-sm text-[#111B21] focus:border-[#128C7E] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeRoom(idx)}
                    aria-label={`Remove ${room.name}`}
                    className="mt-5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#667781] transition-colors hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2 text-xs text-[#54656F] tabular-nums">
                  Example 2-night stay: {formatKSh(room.pricePerNight * 2)}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Feedback & Save Action */}
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {savedNotice && !isDirty && (
          <div className="flex items-center gap-2 rounded-xl border border-[#CBE4D6] bg-[#EDF7F1] px-4 py-3 text-sm text-[#075E54]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Settings saved. The Guest Chat assistant is now using these rates and times.</span>
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between pt-1 pb-4">
          <p className="text-xs text-[#54656F]">
            {isDirty ? "You have unsaved changes." : "All settings are up to date."}
          </p>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#075E54] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#064c44] disabled:opacity-60 sm:w-auto"
          >
            <Save className="h-4 w-4" />
            {isSaving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
