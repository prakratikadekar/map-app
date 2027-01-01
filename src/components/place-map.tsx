import { useImage, type ImageRef } from 'expo-image';
import { AppleMaps, GoogleMaps } from 'expo-maps';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LogBox, Platform, StyleSheet } from 'react-native';

import { buildClusterIndex, DOT_ZOOM, type MapItem } from '@/lib/cluster-places';
import type { TagColor } from '@/constants/tag-colors';
import { usePlaces } from '@/hooks/use-places';
import type { CustomTag, Place, PlaceCategory } from '@/types/place';

type IconPair = { visited: ImageRef | null; notVisited: ImageRef | null };
type MarkerIcons = Record<PlaceCategory, IconPair>;
/** Custom-tag pins: one generic tag icon, pre-generated in each TAG_COLORS color. */
type TagIcons = Record<TagColor, IconPair>;

function useIconPair(visited: number, notVisited: number): IconPair {
  return { visited: useImage(visited), notVisited: useImage(notVisited) };
}

function useTagMarkerIcons(): TagIcons {
  return {
    teal: useIconPair(
      require('@/assets/images/markers/tag-teal-visited.png'),
      require('@/assets/images/markers/tag-teal-not-visited.png'),
    ),
    rose: useIconPair(
      require('@/assets/images/markers/tag-rose-visited.png'),
      require('@/assets/images/markers/tag-rose-not-visited.png'),
    ),
    iris: useIconPair(
      require('@/assets/images/markers/tag-iris-visited.png'),
      require('@/assets/images/markers/tag-iris-not-visited.png'),
    ),
    denim: useIconPair(
      require('@/assets/images/markers/tag-denim-visited.png'),
      require('@/assets/images/markers/tag-denim-not-visited.png'),
    ),
    pine: useIconPair(
      require('@/assets/images/markers/tag-pine-visited.png'),
      require('@/assets/images/markers/tag-pine-not-visited.png'),
    ),
    slate: useIconPair(
      require('@/assets/images/markers/tag-slate-visited.png'),
      require('@/assets/images/markers/tag-slate-not-visited.png'),
    ),
  };
}

function useTagDotIcons(): TagIcons {
  return {
    teal: useIconPair(
      require('@/assets/images/markers/tag-teal-dot-visited.png'),
      require('@/assets/images/markers/tag-teal-dot-not-visited.png'),
    ),
    rose: useIconPair(
      require('@/assets/images/markers/tag-rose-dot-visited.png'),
      require('@/assets/images/markers/tag-rose-dot-not-visited.png'),
    ),
    iris: useIconPair(
      require('@/assets/images/markers/tag-iris-dot-visited.png'),
      require('@/assets/images/markers/tag-iris-dot-not-visited.png'),
    ),
    denim: useIconPair(
      require('@/assets/images/markers/tag-denim-dot-visited.png'),
      require('@/assets/images/markers/tag-denim-dot-not-visited.png'),
    ),
    pine: useIconPair(
      require('@/assets/images/markers/tag-pine-dot-visited.png'),
      require('@/assets/images/markers/tag-pine-dot-not-visited.png'),
    ),
    slate: useIconPair(
      require('@/assets/images/markers/tag-slate-dot-visited.png'),
      require('@/assets/images/markers/tag-slate-dot-not-visited.png'),
    ),
  };
}

function useMarkerIcons(): MarkerIcons {
  const restaurantVisited = useImage(require('@/assets/images/markers/restaurant-visited.png'));
  const restaurantNotVisited = useImage(
    require('@/assets/images/markers/restaurant-not-visited.png'),
  );
  const cafeVisited = useImage(require('@/assets/images/markers/cafe-visited.png'));
  const cafeNotVisited = useImage(require('@/assets/images/markers/cafe-not-visited.png'));
  const museumVisited = useImage(require('@/assets/images/markers/museum-visited.png'));
  const museumNotVisited = useImage(require('@/assets/images/markers/museum-not-visited.png'));
  const parkVisited = useImage(require('@/assets/images/markers/park-visited.png'));
  const parkNotVisited = useImage(require('@/assets/images/markers/park-not-visited.png'));
  const marketVisited = useImage(require('@/assets/images/markers/market-visited.png'));
  const marketNotVisited = useImage(require('@/assets/images/markers/market-not-visited.png'));
  const bookstoreVisited = useImage(require('@/assets/images/markers/bookstore-visited.png'));
  const bookstoreNotVisited = useImage(
    require('@/assets/images/markers/bookstore-not-visited.png'),
  );

  return {
    restaurant: {
      visited: restaurantVisited,
      notVisited: restaurantNotVisited,
    },
    cafe: { visited: cafeVisited, notVisited: cafeNotVisited },
    museum: { visited: museumVisited, notVisited: museumNotVisited },
    park: { visited: parkVisited, notVisited: parkNotVisited },
    market: { visited: marketVisited, notVisited: marketNotVisited },
    bookstore: { visited: bookstoreVisited, notVisited: bookstoreNotVisited },
  };
}

