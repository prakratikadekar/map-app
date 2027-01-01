import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { CategoryTag } from '@/components/category-tag';
import { EditDeleteButtons } from '@/components/edit-delete-buttons';
import { ListPicker } from '@/components/list-picker';
import { ReflectionEntry } from '@/components/reflection-entry';
import { StarRating } from '@/components/star-rating';
import { ThemedText } from '@/components/themed-text';
import { VisitToggle } from '@/components/visit-toggle';
import { Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Place } from '@/types/place';

type PlaceInfoCardProps = {
  place: Place;
  onClose: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onChangeRating: (rating: number) => void;
  onChangeVisited: (visited: boolean) => void;
  onChangeReflection: (reflection: string) => void;
  onChangeLists: (listIds: string[]) => void;
};

export function PlaceInfoCard({
  place,
  onClose,
  onEdit,
  onDelete,
  onChangeRating,
  onChangeVisited,
  onChangeReflection,
  onChangeLists,
}: PlaceInfoCardProps) {
  const theme = useTheme();

  // Figma's spec always has a photo, with the close button floating over it (see the
  // design-system "Tap icon info card"). Photos aren't wired up yet (no image-picker —
  // see TODO.md), so without one the button needs its own slot in the header row
  // instead of absolute-positioning over nothing, where it collided with CategoryTag.
  const closeButton = (
    <Pressable
      onPress={onClose}
      hitSlop={8}
      style={place.photoUri ? styles.closeButtonOverPhoto : undefined}
    >
      <Image
        source={require('@/assets/images/close.svg')}
        style={place.photoUri ? styles.closeIconOverPhoto : styles.closeIcon}
        tintColor={place.photoUri ? '#FFFFFF' : theme.text}
      />
    </Pressable>
  );

  return (
    <View style={[styles.card, { backgroundColor: theme.segmentedControlSelectedFill }]}>
      {place.photoUri && (
        <>
          <Image source={{ uri: place.photoUri }} style={styles.photo} />
          {closeButton}
        </>
      )}

      <View style={styles.content}>
        <View style={styles.headerRow}>
          <View style={styles.titleBlock}>
            <ThemedText style={styles.name}>{place.name}</ThemedText>
            {place.address && <ThemedText style={styles.address}>{place.address}</ThemedText>}
          </View>
          <View style={styles.headerRight}>
            <CategoryTag category={place.category} selected />
            {!place.photoUri && closeButton}
          </View>
        </View>

        <StarRating rating={place.rating ?? 0} onChange={onChangeRating} />

        <VisitToggle visited={place.visited} onChange={onChangeVisited} />

        <ReflectionEntry value={place.reflection ?? ''} onChangeText={onChangeReflection} />

        {/* Figma's "On lists" section — tap a list to add/remove this place, or make a new one.
            Grouped so the label sits close to its pills, with more room before the buttons. */}
        <View style={styles.listsSection}>
          <ThemedText style={styles.onListsLabel}>On lists:</ThemedText>
          <ListPicker selectedIds={place.listIds ?? []} onChange={onChangeLists} />
        </View>

        <View style={styles.actions}>
          <EditDeleteButtons onEdit={onEdit} onDelete={onDelete} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  photo: {
    width: '100%',
    height: 160,
  },
  // Figma floats a plain white ✕ over the photo, which vanishes on light photos — a
  // dark circular scrim (same tone as add-place's Back pill) keeps it visible on any image.
  closeButtonOverPhoto: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(44, 31, 20, 0.45)',
  },
  closeIconOverPhoto: {
    width: 14,
    height: 14,
  },
  closeIcon: {
    width: 16,
    height: 16,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  name: {
    fontFamily: Typography.headings.fontFamily,
    fontSize: Typography.headings.fontSize,
  },
  listsSection: {
    marginTop: 4,
    gap: 6,
  },
  onListsLabel: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
  },
  actions: {
    marginTop: 10,
  },
  address: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
  },
});
