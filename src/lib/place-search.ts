import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type { PlaceCategory } from '@/types/place';

export type PlaceSearchResult = {
  id: string;
  name: string;
  address: string;
  category: PlaceCategory;
  latitude: number;
  longitude: number;
};

/**
 * Place search: Google's Places API (New) first, for its far better business coverage
 * (OpenStreetMap was missing e.g. HEYTEA at 52 Willoughby St, Brooklyn), falling back to
 * OpenStreetMap's free Nominatim if there's no key, Google errors (incl. hitting the
 * daily quota cap), or Google finds nothing.
 *
 * Cost: only "Text Search Pro" fields are requested (see GOOGLE_FIELD_MASK) — Google's
 * free monthly cap for that SKU is 5,000 requests. A daily quota cap on the API in the
 * Cloud console keeps it from ever exceeding that (see TODO.md). Don't add Enterprise
 * fields (rating, hours, price level, …) to the mask — that lowers the free cap to 1,000.
 */
export async function searchPlaces(
  query: string,
  signal?: AbortSignal,
): Promise<PlaceSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  if (GOOGLE_PLACES_KEY) {
    try {
      const google = await searchGoogle(trimmed, signal);
      if (google.length > 0) return google;
    } catch (error) {
      if ((error as Error).name === 'AbortError') throw error;
      // Quota hit / key problem / network blip — quietly use OpenStreetMap instead.
      if (__DEV__) console.warn('[place-search] Google failed, using OpenStreetMap:', error);
    }
  } else if (__DEV__) {
    console.warn('[place-search] No Google Places key configured, using OpenStreetMap.');
  }
  return searchNominatim(trimmed, signal);
}

// ---- Google Places API (New) ---------------------------------------------------------

const extra = (Constants.expoConfig?.extra ?? {}) as {
  googlePlacesApiKey?: string;
  googlePlacesIosApiKey?: string;
  androidCertSha1?: string;
};
// A Google key is restricted to either Android or iOS apps, so each platform has its own
// (see app.config.js). No key for this platform → OpenStreetMap only.
const GOOGLE_PLACES_KEY =
  Platform.OS === 'ios' ? extra.googlePlacesIosApiKey : extra.googlePlacesApiKey;
const GOOGLE_TEXT_SEARCH = 'https://places.googleapis.com/v1/places:searchText';
const GOOGLE_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.primaryType',
  'places.types',
].join(',');

type GooglePlace = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  primaryType?: string;
  types?: string[];
};

async function searchGoogle(query: string, signal?: AbortSignal): Promise<PlaceSearchResult[]> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Goog-Api-Key': GOOGLE_PLACES_KEY!,
    'X-Goog-FieldMask': GOOGLE_FIELD_MASK,
  };
  // An Android-app-restricted key only accepts REST calls that say which app is calling.
  if (Platform.OS === 'android' && extra.androidCertSha1) {
    headers['X-Android-Package'] = Constants.expoConfig?.android?.package ?? '';
    headers['X-Android-Cert'] = extra.androidCertSha1;
  }
  // Likewise an iOS-app-restricted key needs the calling app's bundle ID.
  if (Platform.OS === 'ios') {
    headers['X-Ios-Bundle-Identifier'] = Constants.expoConfig?.ios?.bundleIdentifier ?? '';
  }

  const response = await fetch(GOOGLE_TEXT_SEARCH, {
    method: 'POST',
    signal,
    headers,
    body: JSON.stringify({ textQuery: query, pageSize: 8 }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Google place search failed (${response.status}) ${detail.slice(0, 300)}`);
  }

  const { places = [] } = (await response.json()) as { places?: GooglePlace[] };
  return places
    .filter((place) => place.location)
    .map((place) => ({
      id: `google:${place.id}`,
      name: place.displayName?.text ?? place.formattedAddress ?? 'Unnamed place',
      address: tidyGoogleAddress(place.formattedAddress ?? ''),
      category: categoryFromGoogleTypes([place.primaryType, ...(place.types ?? [])]),
      latitude: place.location!.latitude,
      longitude: place.location!.longitude,
    }));
}

/**
 * "52 Willoughby St, Brooklyn, NY 11201, USA" → "52 Willoughby St, Brooklyn, NY" — the
 * same "street, city, state" shape Nominatim results use, which the Location filter's
 * placeLocation() relies on.
 */
function tidyGoogleAddress(address: string): string {
  return address
    .replace(/,\s*(USA|United States)$/, '')
    .replace(/\s+\d{5}(-\d{4})?(?=$|,)/, '')
    .trim();
}

/** Google place types → this app's categories, checking primaryType first. */
function categoryFromGoogleTypes(types: (string | undefined)[]): PlaceCategory {
  for (const type of types) {
    if (!type) continue;
    if (['cafe', 'coffee_shop', 'tea_house', 'cafeteria', 'juice_shop'].includes(type))
      return 'cafe';
    if (type === 'book_store') return 'bookstore';
    if (['museum', 'art_gallery', 'history_museum', 'art_museum'].includes(type)) return 'museum';
    if (
      [
        'park',
        'national_park',
        'state_park',
        'garden',
        'botanical_garden',
        'dog_park',
        'hiking_area',
      ].includes(type)
    ) {
      return 'park';
    }
    if (
      [
        'supermarket',
        'grocery_store',
        'market',
        'farmers_market',
        'food_store',
        'convenience_store',
        'butcher_shop',
      ].includes(type)
    ) {
      return 'market';
    }
    if (
      type === 'restaurant' ||
      type.endsWith('_restaurant') ||
      ['bakery', 'bar', 'meal_takeaway', 'food_court'].includes(type)
    ) {
      return 'restaurant';
    }
  }
  return 'restaurant';
}

// ---- OpenStreetMap Nominatim (fallback) ----------------------------------------------

// Free, no-API-key search. Keep request volume low and identify the app, per its usage
// policy: https://operations.osmfoundation.org/policies/nominatim/
const SEARCH_ENDPOINT = 'https://nominatim.openstreetmap.org/search';
const APP_USER_AGENT = 'Pinned (personal place-memory app)';

type NominatimResult = {
  place_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  class?: string;
  type?: string;
  address?: Record<string, string>;
};

async function searchNominatim(query: string, signal?: AbortSignal): Promise<PlaceSearchResult[]> {
  const url = `${SEARCH_ENDPOINT}?${new URLSearchParams({
    q: query,
    format: 'json',
    addressdetails: '1',
    limit: '8',
  })}`;

  const response = await fetch(url, {
    signal,
    headers: {
      // Browsers silently drop custom User-Agent headers (a Fetch-spec forbidden
      // header), so this only actually reaches Nominatim on native — the Referer
      // header sent automatically covers identification on web.
      'User-Agent': APP_USER_AGENT,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Place search failed (${response.status})`);
  }

  const results = (await response.json()) as NominatimResult[];
  return results.map(toSearchResult);
}

