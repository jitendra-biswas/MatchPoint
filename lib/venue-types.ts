export interface FutsalArena {
  id: string;
  name: string;
  location: string;
  address: string;
  image: string;
  availableCourts: number;
  facilities: string[];
  startingPrice: number;
  city?: string;
  rating?: number;
  reviewsCount?: number;
  courtType?: string;
  timing?: string;
  contactPhone?: string;
}

export interface PublicVenue extends FutsalArena {
  city: string;
}
