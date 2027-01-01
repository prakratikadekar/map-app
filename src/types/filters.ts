import type { CategoryId, Place, PlaceCategory } from '@/types/place';

// Order matches Figma's Tags row: Restaurant, Cafe, Park, Museum, Market, Bookstore.
export const ALL_CATEGORIES: PlaceCategory[] = [
  'restaurant',
  'cafe',
  'park',
  'museum',
  'market',
  'bookstore',
];

export type VisitFilter = 'all' | 'visited' | 'notVisited';

export type PlaceFilters = {
  /** Empty = any location. Values come from `placeLocation()`. */
  locations: string[];
  /** Empty = any category. Built-in categories and custom tags alike. */
  categories: CategoryId[];
  /** 0 = any rating; otherwise the minimum star count (1–5). */
  minRating: number;
  /** Empty = any list. Otherwise places on at least one of these lists. */
  listIds: string[];
  visited: VisitFilter;
};

export const defaultFilters: PlaceFilters = {
  locations: [],
  categories: [],
  minRating: 0,
  listIds: [],
  visited: 'all',
};

export function isFiltering(filters: PlaceFilters): boolean {
  return (
    filters.locations.length > 0 ||
    filters.categories.length > 0 ||
    filters.minRating > 0 ||
    filters.listIds.length > 0 ||
    filters.visited !== 'all'
  );
}

/**
 * The "city, state" part of a saved address, used as the Location filter's value.
 * Add-a-Place formats addresses as "street, city, state" (see place-search.ts's
 * formatAddress), so dropping the street when there are 3+ parts leaves the locality.
 */
export function placeLocation(place: Place): string | undefined {
  const parts = place.address
    ?.split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (!parts || parts.length === 0) return undefined;
  return (parts.length >= 3 ? parts.slice(1) : parts).join(', ');
}
