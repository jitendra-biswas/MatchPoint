export type ActiveTab =
  | "overview"
  | "booking-desk"
  | "slots-availability"
  | "revenue-analytics"
  | "arena-settings";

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
  contactPhone: string;
  contactEmail?: string;
  courtsCount: number;
  startingPrice: number;
  timing: string;
  status: "ACTIVE" | "PENDING_APPROVAL" | "MAINTENANCE";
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
  venueName: string;
  courtName: string;
  date: string;
  timeSlot: string;
  duration: number;
  amount: number;
  paymentMethod: "eSewa" | "Khalti" | "Cash on Arrival";
  status: "CONFIRMED" | "PENDING" | "CANCELLED";
  createdAt: string;
}
