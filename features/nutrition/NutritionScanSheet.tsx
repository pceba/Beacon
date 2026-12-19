import React, { memo, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Check, ClipboardPaste, Image as ImageIcon, RotateCcw, X } from 'lucide-react-native';
import { Sheet } from '../../components/ui/Sheet';
import { Colors } from '../../constants/colors';
import { Radius } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { light, selection, success } from '../../lib/haptics';
import { toast } from '../../lib/toast';
import { scanNutritionLabel } from '../../services/nutritionScanService';
import { formatFlexible, formatNumber } from '../../utils/format';
import { extractBase64FromAsset, parseNutritionText, scaleNutrition, ScannedNutrition } from './nutritionScan';

type Props = {
  visible: boolean;
  onClose: () => void;
  onApply: (meal: { name: string; calories: number; protein_g: number; carbs_g: number; fat_g: number }) => void;
};

const PORTIONS = [50, 100, 150, 200] as const;

export const NutritionScanSheet = memo(({ visible, onClose, onApply }: Props) => {
  const [busy, setBusy] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [scanned, setScanned] = useState<ScannedNutrition | null>(null);
  const [productName, setProductName] = useState('');
  const [gramsRaw, setGramsRaw] = useState('100');

  const grams = useMemo(() => {
    const parsed = Number(gramsRaw.trim().replace(',', '.'));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 100;
  }, [gramsRaw]);

  const scaled = useMemo(
    () => (scanned ? scaleNutrition(scanned.per100g, grams) : null),
    [grams, scanned],
  );

  const resetAndClose = () => {
    setScanned(null);
    setPasteOpen(false);
    setPastedText('');
    setBusy(false);
    onClose();
  };

  const runImageScan = async (source: 'camera' | 'library') => {
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          toast.show({ message: 'Activa el permiso de cámara para escanear etiquetas.', kind: 'error' });
          return;
        }
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              base64: true,
              quality: 0.7,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              base64: true,
              quality: 0.7,
            });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const b64 = extractBase64FromAsset(asset);
      if (!b64) {
        toast.show({ message: 'No se pudo leer la imagen seleccionada.', kind: 'error' });
        return;
      }
      setBusy(true);
      const parsed = await scanNutritionLabel(b64, asset.mimeType ?? 'image/jpeg');
      setScanned(parsed);
      setProductName(parsed.name);
      setGramsRaw(String(parsed.servingG || 100));
      success();
    } catch (error) {
      console.error(error);
      toast.show({
        message: error instanceof Error ? error.message : 'No se ha podido leer la etiqueta.',
        kind: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const onParsePasted = () => {
    const parsed = parseNutritionText(pastedText);
    if (!parsed) {
      toast.show({ message: 'No hemos detectado calorías ni macros en ese texto.', kind: 'error' });
      return;
    }
    light();
    setScanned(parsed);
    setProductName(parsed.name);
    setGramsRaw('100');
    setPasteOpen(false);
  };

  const onConfirm = () => {
    if (!scanned || !scaled) return;
    success();
    onApply({
      name: productName.trim() || scanned.name,
      calories: scaled.calories,
      protein_g: Math.round(scaled.protein_g),
      carbs_g: Math.round(scaled.carbs_g),
      fat_g: Math.round(scaled.fat_g),
    });
    resetAndClose();
  };

  return (
    <Sheet visible={visible} onClose={resetAndClose} tone="dark" label="Escanear etiqueta nutricional">
      <View style={styles.wrap}>
        <View style={styles.head}>
          <View style={styles.headCopy}>
            <Text style={styles.kicker}>LECTOR DE ETIQUETAS</Text>
            <Text style={styles.title}>{scanned ? scanned.name : 'Escanear macros'}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar"
            onPress={resetAndClose}
            style={({ pressed }) => [styles.close, pressed ? styles.pressed : null]}
          >
            <X color={Colors.heroMuted} size={17} strokeWidth={2.2} />
          </Pressable>
        </View>

        {busy ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color="#FFFFFF" />
            <Text style={styles.loadingText}>Leyendo tabla nutricional…</Text>
          </View>
        ) : scanned && scaled ? (
          <View style={styles.resultBlock}>
            <TextInput
              value={productName}
              onChangeText={setProductName}
              placeholder="Nombre del producto"
              placeholderTextColor={Colors.heroSubtle}
              accessibilityLabel="Nombre del producto escaneado"
              style={styles.nameEdit}
            />
            <Text style={styles.baseHint}>
              Base detectada por 100 g: {formatNumber(scanned.per100g.calories)} kcal · {formatFlexible(scanned.per100g.protein_g, 1)}P · {formatFlexible(scanned.per100g.carbs_g, 1)}C · {formatFlexible(scanned.per100g.fat_g, 1)}G
            </Text>
            <View style={styles.macroGrid}>
              <View style={styles.macroCell}>
                <Text style={styles.macroNum}>{formatNumber(scaled.calories)}</Text>
                <Text style={styles.macroLab}>kcal</Text>
              </View>
              <View style={styles.macroCell}>
                <Text style={styles.macroNum}>{formatFlexible(scaled.protein_g, 1)}g</Text>
                <Text style={styles.macroLab}>Prot</Text>
              </View>
              <View style={styles.macroCell}>
                <Text style={styles.macroNum}>{formatFlexible(scaled.carbs_g, 1)}g</Text>
                <Text style={styles.macroLab}>Carbs</Text>
              </View>
              <View style={styles.macroCell}>
                <Text style={styles.macroNum}>{formatFlexible(scaled.fat_g, 1)}g</Text>
                <Text style={styles.macroLab}>Grasa</Text>
              </View>
            </View>

            <View style={styles.portionBox}>
              <View style={styles.portionHead}>
                <Text style={styles.portionLabel}>Cantidad consumida (g)</Text>
                <TextInput
                  value={gramsRaw}
                  onChangeText={setGramsRaw}
                  keyboardType="decimal-pad"
                  style={styles.gramsInput}
                  accessibilityLabel="Gramos consumidos"
                />
              </View>
              <View style={styles.portionChips}>
                {PORTIONS.map((g) => {
                  const active = grams === g;
                  return (
                    <Pressable
                      key={g}
                      onPress={() => {
                        selection();
                        setGramsRaw(String(g));
                      }}
                      style={[styles.portionChip, active ? styles.portionChipOn : null]}
                    >
                      <Text style={[styles.portionChipText, active ? styles.portionChipTextOn : null]}>{g} g</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.confirmRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Volver a escanear"
                onPress={() => {
                  selection();
                  setScanned(null);
                }}
                style={({ pressed }) => [styles.rescanBtn, pressed ? styles.pressed : null]}
              >
                <RotateCcw color={Colors.heroText} size={16} strokeWidth={2.2} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={onConfirm}
                style={({ pressed }) => [styles.applyBtn, pressed ? styles.pressed : null]}
              >
                <Check color={Colors.heroBg} size={17} strokeWidth={2.6} />
                <Text style={styles.applyText}>Aplicar a comida</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.captureBlock}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void runImageScan('camera')}
              style={({ pressed }) => [styles.primaryAction, pressed ? styles.pressed : null]}
            >
              <Camera color={Colors.heroBg} size={18} strokeWidth={2.3} />
              <Text style={styles.primaryActionText}>Hacer foto a la etiqueta</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => void runImageScan('library')}
              style={({ pressed }) => [styles.secondaryAction, pressed ? styles.pressed : null]}
            >
              <ImageIcon color={Colors.heroText} size={17} strokeWidth={2.1} />
              <Text style={styles.secondaryActionText}>Elegir foto de galería</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => setPasteOpen((v) => !v)}
              style={({ pressed }) => [styles.pasteToggle, pressed ? styles.pressed : null]}
            >
              <ClipboardPaste color={Colors.heroMuted} size={14} strokeWidth={2.1} />
              <Text style={styles.pasteToggleText}>
                {pasteOpen ? 'Ocultar pegado manual' : 'O pegar texto de etiqueta (sin conexión)'}
              </Text>
            </Pressable>

            {pasteOpen ? (
              <View style={styles.pasteBox}>
                <TextInput
                  value={pastedText}
                  onChangeText={setPastedText}
                  placeholder="Ej: 365 kcal, Proteínas 14g, Hidratos 60g, Grasas 7g"
                  placeholderTextColor={Colors.heroSubtle}
                  multiline
                  style={styles.pasteInput}
                />
                <Pressable onPress={onParsePasted} style={({ pressed }) => [styles.parseBtn, pressed ? styles.pressed : null]}>
                  <Text style={styles.parseBtnText}>Extraer macros</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        )}
      </View>
    </Sheet>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  headCopy: { flex: 1, minWidth: 0, gap: 2 },
  kicker: { ...Type.label, fontSize: 10, color: Colors.heroSubtle, letterSpacing: 1 },
  title: { ...Type.headline, fontSize: 22, lineHeight: 27, color: Colors.heroText },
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
  loadingBox: { paddingVertical: 32, alignItems: 'center', gap: 12 },
  loadingText: { ...Type.body, color: Colors.heroMuted },
  captureBlock: { gap: 10 },
  primaryAction: {
    minHeight: 50,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryActionText: { ...Type.bodyStrong, fontSize: 15, color: Colors.heroBg },
  secondaryAction: {
    minHeight: 46,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryActionText: { ...Type.bodyStrong, fontSize: 14.5, color: Colors.heroText },
  pasteToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6 },
  pasteToggleText: { ...Type.caption, fontSize: 12.5, color: Colors.heroMuted },
  pasteBox: { gap: 8 },
  pasteInput: {
    minHeight: 74,
    padding: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    color: Colors.heroText,
    ...Type.body,
    fontSize: 13.5,
    textAlignVertical: 'top',
  },
  parseBtn: {
    minHeight: 42,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  parseBtnText: { ...Type.bodyStrong, fontSize: 13.5, color: Colors.heroBg },
  resultBlock: { gap: 12 },
  nameEdit: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    color: Colors.heroText,
    ...Type.bodyStrong,
    fontSize: 15,
  },
  baseHint: { ...Type.caption, ...tabular, fontSize: 11.5, color: Colors.heroSubtle },
  confirmRow: { flexDirection: 'row', gap: 8 },
  rescanBtn: {
    width: 48,
    minHeight: 48,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  macroGrid: { flexDirection: 'row', gap: 8 },
  macroCell: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    gap: 2,
  },
  macroNum: { ...Type.bodyStrong, ...tabular, fontSize: 17, color: Colors.heroText },
  macroLab: { ...Type.caption, fontSize: 11, color: Colors.heroSubtle },
  portionBox: {
    padding: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    gap: 10,
  },
  portionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  portionLabel: { ...Type.caption, fontSize: 13, color: Colors.heroMuted },
  gramsInput: {
    width: 78,
    height: 36,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(255,255,255,0.10)',
    color: Colors.heroText,
    textAlign: 'center',
    ...Type.bodyStrong,
    ...tabular,
    fontSize: 15,
  },
  portionChips: { flexDirection: 'row', gap: 6 },
  portionChip: {
    flex: 1,
    height: 34,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  portionChipOn: { backgroundColor: Colors.surface },
  portionChipText: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.heroMuted, fontFamily: 'Inter_600SemiBold' },
  portionChipTextOn: { color: Colors.heroBg },
  applyBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  applyText: { ...Type.bodyStrong, fontSize: 15, color: Colors.heroBg },
  pressed: { opacity: 0.74, transform: [{ scale: 0.97 }] },
});
