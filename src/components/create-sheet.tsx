import type { PropsWithChildren } from 'react';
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

import { ThemedText } from '@/components/themed-text';
import { Colors, Typography } from '@/constants/theme';

type CreateSheetProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  saveLabel: string;
  canSave: boolean;
  onSave: () => void;
  onClose: () => void;
}>;

/**
 * Figma's "Create custom list bottom sheet" (node 21:4898): a floating card that slides up
 * over a dimmed backdrop, with a centered title, form fields and one centered save button.
 * Shared by "Create new list" (ListPicker) and "Create new tag" (CategoryPicker) so both
 * open and look the same. Figma's sheet has no Cancel button — dismiss by tapping outside
 * or with Android Back.
 */
export function CreateSheet({
  visible,
  title,
  saveLabel,
  canSave,
  onSave,
  onClose,
  children,
}: CreateSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={`Close ${title}`} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.sheetWrap}
      >
        <View style={[styles.sheet, { marginBottom: insets.bottom + 24 }]}>
          <ThemedText style={styles.title}>{title}</ThemedText>

          <View style={styles.fields}>{children}</View>

          {/* Figma "Save list": 75%-opacity fill until the form is valid. */}
          <Pressable
            onPress={onSave}
            disabled={!canSave}
            style={[styles.saveButton, !canSave && styles.saveDisabled]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave }}
          >
            <ThemedText style={styles.saveLabel}>{saveLabel}</ThemedText>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Figma "Custom list" component: a label above a rounded text field. */
export function SheetField({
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

/** A label for a non-text field in the sheet, styled like SheetField's label. */
export function SheetLabel({ children }: PropsWithChildren) {
  return <ThemedText style={styles.fieldLabel}>{children}</ThemedText>;
}

const styles = StyleSheet.create({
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
