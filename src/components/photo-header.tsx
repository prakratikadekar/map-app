import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, Typography } from '@/constants/theme';

type PhotoHeaderProps = {
  uri?: string;
  /** Full height, including whatever sits under the status bar. */
  height: number;
  onPick: () => void;
  onRemove: () => void;
};

// Figma's "Default/Filled + Photo: Rating and reflecting place" frames show the photo as
// a full-bleed header across the top of the details screen (with the Back link floating
// over it), but never design how a photo gets *added*. The empty state here — a Base-
// colored block with an "+ Add a photo" prompt in the same slot — and the Change/Remove
// chips are this app's own fill-in for that gap, kept in the design's tokens.
export function PhotoHeader({ uri, height, onPick, onRemove }: PhotoHeaderProps) {
  if (!uri) {
    return (
      <Pressable
        onPress={onPick}
        style={({ pressed }) => [styles.empty, { height }, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Add a photo">
        <View style={styles.emptyContent}>
          <ThemedText style={styles.addLabel}>+ Add a photo</ThemedText>
          <ThemedText style={styles.optionalLabel}>optional</ThemedText>
        </View>
      </Pressable>
    );
  }

  return (
    <View style={{ height }}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={styles.chipRow}>
        <Pressable onPress={onPick} style={styles.chip} accessibilityLabel="Change photo">
          <ThemedText style={styles.chipLabel}>Change</ThemedText>
        </Pressable>
        <Pressable onPress={onRemove} style={styles.chip} accessibilityLabel="Remove photo">
          <ThemedText style={styles.chipLabel}>Remove</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    backgroundColor: Colors.light.backgroundElement,
    justifyContent: 'flex-end',
  },
  pressed: {
    opacity: 0.85,
  },
  emptyContent: {
    alignItems: 'center',
    gap: 4,
    paddingBottom: 36,
  },
  addLabel: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: 14,
    color: Colors.light.text,
  },
  optionalLabel: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    color: Colors.light.textSecondary,
  },
  chipRow: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    // Same dark scrim as add-place's Back link, so the chips read on light or dark photos.
    backgroundColor: 'rgba(44, 31, 20, 0.55)',
  },
  chipLabel: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    color: Colors.light.background,
  },
});
