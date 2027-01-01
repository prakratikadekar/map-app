import AsyncStorage from '@react-native-async-storage/async-storage';

import type { CustomTag, Place, PlaceList } from '@/types/place';

const STORAGE_KEY = 'places';

export async function loadPlaces(): Promise<Place[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw ? (JSON.parse(raw) as Place[]) : [];
}

export async function savePlaces(places: Place[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(places));
}

// Lists live under their own key; membership is stored on each place (Place.listIds), so
// existing saved places need no migration — they simply aren't on any list yet.
const LISTS_KEY = 'lists';

export async function loadLists(): Promise<PlaceList[]> {
  const raw = await AsyncStorage.getItem(LISTS_KEY);
  return raw ? (JSON.parse(raw) as PlaceList[]) : [];
}

export async function saveLists(lists: PlaceList[]): Promise<void> {
  await AsyncStorage.setItem(LISTS_KEY, JSON.stringify(lists));
}

// Custom tags (user-made categories) also live under their own key; a place points at one
// through Place.category, so, like lists, nothing existing needs migrating.
const TAGS_KEY = 'tags';

export async function loadTags(): Promise<CustomTag[]> {
  const raw = await AsyncStorage.getItem(TAGS_KEY);
  return raw ? (JSON.parse(raw) as CustomTag[]) : [];
}

export async function saveTags(tags: CustomTag[]): Promise<void> {
  await AsyncStorage.setItem(TAGS_KEY, JSON.stringify(tags));
}
