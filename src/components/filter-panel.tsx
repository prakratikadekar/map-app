import { Image } from 'expo-image';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CategoryTag } from '@/components/category-tag';
import { StarRating } from '@/components/star-rating';
import { ThemedText } from '@/components/themed-text';
import { Colors, Typography } from '@/constants/theme';
import { usePlaces } from '@/hooks/use-places';
import {
  ALL_CATEGORIES,
  defaultFilters,
  isFiltering,
  placeLocation,
  type PlaceFilters,
  type VisitFilter,
} from '@/types/filters';
import type { Place, PlaceCategory } from '@/types/place';

// Matches Figma's "Filter Panel" component (Design System page, node 1:842): a
// drill-down menu of Location / Category / Rating / Your Lists / Visit Status rows,
// each showing its current selection in grey, with Reset + Apply filters underneath.
// Figma only designs the top-level menu — the sub-screens below reuse its row,
// divider and type styles so they read as part of the same panel.

type FilterPanelProps = {
  filters: PlaceFilters;
  /** Used to list the Location options (each distinct "city, state" among saved places). */
  places: Place[];
  onApply: (filters: PlaceFilters) => void;
  onClose: () => void;
};

type Section = 'menu' | 'location' | 'category' | 'rating' | 'lists' | 'visit';

// Figma values not (yet) in theme.ts — only used by this panel.
const VALUE_GREY = '#A59B8E';
const DIVIDER = Colors.light.backgroundElement;

const categoryPlural: Record<PlaceCategory, string> = {
  restaurant: 'Restaurants',
  cafe: 'Cafes',
  museum: 'Museums',
  park: 'Parks',
  market: 'Markets',
  bookstore: 'Bookstores',
};

const visitOptions: { value: VisitFilter; label: string }[] = [
  { value: 'all', label: 'Any' },
  { value: 'visited', label: 'Visited' },
  { value: 'notVisited', label: 'Not been' },
];

const ratingOptions = [0, 1, 2, 3, 4, 5];

const sectionTitles: Record<Exclude<Section, 'menu'>, string> = {
  location: 'Location',
  category: 'Category',
  rating: 'Rating',
  lists: 'Your Lists',
  visit: 'Visit Status',
};

