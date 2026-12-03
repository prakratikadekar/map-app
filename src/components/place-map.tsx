import { useImage, type ImageRef } from 'expo-image';
import { AppleMaps, GoogleMaps } from 'expo-maps';
import { useState } from 'react';
import { Platform, StyleSheet } from 'react-native';

import type { Place, PlaceCategory } from '@/types/place';

type MarkerIcons = Record<PlaceCategory, { visited: ImageRef | null; notVisited: ImageRef | null }>;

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

  return {
    restaurant: { visited: restaurantVisited, notVisited: restaurantNotVisited },
    cafe: { visited: cafeVisited, notVisited: cafeNotVisited },
    museum: { visited: museumVisited, notVisited: museumNotVisited },
    park: { visited: parkVisited, notVisited: parkNotVisited },
  };
}

function iconFor(icons: MarkerIcons, place: Place): ImageRef | undefined {
  const byCategory = icons[place.category];
  return (place.visited ? byCategory.visited : byCategory.notVisited) ?? undefined;
}

function averageCoordinates(places: Place[]) {
  if (!places.length) return undefined;
  return {
    coordinates: {
      latitude: places.reduce((sum, place) => sum + place.latitude, 0) / places.length,
      longitude: places.reduce((sum, place) => sum + place.longitude, 0) / places.length,
    },
    zoom: 12,
  };
}

type PlaceMapProps = {
  /** Markers to render — the search/filter-narrowed list. */
  places: Place[];
  /** All saved places, independent of search/filter — used only to frame the camera. */
  allPlaces: Place[];
  onMarkerPress?: (place: Place) => void;
};

export function PlaceMap({ places, allPlaces, onMarkerPress }: PlaceMapProps) {
  const icons = useMarkerIcons();
  const placesById = new Map(places.map((place) => [place.id, place]));
  const handleMarkerClick = (marker: { id?: string }) => {
    const place = marker.id ? placesById.get(marker.id) : undefined;
    if (place) onMarkerPress?.(place);
  };

  // Framed from `allPlaces`, not the filtered `places` — otherwise the camera would
  // jump around on every search keystroke. Once set, this never goes back to
  // `undefined`: the native map view handles `cameraPosition` being absent at mount
  // fine, but throws ("Cannot set prop 'cameraPosition' on view...") if an *update*
  // tries to clear a value it already has — which an all-filtered-out search used to
  // trigger by recomputing this from the filtered list. Adjusted during render (comparing
  // against the last computed value) rather than in an effect, same pattern as map.tsx's
  // focusPlaceId handling — see https://react.dev/reference/react/useState#storing-information-from-previous-renders.
  const [cameraPosition, setCameraPosition] = useState(() => averageCoordinates(allPlaces));
  const nextCameraPosition = averageCoordinates(allPlaces);
  if (
    nextCameraPosition &&
    (!cameraPosition ||
      cameraPosition.coordinates.latitude !== nextCameraPosition.coordinates.latitude ||
      cameraPosition.coordinates.longitude !== nextCameraPosition.coordinates.longitude)
  ) {
    setCameraPosition(nextCameraPosition);
  }

  if (Platform.OS === 'ios') {
    return (
      <AppleMaps.View
        style={styles.map}
        cameraPosition={cameraPosition}
        annotations={places.map((place) => ({
          id: place.id,
          coordinates: { latitude: place.latitude, longitude: place.longitude },
          icon: iconFor(icons, place),
        }))}
        onAnnotationClick={handleMarkerClick}
      />
    );
  }

  return (
    <GoogleMaps.View
      style={styles.map}
      cameraPosition={cameraPosition}
      markers={places.map((place) => ({
        id: place.id,
        coordinates: { latitude: place.latitude, longitude: place.longitude },
        // Our own onMarkerClick already opens a richer custom info sheet (PlaceInfoCard),
        // so the native title callout would just be redundant — suppress it.
        showCallout: false,
        icon: iconFor(icons, place),
      }))}
      onMarkerClick={handleMarkerClick}
    />
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
});
