import React, { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { Sheet } from '../../../components/ui/Sheet';
import { TextField } from '../../../components/ui/TextField';
import { Colors } from '../../../constants/colors';
import { Spacing } from '../../../constants/spacing';
import { Type } from '../../../constants/typography';
import { selection } from '../../../lib/haptics';
import { PROJECT_ACCENTS } from '../projectStats';

export type ProjectFormValues = {
  title: string;
  summary: string | null;
  accent: string;
};

type Props = {
  visible: boolean;
  mode: 'create' | 'edit';
  initial?: { title: string; summary: string | null; accent: string };
  onClose: () => void;
  onSubmit: (values: ProjectFormValues) => Promise<boolean>;
};

export const ProjectFormSheet = memo(({ visible, mode, initial, onClose, onSubmit }: Props) => {
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [accent, setAccent] = useState<string>(PROJECT_ACCENTS[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitle(initial?.title ?? '');
    setSummary(initial?.summary ?? '');
    setAccent(initial?.accent || PROJECT_ACCENTS[0]);
  }, [initial?.accent, initial?.summary, initial?.title, visible]);

  const submit = async () => {
    const trimmed = title.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      const ok = await onSubmit({ title: trimmed, summary: summary.trim() || null, accent });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  const isCreate = mode === 'create';

  return (
    <Sheet visible={visible} onClose={onClose} label={isCreate ? 'Nuevo proyecto' : 'Editar proyecto'}>
      <View style={styles.wrap}>
        <Text style={styles.title}>{isCreate ? 'Nuevo proyecto' : 'Editar proyecto'}</Text>
        <TextField
          label="Nombre"
          value={title}
          onChangeText={setTitle}
          placeholder={isCreate ? 'Ej. Beacon App, Inversiones, TFG…' : 'Nombre del proyecto'}
        />
        <TextField label="Objetivo o resumen" value={summary} onChangeText={setSummary} placeholder="Opcional" multiline numberOfLines={2} />
        <View style={styles.accentBlock}>
          {isCreate ? <Text style={styles.accentLabel}>DISTINTIVO</Text> : null}
          <View style={styles.accentRow}>
            {PROJECT_ACCENTS.map((swatch) => {
              const on = accent === swatch;
              return (
                <Pressable
                  key={swatch}
                  onPress={() => {
                    selection();
                    setAccent(swatch);
                  }}
                  style={[styles.swatch, { backgroundColor: swatch }, on ? styles.swatchOn : null]}
                />
              );
            })}
          </View>
        </View>
        <Button
          title={isCreate ? 'Crear proyecto' : 'Guardar cambios'}
          onPress={() => void submit()}
          loading={saving}
          disabled={!title.trim() || saving}
        />
      </View>
    </Sheet>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md },
  title: { ...Type.headline, fontSize: 20, color: Colors.ink },
  accentBlock: { gap: 8 },
  accentLabel: { ...Type.label, color: Colors.text3 },
  accentRow: { flexDirection: 'row', gap: 10 },
  swatch: { width: 34, height: 34, borderRadius: 17 },
  swatchOn: { borderWidth: 3, borderColor: Colors.surface, transform: [{ scale: 1.08 }] },
});
