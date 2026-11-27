import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TriangleAlert } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/spacing';
import { Type } from '../../constants/typography';
import { Button } from './Button';
import { Sheet } from './Sheet';

type Props = {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
};

export const ConfirmSheet = ({ visible, title, body, confirmLabel, onConfirm, onClose }: Props) => (
  <Sheet visible={visible} onClose={onClose} label={title}>
    <View style={styles.head}>
      <View style={styles.medallion}>
        <TriangleAlert color={Colors.danger} size={20} strokeWidth={2.3} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{body}</Text>
      </View>
    </View>
    <View style={styles.actions}>
      <Button title={confirmLabel} variant="dangerFill" onPress={onConfirm} />
      <Button title="Cancelar" variant="ghost" onPress={onClose} />
    </View>
  </Sheet>
);

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, marginBottom: Spacing.lg },
  medallion: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(184, 42, 32, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, gap: 4 },
  title: { ...Type.headline, fontSize: 20, lineHeight: 26, color: Colors.ink },
  body: { ...Type.body, fontSize: 15, lineHeight: 21, color: Colors.text2 },
  actions: { gap: Spacing.xs },
});
