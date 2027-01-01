import { placeLocation, type PlaceFilters } from '@/types/filters';
import type { CustomTag, Place, PlaceCategory } from '@/types/place';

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

function categoryTerms(place: Place, tags: CustomTag[]): string[] {
  if (place.category.startsWith('tag:')) {
    const tag = tags.find((t) => t.id === place.category);
    return tag ? [tag.name] : [];
  }
  return categorySearchTerms[place.category as PlaceCategory];
}

// Nicknames people type for a place that saved addresses spell out. Addresses say
// "New York" or "Brooklyn", never "NYC", so without this "bookoff nyc" found nothing.
// NYC covers all five boroughs.
const searchAliases: Record<string, string[]> = {
  nyc: ['new york', 'manhattan', 'brooklyn', 'queens', 'bronx', 'staten island'],
};

/**
 * Saved-place search: every word typed must appear somewhere — in the name, the
 * address, or the place's category terms (a custom tag's name counts). A nickname like
 * "nyc" also matches what it stands for (see searchAliases). Word order and filler like
 * "the" don't matter as long as each word is found.
 */
export function matchesSearch(place: Place, query: string, tags: CustomTag[] = []): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [place.name, place.address ?? '', ...categoryTerms(place, tags)]
    .join(' ')
    .toLowerCase();
  return words.every(
    (word) =>
      haystack.includes(word) || (searchAliases[word] ?? []).some((a) => haystack.includes(a)),
  );
}

export function filterPlaces(places: Place[], filters: PlaceFilters): Place[] {
  return places.filter((place) => {
    if (filters.locations.length > 0) {
      const location = placeLocation(place);
      if (!location || !filters.locations.includes(location)) return false;
    }
    if (filters.categories.length > 0 && !filters.categories.includes(place.category)) {
      return false;
    }
    if (filters.minRating > 0 && (place.rating ?? 0) < filters.minRating) return false;
    if (filters.listIds.length > 0 && !place.listIds?.some((id) => filters.listIds.includes(id))) {
      return false;
    }
    if (filters.visited === 'visited' && !place.visited) return false;
    if (filters.visited === 'notVisited' && place.visited) return false;
    return true;
  });
}
