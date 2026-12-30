export type PlaceCategory = 'restaurant' | 'cafe' | 'park' | 'museum' | 'market' | 'bookstore';

export type Place = {
  id: string;
  name: string;
  address?: string;
  category: PlaceCategory;
  latitude: number;
  longitude: number;
  rating?: number;
  reflection?: string;
  photoUri?: string;
  visited: boolean;
  createdAt: string;
  /** Custom lists this place is on (PlaceList ids). A place can be on several. */
  listIds?: string[];
};

/** A user-created collection of places, e.g. "Portland trip". */
export type PlaceList = {
  id: string;
  name: string;
  /** Optional note about the list, e.g. "Best stores to collect comics". */
  description?: string;
  createdAt: string;
};
