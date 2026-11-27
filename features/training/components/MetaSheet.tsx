import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type } from '../../../constants/typography';

type Props = {
  title: string;
  // Sin `name` solo se editan las notas (notas de un ejercicio).
  name?: string;
  notes: string;
  onSave: (name: string, notes: string) => void;
};

// Contenido de hoja para nombre y notas. Se monta al abrir, así parte de los valores actuales.
export const MetaSheet = ({ title, name, notes, onSave }: Props) => {
  const [nameText, setNameText] = useState(name ?? '');
  const [notesText, setNotesText] = useState(notes);
  const [focused, setFocused] = useState<'name' | 'notes' | null>(null);
  const withName = name !== undefined;

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      {withName ? (
        <TextInput
          accessibilityLabel="Nombre"
          value={nameText}
          onChangeText={setNameText}
          onFocus={() => setFocused('name')}
          onBlur={() => setFocused(null)}
          placeholder="Entreno"
          placeholderTextColor={Colors.text4}
          maxLength={60}
          style={[styles.input, focused === 'name' ? styles.inputFocused : null]}
        />
      ) : null}
      <TextInput
        accessibilityLabel="Notas"
        value={notesText}
        onChangeText={setNotesText}
        onFocus={() => setFocused('notes')}
        onBlur={() => setFocused(null)}
        placeholder="Notas"
        placeholderTextColor={Colors.text4}
        multiline
        maxLength={500}
        autoFocus={!withName}
        style={[styles.input, styles.notes, focused === 'notes' ? styles.inputFocused : null]}
      />
      <Button title="Guardar" onPress={() => onSave(nameText, notesText)} />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md },
  title: { ...Type.headline, fontSize: 21, color: Colors.ink },
  input: {
    ...Type.body,
    color: Colors.ink,
    backgroundColor: Colors.fill,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.hairline,
    minHeight: 52,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  inputFocused: { borderColor: Colors.accent, backgroundColor: Colors.surface },
  notes: { minHeight: 100, textAlignVertical: 'top' },
});
