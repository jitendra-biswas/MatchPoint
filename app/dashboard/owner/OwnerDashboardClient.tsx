"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { LuMenu, LuSparkles } from "react-icons/lu";
import { IoCloseOutline } from "react-icons/io5";
import UploadcareImageUploader from "@/app/Components/UploadcareImageUploader";
import OwnerSidebar from "./components/OwnerSidebar";
import OwnerOverview from "./components/OwnerOverview";
import BookingDesk from "./components/BookingDesk";
import ArenaSettings from "./components/ArenaSettings";
import OwnerRevenueAnalytics from "./components/OwnerRevenueCharts";
import {
  createVenueRegistration,
  deleteOwnerBooking,
  updateOwnerBookingStatus,
} from "./actions";
import { OWNER_TAB_ROUTES } from "./ownerDashboardTypes";
import type {
  ActiveTab,
  BookingRecord,
  OwnerUserProps,
  VenueRecord,
} from "./ownerDashboardTypes";

export type { OwnerUserProps } from "./ownerDashboardTypes";

const INITIAL_VENUES: VenueRecord[] = [
  {
    id: "ven-1",
    name: "Field Futsal Sanepa",
    city: "Lalitpur",
    address: "Sanepa Heights, Lalitpur",
    contactPhone: "+977 9801122334",
    contactEmail: "sanepa@matchpoint.np",
    courtsCount: 2,
    startingPrice: 1600,
    timing: "06:00 AM - 10:00 PM",
    status: "ACTIVE",
    image: "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=800",
    facilities: ["Covered Roofing", "Air Ventilation", "Hot Showers", "Free Parking"],
    panNumber: "602391204",
    esewaId: "9801122334",
    khaltiId: "9801122334",
  },
  {
    id: "ven-2",
    name: "Dhuku Futsal Hub",
    city: "Kathmandu",
    address: "Dhumbarahi, Kathmandu",
    contactPhone: "+977 9841234567",
    contactEmail: "dhuku@matchpoint.np",
    courtsCount: 3,
    startingPrice: 1800,
    timing: "06:00 AM - 11:00 PM",
    status: "ACTIVE",
    image: "https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800",
    facilities: ["Premium Turf", "Floodlights", "Cafeteria", "Ample Parking"],
    panNumber: "602391204",
    esewaId: "9801122334",
    khaltiId: "9801122334",
  },
];

