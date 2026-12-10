"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { LuMenu, LuSparkles } from "react-icons/lu";
import { IoCloseOutline } from "react-icons/io5";
import { toast } from "react-toastify";
import {
  formatTime,
  formatTimeLabel,
  makeBookableStartTimes,
  nepalNow,
  parseTime,
  parseVenueTiming,
} from "@/lib/booking-time";
import UploadcareImageUploader from "@/app/Components/UploadcareImageUploader";
import OwnerSidebar from "./components/OwnerSidebar";
import OwnerOverview from "./components/OwnerOverview";
import BookingDesk from "./components/BookingDesk";
import ArenaSettings from "./components/ArenaSettings";
import OwnerRevenueAnalytics from "./components/OwnerRevenueCharts";
import SlotsAvailability from "./components/SlotsAvailability";
import {
  createOwnerWalkin,
  createMaintenanceBlock,
  createVenueRegistration,
  deleteOwnerVenue,
  hideOwnerBookingHistory,
  deleteMaintenanceBlock,
  markBookingCashCollected,
  setOwnerVenueArchived,
  updateOwnerVenue,
  updateOwnerBookingStatus,
} from "./actions";
import { OWNER_TAB_ROUTES } from "./ownerDashboardTypes";
import type {
  ActiveTab,
  BookingCheckoutRecord,
  BookingRecord,
  MaintenanceBlockInput,
  MaintenanceBlockRecord,
  OwnerUserProps,
  VenueRecord,
} from "./ownerDashboardTypes";

export type { OwnerUserProps } from "./ownerDashboardTypes";

const EMPTY_VENUE_FORM = {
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
  image: "",
  facilities: ["Covered Roofing", "LED Floodlights", "Changing Rooms", "Free Parking"],
};

