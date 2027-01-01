import { Image, type ImageProps } from 'expo-image';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { TAG_COLORS } from '@/constants/tag-colors';
import { Colors, Typography } from '@/constants/theme';
import { usePlaces } from '@/hooks/use-places';
import { ALL_CATEGORIES } from '@/types/filters';
import type { CategoryId, CustomTag, PlaceCategory } from '@/types/place';

const categoryConfig: Record<PlaceCategory, CategoryInfo> = {
  restaurant: {
    label: 'Restaurant',
    color: Colors.light.restaurant,
    icon: require('@/assets/images/categoryIcons/restaurant.svg'),
  },
  cafe: {
    label: 'Cafe',
    color: Colors.light.cafe,
    icon: require('@/assets/images/categoryIcons/cafe.svg'),
  },
  museum: {
    label: 'Museum',
    color: Colors.light.museum,
    icon: require('@/assets/images/categoryIcons/museum.svg'),
  },
  park: {
    label: 'Park',
    color: Colors.light.park,
    icon: require('@/assets/images/categoryIcons/park.svg'),
  },
  // Icons below are Phosphor "light" stand-ins (shopping-cart-simple, book-open) — the
  // Figma MCP export was rate-limited. Swap in Figma's exported SVGs at the same paths
  // whenever available; nothing else needs to change.
  market: {
    label: 'Market',
    color: Colors.light.market,
    icon: require('@/assets/images/categoryIcons/market.svg'),
  },
  bookstore: {
    label: 'Bookstore',
    color: Colors.light.bookstore,
    icon: require('@/assets/images/categoryIcons/bookstore.svg'),
  },
};

/** Every custom tag shares one generic icon (same Phosphor "light" style as above). */
const CUSTOM_TAG_ICON = require('@/assets/images/categoryIcons/tag.svg');

export type CategoryInfo = { label: string; color: string; icon: ImageProps['source'] };

export function isCustomTag(category: CategoryId): category is CustomTag['id'] {
  return category.startsWith('tag:');
}

/**
 * Label, color and icon for a built-in category or a custom tag. A tag that no longer
 * exists (there's no delete yet, but just in case) falls back to a neutral "Tag".
 */
export function categoryInfo(category: CategoryId, tags: CustomTag[]): CategoryInfo {
  if (!isCustomTag(category)) return categoryConfig[category];
  const tag = tags.find((t) => t.id === category);
  return {
    label: tag?.name ?? 'Tag',
    color: tag ? TAG_COLORS[tag.color].hex : TAG_COLORS.slate.hex,
    icon: CUSTOM_TAG_ICON,
  };
}

/** Built-in categories first (in Figma's order), then the user's own tags, oldest first. */
export function useCategoryOptions(): CategoryId[] {
  const { tags } = usePlaces();
  return useMemo(() => [...ALL_CATEGORIES, ...tags.map((tag) => tag.id)], [tags]);
}

type CategoryTagProps = {
  category: CategoryId;
  selected?: boolean;
};

export function CategoryTag({ category, selected = false }: CategoryTagProps) {
  const { tags } = usePlaces();
  const config = categoryInfo(category, tags);
  const tint = selected ? config.color : Colors.light.text;

  return (
    <View style={[styles.pill, { borderColor: tint }]}>
      <Image source={config.icon} style={styles.icon} tintColor={tint} />
      <ThemedText style={[styles.label, { color: tint }]}>{config.label}</ThemedText>
    </View>
  );
}

// Figma's "miniLabel" token is 8px — accurate to the design-system spec sheet, but
// too small to read on a real device (the same issue already fixed once for
// VisitToggle's label, see theme.ts/TODO.md). Tags render at a bumped-up 12px instead,
// with the pill's other dimensions scaled up to match.
const LABEL_SIZE = 12;
const LINE_HEIGHT = 16;

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 0.5,
    backgroundColor: '#FFFFFF',
  },
  icon: {
    width: 14,
    height: 14,
  },
  label: {
    fontFamily: Typography.miniLabel.fontFamily,
    fontSize: LABEL_SIZE,
    // A line height equal to the font size clipped descenders on Android ("g" in
    // "Manga", "tag"); the 24-high pill still centers the taller line.
    lineHeight: LINE_HEIGHT,
  },
});
