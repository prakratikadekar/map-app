import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CategoryTag, useCategoryOptions } from '@/components/category-tag';
import { CreateSheet, SheetField, SheetLabel } from '@/components/create-sheet';
import { ListPill } from '@/components/list-pill';
import { TAG_COLOR_KEYS, TAG_COLORS, type TagColor } from '@/constants/tag-colors';
import { usePlaces } from '@/hooks/use-places';
import type { CategoryId } from '@/types/place';

type CategoryPickerProps = {
  value: CategoryId;
  onChange: (category: CategoryId) => void;
};

/**
 * The category row on Add/Edit a place: one tag per built-in category and per custom tag,
 * plus a dashed "+ Create new tag" pill. That opens the same sheet as "Create new list"
 * (see CreateSheet), asking for a name and a color; the new tag is selected straight away.
 * Custom tags all share one generic tag icon — only the name and color are the user's.
 */
export function CategoryPicker({ value, onChange }: CategoryPickerProps) {
  const options = useCategoryOptions();
  const { tags, addTag } = usePlaces();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState<TagColor>(TAG_COLOR_KEYS[0]);
  const canSave = name.trim().length > 0;

  function openSheet() {
    // Start on the first color no tag uses yet, so new tags differ by default.
    const used = new Set(tags.map((tag) => tag.color));
    setColor(TAG_COLOR_KEYS.find((key) => !used.has(key)) ?? TAG_COLOR_KEYS[0]);
    setCreating(true);
  }

  function closeSheet() {
    setCreating(false);
    setName('');
  }

  async function handleSave() {
    if (!canSave) return;
    const tag = await addTag(name, color);
    onChange(tag.id);
    closeSheet();
  }

  return (
    <>
      <View style={styles.row}>
        {options.map((option) => (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            hitSlop={4}
            accessibilityRole="radio"
            accessibilityState={{ selected: value === option }}
          >
            <CategoryTag category={option} selected={value === option} />
          </Pressable>
        ))}
        <Pressable onPress={openSheet} hitSlop={4} accessibilityRole="button">
          <ListPill label="Create new tag" createNew />
        </Pressable>
      </View>

      <CreateSheet
        visible={creating}
        title="Create new tag"
        saveLabel="Save tag"
        canSave={canSave}
        onSave={handleSave}
        onClose={closeSheet}
      >
        <SheetField
          label="Name of tag"
          value={name}
          onChangeText={setName}
          placeholder="e.g. “Vintage shops”"
          autoFocus
          maxLength={24}
          onSubmitEditing={handleSave}
        />
        <View style={styles.colorField}>
          <SheetLabel>Choose a color</SheetLabel>
          <View style={styles.swatches} accessibilityRole="radiogroup">
            {TAG_COLOR_KEYS.map((key) => {
              const selected = key === color;
              return (
                <Pressable
                  key={key}
                  onPress={() => setColor(key)}
                  hitSlop={4}
                  accessibilityRole="radio"
                  accessibilityLabel={TAG_COLORS[key].label}
                  accessibilityState={{ selected }}
                  // The selected swatch gets a ring — a shape change, not only a color one.
                  style={[styles.swatchRing, selected && { borderColor: TAG_COLORS[key].hex }]}
                >
                  <View style={[styles.swatch, { backgroundColor: TAG_COLORS[key].hex }]} />
                </Pressable>
              );
            })}
          </View>
        </View>
      </CreateSheet>
    </>
  );
}

const SWATCH = 30;
const RING_GAP = 3;
const RING_WIDTH = 2;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  colorField: {
    gap: 10,
  },
  swatches: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  swatchRing: {
    width: SWATCH + 2 * (RING_GAP + RING_WIDTH),
    height: SWATCH + 2 * (RING_GAP + RING_WIDTH),
    borderRadius: SWATCH,
    borderWidth: RING_WIDTH,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
  },
});