/** Small colored dots used instead of icon pins when zoomed far out (see DOT_ZOOM). */
function useDotIcons(): MarkerIcons {
  const m = (visited: number, notVisited: number) => ({ visited, notVisited });
  const r = {
    restaurant: m(
      require('@/assets/images/markers/restaurant-dot-visited.png'),
      require('@/assets/images/markers/restaurant-dot-not-visited.png'),
    ),
    cafe: m(
      require('@/assets/images/markers/cafe-dot-visited.png'),
      require('@/assets/images/markers/cafe-dot-not-visited.png'),
    ),
    museum: m(
      require('@/assets/images/markers/museum-dot-visited.png'),
      require('@/assets/images/markers/museum-dot-not-visited.png'),
    ),
    park: m(
      require('@/assets/images/markers/park-dot-visited.png'),
      require('@/assets/images/markers/park-dot-not-visited.png'),
    ),
    market: m(
      require('@/assets/images/markers/market-dot-visited.png'),
      require('@/assets/images/markers/market-dot-not-visited.png'),
    ),
    bookstore: m(
      require('@/assets/images/markers/bookstore-dot-visited.png'),
      require('@/assets/images/markers/bookstore-dot-not-visited.png'),
    ),
  };
  return {
    restaurant: {
      visited: useImage(r.restaurant.visited),
      notVisited: useImage(r.restaurant.notVisited),
    },
    cafe: {
      visited: useImage(r.cafe.visited),
      notVisited: useImage(r.cafe.notVisited),
    },
    museum: {
      visited: useImage(r.museum.visited),
      notVisited: useImage(r.museum.notVisited),
    },
    park: {
      visited: useImage(r.park.visited),
      notVisited: useImage(r.park.notVisited),
    },
    market: {
      visited: useImage(r.market.visited),
      notVisited: useImage(r.market.notVisited),
    },
    bookstore: {
      visited: useImage(r.bookstore.visited),
      notVisited: useImage(r.bookstore.notVisited),
    },
  };
}

/**
 * Google Maps style: hide Google's own business/landmark icons and labels, and transit
 * station icons, so the only icons on the map are the user's own pins. Roads, place
 * names, neighborhoods and park/water shading stay. (Also means a tap can't land on a
 * Google POI any more — taps just drop a pin at that spot, with its address looked up.)
 */
const GOOGLE_MAP_STYLE = JSON.stringify([
  {
    featureType: 'poi',
    elementType: 'labels',
    stylers: [{ visibility: 'off' }],
  },
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  {
    featureType: 'transit.station',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'off' }],
  },
]);

/** Count bubbles for clustered pins (generated by scripts/generate-markers.js). */
function useClusterIcons(): (ImageRef | null)[] {
  return [
    useImage(require('@/assets/images/markers/cluster-2.png')),
    useImage(require('@/assets/images/markers/cluster-3.png')),
    useImage(require('@/assets/images/markers/cluster-4.png')),
    useImage(require('@/assets/images/markers/cluster-5.png')),
    useImage(require('@/assets/images/markers/cluster-6.png')),
    useImage(require('@/assets/images/markers/cluster-7.png')),
    useImage(require('@/assets/images/markers/cluster-8.png')),
    useImage(require('@/assets/images/markers/cluster-9.png')),
    useImage(require('@/assets/images/markers/cluster-9plus.png')),
  ];
}

function clusterIconFor(icons: (ImageRef | null)[], count: number): ImageRef | undefined {
  return icons[Math.min(count, 10) - 2] ?? undefined;
}

function iconFor(
  icons: MarkerIcons,
  tagIcons: TagIcons,
  tags: CustomTag[],
  place: Place,
): ImageRef | undefined {
  let pair: IconPair;
  if (place.category.startsWith('tag:')) {
    // A missing tag (shouldn't happen — tags can't be deleted yet) falls back to slate.
    const color = tags.find((tag) => tag.id === place.category)?.color ?? 'slate';
    pair = tagIcons[color];
  } else {
    pair = icons[place.category as PlaceCategory];
  }
  return (place.visited ? pair.visited : pair.notVisited) ?? undefined;
}

