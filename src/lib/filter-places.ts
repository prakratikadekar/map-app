import { placeLocation, type PlaceFilters } from '@/types/filters';
import type { Place, PlaceCategory } from '@/types/place';

// Words that should find a place by its category, not just its name — so "blank street
// cafe" finds "Blank Street Coffee" (a cafe), and "coffee" finds every cafe.
const categorySearchTerms: Record<PlaceCategory, string[]> = {
  restaurant: ['restaurant', 'food', 'eat'],
  cafe: ['cafe', 'café', 'coffee'],
  park: ['park', 'garden'],
  museum: ['museum', 'gallery', 'art'],
  market: ['market', 'grocery', 'groceries'],
  bookstore: ['bookstore', 'bookshop', 'books', 'book'],
};

/**
 * Saved-place search: every word typed must appear somewhere — in the name, the
 * address, or the place's category terms. Word order and filler like "the" don't matter
 * as long as each word is found.
 */
export function matchesSearch(place: Place, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [place.name, place.address ?? '', ...categorySearchTerms[place.category]]
    .join(' ')
    .toLowerCase();
  return words.every((word) => haystack.includes(word));
}

export function filterPlaces(places: Place[], filters: PlaceFilters): Place[] {
  return places.filter((place) => {
    if (filters.locations.length > 0) {
      const location = placeLocation(place);
      if (!location || !filters.locations.includes(location)) return false;
    }
    if (!filters.categories.includes(place.category)) return false;
    if (filters.minRating > 0 && (place.rating ?? 0) < filters.minRating) return false;
    if (filters.listIds.length > 0 && !place.listIds?.some((id) => filters.listIds.includes(id))) {
      return false;
    }
    if (filters.visited === 'visited' && !place.visited) return false;
    if (filters.visited === 'notVisited' && place.visited) return false;
    return true;
  });
}
