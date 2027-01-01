import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryPicker } from '@/components/category-picker';
import { ListPicker } from '@/components/list-picker';
import { PhotoHeader } from '@/components/photo-header';
import { ReflectionEntry } from '@/components/reflection-entry';
import { SaveToMapButton } from '@/components/save-to-map-button';
import { SearchBar } from '@/components/search-bar';
import { SearchResultRow } from '@/components/search-result-row';
import { StarRating } from '@/components/star-rating';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { VisitToggle } from '@/components/visit-toggle';
import { Colors, ScreenPadding, Spacing, Typography } from '@/constants/theme';
import { usePlaces } from '@/hooks/use-places';
import { useTheme } from '@/hooks/use-theme';
import { persistPlacePhoto, pickPlacePhoto } from '@/lib/place-photos';
import { reverseGeocode, searchPlaces, type PlaceSearchResult } from '@/lib/place-search';
import type { CategoryId } from '@/types/place';

type Step = 'search' | 'details';

/** What the details step is filling in — from a search result, or a pin dropped on the map. */
type Draft = {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  source: 'search' | 'pin';
};

/**
 * Route params when opened from a map tap (see map.tsx): the tapped coordinates, plus
 * the label's name when the tap landed on one of Google's own map labels (POIs).
 */
type AddPlaceParams = { latitude?: string; longitude?: string; name?: string };

function draftFromParams(params: AddPlaceParams): Draft | null {
  const latitude = Number(params.latitude);
  const longitude = Number(params.longitude);
  if (!params.latitude || !params.longitude || Number.isNaN(latitude) || Number.isNaN(longitude)) {
    return null;
  }
  return { name: params.name ?? '', address: '', latitude, longitude, source: 'pin' };
}