// expo-maps 57.0.2's GoogleMapsView wrapper calls the native setCameraPosition but drops
// the promise it returns (`nativeRef.current?.setCameraPosition(config)` with no return —
// see node_modules/expo-maps/build/google/GoogleMapsView.js). So when the user touches
// or scrolls the map mid-animation, the harmless "Animation cancelled" rejection can't be
// caught by app code and shows up as a red dev-only "Uncaught (in promise)" toast.
// Silence just that message; re-check when expo-maps is upgraded.
LogBox.ignoreLogs(["Call to function 'GoogleMapsView.setCameraPosition' has been rejected"]);

const INITIAL_ZOOM = 12;
const FOCUS_ZOOM = 14;

/**
 * Where the map opens: the most recently added place. This replaced averaging every
 * place's coordinates, which broke as soon as places spanned cities — one place in
 * Portland and one in Brooklyn averaged out to a spot in the middle of the country.
 */
function initialCamera(places: Place[]) {
  if (!places.length) return undefined;
  const latest = places.reduce((a, b) => (a.createdAt > b.createdAt ? a : b));
  return {
    coordinates: { latitude: latest.latitude, longitude: latest.longitude },
    zoom: INITIAL_ZOOM,
  };
}

/**
 * Move the camera on whichever platform's map is mounted. Catches a rejected promise if
 * one is ever returned (Apple's wrapper, or a future expo-maps that returns Google's) —
 * see the LogBox note above for why Google's can't be caught today.
 */
function moveCamera(
  googleMap: GoogleMaps.MapView | null,
  appleMap: AppleMaps.MapView | null,
  config: {
    coordinates: { latitude: number; longitude: number };
    zoom: number;
  },
  duration: number,
) {
  const google = googleMap?.setCameraPosition({
    ...config,
    duration,
  }) as unknown;
  const apple = appleMap?.setCameraPosition(config) as unknown;
  for (const result of [google, apple]) {
    // Duck-typed: native module calls may return a thenable that isn't `instanceof Promise`.
    if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
      (result as PromiseLike<unknown>).then(undefined, () => {});
    }
  }
}

/** Degrees of latitude per screen dp at a zoom level (Web Mercator, 256-dp tiles). */
function latitudePerDp(latitude: number, zoom: number) {
  return (360 * Math.cos((latitude * Math.PI) / 180)) / (256 * 2 ** zoom);
}

type PlaceMapProps = {
  /** Markers to render — the search/filter-narrowed list. */
  places: Place[];
  /** All saved places, independent of search/filter — used only to frame the camera. */
  allPlaces: Place[];
  onMarkerPress?: (place: Place) => void;
  /**
   * A tap on empty map (not a marker). `name` is set when the tap landed on one of the
   * map's own labelled places (a Google Maps POI), so a dropped pin can start named.
   */
  onMapPress?: (point: { latitude: number; longitude: number; name?: string }) => void;
  /** When this changes to a different place, the camera flies to it. */
  focusPlace?: Place;
  /** Shift the focused place this many dp *above* screen center (e.g. to clear a bottom sheet). */
  focusOffsetY?: number;
};

