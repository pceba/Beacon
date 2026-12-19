import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { Check, FileText, Heading2, ListChecks, Minus } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { FormScreen } from '../../components/ui/FormScreen';
import { HeroCard } from '../../components/ui/HeroCard';
import { Segmented } from '../../components/ui/Segmented';
import { FormSkeleton } from '../../components/ui/Skeleton';
import { Switch } from '../../components/ui/Switch';
import { TextField } from '../../components/ui/TextField';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { light, selection, success, warning } from '../../lib/haptics';
import { useSubmission } from '../../lib/machine';
import { invalidateTables } from '../../lib/query';
import { toast } from '../../lib/toast';
import { getCurrentUserId } from '../../services/authService';
import { createProjectItem, deleteProjectItem, getProjectItemById, updateProjectItem } from '../../services/projectService';
import { ProjectItemKind, ProjectItemSource, ProjectItemStatus } from '../../types/database';
import { ProjectsStackParamList } from '../../types/navigation';
import { formatNumber } from '../../utils/format';
import { appendBlock, extractChecklist, toggleChecklistLine } from './docBlocks';
import { SOURCE_LABELS } from './projectStats';

type Route = RouteProp<ProjectsStackParamList, 'ProjectDocScreen'>;

export const ProjectDocScreen = () => {
  const navigation = useNavigation();
  const route = useRoute<Route>();
  const { projectId, itemId, kind: initialKind = 'doc' } = route.params;

  const [loading, setLoading] = useState(Boolean(itemId));
  const [kind, setKind] = useState<ProjectItemKind>(initialKind);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [url, setUrl] = useState('');
  const [source, setSource] = useState<ProjectItemSource>('manual');
  const [status, setStatus] = useState<ProjectItemStatus>('todo');
  const [tagsRaw, setTagsRaw] = useState('');
  const [pinned, setPinned] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const submission = useSubmission();

  useEffect(() => {
    if (!itemId) return;
    let active = true;
    void (async () => {
      try {
        const item = await getProjectItemById(await getCurrentUserId(), itemId);
        if (!active) return;
        if (!item) {
          toast.show({ message: 'Elemento no encontrado.', kind: 'error' });
          navigation.goBack();
          return;
        }
        setKind(item.kind);
        setTitle(item.title);
        setContent(item.content ?? '');
        setUrl(item.url ?? '');
        setSource(item.source);
        setStatus(item.status);
        setTagsRaw((item.tags ?? []).join(', '));
        setPinned(item.pinned);
        setLoading(false);
      } catch (loadError) {
        if (!active) return;
        console.error(loadError);
        toast.show({ message: 'No se ha podido cargar.', kind: 'error' });
        navigation.goBack();
      }
    })();
    return () => {
      active = false;
    };
  }, [itemId, navigation]);

  const parsedTags = useMemo(
    () =>
      tagsRaw
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean),
    [tagsRaw],
  );

  const checklist = useMemo(() => extractChecklist(content), [content]);

  const wordCount = useMemo(() => {
    const trimmed = content.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [content]);

  const onSave = () => {
    if (loading) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Ponle un título.');
      return;
    }
    setError('');
    void submission.run(async () => {
      try {
        const userId = await getCurrentUserId();
        const payload = {
          kind,
          title: trimmedTitle,
          content: content.trim() || null,
          url: url.trim() || null,
          source,
          status,
          tags: parsedTags,
          pinned,
        };
        if (itemId) {
          await updateProjectItem(userId, itemId, payload);
        } else {
          await createProjectItem(userId, { ...payload, project_id: projectId });
        }
        void invalidateTables('project_items', 'projects');
        success();
        navigation.goBack();
      } catch (saveError) {
        console.error(saveError);
        toast.show({ message: 'No se ha podido guardar.', kind: 'error' });
      }
    });
  };

  const onDelete = async () => {
    if (!itemId || deleting) return;
    setDeleting(true);
    try {
      await deleteProjectItem(await getCurrentUserId(), itemId);
      warning();
      void invalidateTables('project_items', 'projects');
      setConfirmDelete(false);
      navigation.goBack();
      toast.show({ message: 'Eliminado' });
    } catch (deleteError) {
      console.error(deleteError);
      setDeleting(false);
      setConfirmDelete(false);
      toast.show({ message: 'No se ha podido eliminar.', kind: 'error' });
    }
  };

  return (
    <FormScreen
      title={itemId ? 'Editar elemento' : kind === 'link' ? 'Nuevo enlace' : kind === 'task' ? 'Nueva tarea' : 'Documento'}
      saveLabel="Guardar"
      onSave={onSave}
      loading={submission.submitting}
      footer={
        itemId && !loading ? (
          <Button
            title="Eliminar"
            variant="danger"
            loading={deleting}
            disabled={submission.submitting || deleting}
            onPress={() => setConfirmDelete(true)}
          />
        ) : null
      }
    >
      {loading ? (
        <FormSkeleton />
      ) : (
        <>
          <HeroCard accent={Colors.accentGlow} accentOpacity={0.22} style={styles.hero}>
            <View style={styles.heroRow}>
              <View style={styles.badge}>
                <FileText color={Colors.accentHero} size={12} strokeWidth={2.3} />
                <Text style={styles.badgeText}>{kind.toUpperCase()}</Text>
              </View>
              <Text style={styles.count}>
                {wordCount === 1 ? '1 palabra' : `${formatNumber(wordCount)} palabras`}
              </Text>
            </View>
            <Text numberOfLines={1} style={styles.previewTitle}>
              {title.trim() || 'Sin título'}
            </Text>
          </HeroCard>

          <Segmented
            value={kind}
            onChange={setKind}
            options={[
              { value: 'doc', label: 'Doc' },
              { value: 'task', label: 'Tarea' },
              { value: 'link', label: 'Enlace' },
              { value: 'intake', label: 'Entrada' },
            ]}
          />

          <TextField
            label="Título"
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              if (error) setError('');
            }}
            placeholder="Título claro y directo"
            error={error}
          />

          {kind === 'link' || kind === 'intake' ? (
            <>
              <TextField
                label="URL / Enlace"
                value={url}
                onChangeText={setUrl}
                placeholder="https://github.com/… o enlace externo"
                autoCapitalize="none"
              />
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>ORIGEN</Text>
                <View style={styles.sourceGrid}>
                  {(['manual', 'claude', 'github', 'notion', 'webhook', 'web'] as const).map((src) => {
                    const active = source === src;
                    return (
                      <Pressable
                        key={src}
                        onPress={() => {
                          selection();
                          setSource(src);
                        }}
                        style={[styles.sourceChip, active ? styles.sourceChipOn : null]}
                      >
                        <Text style={[styles.sourceChipText, active ? styles.sourceChipTextOn : null]}>
                          {SOURCE_LABELS[src]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </>
          ) : null}

          {kind === 'task' ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>ESTADO</Text>
              <Segmented
                value={status}
                onChange={setStatus}
                options={[
                  { value: 'todo', label: 'Pendiente' },
                  { value: 'doing', label: 'En curso' },
                  { value: 'done', label: 'Hecho' },
                ]}
              />
            </View>
          ) : null}

          {checklist.length > 0 ? (
            <Card style={styles.checklistCard}>
              <Text style={styles.label}>
                CHECKLIST ({formatNumber(checklist.filter((c) => c.checked).length)}/{formatNumber(checklist.length)})
              </Text>
              {checklist.map((entry) => (
                <Pressable
                  key={entry.lineIndex}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: entry.checked }}
                  onPress={() => {
                    light();
                    setContent((current) => toggleChecklistLine(current, entry.lineIndex));
                  }}
                  style={styles.checkRow}
                >
                  <View style={[styles.checkBox, entry.checked ? styles.checkBoxOn : null]}>
                    {entry.checked ? <Check color="#FFFFFF" size={12} strokeWidth={3} /> : null}
                  </View>
                  <Text style={[styles.checkText, entry.checked ? styles.checkTextOn : null]}>
                    {entry.text || 'Elemento sin texto'}
                  </Text>
                </Pressable>
              ))}
            </Card>
          ) : null}

          <View style={styles.toolbarRow}>
            <Pressable
              onPress={() => {
                selection();
                setContent((current) => appendBlock(current, 'checklist'));
              }}
              style={({ pressed }) => [styles.toolBtn, pressed ? styles.pressed : null]}
            >
              <ListChecks color={Colors.ink} size={14} strokeWidth={2.2} />
              <Text style={styles.toolBtnText}>Checklist</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                selection();
                setContent((current) => appendBlock(current, 'heading'));
              }}
              style={({ pressed }) => [styles.toolBtn, pressed ? styles.pressed : null]}
            >
              <Heading2 color={Colors.ink} size={14} strokeWidth={2.2} />
              <Text style={styles.toolBtnText}>Sección</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                selection();
                setContent((current) => appendBlock(current, 'divider'));
              }}
              style={({ pressed }) => [styles.toolBtn, pressed ? styles.pressed : null]}
            >
              <Minus color={Colors.ink} size={14} strokeWidth={2.2} />
              <Text style={styles.toolBtnText}>Separador</Text>
            </Pressable>
          </View>

          <TextField
            label="Contenido"
            value={content}
            onChangeText={setContent}
            placeholder="Escribe notas, bloques, pasos o pega información de tus IAs…"
            multiline
            numberOfLines={9}
          />

          <TextField label="Etiquetas" value={tagsRaw} onChangeText={setTagsRaw} placeholder="roadmap, diseño, api…" />

          <Card inset>
            <View style={styles.pinRow}>
              <Text style={styles.pinLabel}>Fijar en el resumen del proyecto</Text>
              <Switch value={pinned} onValueChange={setPinned} label="Fijar en el proyecto" />
            </View>
          </Card>
        </>
      )}

      <ConfirmSheet
        visible={confirmDelete}
        title="¿Eliminar este elemento?"
        body="Se borrará de forma permanente."
        confirmLabel="Eliminar"
        onConfirm={() => void onDelete()}
        onClose={() => setConfirmDelete(false)}
      />
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  hero: { padding: 16, gap: 8 },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  badgeText: { ...Type.label, fontSize: 10, color: Colors.heroMuted, letterSpacing: 0.9 },
  count: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.heroSubtle },
  previewTitle: { ...Type.headline, fontSize: 19, lineHeight: 24, color: Colors.heroText },
  fieldGroup: { gap: 8 },
  label: { ...Type.label, color: Colors.text3, paddingLeft: 2 },
  pinRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  pinLabel: { ...Type.body, color: Colors.ink, flex: 1 },
  sourceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sourceChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  sourceChipOn: { backgroundColor: Colors.heroBg, borderColor: Colors.heroBg },
  sourceChipText: { ...Type.caption, fontSize: 12, color: Colors.text2, fontFamily: 'Inter_600SemiBold' },
  sourceChipTextOn: { color: Colors.surface },
  checklistCard: { padding: 14, gap: 10 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 34 },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: { backgroundColor: Colors.success, borderColor: Colors.success },
  checkText: { ...Type.body, fontSize: 14.5, color: Colors.ink, flex: 1 },
  checkTextOn: { color: Colors.text4, textDecorationLine: 'line-through' },
  toolbarRow: { flexDirection: 'row', gap: 8 },
  toolBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  toolBtnText: { ...Type.caption, fontSize: 12.5, color: Colors.ink, fontFamily: 'Inter_600SemiBold' },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
});