export function FilterPanel({ filters, places, onApply, onClose }: FilterPanelProps) {
  // Edits stay local until "Apply filters" — closing the panel discards them.
  const [draft, setDraft] = useState(filters);
  const { lists } = usePlaces();
  const [section, setSection] = useState<Section>('menu');

  const locationOptions = useMemo(() => {
    const set = new Set<string>();
    for (const place of places) {
      const location = placeLocation(place);
      if (location) set.add(location);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [places]);

  // "All categories" is stored as the full list (see defaultFilters), but in the picker
  // nothing-checked reads more naturally as "no category filter".
  const checkedCategories =
    draft.categories.length === ALL_CATEGORIES.length ? [] : draft.categories;

  function toggleCategory(category: PlaceCategory) {
    const next = checkedCategories.includes(category)
      ? checkedCategories.filter((c) => c !== category)
      : [...checkedCategories, category];
    const categories =
      next.length === 0 || next.length === ALL_CATEGORIES.length ? ALL_CATEGORIES : next;
    setDraft({ ...draft, categories });
  }

  function toggleList(id: string) {
    const listIds = draft.listIds.includes(id)
      ? draft.listIds.filter((l) => l !== id)
      : [...draft.listIds, id];
    setDraft({ ...draft, listIds });
  }

  function toggleLocation(location: string) {
    const locations = draft.locations.includes(location)
      ? draft.locations.filter((l) => l !== location)
      : [...draft.locations, location];
    setDraft({ ...draft, locations });
  }

  const summaries = {
    location:
      draft.locations.length === 0
        ? undefined
        : draft.locations.length === 1
          ? draft.locations[0]
          : `${draft.locations.length} locations`,
    category:
      checkedCategories.length === 0
        ? undefined
        : checkedCategories.length <= 2
          ? checkedCategories.map((c) => categoryPlural[c]).join(', ')
          : `${checkedCategories.length} categories`,
    rating:
      draft.minRating === 0
        ? undefined
        : draft.minRating === 5
          ? '5 stars'
          : `${draft.minRating}+ stars`,
    lists:
      draft.listIds.length === 0
        ? undefined
        : draft.listIds.length === 1
          ? lists.find((l) => l.id === draft.listIds[0])?.name
          : `${draft.listIds.length} lists`,
    visit: visitOptions.find((o) => o.value === draft.visited && o.value !== 'all')?.label,
  };

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        {section !== 'menu' && (
          <Pressable
            onPress={() => setSection('menu')}
            hitSlop={8}
            style={styles.backButton}
            accessibilityLabel="Back to filters"
          >
            <Image
              source={require('@/assets/images/chevron-right.svg')}
              style={[styles.backIcon, { transform: [{ rotate: '180deg' }] }]}
              tintColor={Colors.light.text}
            />
          </Pressable>
        )}
        <ThemedText style={styles.title}>
          {section === 'menu' ? 'Filter' : sectionTitles[section]}
        </ThemedText>
        <Pressable
          onPress={onClose}
          hitSlop={8}
          style={styles.closeButton}
          accessibilityLabel="Close filters"
        >
          <Image source={require('@/assets/images/close-thin.svg')} style={styles.closeIcon} />
        </Pressable>
      </View>

      <View style={styles.rows}>
        {section === 'menu' && (
          <Rows>
            <MenuRow
              label="Location"
              value={summaries.location}
              onPress={() => setSection('location')}
            />
            <MenuRow
              label="Category"
              value={summaries.category}
              onPress={() => setSection('category')}
            />
            <MenuRow label="Rating" value={summaries.rating} onPress={() => setSection('rating')} />
            <MenuRow
              label="Your Lists"
              value={summaries.lists}
              onPress={() => setSection('lists')}
            />
            <MenuRow
              label="Visit Status"
              value={summaries.visit}
              onPress={() => setSection('visit')}
            />
          </Rows>
        )}

        {section === 'location' &&
          (locationOptions.length === 0 ? (
            <ThemedText style={styles.emptyText}>No saved places have an address yet.</ThemedText>
          ) : (
            <Rows>
              {locationOptions.map((location) => (
                <OptionRow
                  key={location}
                  selected={draft.locations.includes(location)}
                  onPress={() => toggleLocation(location)}
                >
                  <ThemedText style={styles.rowLabel} numberOfLines={1}>
                    {location}
                  </ThemedText>
                </OptionRow>
              ))}
            </Rows>
          ))}

        {section === 'category' && (
          <Rows>
            {ALL_CATEGORIES.map((category) => (
              <OptionRow
                key={category}
                selected={checkedCategories.includes(category)}
                onPress={() => toggleCategory(category)}
              >
                <CategoryTag category={category} selected={checkedCategories.includes(category)} />
              </OptionRow>
            ))}
          </Rows>
        )}

        {section === 'rating' && (
          <Rows>
            {ratingOptions.map((rating) => (
              <OptionRow
                key={rating}
                selected={draft.minRating === rating}
                onPress={() => setDraft({ ...draft, minRating: rating })}
              >
                {rating === 0 ? (
                  <ThemedText style={styles.rowLabel}>Any</ThemedText>
                ) : (
                  <View style={styles.ratingLabel}>
                    <StarRating rating={rating} size={16} />
                    {rating < 5 && <ThemedText style={styles.valueText}>& up</ThemedText>}
                  </View>
                )}
              </OptionRow>
            ))}
          </Rows>
        )}

        {section === 'lists' &&
          (lists.length === 0 ? (
            <ThemedText style={styles.emptyText}>
              No lists yet — add one when saving a place, or from a place&apos;s card.
            </ThemedText>
          ) : (
            <Rows>
              {lists.map((list) => (
                <OptionRow
                  key={list.id}
                  selected={draft.listIds.includes(list.id)}
                  onPress={() => toggleList(list.id)}
                >
                  <ThemedText style={styles.rowLabel} numberOfLines={1}>
                    {list.name}
                  </ThemedText>
                </OptionRow>
              ))}
            </Rows>
          ))}

        {section === 'visit' && (
          <Rows>
            {visitOptions.map((option) => (
              <OptionRow
                key={option.value}
                selected={draft.visited === option.value}
                onPress={() => setDraft({ ...draft, visited: option.value })}
              >
                <ThemedText style={styles.rowLabel}>{option.label}</ThemedText>
              </OptionRow>
            ))}
          </Rows>
        )}
      </View>

      <View style={styles.buttonRow}>
        <Pressable
          // Reset clears the *applied* filters immediately (not just the draft), so the
          // list/map and the filter button's active tint go back to unfiltered without
          // also needing "Apply filters". The panel stays open showing the cleared state.
          onPress={() => {
            setDraft(defaultFilters);
            onApply(defaultFilters);
          }}
          style={[styles.button, { backgroundColor: Colors.light.background }]}
        >
          <ThemedText style={styles.resetLabel}>Reset</ThemedText>
        </Pressable>
        <Pressable
          onPress={() => {
            onApply(draft);
            onClose();
          }}
          // Figma's "Apply filters" has a muted (75% opacity) variant while nothing is
          // selected and a solid one once a filter is set.
          style={[
            styles.button,
            { backgroundColor: Colors.light.primary, opacity: isFiltering(draft) ? 1 : 0.75 },
          ]}
        >
          <ThemedText style={styles.applyLabel}>Apply filters</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

/** Lays out children with Figma's thin divider between each row. */
function Rows({ children }: { children: ReactNode }) {
  const items = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <>
      {items.map((child, index) => (
        <Fragment key={index}>
          {index > 0 && <View style={styles.divider} />}
          {child}
        </Fragment>
      ))}
    </>
  );
}

function MenuRow({
  label,
  value,
  onPress,
  disabled = false,
}: {
  label: string;
  value?: string;
  onPress?: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.row, disabled && styles.rowDisabled]}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
    >
      <ThemedText style={styles.rowLabel}>{label}</ThemedText>
      <View style={styles.rowTrailing}>
        {value && (
          <ThemedText style={styles.valueText} numberOfLines={1}>
            {value}
          </ThemedText>
        )}
        {!disabled && (
          <Image source={require('@/assets/images/chevron-right.svg')} style={styles.chevron} />
        )}
      </View>
    </Pressable>
  );
}

