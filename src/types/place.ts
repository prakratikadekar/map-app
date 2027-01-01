import type { TagColor } from '@/constants/tag-colors';

/** The built-in categories. */
export type PlaceCategory = 'restaurant' | 'cafe' | 'park' | 'museum' | 'market' | 'bookstore';

/** Id of a user-created tag (CustomTag.id). The prefix keeps it apart from built-ins. */
export type CustomTagId = `tag:${string}`;

/** What a place is tagged as: a built-in category or one of the user's own tags. */
export type CategoryId = PlaceCategory | CustomTagId;

/** A user-created category, e.g. "Vintage shops" — made from "+ Create new tag". */
export type CustomTag = {
  id: CustomTagId;
  name: string;
  color: TagColor;
  createdAt: string;
};

export type Place = {
  id: string;
  name: string;
  address?: string;
  category: CategoryId;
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
