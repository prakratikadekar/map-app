import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CategoryTag } from '@/components/category-tag';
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
import { searchPlaces, type PlaceSearchResult } from '@/lib/place-search';
import { ALL_CATEGORIES } from '@/types/filters';
import type { PlaceCategory } from '@/types/place';

type Step = 'search' | 'details';

export default function AddPlaceScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { addPlace } = usePlaces();

  const [step, setStep] = useState<Step>('search');

  // Search step
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Details step — seeded from whichever result was tapped
  const [selected, setSelected] = useState<PlaceSearchResult | null>(null);
  const [category, setCategory] = useState<PlaceCategory>('restaurant');
  const [rating, setRating] = useState(0);
  const [visited, setVisited] = useState(false);
  const [reflection, setReflection] = useState('');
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

  function selectResult(result: PlaceSearchResult) {
    setSelected(result);
    setCategory(result.category);
    setRating(0);
    setVisited(false);
    setReflection('');
    setSaveError(null);
    setStep('details');
  }

  async function handleSave() {
    if (!selected || isSaving) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const newPlace = await addPlace({
        name: selected.name,
        address: selected.address,
        category,
        latitude: selected.latitude,
        longitude: selected.longitude,
        rating: rating > 0 ? rating : undefined,
        reflection: reflection.trim() || undefined,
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

  // Figma has a single "← Back" link on every step of this flow, not a separate
  // back-link + page title + close-X header: on the search step it's the only way
  // out (closes the whole modal), and on the details step it returns to search.
  // Android's hardware/gesture back already pops this modal route on its own, so
  // dropping the close button here doesn't remove any way to dismiss the flow.
  function handleBack() {
    if (step === 'details') {
      setStep('search');
    } else {
      router.back();
    }
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <Pressable onPress={handleBack} hitSlop={8} style={styles.backRow}>
          <Image
            source={require('@/assets/images/back.svg')}
            style={styles.backIcon}
            tintColor={theme.text}
          />
          <ThemedText style={styles.backLabel}>Back</ThemedText>
        </Pressable>

        {step === 'search' && (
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
              contentContainerStyle={styles.resultsContent}>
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
                  Search for a place to add it to your
                  map.
                </ThemedText>
              )}
              {!isSearching &&
                !searchError &&
                query.trim().length >= 2 &&
                results.length === 0 && (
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
              {/* Manually dropping a pin (without a search result) isn't built yet —
                  there's no source for its coordinates (current map center? device
                  location?) and no data model gap, just an unwired flow. Visually
                  present per Figma; intentionally a no-op until that's designed. */}
              <SaveToMapButton variant="dropPin" style={styles.dropPinButton} />
            </View>
          </View>
        )}

        {step === 'details' && selected && (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.detailsContent}>
            <View style={styles.titleBlock}>
              <ThemedText style={styles.placeName}>{selected.name}</ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.placeAddress}>
                {selected.address}
              </ThemedText>
            </View>

            <ThemedText style={styles.sectionLabel}>Category</ThemedText>
            <View style={styles.categoryRow}>
              {ALL_CATEGORIES.map((option) => (
                <Pressable key={option} onPress={() => setCategory(option)}>
                  <CategoryTag category={option} selected={category === option} />
                </Pressable>
              ))}
            </View>

            <ThemedText style={styles.sectionLabel}>Your rating</ThemedText>
            <StarRating rating={rating} onChange={setRating} />

            <VisitToggle visited={visited} onChange={setVisited} />

            <ThemedText style={styles.sectionLabel}>Your thoughts</ThemedText>
            <View style={styles.reflectionArea}>
              <ReflectionEntry value={reflection} onChangeText={setReflection} fill />
            </View>

            {saveError && <ThemedText style={styles.errorText}>{saveError}</ThemedText>}

            <View style={styles.saveRow}>
              <Pressable
                onPress={() => router.back()}
                style={({ pressed }) => [styles.cancelButton, pressed && styles.cancelPressed]}>
                <ThemedText style={styles.cancelLabel}>Cancel</ThemedText>
              </Pressable>
              <SaveToMapButton onPress={handleSave} />
              {isSaving && <ActivityIndicator color={Colors.light.primary} />}
            </View>
          </ScrollView>
        )}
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
  detailsContent: {
    flexGrow: 1,
    paddingHorizontal: ScreenPadding,
    paddingBottom: Spacing.five,
    gap: Spacing.two,
  },
  titleBlock: {
    gap: 2,
    marginTop: Spacing.three,
    marginBottom: Spacing.two,
  },
  placeName: {
    fontFamily: Typography.headings.fontFamily,
    fontSize: Typography.headings.fontSize,
  },
  placeAddress: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize,
  },
  sectionLabel: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    marginTop: Spacing.two,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reflectionArea: {
    flex: 1,
    minHeight: 120,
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