export default function OwnerDashboardClient({
  user,
  activeTab,
  initialBookings,
}: {
  user: OwnerUserProps;
  activeTab: ActiveTab;
  initialBookings: BookingRecord[];
}) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [venues, setVenues] = useState<VenueRecord[]>(INITIAL_VENUES);
  const [bookings, setBookings] = useState<BookingRecord[]>(initialBookings);
  const [bookingActionError, setBookingActionError] = useState("");
  const [deletingBookingId, setDeletingBookingId] = useState<string | null>(null);
  const [bookingFilterStatus, setBookingFilterStatus] = useState("ALL");
  const [bookingSearch, setBookingSearch] = useState("");
  const [walkinModalOpen, setWalkinModalOpen] = useState(false);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [walkinForm, setWalkinForm] = useState({
    customerName: "",
    customerPhone: "",
    courtName: "Court 1 (5A-Side Indoor)",
    timeSlot: "05:00 PM - 06:00 PM",
    amount: 1600,
    paymentMethod: "Cash on Arrival" as "Cash on Arrival" | "eSewa" | "Khalti",
  });
  const [newFutsalForm, setNewFutsalForm] = useState({
    name: "",
    city: "Kathmandu",
    address: "",
    description: "",
    contactPhone: "",
    contactEmail: "",
    courtsCount: 1,
    startingPrice: 1600,
    openTime: "06:00 AM",
    closeTime: "10:00 PM",
    panNumber: "",
    esewaId: "",
    khaltiId: "",
    image: "",
    facilities: ["Covered Roofing", "LED Floodlights", "Changing Rooms", "Free Parking"],
  });

  const pendingCount = bookings.filter((booking) => booking.status === "PENDING").length;
  const totalRevenueToday = bookings
    .filter((booking) => booking.status === "CONFIRMED" && booking.paymentMethod !== "Not paid" && booking.date === "Today")
    .reduce((total, booking) => total + booking.amount, 0);
  const totalCourts = venues.reduce((total, venue) => total + venue.courtsCount, 0);

  const updateBookingStatus = async (id: string, status: "CONFIRMED" | "CANCELLED") => {
    setBookingActionError("");
    try {
      await updateOwnerBookingStatus(id, status);
      setBookings((current) =>
        current.map((booking) => booking.id === id ? { ...booking, status } : booking),
      );
      router.refresh();
    } catch (error) {
      setBookingActionError(error instanceof Error ? error.message : "Could not update the booking.");
    }
  };

  const deleteBooking = async (id: string) => {
    const booking = bookings.find((item) => item.id === id);
    if (!booking?.persisted) {
      setBookingActionError("Only saved booking history can be deleted.");
      return;
    }
    if (!window.confirm("Permanently delete this booking from your history? This cannot be undone.")) {
      return;
    }

    setBookingActionError("");
    setDeletingBookingId(id);
    try {
      await deleteOwnerBooking(id);
      setBookings((current) => current.filter((item) => item.id !== id));
      router.refresh();
    } catch (error) {
      setBookingActionError(error instanceof Error ? error.message : "Could not delete this booking.");
    } finally {
      setDeletingBookingId(null);
    }
  };

  const handleCreateWalkin = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!walkinForm.customerName.trim() || !walkinForm.customerPhone.trim()) return;

    const booking: BookingRecord = {
      id: `BK-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: walkinForm.customerName,
      customerPhone: walkinForm.customerPhone,
      venueName: venues[0]?.name || "Field Futsal Sanepa",
      courtName: walkinForm.courtName,
      date: "Today",
      persisted: false,
      timeSlot: walkinForm.timeSlot,
      duration: 1,
      amount: Number(walkinForm.amount) || 1600,
      paymentMethod: walkinForm.paymentMethod,
      status: "CONFIRMED",
      createdAt: "Just now",
    };

    setBookings((current) => [booking, ...current]);
    setWalkinModalOpen(false);
    setWalkinForm({
      customerName: "",
      customerPhone: "",
      courtName: "Court 1 (5A-Side Indoor)",
      timeSlot: "05:00 PM - 06:00 PM",
      amount: 1600,
      paymentMethod: "Cash on Arrival",
    });
  };

  const handleRegisterFutsal = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newFutsalForm.name.trim() || !newFutsalForm.address.trim()) return;

    const createdVenue = await createVenueRegistration(newFutsalForm);
    const venue: VenueRecord = {
      id: createdVenue.id,
      name: newFutsalForm.name,
      city: newFutsalForm.city,
      address: newFutsalForm.address,
      contactPhone: newFutsalForm.contactPhone || "+977 9800000000",
      contactEmail: newFutsalForm.contactEmail || user.email,
      courtsCount: Number(newFutsalForm.courtsCount) || 1,
      startingPrice: Number(newFutsalForm.startingPrice) || 1600,
      timing: `${newFutsalForm.openTime} - ${newFutsalForm.closeTime}`,
      status: "PENDING_APPROVAL",
      image: newFutsalForm.image || "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=800",
      facilities: newFutsalForm.facilities,
      panNumber: newFutsalForm.panNumber,
      esewaId: newFutsalForm.esewaId,
      khaltiId: newFutsalForm.khaltiId,
    };

    setVenues((current) => [venue, ...current]);
    setRegisterModalOpen(false);
    setNewFutsalForm({
      name: "",
      city: "Kathmandu",
      address: "",
      description: "",
      contactPhone: "",
      contactEmail: "",
      courtsCount: 1,
      startingPrice: 1600,
      openTime: "06:00 AM",
      closeTime: "10:00 PM",
      panNumber: "",
      esewaId: "",
      khaltiId: "",
      image: "",
      facilities: ["Covered Roofing", "LED Floodlights", "Changing Rooms", "Free Parking"],
    });
  };

  const toggleFacility = (facility: string) => {
    setNewFutsalForm((current) => ({
      ...current,
      facilities: current.facilities.includes(facility)
        ? current.facilities.filter((item) => item !== facility)
        : [...current.facilities, facility],
    }));
  };

  const tabLabel: Record<ActiveTab, string> = {
    overview: "Overview",
    "booking-desk": "Booking Desk",
    "slots-availability": "Slots Availability",
    "revenue-analytics": "Revenue Analytics",
    "arena-settings": "Arena Settings",
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0C1114] text-zinc-200 antialiased md:flex-row">
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm md:hidden"
          />
        )}
      </AnimatePresence>

      <OwnerSidebar
        user={user}
        activeTab={activeTab}
        sidebarOpen={sidebarOpen}
        pendingCount={pendingCount}
        onClose={() => setSidebarOpen(false)}
        onRegister={() => {
          setRegisterModalOpen(true);
          setSidebarOpen(false);
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-zinc-800 bg-[#0C1114]/80 px-6 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(true)} className="rounded-lg border border-zinc-800 bg-[#161F29] p-1 text-zinc-400 md:hidden" aria-label="Open sidebar">
              <LuMenu size={20} />
            </button>
            <div className="flex items-center gap-2 text-xs">
              <span className="hidden text-zinc-500 sm:inline">Dashboard</span>
              <span className="hidden text-zinc-600 sm:inline">/</span>
              <span className="font-bold text-zinc-200">{tabLabel[activeTab]}</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-400 lg:flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              Live Online Reservations Active
            </div>
            <Link href="/" className="rounded-xl border border-zinc-800 bg-[#161F29] px-3 py-1.5 text-xs font-semibold text-zinc-400 transition hover:text-[#B7F34A]">
              Public Site →
            </Link>
          </div>
        </header>

        <main className="max-w-7xl flex-1 space-y-8 p-6 md:p-8">
          {activeTab === "overview" && (
            <OwnerOverview
              user={user}
              venues={venues}
              bookings={bookings}
              totalRevenueToday={totalRevenueToday}
              totalCourts={totalCourts}
              pendingCount={pendingCount}
              onTabChange={(tab) => router.push(OWNER_TAB_ROUTES[tab])}
              onRegister={() => setRegisterModalOpen(true)}
            />
          )}
          {activeTab === "booking-desk" && (
            <BookingDesk
              bookings={bookings}
              errorMessage={bookingActionError}
              filterStatus={bookingFilterStatus}
              search={bookingSearch}
              onFilterChange={setBookingFilterStatus}
              onSearchChange={setBookingSearch}
              onStatusChange={updateBookingStatus}
              onDelete={deleteBooking}
              deletingId={deletingBookingId}
              onWalkin={() => setWalkinModalOpen(true)}
            />
          )}
          {activeTab === "arena-settings" && (
            <ArenaSettings venues={venues} onRegister={() => setRegisterModalOpen(true)} />
          )}
          {activeTab === "revenue-analytics" && (
            <OwnerRevenueAnalytics bookings={bookings} />
          )}
          {activeTab === "slots-availability" && (
            <div className="rounded-2xl border border-zinc-800 bg-[#161F29] p-8">
              <h1 className="text-2xl font-black text-zinc-200">{tabLabel[activeTab]}</h1>
              <p className="mt-2 text-xs text-zinc-400">This section is ready for live operational data.</p>
            </div>
          )}
        </main>
      </div>

      <AnimatePresence>
        {walkinModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setWalkinModalOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(event) => event.stopPropagation()}
              className="relative w-full max-w-md overflow-hidden rounded-2xl border border-zinc-800 bg-[#111820] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                <h3 className="text-base font-bold text-zinc-200">New Walk-in Booking</h3>
                <button onClick={() => setWalkinModalOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-400 hover:text-zinc-200" aria-label="Close walk-in booking">
                  <IoCloseOutline size={20} />
                </button>
              </div>
              <form onSubmit={handleCreateWalkin} className="mt-4 space-y-3 text-xs">
                <label className="block font-semibold text-zinc-300">Customer / Team Captain Name *<input required value={walkinForm.customerName} onChange={(event) => setWalkinForm({ ...walkinForm, customerName: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-zinc-200" /></label>
                <label className="block font-semibold text-zinc-300">Phone Number *<input required value={walkinForm.customerPhone} onChange={(event) => setWalkinForm({ ...walkinForm, customerPhone: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-zinc-200" /></label>
                <label className="block font-semibold text-zinc-300">Time Slot<select value={walkinForm.timeSlot} onChange={(event) => setWalkinForm({ ...walkinForm, timeSlot: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-zinc-200"><option>05:00 PM - 06:00 PM</option><option>06:00 PM - 07:00 PM</option><option>07:00 PM - 08:00 PM</option><option>08:00 PM - 09:00 PM</option></select></label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block font-semibold text-zinc-300">Amount (NPR)<input type="number" value={walkinForm.amount} onChange={(event) => setWalkinForm({ ...walkinForm, amount: Number(event.target.value) })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-zinc-200" /></label>
                  <label className="block font-semibold text-zinc-300">Payment Method<select value={walkinForm.paymentMethod} onChange={(event) => setWalkinForm({ ...walkinForm, paymentMethod: event.target.value as typeof walkinForm.paymentMethod })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-zinc-200"><option>Cash on Arrival</option><option>eSewa</option><option>Khalti</option></select></label>
                </div>
                <div className="flex justify-end gap-2 border-t border-zinc-800 pt-3">
                  <button type="button" onClick={() => setWalkinModalOpen(false)} className="rounded-xl border border-zinc-700 px-4 py-2 text-zinc-300">Cancel</button>
                  <button type="submit" className="rounded-xl bg-[#B7F34A] px-5 py-2 font-bold text-zinc-950">Lock Slot</button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {registerModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setRegisterModalOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(event) => event.stopPropagation()}
              className="my-8 w-full max-w-2xl overflow-hidden rounded-2xl border border-zinc-800 bg-[#111820] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 bg-[#161F29] p-6">
                <div><span className="text-[10px] font-bold uppercase tracking-wider text-[#B7F34A]">Partner with Match Point</span><h2 className="mt-0.5 text-xl font-black text-zinc-200">Register Your Futsal Venue</h2></div>
                <button onClick={() => setRegisterModalOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-400 hover:text-zinc-200" aria-label="Close venue registration"><IoCloseOutline size={20} /></button>
              </div>
              <form onSubmit={handleRegisterFutsal} className="max-h-[75vh] space-y-5 overflow-y-auto p-6">
                <div>
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400"><LuSparkles className="text-[#B7F34A]" /> Arena Photo</h3>
                  <UploadcareImageUploader value={newFutsalForm.image} onChange={(url) => setNewFutsalForm({ ...newFutsalForm, image: url })} />
                </div>
                <div className="grid grid-cols-1 gap-3 border-t border-zinc-800 pt-3 sm:grid-cols-2">
                  <label className="text-[11px] font-semibold text-zinc-300">Venue Name *<input required value={newFutsalForm.name} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, name: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                  <label className="text-[11px] font-semibold text-zinc-300">City *<select value={newFutsalForm.city} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, city: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200"><option>Kathmandu</option><option>Lalitpur</option><option>Bhaktapur</option><option>Pokhara</option></select></label>
                  <label className="text-[11px] font-semibold text-zinc-300 sm:col-span-2">Street Address *<input required value={newFutsalForm.address} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, address: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                  <label className="text-[11px] font-semibold text-zinc-300 sm:col-span-2">Description<textarea value={newFutsalForm.description} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, description: event.target.value })} rows={3} maxLength={1000} placeholder="Tell players about your venue, courts, and atmosphere" className="mt-1 w-full resize-y rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                </div>
                <div className="grid grid-cols-1 gap-3 border-t border-zinc-800 pt-3 sm:grid-cols-3">
                  <label className="text-[11px] font-semibold text-zinc-300">Contact Phone *<input required value={newFutsalForm.contactPhone} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, contactPhone: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                  <label className="text-[11px] font-semibold text-zinc-300">Number of Courts<input type="number" min={1} max={10} value={newFutsalForm.courtsCount} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, courtsCount: Number(event.target.value) })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                  <label className="text-[11px] font-semibold text-zinc-300">Base Rate (NPR / hr)<input type="number" min={500} value={newFutsalForm.startingPrice} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, startingPrice: Number(event.target.value) })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                </div>
                <div className="grid grid-cols-1 gap-3 border-t border-zinc-800 pt-3 sm:grid-cols-3">
                  <label className="text-[11px] font-semibold text-zinc-300">PAN / VAT<input value={newFutsalForm.panNumber} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, panNumber: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                  <label className="text-[11px] font-semibold text-zinc-300">eSewa ID<input value={newFutsalForm.esewaId} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, esewaId: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                  <label className="text-[11px] font-semibold text-zinc-300">Khalti ID<input value={newFutsalForm.khaltiId} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, khaltiId: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                </div>
                <div className="border-t border-zinc-800 pt-3">
                  <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">Amenities & Facilities</h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {["Covered Roofing", "LED Floodlights", "Changing Rooms", "Hot Showers", "Cafeteria", "Free Parking", "First Aid", "Air Ventilation"].map((facility) => (
                      <button key={facility} type="button" onClick={() => toggleFacility(facility)} className={`rounded-xl border p-2 text-xs font-semibold transition ${newFutsalForm.facilities.includes(facility) ? "border-[#B7F34A] bg-[#B7F34A]/10 text-[#B7F34A]" : "border-zinc-800 bg-[#161F29] text-zinc-400"}`}>{facility}</button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-end gap-3 border-t border-zinc-800 pt-4">
                  <button type="button" onClick={() => setRegisterModalOpen(false)} className="rounded-xl border border-zinc-700 px-4 py-2 text-xs font-bold text-zinc-300">Cancel</button>
                  <button type="submit" className="rounded-xl bg-[#B7F34A] px-6 py-2 text-xs font-bold text-zinc-950 hover:bg-[#c9ff65]">Submit Registration</button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