function OptionRow({
  selected,
  onPress,
  children,
}: {
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.row}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
    >
      <View style={styles.optionContent}>{children}</View>
      <View style={[styles.check, selected && styles.checkSelected]}>
        {selected && <View style={styles.checkDot} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    paddingTop: 20,
    paddingBottom: 19,
    paddingHorizontal: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  header: {
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 20,
    lineHeight: 26,
    color: '#000000',
  },
  backButton: {
    position: 'absolute',
    left: -6,
  },
  backIcon: {
    width: 26,
    height: 26,
  },
  closeButton: {
    position: 'absolute',
    // Figma places the 27px close icon ~22px from the panel's right edge, slightly
    // outside the 30px content inset the rows use.
    right: -8,
  },
  closeIcon: {
    width: 27.08,
    height: 27.08,
  },
  rows: {
    marginTop: 18,
  },
  row: {
    minHeight: 22.45,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 9,
  },
  rowDisabled: {
    opacity: 0.45,
  },
  rowLabel: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize,
    lineHeight: 22,
    color: '#000000',
    flexShrink: 1,
  },
  rowTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 2,
  },
  valueText: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    color: VALUE_GREY,
    flexShrink: 1,
    maxWidth: 160,
  },
  chevron: {
    width: 17.82,
    height: 17.82,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: DIVIDER,
  },
  optionContent: {
    flexShrink: 1,
  },
  ratingLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  check: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: VALUE_GREY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSelected: {
    borderColor: Colors.light.primary,
  },
  checkDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.light.primary,
  },
  emptyText: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    color: VALUE_GREY,
    paddingVertical: 16,
    textAlign: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 13,
    justifyContent: 'center',
    marginTop: 20,
  },
  button: {
    width: 124,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetLabel: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    color: Colors.light.text,
  },
  applyLabel: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    color: Colors.light.background,
  },
});
