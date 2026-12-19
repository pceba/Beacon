import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, FileText, Pencil, Pin, Sparkles, Trash2 } from 'lucide-react-native';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { EmptyState } from '../../components/ui/EmptyState';
import { HeroCard } from '../../components/ui/HeroCard';
import { Segmented } from '../../components/ui/Segmented';
import { SkeletonBlock } from '../../components/ui/Skeleton';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, tabClearance } from '../../constants/spacing';
import { Type } from '../../constants/typography';
import { useRefresh } from '../../hooks/useRefresh';
import { light, selection, success, warning } from '../../lib/haptics';
import { invalidateTables } from '../../lib/query';
import { toast } from '../../lib/toast';
import { getCurrentUserId } from '../../services/authService';
import {
  createProjectItem,
  deleteProject,
  deleteProjectItem,
  getProjectById,
  getProjectItems,
  updateProject,
  updateProjectItem,
} from '../../services/projectService';
import { createTask, updateTask } from '../../services/taskService';
import { ProjectItem } from '../../types/database';
import { ProjectsStackParamList } from '../../types/navigation';
import { keyOf } from '../../utils/dates';
import { openGeminiSheet } from '../ai/GeminiSheet';
import { DocsTab, OverviewTab, SectionTab, SourcesTab, TasksTab } from './components/ProjectDetailTabs';
import { ProjectFormSheet, ProjectFormValues } from './components/ProjectFormSheet';
import { buildLinkedTaskDescription, parseLinkedTaskId, taskUrlOf } from './projectTaskBridge';
import { nextProjectStatus, nextTaskStatus, PROJECT_STATUS_LABELS, summarizeProject } from './projectStats';

type Route = RouteProp<ProjectsStackParamList, 'ProjectDetailScreen'>;
type Nav = NativeStackNavigationProp<ProjectsStackParamList, 'ProjectDetailScreen'>;

const NO_ITEMS: ProjectItem[] = [];

const TABS: Array<{ value: SectionTab; label: string }> = [
  { value: 'overview', label: 'Resumen' },
  { value: 'docs', label: 'Docs' },
  { value: 'tasks', label: 'Tareas' },
  { value: 'sources', label: 'Fuentes' },
];

