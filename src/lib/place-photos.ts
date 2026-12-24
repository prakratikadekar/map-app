import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

// The picker hands back a URI in the app's *cache* directory, which the OS may clear
// at any time — so a chosen photo is copied into the document directory before its URI
// is saved on a Place. Otherwise saved places would quietly lose their photos later.
const photosDir = new Directory(Paths.document, 'place-photos');

/** Opens the system photo picker. Resolves to the picked image's (temporary) URI, or null if cancelled. */
export async function pickPlacePhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    // Matches the full-bleed photo header in Figma's "+ Photo" frames (402 × 201).
    aspect: [2, 1],
    quality: 0.8,
  });
  if (result.canceled || result.assets.length === 0) return null;
  return result.assets[0].uri;
}

/** Copies a picked photo into permanent app storage and returns the new URI. */
export async function persistPlacePhoto(tempUri: string): Promise<string> {
  if (tempUri.startsWith(photosDir.uri)) return tempUri; // already persisted
  photosDir.create({ idempotent: true });
  const source = new File(tempUri);
  const extension = source.extension || '.jpg';
  const destination = new File(
    photosDir,
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${extension}`,
  );
  await source.copy(destination);
  return destination.uri;
}

/** Best-effort cleanup of a photo this app stored; ignores anything it doesn't own. */
export function deletePlacePhoto(uri: string | undefined) {
  if (!uri || !uri.startsWith(photosDir.uri)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // A missing photo file isn't worth surfacing to the user.
  }
}