export default function AddPlaceScreen() {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<AddPlaceParams>();
  const { addPlace } = usePlaces();

  const [initialPin] = useState(() => draftFromParams(params));
  const [step, setStep] = useState<Step>(initialPin ? 'details' : 'search');

  // Search step
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Details step
  const [draft, setDraft] = useState<Draft | null>(initialPin);
  const [isLookingUp, setIsLookingUp] = useState(initialPin !== null);
  const [category, setCategory] = useState<CategoryId>('restaurant');
  const categoryTouched = useRef(false);
  const [rating, setRating] = useState(0);
  const [visited, setVisited] = useState(false);
  const [reflection, setReflection] = useState('');
  const [photoUri, setPhotoUri] = useState<string | undefined>(undefined);
  const [listIds, setListIds] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  function handleQueryChange(text: string) {
    setQuery(text);
    if (text.trim().length < 2) {
      // Short-circuit here (an event handler, not the effect below) so clearing the
      // search box clears stale results immediately without a setState-in-effect.
      setResults([]);
      setSearchError(null);
      setIsSearching(false);
    }
  }

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    const controller = new AbortController();

    // Debounce + respect Nominatim's "no hammering" usage policy. All state updates
    // live inside this callback (not the effect body) so starting a search is itself
    // the "external system" event, not a synchronous effect-body setState.
    const timeout = setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const found = await searchPlaces(trimmed, controller.signal);
        setResults(found);
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          setSearchError("Couldn't search right now — check your connection and try again.");
        }
      } finally {
        setIsSearching(false);
      }
    }, 500);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  // A dropped pin starts with just coordinates — look up what's there to pre-fill the
  // address (and a name, if it's a named place). Never overwrites anything the user has
  // already typed, and a failed lookup just leaves the fields for them to fill in.
  useEffect(() => {
    if (!initialPin) return;
    const controller = new AbortController();
    reverseGeocode(initialPin.latitude, initialPin.longitude, controller.signal)
      .then((found) => {
        if (!found) return;
        setDraft((current) =>
          current
            ? {
                ...current,
                name: current.name || found.name || '',
                address: current.address || found.address,
              }
            : current,
        );
        if (!categoryTouched.current) setCategory(found.category);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setIsLookingUp(false);
      });
    return () => controller.abort();
  }, [initialPin]);

  function resetDetails() {
    setListIds([]);
    setRating(0);
    setVisited(false);
    setReflection('');
    setPhotoUri(undefined);
    setSaveError(null);
    categoryTouched.current = false;
  }

  function selectResult(result: PlaceSearchResult) {
    setDraft({
      name: result.name,
      address: result.address,
      latitude: result.latitude,
      longitude: result.longitude,
      source: 'search',
    });
    setCategory(result.category);
    resetDetails();
    setStep('details');
  }

  // "Drop pin": there's no coordinate to drop it at from this screen, so hand back to
  // the map, which shows a "tap anywhere" hint — the tap then reopens this flow with
  // the tapped spot (see map.tsx).
  function handleDropPin() {
    router.dismissTo({ pathname: '/map', params: { dropPin: '1' } });
  }

  async function handlePickPhoto() {
    try {
      const uri = await pickPlacePhoto();
      if (uri) setPhotoUri(uri);
    } catch {
      setSaveError("Couldn't open your photos — please try again.");
    }
  }

  async function handleSave() {
    if (!draft || isSaving) return;
    const name = draft.name.trim();
    if (!name) {
      setSaveError('Give this place a name.');
      return;
    }
    setIsSaving(true);
    setSaveError(null);
    try {
      const savedPhotoUri = photoUri ? await persistPlacePhoto(photoUri) : undefined;
      const newPlace = await addPlace({
        name,
        address: draft.address.trim() || undefined,
        category,
        latitude: draft.latitude,
        longitude: draft.longitude,
        rating: rating > 0 ? rating : undefined,
        reflection: reflection.trim() || undefined,
        photoUri: savedPhotoUri,
        listIds: listIds.length > 0 ? listIds : undefined,
        visited,
      });
      // Hand off to the map tab with the new pin's id so it can pop the info card
      // open right away — the "map after place added" confirmation state.
      router.dismissTo({ pathname: '/map', params: { focusPlaceId: newPlace.id } });
    } catch {
      setSaveError("Couldn't save this place — please try again.");
      setIsSaving(false);
    }
  }

  // Figma has a single "← Back" link on every step of this flow: on the search step it
  // closes the modal, on the details step it returns to search — except for a dropped
  // pin, which came straight from the map and so goes straight back there.
  function handleBack() {
    if (step === 'details' && draft?.source === 'search') {
      setStep('search');
    } else {
      router.back();
    }
  }

  function renderBack(color: string, overPhoto = false) {
    return (
      <Pressable
        onPress={handleBack}
        hitSlop={8}
        style={[styles.backRow, overPhoto && styles.backRowOverPhoto]}
      >
        <Image
          source={require('@/assets/images/back.svg')}
          style={styles.backIcon}
          tintColor={color}
        />
        <ThemedText style={[styles.backLabel, { color }]}>Back</ThemedText>
      </Pressable>
    );
  }

  if (step === 'details' && draft) {
    return (
      <ThemedView style={styles.container}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.detailsScroll,
            { paddingBottom: insets.bottom + Spacing.five },
          ]}
        >
          <PhotoHeader
            uri={photoUri}
            height={insets.top + 150}
            onPick={handlePickPhoto}
            onRemove={() => setPhotoUri(undefined)}
          />

          <View style={styles.detailsContent}>
            <View style={styles.titleBlock}>
              <TextInput
                value={draft.name}
                onChangeText={(name) => setDraft({ ...draft, name })}
                placeholder="Name this place"
                placeholderTextColor={Colors.light.textSecondary}
                style={styles.nameInput}
                accessibilityLabel="Place name"
              />
              <TextInput
                value={draft.address}
                onChangeText={(address) => setDraft({ ...draft, address })}
                placeholder={isLookingUp ? 'Looking up address…' : 'Add an address (optional)'}
                placeholderTextColor={Colors.light.textSecondary}
                style={styles.addressInput}
                accessibilityLabel="Address"
              />
            </View>

            {/* Rating a place means you've been there, so it flips to Visited. */}
            <StarRating
              rating={rating}
              onChange={(value) => {
                setRating(value);
                setVisited(true);
              }}
              size={24.96}
            />

            <VisitToggle visited={visited} onChange={setVisited} />

            <CategoryPicker
              value={category}
              onChange={(option) => {
                categoryTouched.current = true;
                setCategory(option);
              }}
            />

            <ThemedText style={styles.sectionLabel}>Your thoughts</ThemedText>
            <View style={styles.reflectionArea}>
              <ReflectionEntry value={reflection} onChangeText={setReflection} fill />
            </View>

            {/* Figma: "Add to list (optional)" under Your thoughts. */}
            <ThemedText style={styles.sectionLabel}>Add to list (optional)</ThemedText>
            <ListPicker selectedIds={listIds} onChange={setListIds} />

            {saveError && <ThemedText style={styles.errorText}>{saveError}</ThemedText>}

            <View style={styles.saveRow}>
              <Pressable
                onPress={() => router.back()}
                style={({ pressed }) => [styles.cancelButton, pressed && styles.cancelPressed]}
              >
                <ThemedText style={styles.cancelLabel}>Cancel</ThemedText>
              </Pressable>
              <SaveToMapButton onPress={handleSave} />
              {isSaving && <ActivityIndicator color={Colors.light.primary} />}
            </View>
          </View>
        </ScrollView>

        {/* Floats over the photo header, as in Figma (light text over a photo). */}
        <View style={[styles.backOverlay, { top: insets.top }]}>
          {renderBack(photoUri ? Colors.light.background : theme.text, !!photoUri)}
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {renderBack(theme.text)}

        <View style={styles.searchStep}>
          <View style={styles.titleBlock}>
            <ThemedText style={styles.title}>Add a place</ThemedText>
            <ThemedText style={styles.subtitle}>Save it to your place of memories.</ThemedText>
          </View>

          <SearchBar
            value={query}
            onChangeText={handleQueryChange}
            placeholder="Search for a place or address"
          />

          {!isSearching && !searchError && results.length > 0 && (
            <ThemedText style={styles.resultCount}>
              {results.length} result{results.length === 1 ? '' : 's'}
            </ThemedText>
          )}

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.resultsContent}
          >
            {isSearching && (
              <ActivityIndicator color={Colors.light.primary} style={styles.spinner} />
            )}
            {!isSearching && searchError && (
              <ThemedText themeColor="textSecondary" style={styles.hint}>
                {searchError}
              </ThemedText>
            )}
            {!isSearching && !searchError && query.trim().length === 0 && (
              <ThemedText themeColor="textSecondary" style={styles.hint}>
                Search for a place to add it to your map.
              </ThemedText>
            )}
            {!isSearching && !searchError && query.trim().length >= 2 && results.length === 0 && (
              <ThemedText themeColor="textSecondary" style={styles.hint}>
                No places found.
              </ThemedText>
            )}
            {results.map((result, index) => (
              <View key={result.id}>
                {index > 0 && <View style={styles.resultDivider} />}
                <SearchResultRow
                  name={result.name}
                  address={result.address}
                  category={result.category}
                  onPress={() => selectResult(result)}
                />
              </View>
            ))}
          </ScrollView>

          <View style={styles.dropPinFooter}>
            <ThemedText style={styles.dropPinPrompt}>
              Can&apos;t find what you&apos;re looking for?
            </ThemedText>
            <SaveToMapButton
              variant="dropPin"
              style={styles.dropPinButton}
              onPress={handleDropPin}
            />
          </View>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 10,
    paddingHorizontal: ScreenPadding,
    paddingVertical: Spacing.two,
  },
  // Figma puts light "Back" text straight on the photo, which disappears on a light
  // photo — a soft scrim keeps it legible on any image.
  backRowOverPhoto: {
    marginLeft: ScreenPadding - 10,
    marginTop: Spacing.one,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(44, 31, 20, 0.45)',
  },
  backOverlay: {
    position: 'absolute',
    left: 0,
  },
  backIcon: {
    width: 7,
    height: 15,
  },
  backLabel: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
  },
  title: {
    fontFamily: Typography.headings.fontFamily,
    fontSize: Typography.headings.fontSize,
  },
  subtitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize,
    fontStyle: 'italic',
  },
  resultCount: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    fontStyle: 'italic',
  },
  resultDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.light.backgroundElement,
  },
  dropPinFooter: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
  },
  dropPinPrompt: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize,
    textAlign: 'center',
  },
  dropPinButton: {
    alignSelf: 'center',
  },
  searchStep: {
    flex: 1,
    paddingHorizontal: ScreenPadding,
    gap: Spacing.two,
  },
  resultsContent: {
    paddingVertical: Spacing.two,
    gap: 4,
  },
  spinner: {
    marginTop: Spacing.four,
  },
  hint: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize,
    textAlign: 'center',
    marginTop: Spacing.four,
    paddingHorizontal: Spacing.three,
  },
  detailsScroll: {
    flexGrow: 1,
  },
  detailsContent: {
    flexGrow: 1,
    paddingHorizontal: ScreenPadding,
    gap: Spacing.two,
  },
  titleBlock: {
    gap: 2,
    marginTop: Spacing.three,
  },
  nameInput: {
    fontFamily: Typography.headings.fontFamily,
    fontSize: Typography.headings.fontSize,
    color: Colors.light.labelsPrimary,
    padding: 0,
  },
  addressInput: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize,
    color: Colors.light.textSecondary,
    padding: 0,
  },
  sectionLabel: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    marginTop: Spacing.two,
  },
  reflectionArea: {
    flex: 1,
    minHeight: 160,
  },
  errorText: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    color: Colors.light.restaurant,
  },
  saveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  cancelButton: {
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.backgroundElement,
  },
  cancelPressed: {
    opacity: 0.85,
  },
  cancelLabel: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    color: Colors.light.text,
  },
});
