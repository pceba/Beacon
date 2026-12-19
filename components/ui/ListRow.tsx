import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { PressableScale } from '../PressableScale';

type Props = {
  title: string;
  value?: string;
  icon?: React.ComponentType<{ size: number; color: string }>;
  iconColor?: string;
  iconSoft?: string;
  chevron?: boolean;
  onPress?: () => void;
  last?: boolean;
  valueColor?: string;
};

export const ListRow = memo(({ title, value, icon: Icon, iconColor = Colors.accent, iconSoft = Colors.accentSoft, chevron, onPress, last, valueColor }: Props) => {
  const body = (
    <>
      {Icon ? (
        <View style={[styles.icon, { backgroundColor: iconSoft }]}>
          <Icon size={17} color={iconColor} />
        </View>
      ) : null}
      <Text numberOfLines={1} style={styles.title}>
        {title}
      </Text>
      {value ? (
        <Text numberOfLines={1} style={[styles.value, valueColor ? { color: valueColor } : null]}>
          {value}
        </Text>
      ) : null}
      {chevron ? <ChevronRight color={Colors.text4} size={17} /> : null}
    </>
  );

  if (!onPress) return <View style={[styles.row, last ? styles.last : null]}>{body}</View>;

  return (
    <PressableScale accessibilityLabel={value ? `${title}, ${value}` : title} onPress={onPress} style={[styles.row, last ? styles.last : null]}>
      {body}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  last: { borderBottomWidth: 0 },
  icon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...Type.bodyStrong, fontSize: 15.5, color: Colors.ink, flex: 1 },
  value: { ...Type.body, ...tabular, fontSize: 15, color: Colors.text3 },
});