const REVERSE_ENDPOINT = 'https://nominatim.openstreetmap.org/reverse';

/**
 * Looks up what's at a tapped map coordinate, to pre-fill a dropped pin's name and
 * address. Returns null when nothing useful is there (open water, etc.) — the user can
 * still name the pin themselves.
 */
export async function reverseGeocode(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<{ name?: string; address: string; category: PlaceCategory } | null> {
  const url = `${REVERSE_ENDPOINT}?${new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    format: 'json',
    addressdetails: '1',
    zoom: '18',
  })}`;

  const response = await fetch(url, {
    signal,
    headers: { 'User-Agent': APP_USER_AGENT, Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Reverse geocode failed (${response.status})`);

  const result = (await response.json()) as NominatimResult & {
    error?: string;
  };
  if (result.error || !result.display_name) return null;
  return {
    // Only a real named feature counts as a name — a bare street address shouldn't
    // become the place's title.
    name: result.name || undefined,
    address: formatAddress(result),
    category: inferCategory(result),
  };
}

function toSearchResult(result: NominatimResult): PlaceSearchResult {
  return {
    id: String(result.place_id),
    name: result.name || result.display_name.split(',')[0].trim(),
    address: formatAddress(result),
    category: inferCategory(result),
    latitude: Number(result.lat),
    longitude: Number(result.lon),
  };
}

function formatAddress(result: NominatimResult): string {
  const address = result.address;
  if (!address) return result.display_name;

  const street = [address.house_number, address.road].filter(Boolean).join(' ');
  const locality = address.city || address.town || address.village || address.suburb;
  const parts = [street, locality, address.state].filter(Boolean);

  return parts.length > 0 ? parts.join(', ') : result.display_name;
}

// Nominatim's OSM class/type tags don't map cleanly onto this app's 4 categories —
// this is a best-effort guess. It's shown as a preselected (but changeable) CategoryTag
// on the details step, so a wrong guess is a one-tap fix, not a dead end.
function inferCategory(result: NominatimResult): PlaceCategory {
  const cls = result.class;
  const type = result.type;

  if (cls === 'amenity' && (type === 'cafe' || type === 'coffee_shop')) return 'cafe';
  if (
    cls === 'amenity' &&
    ['restaurant', 'fast_food', 'bar', 'pub', 'food_court', 'ice_cream', 'biergarten'].includes(
      type ?? '',
    )
  ) {
    return 'restaurant';
  }
  if (cls === 'tourism' && ['museum', 'gallery', 'artwork'].includes(type ?? '')) return 'museum';
  if (
    (cls === 'leisure' &&
      ['park', 'garden', 'nature_reserve', 'playground', 'dog_park'].includes(type ?? '')) ||
    (cls === 'boundary' && type === 'national_park') ||
    (cls === 'landuse' && type === 'recreation_ground')
  ) {
    return 'park';
  }
  if (cls === 'shop' && type === 'books') return 'bookstore';
  if (
    (cls === 'amenity' && type === 'marketplace') ||
    (cls === 'shop' &&
      ['supermarket', 'greengrocer', 'convenience', 'farm', 'deli', 'bakery', 'butcher'].includes(
        type ?? '',
      ))
  ) {
    return 'market';
  }

  return 'restaurant';
}
