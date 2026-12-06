export type ActiveTab =
  | "overview"
  | "booking-desk"
  | "slots-availability"
  | "revenue-analytics"
  | "arena-settings";

export const OWNER_TAB_ROUTES: Record<ActiveTab, string> = {
  overview: "/owner",
  "booking-desk": "/owner/booking-desk",
  "slots-availability": "/owner/slots-availability",
  "revenue-analytics": "/owner/revenue-analytics",
  "arena-settings": "/owner/arena-settings",
};

export interface OwnerUserProps {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: string;
}

export interface VenueRecord {
  id: string;
  name: string;
  city: string;
  address: string;
  description?: string;
  contactPhone: string;
  contactEmail?: string;
  courtsCount: number;
  startingPrice: number;
  timing: string;
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
  image: string;
  facilities: string[];
  panNumber: string;
  esewaId: string;
  khaltiId: string;
}

export interface BookingRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  venueId?: string;
  venueName: string;
  courtNumber?: number;
  courtName: string;
  date: string;
  bookingDate?: string;
  startTime?: string;
  timeSlot: string;
  duration: number;
  amount: number;
  paymentMethod: "eSewa" | "Khalti" | "Cash on Arrival" | "Not paid";
  paymentStatus: "INITIATED" | "COMPLETE" | "FAILED" | null;
  hasPaymentHistory: boolean;
  status: "CONFIRMED" | "PENDING" | "CANCELLED";
  createdAt: string;
  persisted: boolean;
}