export function PlaceMap({
  places,
  allPlaces,
  onMarkerPress,
  onMapPress,
  focusPlace,
  focusOffsetY = 0,
}: PlaceMapProps) {
  const googleRef = useRef<GoogleMaps.MapView>(null);
  const appleRef = useRef<AppleMaps.MapView>(null);
  const icons = useMarkerIcons();
  const dotIcons = useDotIcons();
  const tagIcons = useTagMarkerIcons();
  const tagDotIcons = useTagDotIcons();
  const { tags } = usePlaces();
  const clusterIcons = useClusterIcons();

  // Current zoom, rounded to half-levels so clustering only recomputes when it could
  // actually change — not on every frame of a pinch.
  const [zoom, setZoom] = useState(INITIAL_ZOOM);
  const handleCameraMove = (event: { zoom: number }) => setZoom(Math.round(event.zoom * 2) / 2);

  const showDots = zoom < DOT_ZOOM;
  // Clusters for every zoom are built once per set of places, so that zooming in only ever
  // splits bubbles (see buildClusterIndex); each camera move is then just a lookup.
  // INITIAL_ZOOM (12) is above DOT_ZOOM, so the map opens on icon pins.
  const clusterIndex = useMemo(() => buildClusterIndex(places), [places]);
  const items = clusterIndex(zoom);
  const itemsById = new Map(
    items.map((item) => [item.kind === 'place' ? item.place.id : item.id, item] as const),
  );

  const handleMarkerClick = (marker: { id?: string }) => {
    const item = marker.id ? itemsById.get(marker.id) : undefined;
    if (!item) return;
    if (item.kind === 'place') {
      onMarkerPress?.(item.place);
      return;
    }
    // Tapping a count bubble zooms in just far enough for its pins to separate.
    const config = {
      coordinates: { latitude: item.latitude, longitude: item.longitude },
      zoom: item.expandZoom,
    };
    moveCamera(googleRef.current, appleRef.current, config, 600);
  };

  const markerFor = (item: MapItem) =>
    item.kind === 'place'
      ? {
          id: item.place.id,
          coordinates: {
            latitude: item.place.latitude,
            longitude: item.place.longitude,
          },
          icon: showDots
            ? iconFor(dotIcons, tagDotIcons, tags, item.place)
            : iconFor(icons, tagIcons, tags, item.place),
        }
      : {
          id: item.id,
          coordinates: { latitude: item.latitude, longitude: item.longitude },
          icon: clusterIconFor(clusterIcons, item.places.length),
        };

  // The *initial* camera only: set once, as soon as saved places have loaded from
  // storage (they may not have on the very first render), then never changed — later
  // moves go through setCameraPosition below. Once set it never goes back to
  // `undefined`: the native view throws ("Cannot set prop 'cameraPosition' on view...")
  // if an update tries to clear a value it already has. Adjusted during render rather
  // than in an effect — see https://react.dev/reference/react/useState#storing-information-from-previous-renders.
  const [cameraPosition, setCameraPosition] = useState(() => initialCamera(allPlaces));
  if (!cameraPosition && allPlaces.length > 0) {
    setCameraPosition(initialCamera(allPlaces));
  }

  // Fly to `focusPlace` whenever it becomes a different place. Moving the native camera
  // is a call out to an external system, so it belongs in an effect.
  const focusId = focusPlace?.id;
  const focusLatitude = focusPlace?.latitude;
  const focusLongitude = focusPlace?.longitude;
  useEffect(() => {
    if (focusId == null || focusLatitude == null || focusLongitude == null) return;
    const config = {
      coordinates: {
        latitude: focusLatitude - focusOffsetY * latitudePerDp(focusLatitude, FOCUS_ZOOM),
        longitude: focusLongitude,
      },
      zoom: FOCUS_ZOOM,
    };
    moveCamera(googleRef.current, appleRef.current, config, 800);
    // Only re-fly when the *place* changes, not when the offset does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId, focusLatitude, focusLongitude]);

  if (Platform.OS === 'ios') {
    return (
      <AppleMaps.View
        ref={appleRef}
        style={styles.map}
        cameraPosition={cameraPosition}
        annotations={items.map(markerFor)}
        // Apple Maps equivalent of GOOGLE_MAP_STYLE: hide all built-in points of interest.
        properties={{ pointsOfInterest: { including: [] } }}
        onAnnotationClick={handleMarkerClick}
        onCameraMove={handleCameraMove}
        onMapClick={({ coordinates }) => {
          if (coordinates.latitude == null || coordinates.longitude == null) return;
          onMapPress?.({
            latitude: coordinates.latitude,
            longitude: coordinates.longitude,
          });
        }}
      />
    );
  }

  return (
    <GoogleMaps.View
      ref={googleRef}
      style={styles.map}
      cameraPosition={cameraPosition}
      markers={items.map((item) => ({
        ...markerFor(item),
        // Our own onMarkerClick already opens a richer custom info sheet (PlaceInfoCard),
        // so the native title callout would just be redundant — suppress it.
        showCallout: false,
        // Pins point at their spot from the bottom tip (the default); count bubbles are
        // round, so center them on the group instead — and draw them above single pins.
        // Dots are round too, so they're centered on their spot as well.
        ...(item.kind === 'cluster'
          ? { anchor: { x: 0.5, y: 0.5 }, zIndex: 1 }
          : showDots
            ? { anchor: { x: 0.5, y: 0.5 } }
            : {}),
      }))}
      properties={{ mapStyleOptions: { json: GOOGLE_MAP_STYLE } }}
      onMarkerClick={handleMarkerClick}
      onCameraMove={handleCameraMove}
      onMapClick={({ coordinates }) => {
        if (coordinates.latitude == null || coordinates.longitude == null) return;
        onMapPress?.({
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
        });
      }}
      onPOIClick={({ name, coordinates }) => {
        if (coordinates.latitude == null || coordinates.longitude == null) return;
        onMapPress?.({
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
          name,
        });
      }}
    />
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
});