export default function OwnerDashboardClient({
  user,
  activeTab,
  initialBookings,
  initialVenues,
  initialMaintenanceBlocks,
  bookingCheckouts,
}: {
  user: OwnerUserProps;
  activeTab: ActiveTab;
  initialBookings: BookingRecord[];
  initialVenues: VenueRecord[];
  initialMaintenanceBlocks: MaintenanceBlockRecord[];
  bookingCheckouts: BookingCheckoutRecord[];
}) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [venues, setVenues] = useState<VenueRecord[]>(initialVenues);
  const [bookings, setBookings] = useState<BookingRecord[]>(initialBookings);
  const [maintenanceBlocks, setMaintenanceBlocks] = useState(
    initialMaintenanceBlocks,
  );
  const [editingVenueId, setEditingVenueId] = useState<string | null>(null);
  const [savingVenue, setSavingVenue] = useState(false);
  const [deletingVenueId, setDeletingVenueId] = useState<string | null>(null);
  const [archivingVenueId, setArchivingVenueId] = useState<string | null>(null);
  const [hidingBookingId, setHidingBookingId] = useState<string | null>(null);
  const [markingCashId, setMarkingCashId] = useState<string | null>(null);
  const [bookingFilterStatus, setBookingFilterStatus] = useState("ALL");
  const [bookingSearch, setBookingSearch] = useState("");
  const [walkinModalOpen, setWalkinModalOpen] = useState(false);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [walkinForm, setWalkinForm] = useState({
    customerName: "",
    customerPhone: "",
    courtName: "Court 1 (5A-Side Indoor)",
    timeSlot: "05:00 PM - 06:00 PM",
    venueId: "",
    bookingDate: "",
    courtNumber: 1,
    startTime: "17:00",
    amount: 1600,
  });
  const [newFutsalForm, setNewFutsalForm] = useState(EMPTY_VENUE_FORM);
  const activeVenues = venues.filter((venue) => !venue.isArchived);
  const walkinVenue = activeVenues.find((venue) => venue.id === walkinForm.venueId);
  const walkinHours = parseVenueTiming(walkinVenue?.timing);
  const walkinTimeOptions =
    walkinHours && walkinForm.bookingDate
      ? makeBookableStartTimes(1, walkinForm.bookingDate, walkinHours)
      : [];

  const pendingCount = bookings.filter((booking) => booking.status === "PENDING").length;
  const verifiedBookingValueToday = bookings
    .filter((booking) =>
      booking.paymentStatus === "COMPLETE" &&
      booking.paymentMethod === "ESEWA" &&
      booking.status === "CONFIRMED" &&
      booking.date === "Today"
    )
    .reduce(
      (total, booking) =>
        total +
        booking.esewaPaidAmount +
        (booking.cashPaymentStatus === "PAID" ? booking.cashBalanceAmount : 0),
      0,
    );
  const totalCourts = activeVenues.reduce((total, venue) => total + venue.courtsCount, 0);

  const updateBookingStatus = async (id: string, status: "CANCELLED") => {
    try {
      await updateOwnerBookingStatus(id, status);
      setBookings((current) =>
        current.map((booking) => booking.id === id ? { ...booking, status } : booking),
      );
      toast.success("Booking cancelled.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the booking.");
    }
  };

  const markCashCollected = async (id: string) => {
    setMarkingCashId(id);
    try {
      const result = await markBookingCashCollected(id);
      setBookings((current) =>
        current.map((booking) =>
          booking.id === id
            ? {
                ...booking,
                cashPaymentStatus: "PAID",
                cashCollectedAt: result.cashCollectedAt,
              }
            : booking,
        ),
      );
      toast.success("Cash collection recorded.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not record cash collection.");
    } finally {
      setMarkingCashId(null);
    }
  };

  const hideBooking = async (id: string) => {
    const booking = bookings.find((item) => item.id === id);
    if (!booking?.persisted) {
      toast.error("Only saved booking history can be hidden.");
      return;
    }
    if (!window.confirm("Hide this booking from your owner view? The booking and payment history will remain visible to admins and players.")) {
      return;
    }

    setHidingBookingId(id);
    try {
      await hideOwnerBookingHistory(id);
      setBookings((current) => current.filter((item) => item.id !== id));
      toast.success("Booking hidden from your owner view.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not hide this booking.");
    } finally {
      setHidingBookingId(null);
    }
  };

  const saveMaintenanceBlock = async (input: MaintenanceBlockInput) => {
    const created = await createMaintenanceBlock(input);
    const venue = venues.find((item) => item.id === input.venueId);
    if (venue) {
      setMaintenanceBlocks((current) => [
        {
          ...input,
          id: created.id,
          venueName: venue.name,
          reason: input.reason.trim() || null,
        },
        ...current,
      ]);
    }
    router.refresh();
  };

  const removeMaintenanceBlock = async (id: string) => {
    await deleteMaintenanceBlock(id);
    setMaintenanceBlocks((current) =>
      current.filter((block) => block.id !== id),
    );
    router.refresh();
  };

  const openWalkinFromSlot = (slot: {
    venueId: string;
    courtNumber: number;
    bookingDate: string;
    startTime: string;
    timeSlot: string;
  }) => {
    const venue = activeVenues.find((item) => item.id === slot.venueId);
    setWalkinForm((current) => ({
      ...current,
      venueId: slot.venueId,
      bookingDate: slot.bookingDate,
      courtNumber: slot.courtNumber,
      startTime: slot.startTime,
      courtName: `Court ${slot.courtNumber} (5A-Side)`,
      timeSlot: slot.timeSlot,
      amount: venue?.startingPrice ?? current.amount,
    }));
    setWalkinModalOpen(true);
  };

  const openGenericWalkin = () => {
    const venue = activeVenues[0];
    if (!venue) {
      toast.error("Register a venue before creating a walk-in booking.");
      return;
    }
    const today = nepalNow().date;
    const hours = parseVenueTiming(venue.timing);
    const startTime = hours
      ? makeBookableStartTimes(1, today, hours)[0]
      : undefined;
    if (!startTime) {
      toast.error("This venue has no upcoming slots within its operating hours.");
      return;
    }
    const start = parseTime(startTime);
    if (start === null) return;
    setWalkinForm((current) => ({
      ...current,
      venueId: venue.id,
      bookingDate: today,
      courtNumber: 1,
      startTime,
      courtName: `Court 1 (5A-Side)`,
      timeSlot: `${formatTimeLabel(startTime)} - ${formatTimeLabel(formatTime(start + 60))}`,
      amount: venue.startingPrice,
    }));
    setWalkinModalOpen(true);
  };

  const handleCreateWalkin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!walkinForm.customerName.trim() || !walkinForm.customerPhone.trim()) return;
    if (!walkinForm.venueId || !walkinForm.bookingDate || !walkinForm.startTime) {
      toast.error("Choose a venue and slot from Slots Availability.");
      return;
    }

    try {
      const created = await createOwnerWalkin({
        venueId: walkinForm.venueId,
        bookingDate: walkinForm.bookingDate,
        startTime: walkinForm.startTime,
        courtNumber: walkinForm.courtNumber,
        customerName: walkinForm.customerName,
        customerPhone: walkinForm.customerPhone,
        amount: Number(walkinForm.amount) || 0,
      });
      const venue = venues.find((item) => item.id === walkinForm.venueId);
      const booking: BookingRecord = {
        id: created.id,
        customerName: walkinForm.customerName,
        customerPhone: walkinForm.customerPhone,
        venueId: walkinForm.venueId,
        venueName: venue?.name || "Futsal Venue",
        courtNumber: walkinForm.courtNumber,
        courtName: walkinForm.courtName,
        date: "Today",
        bookingDate: created.bookingDate,
        startTime: created.startTime,
        timeSlot: walkinForm.timeSlot,
        duration: 1,
        amount: Number(walkinForm.amount) || venue?.startingPrice || 1600,
        esewaPaidAmount: 0,
        cashBalanceAmount:
          Number(walkinForm.amount) || venue?.startingPrice || 1600,
        esewaPaidAt: null,
        paymentStatus: null,
        paymentMethod: "CASH",
        cashPaymentStatus: "DUE",
        cashCollectedAt: null,
        hasPaymentHistory: false,
        status: "CONFIRMED",
        createdAt: "Just now",
        persisted: true,
      };

      setBookings((current) => [booking, ...current]);
      setWalkinModalOpen(false);
      setWalkinForm({
        customerName: "",
        customerPhone: "",
        courtName: "Court 1 (5A-Side Indoor)",
        timeSlot: "05:00 PM - 06:00 PM",
        venueId: "",
        bookingDate: "",
        courtNumber: 1,
        startTime: "17:00",
        amount: 1600,
      });
      toast.success("Walk-in booking created.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not create the walk-in booking.",
      );
    }
  };

  const resetVenueForm = () => {
    setNewFutsalForm({
      ...EMPTY_VENUE_FORM,
      facilities: [...EMPTY_VENUE_FORM.facilities],
    });
  };

  const openVenueRegistration = () => {
    setEditingVenueId(null);
    resetVenueForm();
    setRegisterModalOpen(true);
  };

  const closeVenueForm = () => {
    setRegisterModalOpen(false);
    setEditingVenueId(null);
    resetVenueForm();
  };

  const openVenueEditor = (venue: VenueRecord) => {
    const [openTime, closeTime] = venue.timing.split(" - ");
    setNewFutsalForm({
      ...EMPTY_VENUE_FORM,
      name: venue.name,
      city: venue.city,
      address: venue.address,
      description: venue.description || "",
      contactPhone: venue.contactPhone,
      contactEmail: venue.contactEmail || "",
      courtsCount: venue.courtsCount,
      startingPrice: venue.startingPrice,
      openTime: openTime || EMPTY_VENUE_FORM.openTime,
      closeTime: closeTime || EMPTY_VENUE_FORM.closeTime,
      panNumber: venue.panNumber,
      image: venue.image,
      facilities: [...venue.facilities],
    });
    setEditingVenueId(venue.id);
    setRegisterModalOpen(true);
  };

  const handleDeleteVenue = async (venue: VenueRecord) => {
    if (
      bookings.some(
        (booking) => booking.venueId === venue.id && booking.persisted,
      )
    ) {
      toast.error("This venue has booking history and cannot be deleted.");
      return;
    }
    if (
      !window.confirm(
        `Delete "${venue.name}"? This action cannot be undone.`,
      )
    ) {
      return;
    }

    setDeletingVenueId(venue.id);
    try {
      await deleteOwnerVenue(venue.id);
      setVenues((current) => current.filter((item) => item.id !== venue.id));
      toast.success("Venue deleted.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete the venue.",
      );
    } finally {
      setDeletingVenueId(null);
    }
  };

  const handleToggleArchiveVenue = async (venue: VenueRecord) => {
    const nextArchived = !venue.isArchived;
    const action = nextArchived ? "Archive" : "Restore";
    if (
      !window.confirm(
        nextArchived
          ? `Archive "${venue.name}"? It will disappear from public listings and stop accepting new bookings. Existing bookings and payment history will be kept.`
          : `Restore "${venue.name}"? It will be publicly bookable only if its verification status is approved.`,
      )
    ) {
      return;
    }

    setArchivingVenueId(venue.id);
    try {
      await setOwnerVenueArchived(venue.id, nextArchived);
      setVenues((current) =>
        current.map((item) =>
          item.id === venue.id ? { ...item, isArchived: nextArchived } : item,
        ),
      );
      toast.success(
        nextArchived
          ? "Venue archived. Booking history is preserved."
          : "Venue restored. Verification status is unchanged.",
      );
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : `Could not ${action.toLowerCase()} the venue.`,
      );
    } finally {
      setArchivingVenueId(null);
    }
  };

  const handleRegisterFutsal = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newFutsalForm.name.trim() || !newFutsalForm.address.trim()) return;

    setSavingVenue(true);
    try {
      if (editingVenueId) {
        await updateOwnerVenue(editingVenueId, newFutsalForm);
        setVenues((current) =>
          current.map((venue) =>
            venue.id === editingVenueId
              ? {
                  ...venue,
                  name: newFutsalForm.name.trim(),
                  city: newFutsalForm.city,
                  address: newFutsalForm.address.trim(),
                  description: newFutsalForm.description.trim() || undefined,
                  contactPhone: newFutsalForm.contactPhone.trim(),
                  contactEmail: newFutsalForm.contactEmail.trim() || undefined,
                  courtsCount: Number(newFutsalForm.courtsCount),
                  startingPrice: Number(newFutsalForm.startingPrice),
                  timing: `${newFutsalForm.openTime} - ${newFutsalForm.closeTime}`,
                  panNumber: newFutsalForm.panNumber.trim(),
                  image:
                    newFutsalForm.image ||
                    "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=800",
                  facilities: newFutsalForm.facilities,
                }
              : venue,
          ),
        );
      } else {
        const createdVenue = await createVenueRegistration(newFutsalForm);
        setVenues((current) => [
          {
            id: createdVenue.id,
            name: newFutsalForm.name.trim(),
            city: newFutsalForm.city,
            address: newFutsalForm.address.trim(),
            description: newFutsalForm.description.trim() || undefined,
            contactPhone: newFutsalForm.contactPhone.trim(),
            contactEmail: newFutsalForm.contactEmail.trim() || user.email,
            courtsCount: Number(newFutsalForm.courtsCount),
            startingPrice: Number(newFutsalForm.startingPrice),
            timing: `${newFutsalForm.openTime} - ${newFutsalForm.closeTime}`,
            verificationStatus: "PENDING",
            isArchived: false,
            image:
              newFutsalForm.image ||
              "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=800",
            facilities: newFutsalForm.facilities,
            panNumber: newFutsalForm.panNumber.trim(),
          },
          ...current,
        ]);
      }

      setRegisterModalOpen(false);
      setEditingVenueId(null);
      resetVenueForm();
      toast.success(editingVenueId ? "Venue details updated." : "Venue submitted for review.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save venue details.",
      );
    } finally {
      setSavingVenue(false);
    }
  };

  const toggleFacility = (facility: string) => {
    setNewFutsalForm((current) => ({
      ...current,
      facilities: current.facilities.includes(facility)
        ? current.facilities.filter((item) => item !== facility)
        : [...current.facilities, facility],
    }));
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
          openVenueRegistration();
          setSidebarOpen(false);
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="max-w-7xl flex-1 space-y-8 p-6 md:p-8">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-[#161F29] px-3 py-2 text-xs font-semibold text-zinc-300 md:hidden"
            aria-label="Open owner navigation"
          >
            <LuMenu size={18} />
            Menu
          </button>
          {activeTab === "overview" && (
            <OwnerOverview
              user={user}
              venues={activeVenues}
              bookings={bookings}
              verifiedBookingValueToday={verifiedBookingValueToday}
              totalCourts={totalCourts}
              pendingCount={pendingCount}
              onTabChange={(tab) => router.push(OWNER_TAB_ROUTES[tab])}
              onRegister={openVenueRegistration}
            />
          )}
          {activeTab === "booking-desk" && (
            <BookingDesk
              bookings={bookings}
              filterStatus={bookingFilterStatus}
              search={bookingSearch}
              onFilterChange={setBookingFilterStatus}
              onSearchChange={setBookingSearch}
              onStatusChange={updateBookingStatus}
              onHide={hideBooking}
              onMarkCashCollected={markCashCollected}
              markingCashId={markingCashId}
              hidingId={hidingBookingId}
              onWalkin={openGenericWalkin}
            />
          )}
          {activeTab === "arena-settings" && (
            <ArenaSettings
              venues={venues}
              bookings={bookings}
              deletingVenueId={deletingVenueId}
              archivingVenueId={archivingVenueId}
              onRegister={openVenueRegistration}
              onEdit={openVenueEditor}
              onDelete={handleDeleteVenue}
              onToggleArchive={handleToggleArchiveVenue}
            />
          )}
          {activeTab === "revenue-analytics" && (
            <OwnerRevenueAnalytics bookings={bookings} />
          )}
          {activeTab === "slots-availability" && (
            <SlotsAvailability
              venues={activeVenues}
              bookings={bookings}
              maintenanceBlocks={maintenanceBlocks}
              bookingCheckouts={bookingCheckouts}
              onWalkin={openWalkinFromSlot}
              onCreateMaintenance={saveMaintenanceBlock}
              onDeleteMaintenance={removeMaintenanceBlock}
            />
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
                <div className="grid grid-cols-2 gap-3">
                  <label className="block font-semibold text-zinc-300">Court<input readOnly value={walkinForm.courtName} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-zinc-200" /></label>
                  <label className="block font-semibold text-zinc-300">
                    Time Slot
                    <select
                      required
                      value={walkinTimeOptions.includes(walkinForm.startTime) ? walkinForm.startTime : ""}
                      onChange={(event) => {
                        const startTime = event.target.value;
                        const start = parseTime(startTime);
                        if (start === null) return;
                        setWalkinForm({
                          ...walkinForm,
                          startTime,
                          timeSlot: `${formatTimeLabel(startTime)} - ${formatTimeLabel(formatTime(start + 60))}`,
                        });
                      }}
                      className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-zinc-200"
                    >
                      <option value="" disabled>
                        Select an upcoming time
                      </option>
                      {walkinTimeOptions.map((startTime) => {
                        const start = parseTime(startTime);
                        return start === null ? null : (
                          <option key={startTime} value={startTime}>
                            {formatTimeLabel(startTime)} -{" "}
                            {formatTimeLabel(formatTime(start + 60))}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                </div>
                <label className="block font-semibold text-zinc-300">
                  Reservation amount (NPR)
                  <input
                    type="number"
                    value={walkinForm.amount}
                    onChange={(event) =>
                      setWalkinForm({
                        ...walkinForm,
                        amount: Number(event.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-zinc-200"
                  />
                </label>
                <p className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-3 text-[11px] leading-5 text-amber-200/80">
                  Walk-in bookings record the reservation amount only. MatchPoint
                  does not record how or whether the customer paid.
                </p>
                <div className="flex justify-end gap-2 border-t border-zinc-800 pt-3">
                  <button type="button" onClick={() => setWalkinModalOpen(false)} className="rounded-xl border border-zinc-700 px-4 py-2 text-zinc-300">Cancel</button>
                  <button
                    type="submit"
                    disabled={!walkinTimeOptions.includes(walkinForm.startTime)}
                    className="rounded-xl bg-[#B7F34A] px-5 py-2 font-bold text-zinc-950 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Lock Slot
                  </button>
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
            onClick={closeVenueForm}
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
                <div><span className="text-[10px] font-bold uppercase tracking-wider text-[#B7F34A]">Partner with Match Point</span><h2 className="mt-0.5 text-xl font-black text-zinc-200">{editingVenueId ? "Edit Venue Details" : "Register Your Futsal Venue"}</h2></div>
                <button onClick={closeVenueForm} className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-400 hover:text-zinc-200" aria-label="Close venue form"><IoCloseOutline size={20} /></button>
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
                  <label className="text-[11px] font-semibold text-zinc-300">Contact Email<input type="email" value={newFutsalForm.contactEmail} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, contactEmail: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                  <label className="text-[11px] font-semibold text-zinc-300">Number of Courts<input type="number" min={1} max={10} value={newFutsalForm.courtsCount} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, courtsCount: Number(event.target.value) })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                  <label className="text-[11px] font-semibold text-zinc-300">Base Rate (NPR / hr)<input type="number" min={500} step="0.01" value={newFutsalForm.startingPrice} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, startingPrice: Number(event.target.value) })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                </div>
                <div className="grid grid-cols-1 gap-3 border-t border-zinc-800 pt-3 sm:grid-cols-2">
                  <label className="text-[11px] font-semibold text-zinc-300">Opens<input type="text" required value={newFutsalForm.openTime} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, openTime: event.target.value })} placeholder="06:00 AM" className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                  <label className="text-[11px] font-semibold text-zinc-300">Closes<input type="text" required value={newFutsalForm.closeTime} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, closeTime: event.target.value })} placeholder="10:00 PM" className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
                  <label className="text-[11px] font-semibold text-zinc-300 sm:col-span-2">PAN / VAT<input value={newFutsalForm.panNumber} onChange={(event) => setNewFutsalForm({ ...newFutsalForm, panNumber: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2 text-xs text-zinc-200" /></label>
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
                  <button type="button" onClick={closeVenueForm} className="rounded-xl border border-zinc-700 px-4 py-2 text-xs font-bold text-zinc-300">Cancel</button>
                  <button type="submit" disabled={savingVenue} className="rounded-xl bg-[#B7F34A] px-6 py-2 text-xs font-bold text-zinc-950 hover:bg-[#c9ff65] disabled:cursor-wait disabled:opacity-60">
                    {savingVenue ? "Saving..." : editingVenueId ? "Save Changes" : "Submit Registration"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

