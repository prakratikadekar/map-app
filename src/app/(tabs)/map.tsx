import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FilterPanel } from '@/components/filter-panel';
import { PlaceInfoCard } from '@/components/place-info-card';
import { PlaceMap } from '@/components/place-map';
import { SearchBar } from '@/components/search-bar';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Colors, ScreenPadding, Typography } from '@/constants/theme';
import { usePlaces } from '@/hooks/use-places';
import { filterPlaces, matchesSearch } from '@/lib/filter-places';
import { defaultFilters, isFiltering } from '@/types/filters';
import type { Place } from '@/types/place';

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { focusPlaceId, dropPin } = useLocalSearchParams<{
    focusPlaceId?: string;
    dropPin?: string;
  }>();
  const { places, updatePlace, removePlace, tags } = usePlaces();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(defaultFilters);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [showDropPinHint, setShowDropPinHint] = useState(false);

  // Coming back from the Add-a-Place flow: pop that new pin's info card open as a
  // confirmation. Adjusting state during render (comparing against the last id we've
  // already handled) rather than in an effect avoids an extra render/cascade — see
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders.
  const [handledFocusId, setHandledFocusId] = useState<string | undefined>(undefined);
  if (focusPlaceId && focusPlaceId !== handledFocusId) {
    setHandledFocusId(focusPlaceId);
    setSelectedPlaceId(focusPlaceId);
  }

  // Add-a-Place's "Drop pin" button sends `dropPin` back here: show a hint that a tap
  // anywhere on the map drops the pin (same render-time pattern as focusPlaceId above).
  const [handledDropPin, setHandledDropPin] = useState<string | undefined>(undefined);
  if (dropPin && dropPin !== handledDropPin) {
    setHandledDropPin(dropPin);
    setSelectedPlaceId(null);
    setShowFilterPanel(false);
    setShowDropPinHint(true);
  }

  // Clearing the params is a call to the router (an external system), not local state,
  // so it stays in an effect — just not bundled with the setState above.
  useEffect(() => {
    if (focusPlaceId || dropPin) {
      router.setParams({ focusPlaceId: undefined, dropPin: undefined });
    }
  }, [focusPlaceId, dropPin, router]);

  // Any tap on open map (sheets closed — otherwise the backdrop catches it) starts a new
  // place at that spot, opening the same details form as a search result.
  function handleMapPress(point: { latitude: number; longitude: number; name?: string }) {
    setShowDropPinHint(false);
    setHandledDropPin(undefined);
    router.push({
      pathname: '/add-place',
      params: {
        latitude: String(point.latitude),
        longitude: String(point.longitude),
        ...(point.name ? { name: point.name } : {}),
      },
    });
  }

  const visiblePlaces = useMemo(() => {
    const byFilters = filterPlaces(places, filters);
    return byFilters.filter((place) => matchesSearch(place, search, tags));
  }, [places, filters, search, tags]);

  const selectedPlace: Place | undefined = places.find((place) => place.id === selectedPlaceId);

  // Where the camera should fly: the open place (incl. one just saved — focusPlaceId above
  // selects it), otherwise the first search match. Without this, a place saved or found
  // outside the current view (e.g. a search result in another city) was there but
  // invisible, with nothing on screen to say so.
  const searchMatch = search.trim() ? visiblePlaces[0] : undefined;
  const cameraFocus = selectedPlace ?? searchMatch;

  // The floating nav bar (AppTabs) paints on top of this screen's content, so bottom
  // sheets need to clear its height + bottom inset instead of just the screen edge —
  // otherwise their bottom-most content (e.g. PlaceInfoCard's Delete button) renders
  // underneath the nav pill. BottomTabInset is the same constant list.tsx/profile.tsx
  // already use to keep scrollable content clear of the nav bar.
  const sheetBottom = insets.bottom + BottomTabInset + 16;

  return (
    <View style={styles.container}>
      <PlaceMap
        places={visiblePlaces}
        allPlaces={places}
        onMarkerPress={(place) => {
          setShowFilterPanel(false);
          setShowDropPinHint(false);
          setSelectedPlaceId(place.id);
        }}
        onMapPress={handleMapPress}
        focusPlace={cameraFocus}
        // An open info card covers the lower part of the map, so park the pin in the
        // upper quarter of the screen instead of dead center (where it'd be hidden).
        focusOffsetY={selectedPlace ? 220 : 0}
      />

      <View style={[styles.topOverlay, { top: insets.top + 12 }]} pointerEvents="box-none">
        <View style={styles.searchRow}>
          <View style={styles.searchBarWrapper}>
            <SearchBar value={search} onChangeText={setSearch} />
          </View>
          <Pressable
            onPress={() => {
              setSelectedPlaceId(null);
              setShowFilterPanel((shown) => !shown);
            }}
            style={[
              styles.filterButton,
              isFiltering(filters) && { backgroundColor: Colors.light.accent },
            ]}
          >
            <Image
              source={require('@/assets/images/filter.svg')}
              style={styles.filterIcon}
              tintColor={isFiltering(filters) ? '#FFFFFF' : Colors.light.text}
            />
          </Pressable>
        </View>

        {showDropPinHint && (
          <Pressable style={styles.hintBanner} onPress={() => setShowDropPinHint(false)}>
            <ThemedText style={styles.hintText}>Tap anywhere on the map to drop a pin</ThemedText>
            <Image
              source={require('@/assets/images/close.svg')}
              style={styles.hintClose}
              tintColor={Colors.light.background}
            />
          </Pressable>
        )}

        {/* Searching/filtering hides every non-matching pin. Without saying so on screen,
            a leftover search (e.g. "Midtown com") made it look like saved places had
            vanished — so always show what's narrowing the map, with a one-tap way out. */}
        {places.length > 0 && (search.trim().length > 0 || isFiltering(filters)) && (
          <Pressable
            style={styles.emptyBanner}
            onPress={() => {
              setSearch('');
              setFilters(defaultFilters);
            }}
            accessibilityRole="button"
            accessibilityLabel="Clear search and filters"
          >
            <ThemedText themeColor="textSecondary" style={styles.emptyText}>
              {visiblePlaces.length === 0
                ? 'No places match your search or filters.'
                : `Showing ${visiblePlaces.length} of ${places.length} places`}
              {'  ·  '}
              <ThemedText style={styles.clearLink}>Show all</ThemedText>
            </ThemedText>
          </Pressable>
        )}
      </View>

      <Pressable
        onPress={() => router.push('/add-place')}
        style={[styles.addButton, { bottom: insets.bottom + 90 }]}
        accessibilityRole="button"
        accessibilityLabel="Add a place"
        // Sits underneath an open card/filter panel (see styles.backdrop), so keep screen
        // readers from reaching it there too.
        accessibilityElementsHidden={!!selectedPlace || showFilterPanel}
        importantForAccessibility={
          selectedPlace || showFilterPanel ? 'no-hide-descendants' : 'auto'
        }
      >
        <Image
          source={require('@/assets/images/plus.svg')}
          style={styles.addIcon}
          tintColor="#FFFFFF"
        />
      </Pressable>

      {(selectedPlace || showFilterPanel) && (
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            setSelectedPlaceId(null);
            setShowFilterPanel(false);
          }}
        />
      )}

      {selectedPlace && (
        <ScrollView
          style={[styles.sheet, { bottom: sheetBottom, maxHeight: '70%' }]}
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
        >
          <PlaceInfoCard
            place={selectedPlace}
            onClose={() => setSelectedPlaceId(null)}
            onEdit={() =>
              router.push({ pathname: '/edit-place', params: { placeId: selectedPlace.id } })
            }
            onDelete={() => {
              removePlace(selectedPlace.id);
              setSelectedPlaceId(null);
            }}
            // Rating a place means you've been there, so it flips to Visited.
            onChangeRating={(rating) => updatePlace(selectedPlace.id, { rating, visited: true })}
            onChangeVisited={(visited) => updatePlace(selectedPlace.id, { visited })}
            onChangeReflection={(reflection) => updatePlace(selectedPlace.id, { reflection })}
            onChangeLists={(listIds) => updatePlace(selectedPlace.id, { listIds })}
          />
        </ScrollView>
      )}

      {showFilterPanel && (
        <View style={[styles.sheet, { bottom: sheetBottom }]}>
          <FilterPanel
            filters={filters}
            places={places}
            onApply={setFilters}
            onClose={() => setShowFilterPanel(false)}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topOverlay: {
    position: 'absolute',
    left: ScreenPadding,
    right: ScreenPadding,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  searchBarWrapper: {
    flex: 1,
  },
  filterButton: {
    width: 32,
    height: 32,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  filterIcon: {
    width: 18,
    height: 18,
  },
  emptyBanner: {
    marginTop: 12,
    alignSelf: 'center',
    maxWidth: '90%',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  emptyText: {
    textAlign: 'center',
  },
  clearLink: {
    color: Colors.light.primary,
    textDecorationLine: 'underline',
  },
  hintBanner: {
    marginTop: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: Colors.light.accent,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  hintText: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    color: Colors.light.background,
  },
  hintClose: {
    width: 9,
    height: 9,
  },
  addButton: {
    position: 'absolute',
    right: ScreenPadding,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  addIcon: {
    width: 26,
    height: 26,
  },
  // On Android, `elevation` decides what draws on top, whatever the render order, so the
  // add button's elevation 6 floated it over the card. The backdrop and sheets sit above
  // it (the sheet wrapper has no background, so its elevation casts no extra shadow).
  // The backdrop also covers the button, so a tap there closes the card instead.
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.2)',
    elevation: 7,
    zIndex: 7,
  },
  sheet: {
    position: 'absolute',
    left: ScreenPadding,
    right: ScreenPadding,
    bottom: 16,
    elevation: 8,
    zIndex: 8,
  },
});
