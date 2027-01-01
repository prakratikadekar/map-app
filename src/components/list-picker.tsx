import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CreateSheet, SheetField } from '@/components/create-sheet';
import { ListPill } from '@/components/list-pill';
import { usePlaces } from '@/hooks/use-places';

type ListPickerProps = {
  /** Ids of the lists this place is on. */
  selectedIds: string[];
  onChange: (listIds: string[]) => void;
};

/**
 * Figma's "Add to list (optional)" row: a pill per custom list (tap to add/remove the
 * place) plus a dashed "+ Create new list" pill. Creating a list happens right here, in
 * Figma's "Create custom list bottom sheet" (node 21:4898: name + description fields and a
 * "Save list" button), and the new list is selected straight away — so lists get made at
 * the moment a place is being sorted. Used on the add-place screen and in PlaceInfoCard.
 */
export function ListPicker({ selectedIds, onChange }: ListPickerProps) {
  const { lists, addList } = usePlaces();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const canSave = name.trim().length > 0;

  function toggle(id: string) {
    onChange(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
  }

  function closeSheet() {
    setCreating(false);
    setName('');
    setDescription('');
  }

  async function handleSave() {
    if (!canSave) return;
    const list = await addList(name, description);
    if (!selectedIds.includes(list.id)) onChange([...selectedIds, list.id]);
    closeSheet();
  }

  return (
    <>
      <View style={styles.row}>
        {lists.map((list) => (
          <Pressable
            key={list.id}
            onPress={() => toggle(list.id)}
            hitSlop={4}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selectedIds.includes(list.id) }}
            accessibilityHint={list.description}
          >
            <ListPill label={list.name} selected={selectedIds.includes(list.id)} />
          </Pressable>
        ))}
        <Pressable onPress={() => setCreating(true)} hitSlop={4} accessibilityRole="button">
          <ListPill label="Create new list" createNew />
        </Pressable>
      </View>

      <CreateSheet
        visible={creating}
        title="Create new list"
        saveLabel="Save list"
        canSave={canSave}
        onSave={handleSave}
        onClose={closeSheet}
      >
        <SheetField
          label="Name of list"
          value={name}
          onChangeText={setName}
          placeholder="e.g. “Manga bookstores”"
          autoFocus
          maxLength={40}
        />
        <SheetField
          label="Give the list a description"
          value={description}
          onChangeText={setDescription}
          placeholder="e.g. “Best stores to collect comics”"
          maxLength={120}
          onSubmitEditing={handleSave}
        />
      </CreateSheet>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
