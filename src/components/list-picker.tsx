import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ListPill } from '@/components/list-pill';
import { ThemedText } from '@/components/themed-text';
import { Colors, Typography } from '@/constants/theme';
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
  const insets = useSafeAreaInsets();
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

      {/* Figma's sheet has no Cancel button — dismiss by tapping outside or Android Back. */}
      <Modal visible={creating} transparent animationType="slide" onRequestClose={closeSheet}>
        <Pressable
          style={styles.backdrop}
          onPress={closeSheet}
          accessibilityLabel="Close new list"
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheetWrap}
        >
          <View style={[styles.sheet, { marginBottom: insets.bottom + 24 }]}>
            <ThemedText style={styles.title}>Create new list</ThemedText>

            <View style={styles.fields}>
              <Field
                label="Name of list"
                value={name}
                onChangeText={setName}
                placeholder="e.g. “Manga bookstores”"
                autoFocus
                maxLength={40}
              />
              <Field
                label="Give the list a description"
                value={description}
                onChangeText={setDescription}
                placeholder="e.g. “Best stores to collect comics”"
                maxLength={120}
                onSubmitEditing={handleSave}
              />
            </View>

            {/* Figma "Save list": 75%-opacity fill until a name is entered. */}
            <Pressable
              onPress={handleSave}
              disabled={!canSave}
              style={[styles.saveButton, !canSave && styles.saveDisabled]}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSave }}
            >
              <ThemedText style={styles.saveLabel}>Save list</ThemedText>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

/** Figma "Custom list" component: a label above a rounded text field. */
function Field({
  label,
  ...inputProps
}: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.field}>
      <ThemedText style={styles.fieldLabel}>{label}</ThemedText>
      <TextInput
        {...inputProps}
        placeholderTextColor="rgba(18, 18, 18, 0.38)"
        style={styles.input}
        accessibilityLabel={label}
        returnKeyType={inputProps.onSubmitEditing ? 'done' : 'next'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  sheetWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  // Figma: a floating 381-wide card inset 11dp from each screen edge (not edge-to-edge),
  // 28 radius, content 328 wide (≈26.5 side padding).
  sheet: {
    marginHorizontal: 11,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    paddingHorizontal: 26.5,
    paddingTop: 25,
    paddingBottom: 20,
    alignItems: 'stretch',
  },
  title: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 20,
    lineHeight: 26,
    color: '#000000',
    textAlign: 'center',
  },
  fields: {
    marginTop: 22,
    gap: 22,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 14,
    lineHeight: 18,
    color: '#000000',
  },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(18, 18, 18, 0.08)',
    backgroundColor: '#FFFFFF',
    paddingLeft: 16,
    paddingRight: 8,
    fontFamily: Typography.body.fontFamily,
    fontSize: 14,
    letterSpacing: 0.15,
    color: '#000000',
  },
  saveButton: {
    alignSelf: 'center',
    marginTop: 22,
    width: 144,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.primary,
  },
  saveDisabled: {
    opacity: 0.75,
  },
  saveLabel: {
    fontFamily: Typography.labels.fontFamily,
    fontSize: Typography.labels.fontSize,
    color: '#FFFFFF',
  },
});