export const ProjectDetailScreen = () => {
  const insets = useSafeAreaInsets();
  const route = useRoute<Route>();
  const navigation = useNavigation<Nav>();
  const { projectId } = route.params;

  const [tab, setTab] = useState<SectionTab>('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const projectQuery = useQuery({
    queryKey: ['projects', projectId],
    queryFn: async () => getProjectById(await getCurrentUserId(), projectId),
  });

  const itemsQuery = useQuery({
    queryKey: ['project_items', projectId],
    queryFn: async () => getProjectItems(await getCurrentUserId(), projectId),
  });

  const reloadAll = useCallback(
    () => Promise.all([projectQuery.refetch(), itemsQuery.refetch()]),
    [itemsQuery, projectQuery],
  );
  const { refreshing, onRefresh } = useRefresh(reloadAll);

  const project = projectQuery.data ?? null;
  const items = itemsQuery.data ?? NO_ITEMS;
  const stats = useMemo(() => summarizeProject(items), [items]);

  const { docs, tasks, links, intakes, pinnedItems } = useMemo(() => {
    const nextDocs: ProjectItem[] = [];
    const nextTasks: ProjectItem[] = [];
    const nextLinks: ProjectItem[] = [];
    const nextIntakes: ProjectItem[] = [];
    const nextPinned: ProjectItem[] = [];
    for (const item of items) {
      if (item.pinned) nextPinned.push(item);
      if (item.kind === 'doc') nextDocs.push(item);
      else if (item.kind === 'task') nextTasks.push(item);
      else if (item.kind === 'link') nextLinks.push(item);
      else if (item.kind === 'intake') nextIntakes.push(item);
    }
    return { docs: nextDocs, tasks: nextTasks, links: nextLinks, intakes: nextIntakes, pinnedItems: nextPinned };
  }, [items]);

  const openItem = useCallback(
    (itemId: string) => navigation.navigate('ProjectDocScreen', { projectId, itemId }),
    [navigation, projectId],
  );
  const createItem = useCallback(
    (kind: 'doc' | 'link') => navigation.navigate('ProjectDocScreen', { projectId, kind }),
    [navigation, projectId],
  );
  const openCreateDoc = useCallback(() => createItem('doc'), [createItem]);
  const openCreateLink = useCallback(() => createItem('link'), [createItem]);

  const onCycleProjectStatus = useCallback(async () => {
    if (!project) return;
    selection();
    try {
      await updateProject(await getCurrentUserId(), project.id, { status: nextProjectStatus(project.status) });
      void invalidateTables('projects');
      await projectQuery.refetch();
    } catch (error) {
      console.error(error);
      toast.show({ message: 'No se ha podido actualizar el estado.', kind: 'error' });
    }
  }, [project, projectQuery]);

  const onTogglePinProject = useCallback(async () => {
    if (!project) return;
    selection();
    try {
      await updateProject(await getCurrentUserId(), project.id, { pinned: !project.pinned });
      void invalidateTables('projects');
      await projectQuery.refetch();
    } catch (error) {
      console.error(error);
    }
  }, [project, projectQuery]);

  const onSaveProject = useCallback(
    async (values: ProjectFormValues): Promise<boolean> => {
      if (!project) return false;
      try {
        await updateProject(await getCurrentUserId(), project.id, values);
        void invalidateTables('projects');
        await projectQuery.refetch();
        success();
        return true;
      } catch (error) {
        console.error(error);
        toast.show({ message: 'No se ha podido actualizar el proyecto.', kind: 'error' });
        return false;
      }
    },
    [project, projectQuery],
  );

  const onDeleteProject = useCallback(async () => {
    if (!project) return;
    try {
      await deleteProject(await getCurrentUserId(), project.id);
      warning();
      void invalidateTables('projects', 'project_items');
      setConfirmDelete(false);
      navigation.goBack();
      toast.show({ message: 'Proyecto eliminado' });
    } catch (error) {
      console.error(error);
      toast.show({ message: 'No se ha podido eliminar el proyecto.', kind: 'error' });
    }
  }, [navigation, project]);

  const onQuickAddTask = useCallback(
    async (title: string): Promise<boolean> => {
      try {
        await createProjectItem(await getCurrentUserId(), { project_id: projectId, kind: 'task', title, status: 'todo' });
        light();
        void invalidateTables('project_items', 'projects');
        await itemsQuery.refetch();
        return true;
      } catch (error) {
        console.error(error);
        toast.show({ message: 'No se ha podido guardar la tarea.', kind: 'error' });
        return false;
      }
    },
    [itemsQuery, projectId],
  );

  const onCycleTask = useCallback(
    (item: ProjectItem) => {
      const next = nextTaskStatus(item.status);
      if (next === 'done') success();
      else selection();
      void (async () => {
        try {
          const userId = await getCurrentUserId();
          await updateProjectItem(userId, item.id, { status: next });
          const linkedTaskId = parseLinkedTaskId(item.url);
          if (linkedTaskId) {
            await updateTask(userId, linkedTaskId, { completed: next === 'done' }).catch(() => {});
            void invalidateTables('tasks');
          }
          void invalidateTables('project_items');
          await itemsQuery.refetch();
        } catch (error) {
          console.error(error);
          toast.show({ message: 'No se ha podido actualizar.', kind: 'error' });
        }
      })();
    },
    [itemsQuery],
  );

  const onSendToToday = useCallback(
    (item: ProjectItem) => {
      if (!project) return;
      if (parseLinkedTaskId(item.url)) {
        toast.show({ message: 'Esta tarea ya está en Hoy', kind: 'info' });
        return;
      }
      void (async () => {
        try {
          const userId = await getCurrentUserId();
          const created = await createTask(userId, {
            title: item.title,
            description: buildLinkedTaskDescription(project.title, item.id, item.content),
            deadline: keyOf(new Date()),
            completed: item.status === 'done',
            priority: 'medium',
          });
          await updateProjectItem(userId, item.id, {
            url: taskUrlOf(created.id),
            status: item.status === 'todo' ? 'doing' : item.status,
          });
          success();
          void invalidateTables('tasks', 'project_items', 'projects');
          await itemsQuery.refetch();
          toast.show({ message: 'Enviada a Hoy y sincronizada', kind: 'success' });
        } catch (error) {
          console.error(error);
          toast.show({ message: 'No se ha podido enviar a Hoy.', kind: 'error' });
        }
      })();
    },
    [itemsQuery, project],
  );

  const onConvertIntake = useCallback(
    (item: ProjectItem, kind: 'doc' | 'task') => {
      selection();
      void (async () => {
        try {
          await updateProjectItem(await getCurrentUserId(), item.id, { kind });
          void invalidateTables('project_items');
          await itemsQuery.refetch();
          toast.show({ message: kind === 'doc' ? 'Convertido en documento' : 'Convertido en tarea', kind: 'success' });
        } catch (error) {
          console.error(error);
        }
      })();
    },
    [itemsQuery],
  );

  const onDeleteItem = useCallback(
    (item: ProjectItem) => {
      void (async () => {
        try {
          await deleteProjectItem(await getCurrentUserId(), item.id);
          void invalidateTables('project_items', 'projects');
          await itemsQuery.refetch();
          toast.show({ message: 'Elemento eliminado' });
        } catch (error) {
          console.error(error);
          toast.show({ message: 'No se ha podido eliminar.', kind: 'error' });
        }
      })();
    },
    [itemsQuery],
  );

  const copyText = useCallback((value: string, label: string) => {
    void Clipboard.setStringAsync(value).then(() => {
      light();
      toast.show({ message: `${label} copiado`, kind: 'info' });
    });
  }, []);

  const contentStyle = useMemo(
    () => [styles.content, { paddingBottom: tabClearance(insets.bottom) + 28 }],
    [insets.bottom],
  );
  const closeEdit = useCallback(() => setEditOpen(false), []);
  const closeDelete = useCallback(() => setConfirmDelete(false), []);

  if (projectQuery.isLoading && !project) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + Spacing.lg, paddingHorizontal: Spacing.lg, gap: Spacing.md }]}>
        <SkeletonBlock width="100%" height={160} style={{ borderRadius: Radius.lg }} />
        <SkeletonBlock width="100%" height={120} style={{ borderRadius: Radius.lg }} />
      </View>
    );
  }

  if (!project) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + Spacing.xl, paddingHorizontal: Spacing.lg }]}>
        <EmptyState
          icon={FileText}
          color={Colors.ink}
          soft={Colors.fill}
          title="Proyecto no encontrado"
          body="Puede que haya sido eliminado."
          action={{ label: 'Volver', onPress: () => navigation.goBack() }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + Spacing.md }]}>
      <ScrollView
        contentContainerStyle={contentStyle}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.ink} />}
      >
        <HeroCard accent={Colors.accentGlow} accentOpacity={0.22} style={styles.hero}>
          <View style={styles.heroNav}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Volver a proyectos"
              onPress={() => navigation.goBack()}
              style={({ pressed }) => [styles.iconBtn, pressed ? styles.pressed : null]}
            >
              <ArrowLeft color={Colors.heroText} size={17} strokeWidth={2.2} />
            </Pressable>
            <View style={styles.heroActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cambiar estado"
                onPress={() => void onCycleProjectStatus()}
                style={({ pressed }) => [styles.statusBtn, pressed ? styles.pressed : null]}
              >
                <View style={[styles.statusDot, { backgroundColor: project.status === 'active' ? '#34D399' : Colors.accentHero }]} />
                <Text maxFontSizeMultiplier={1.2} style={styles.statusBtnText}>{PROJECT_STATUS_LABELS[project.status]}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Preguntar a Gemini sobre este proyecto"
                onPress={() => openGeminiSheet({ projectId: project.id, projectTitle: project.title })}
                style={({ pressed }) => [styles.iconBtn, styles.iconBtnOn, pressed ? styles.pressed : null]}
              >
                <Sparkles color={Colors.heroBg} size={14} strokeWidth={2.3} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Editar proyecto"
                onPress={() => setEditOpen(true)}
                style={({ pressed }) => [styles.iconBtn, pressed ? styles.pressed : null]}
              >
                <Pencil color={Colors.heroText} size={14} strokeWidth={2.2} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={project.pinned ? 'Quitar fijado' : 'Fijar proyecto'}
                onPress={() => void onTogglePinProject()}
                style={({ pressed }) => [styles.iconBtn, project.pinned ? styles.iconBtnOn : null, pressed ? styles.pressed : null]}
              >
                <Pin color={project.pinned ? Colors.heroBg : Colors.heroText} size={15} strokeWidth={2.2} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Eliminar proyecto"
                onPress={() => setConfirmDelete(true)}
                style={({ pressed }) => [styles.iconBtn, pressed ? styles.pressed : null]}
              >
                <Trash2 color={Colors.heroMuted} size={15} strokeWidth={2.2} />
              </Pressable>
            </View>
          </View>

          <View style={styles.heroTitleBlock}>
            <Text style={styles.heroTitle}>{project.title}</Text>
            {project.summary ? <Text style={styles.heroSummary}>{project.summary}</Text> : null}
          </View>

          <Segmented value={tab} options={TABS} onChange={setTab} tone="dark" />
        </HeroCard>

        {tab === 'overview' ? (
          <OverviewTab
            stats={stats}
            pinnedItems={pinnedItems}
            docs={docs}
            onSelectTab={setTab}
            onCreateItem={createItem}
            onOpenItem={openItem}
          />
        ) : null}
        {tab === 'docs' ? (
          <DocsTab docs={docs} onCreateDoc={openCreateDoc} onOpenItem={openItem} onDeleteItem={onDeleteItem} />
        ) : null}
        {tab === 'tasks' ? (
          <TasksTab
            tasks={tasks}
            onQuickAdd={onQuickAddTask}
            onCycleTask={onCycleTask}
            onOpenItem={openItem}
            onSendToToday={onSendToToday}
            onDeleteItem={onDeleteItem}
          />
        ) : null}
        {tab === 'sources' ? (
          <SourcesTab
            project={project}
            links={links}
            intakes={intakes}
            onCopyText={copyText}
            onAddLink={openCreateLink}
            onOpenItem={openItem}
            onConvertIntake={onConvertIntake}
            onDeleteItem={onDeleteItem}
          />
        ) : null}
      </ScrollView>

      <ProjectFormSheet visible={editOpen} mode="edit" initial={project} onClose={closeEdit} onSubmit={onSaveProject} />

      <ConfirmSheet
        visible={confirmDelete}
        title="¿Eliminar este proyecto?"
        body="Se borrarán también todos sus documentos, tareas y enlaces."
        confirmLabel="Eliminar"
        onConfirm={() => void onDeleteProject()}
        onClose={closeDelete}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  content: { paddingHorizontal: Spacing.lg, gap: Spacing.md },
  hero: { padding: 18, gap: 14 },
  heroNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heroActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnOn: { backgroundColor: Colors.surface, borderColor: Colors.surface },
  statusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusBtnText: { ...Type.caption, fontSize: 12, color: Colors.heroText, fontFamily: 'Inter_600SemiBold' },
  heroTitleBlock: { gap: 4 },
  heroTitle: { ...Type.title, fontSize: 25, lineHeight: 30, letterSpacing: -0.6, color: Colors.heroText },
  heroSummary: { ...Type.caption, fontSize: 13.5, lineHeight: 19, color: Colors.heroMuted },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
});
