import React, { memo, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar, ChevronRight, Droplets, Dumbbell, FolderKanban, Moon, PenLine, Repeat, Scale, Sparkles, SquareCheck, Utensils, X } from 'lucide-react-native';
import { openGeminiSheet } from '../../features/ai/GeminiSheet';
import { Colors } from '../../constants/colors';
import { Radius } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { light } from '../../lib/haptics';
import { invalidateTables } from '../../lib/query';
import { toast } from '../../lib/toast';
import { navigationRef } from '../../navigation/navigationRef';
import { getCurrentUserId } from '../../services/authService';
import { addWater } from '../../services/waterService';
import { formatWater } from '../../utils/format';
import { BeaconMark } from '../ui/BeaconMark';
import { Sheet } from '../ui/Sheet';

// Abierta o cerrada sin pasar por el estado de MainTabs: pulsar + solo pinta esta hoja.
let isOpen = false;
const listeners = new Set<() => void>();
const setOpen = (next: boolean) => {
  if (isOpen === next) return;
  isOpen = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const openAddSheet = () => setOpen(true);
const closeAddSheet = () => setOpen(false);

const go = (navigate: () => void) => {
  light();
  closeAddSheet();
  if (navigationRef.isReady()) navigate();
};

const primaryTiles = [
  {
    label: 'Comida',
    sub: 'Calorías y macros',
    icon: Utensils,
    open: () => navigationRef.navigate('LogMealScreen'),
  },
  {
    label: 'Entreno',
    sub: 'Sesión o rutina',
    icon: Dumbbell,
    open: () => navigationRef.navigate('LogWorkoutScreen'),
  },
  {
    label: 'Sueño',
    sub: 'Horas y calidad',
    icon: Moon,
    open: () => navigationRef.navigate('LogSleepScreen'),
  },
  {
    label: 'Peso',
    sub: 'Registro corporal',
    icon: Scale,
    open: () => navigationRef.navigate('LogBodyScreen'),
  },
] as const;

const secondaryActions = [
  { label: 'Tarea', icon: SquareCheck, open: () => navigationRef.navigate('AddTaskModal') },
  { label: 'Hábito', icon: Repeat, open: () => navigationRef.navigate('AddHabitModal') },
  {
    label: 'Evento',
    icon: Calendar,
    open: () => navigationRef.navigate('MainTabs', { screen: 'Plan', params: { screen: 'EventDetailScreen' } }),
  },
  {
    label: 'Entrada',
    icon: FolderKanban,
    open: () =>
      navigationRef.navigate('MainTabs', {
        screen: 'Projects',
        params: { screen: 'ProjectDocScreen', params: { projectId: null, kind: 'intake' } },
      }),
  },
  { label: 'Nota', icon: PenLine, open: () => navigationRef.navigate('AddNoteModal') },
] as const;

const WATER = [250, 500, 1000] as const;

const quickWater = async (ml: number) => {
  light();
  closeAddSheet();
  const label = `+${formatWater(ml)} de agua`;
  try {
    const userId = await getCurrentUserId();
    await addWater(userId, new Date(), ml);
    void invalidateTables('water_logs');
    toast.show({
      message: label,
      action: {
        label: 'Deshacer',
        onPress: () => {
          void addWater(userId, new Date(), -ml)
            .then(() => invalidateTables('water_logs'))
            .catch((error) => {
              console.error(error);
              toast.show({ message: 'No se ha podido deshacer.', kind: 'error' });
            });
        },
      },
    });
  } catch (error) {
    console.error(error);
    toast.show({
      message: 'No se ha podido guardar el agua. Inténtalo de nuevo.',
      kind: 'error',
    });
  }
};

// Hoja Añadir en obsidiana arquitectónica: espejo oscuro del tablero 2×2 de Hoy.
const AddSheetContent = memo(() => (
  <View style={styles.wrap}>
    <View style={styles.head}>
      <View style={styles.headCopy}>
        <View style={styles.brandRow}>
          <BeaconMark size={13} color="#FFFFFF" dimOpacity={0.35} />
          <Text style={styles.kicker}>ACCIÓN RÁPIDA</Text>
        </View>
        <Text style={styles.title}>Añadir</Text>
      </View>
      <View style={styles.headActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Abrir asistente Gemini"
          onPress={() => {
            light();
            closeAddSheet();
            openGeminiSheet();
          }}
          style={({ pressed }) => [styles.aiBtn, pressed ? styles.pressed : null]}
        >
          <Sparkles color={Colors.heroBg} size={13} strokeWidth={2.4} />
          <Text maxFontSizeMultiplier={1.2} style={styles.aiBtnText}>Gemini</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          hitSlop={6}
          onPress={closeAddSheet}
          style={({ pressed }) => [styles.close, pressed ? styles.pressed : null]}
        >
          <X color={Colors.heroMuted} size={17} strokeWidth={2.2} />
        </Pressable>
      </View>
    </View>

    {/* Cápsula unificada de hidratación rápida */}
    <View style={styles.waterBar}>
      <View style={styles.waterLead}>
        <View style={styles.waterIcon}>
          <Droplets color={Colors.accentHero} size={14} strokeWidth={2.3} />
        </View>
        <Text maxFontSizeMultiplier={1.2} style={styles.waterLabel}>Agua</Text>
      </View>
      <View style={styles.waterPills}>
        {WATER.map((ml) => (
          <Pressable
            key={ml}
            accessibilityRole="button"
            accessibilityLabel={`+${formatWater(ml)} de agua`}
            onPress={() => void quickWater(ml)}
            style={({ pressed }) => [styles.waterPill, pressed ? styles.pressed : null]}
          >
            <Text maxFontSizeMultiplier={1.2} style={styles.waterPillText}>+{ml === 1000 ? '1 L' : ml}</Text>
          </Pressable>
        ))}
      </View>
    </View>

    {/* Tablero 2×2 de salud: reflejo en obsidiana del DayBoard de Hoy */}
    <View style={styles.board}>
      {primaryTiles.map((tile, index) => {
        const Icon = tile.icon;
        const isRight = index % 2 === 1;
        const isBottom = index >= 2;
        return (
          <Pressable
            key={tile.label}
            accessibilityRole="button"
            accessibilityLabel={`${tile.label}, ${tile.sub}`}
            onPress={() => go(tile.open)}
            style={({ pressed }) => [
              styles.cell,
              isRight ? styles.cellRight : null,
              isBottom ? styles.cellBottom : null,
              pressed ? styles.cellPressed : null,
            ]}
          >
            <View style={styles.cellTop}>
              <View style={styles.cellIcon}>
                <Icon color={Colors.accentHero} size={16} strokeWidth={2.2} />
              </View>
              <ChevronRight color={Colors.heroSubtle} size={14} strokeWidth={2.2} />
            </View>
            <View style={styles.cellCopy}>
              <Text maxFontSizeMultiplier={1.2} style={styles.cellTitle}>{tile.label}</Text>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.cellSub}>
                {tile.sub}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>

    {/* Acciones secundarias de Plan y Proyectos */}
    <View style={styles.secondaryBlock}>
      <Text style={styles.sectionKicker}>PLAN Y PROYECTOS</Text>
      <View style={styles.secondaryGrid}>
        {secondaryActions.map((item) => {
          const Icon = item.icon;
          return (
            <Pressable
              key={item.label}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={() => go(item.open)}
              style={({ pressed }) => [styles.pillBtn, pressed ? styles.pressed : null]}
            >
              <Icon color={Colors.heroMuted} size={15} strokeWidth={2.1} />
              <Text maxFontSizeMultiplier={1.2} style={styles.pillBtnText}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  </View>
));

const content = <AddSheetContent />;

export const AddSheet = () => {
  const visible = useSyncExternalStore(subscribe, () => isOpen);
  return (
    <Sheet visible={visible} onClose={closeAddSheet} keepMounted tone="dark" label="Añadir">
      {content}
    </Sheet>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headCopy: { gap: 2 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kicker: { ...Type.label, fontSize: 10, color: Colors.heroSubtle, letterSpacing: 1 },
  title: { ...Type.headline, fontSize: 25, lineHeight: 30, letterSpacing: -0.5, color: Colors.heroText },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
  },
  aiBtnText: { ...Type.caption, fontSize: 12.5, color: Colors.heroBg, fontFamily: 'Inter_600SemiBold' },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  waterLead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  waterIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: 'rgba(76, 115, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterLabel: { ...Type.bodyStrong, fontSize: 14.5, color: Colors.heroText },
  waterPills: { flexDirection: 'row', gap: 6 },
  waterPill: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterPillText: { ...Type.caption, ...tabular, fontSize: 12.5, color: Colors.heroText, fontFamily: 'Inter_600SemiBold' },
  board: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: Radius.lg,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    overflow: 'hidden',
  },
  cell: {
    width: '50%',
    padding: 15,
    minHeight: 96,
    justifyContent: 'space-between',
    gap: 10,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  cellRight: { borderRightWidth: 0 },
  cellBottom: { borderBottomWidth: 0 },
  cellPressed: { backgroundColor: 'rgba(255, 255, 255, 0.07)' },
  cellTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cellIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellCopy: { gap: 2 },
  cellTitle: { ...Type.bodyStrong, fontSize: 15.5, color: Colors.heroText },
  cellSub: { ...Type.caption, fontSize: 12, color: Colors.heroSubtle },
  secondaryBlock: { gap: 8, marginTop: 2 },
  sectionKicker: { ...Type.label, fontSize: 10, color: Colors.heroSubtle, letterSpacing: 1, paddingLeft: 2 },
  secondaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pillBtn: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 40,
    paddingHorizontal: 13,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  pillBtnText: { ...Type.caption, fontSize: 13, color: Colors.heroText, fontFamily: 'Inter_600SemiBold' },
  pressed: { opacity: 0.72, transform: [{ scale: 0.96 }] },
});
