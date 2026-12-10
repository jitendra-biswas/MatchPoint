export interface FutsalArena {
  id: string;
  name: string;
  location: string;
  address: string;
  image: string;
  description?: string | null;
  availableCourts: number;
  facilities: string[];
  startingPrice: number;
  city?: string;
  rating?: number;
  reviewsCount?: number;
  courtType?: string;
  timing?: string;
  contactPhone?: string;
  contactEmail?: string | null;
}

export interface PublicVenue extends FutsalArena {
  city: string;
}

export interface PublicVenueReview {
  id: string;
  rating: number;
  comment: string;
  playerName: string;
  venueName: string;
  city: string;
  date: string;
}
