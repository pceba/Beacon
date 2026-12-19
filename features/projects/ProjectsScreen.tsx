import React, { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, FolderKanban, Inbox, Pin, Plus, Sparkles } from 'lucide-react-native';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { HeroCard } from '../../components/ui/HeroCard';
import { SearchField } from '../../components/ui/SearchField';
import { Segmented } from '../../components/ui/Segmented';
import { Sheet } from '../../components/ui/Sheet';
import { SkeletonBlock } from '../../components/ui/Skeleton';
import { SwipeRow } from '../../components/ui/SwipeRow';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, tabClearance } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { useRefresh } from '../../hooks/useRefresh';
import { selection, success } from '../../lib/haptics';
import { invalidateTables } from '../../lib/query';
import { toast } from '../../lib/toast';
import { getCurrentUserId } from '../../services/authService';
import { createProject, deleteProjectItem, getProjectItems, getProjects, updateProjectItem } from '../../services/projectService';
import { Project, ProjectItem } from '../../types/database';
import { ProjectsStackParamList } from '../../types/navigation';
import { formatNumber } from '../../utils/format';
import { ProjectFormSheet, ProjectFormValues } from './components/ProjectFormSheet';
import { filterProjects, PROJECT_STATUS_LABELS, SOURCE_LABELS, summarizeProject } from './projectStats';

type TabScope = 'active' | 'inbox' | 'all';
type Nav = NativeStackNavigationProp<ProjectsStackParamList, 'ProjectsHomeScreen'>;

const NO_PROJECTS: Project[] = [];
const NO_ITEMS: ProjectItem[] = [];

export const ProjectsScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const [scope, setScope] = useState<TabScope>('active');
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [assignItem, setAssignItem] = useState<ProjectItem | null>(null);

  const projectsQuery = useQuery({
    queryKey: ['projects'],
    queryFn: async () => getProjects(await getCurrentUserId()),
  });

  const itemsQuery = useQuery({
    queryKey: ['project_items'],
    queryFn: async () => getProjectItems(await getCurrentUserId()),
  });

  const projects = projectsQuery.data ?? NO_PROJECTS;
  const allItems = itemsQuery.data ?? NO_ITEMS;
  const loading = projectsQuery.isLoading && !projectsQuery.data;

  const { itemsByProject, inboxItems } = useMemo(() => {
    const map = new Map<string, ProjectItem[]>();
    const inbox: ProjectItem[] = [];
    allItems.forEach((item) => {
      if (!item.project_id) {
        inbox.push(item);
        return;
      }
      const list = map.get(item.project_id) ?? [];
      list.push(item);
      map.set(item.project_id, list);
    });
    return { itemsByProject: map, inboxItems: inbox };
  }, [allItems]);

  const visibleProjects = useMemo(
    () => (scope === 'inbox' ? [] : filterProjects(projects, itemsByProject, scope, query)),
    [itemsByProject, projects, query, scope],
  );

  const visibleInbox = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return inboxItems;
    return inboxItems.filter((item) => `${item.title} ${item.content ?? ''}`.toLowerCase().includes(q));
  }, [inboxItems, query]);

  const reloadAll = useCallback(
    () => Promise.all([projectsQuery.refetch(), itemsQuery.refetch()]),
    [itemsQuery, projectsQuery],
  );
  const { refreshing, onRefresh } = useRefresh(reloadAll);

  const onCreateProject = useCallback(
    async (values: ProjectFormValues): Promise<boolean> => {
      try {
        const userId = await getCurrentUserId();
        const created = await createProject(userId, values);
        void invalidateTables('projects');
        success();
        navigation.navigate('ProjectDetailScreen', { projectId: created.id });
        return true;
      } catch (error) {
        console.error(error);
        toast.show({ message: 'No se ha podido crear el proyecto.', kind: 'error' });
        return false;
      }
    },
    [navigation],
  );
  const closeCreate = useCallback(() => setCreateOpen(false), []);

  const onMoveInboxItem = async (item: ProjectItem, targetProjectId: string) => {
    try {
      const userId = await getCurrentUserId();
      await updateProjectItem(userId, item.id, { project_id: targetProjectId });
      void invalidateTables('project_items', 'projects');
      selection();
      setAssignItem(null);
      toast.show({ message: 'Movido al proyecto', kind: 'success' });
    } catch (error) {
      console.error(error);
      toast.show({ message: 'No se ha podido mover.', kind: 'error' });
    }
  };

  const onDeleteInboxItem = async (item: ProjectItem) => {
    try {
      const userId = await getCurrentUserId();
      await deleteProjectItem(userId, item.id);
      void invalidateTables('project_items');
      toast.show({ message: 'Entrada eliminada' });
    } catch (error) {
      console.error(error);
      toast.show({ message: 'No se ha podido eliminar.', kind: 'error' });
    }
  };

  const segments = useMemo<Array<{ value: TabScope; label: string }>>(
    () => [
      { value: 'active', label: 'Activos' },
      { value: 'inbox', label: inboxItems.length > 0 ? `Bandeja (${formatNumber(inboxItems.length)})` : 'Bandeja' },
      { value: 'all', label: 'Todos' },
    ],
    [inboxItems.length],
  );

  const activeCount = useMemo(() => projects.filter((p) => p.status === 'active').length, [projects]);
  const openProject = useCallback((projectId: string) => navigation.navigate('ProjectDetailScreen', { projectId }), [navigation]);
  const contentStyle = useMemo(() => [styles.content, { paddingBottom: tabClearance(insets.bottom) + 24 }], [insets.bottom]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + Spacing.lg }]}>
      <ScrollView
        contentContainerStyle={contentStyle}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.ink} />}
      >
        <HeroCard accent={Colors.accentGlow} accentOpacity={0.22} style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroCopy}>
              <Text maxFontSizeMultiplier={1.25} style={styles.kicker}>
                {activeCount === 1 ? '1 proyecto activo' : `${formatNumber(activeCount)} proyectos activos`}
              </Text>
              <Text style={styles.title}>Proyectos</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Nuevo proyecto"
              onPress={() => {
                selection();
                setCreateOpen(true);
              }}
              style={({ pressed }) => [styles.newBtn, pressed ? styles.pressed : null]}
            >
              <Plus color={Colors.heroBg} size={15} strokeWidth={2.6} />
              <Text maxFontSizeMultiplier={1.2} style={styles.newBtnText}>Nuevo</Text>
            </Pressable>
          </View>

          <SearchField
            tone="dark"
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar proyectos, páginas o fuentes…"
            accessibilityLabel="Buscar en proyectos"
          />

          <Segmented value={scope} options={segments} onChange={setScope} tone="dark" />
        </HeroCard>

        {loading ? (
          <View style={styles.skeletons}>
            <SkeletonBlock width="100%" height={124} style={{ borderRadius: Radius.lg }} />
            <SkeletonBlock width="100%" height={124} style={{ borderRadius: Radius.lg }} />
          </View>
        ) : scope === 'inbox' ? (
          visibleInbox.length === 0 ? (
            <EmptyState
              icon={Inbox}
              color={Colors.ink}
              soft={Colors.fill}
              title="Bandeja vacía"
              body="Aquí llegan las notas o datos sin proyecto asignado desde Claude MCP, Webhooks o capturas rápidas."
              action={{
                label: 'Añadir entrada',
                onPress: () => navigation.navigate('ProjectDocScreen', { projectId: null, kind: 'intake' }),
              }}
            />
          ) : (
            <View style={styles.list}>
              {visibleInbox.map((item) => (
                <SwipeRow key={item.id} label={`Eliminar ${item.title}`} onDelete={() => void onDeleteInboxItem(item)}>
                  <Card style={styles.inboxCard}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => navigation.navigate('ProjectDocScreen', { projectId: null, itemId: item.id })}
                      style={styles.inboxMain}
                    >
                      <View style={styles.inboxHead}>
                        <Text numberOfLines={1} style={styles.inboxTitle}>{item.title}</Text>
                        <View style={styles.sourcePill}>
                          <Text style={styles.sourcePillText}>{SOURCE_LABELS[item.source]}</Text>
                        </View>
                      </View>
                      {item.content ? <Text numberOfLines={2} style={styles.inboxBody}>{item.content}</Text> : null}
                    </Pressable>
                    {projects.length > 0 ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setAssignItem(item)}
                        style={({ pressed }) => [styles.moveBtn, pressed ? styles.pressed : null]}
                      >
                        <Text style={styles.moveBtnText}>Mover a proyecto</Text>
                        <ChevronRight color={Colors.ink} size={14} strokeWidth={2.3} />
                      </Pressable>
                    ) : null}
                  </Card>
                </SwipeRow>
              ))}
            </View>
          )
        ) : visibleProjects.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            color={Colors.ink}
            soft={Colors.fill}
            title={query.trim() ? 'Sin coincidencias' : 'Crea tu primer proyecto'}
            body={
              query.trim()
                ? 'Prueba con otra palabra clave o revisa todos los proyectos.'
                : 'Organiza documentos, tareas, enlaces y conecta Claude o Webhooks para centralizar información.'
            }
            action={
              query.trim()
                ? { label: 'Limpiar búsqueda', onPress: () => setQuery('') }
                : { label: 'Nuevo proyecto', onPress: () => setCreateOpen(true) }
            }
          />
        ) : (
          <View style={styles.list}>
            {visibleProjects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                items={itemsByProject.get(project.id) ?? NO_ITEMS}
                onOpen={openProject}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <ProjectFormSheet visible={createOpen} mode="create" onClose={closeCreate} onSubmit={onCreateProject} />

      <Sheet visible={Boolean(assignItem)} onClose={() => setAssignItem(null)} label="Mover a proyecto">
        <View style={styles.sheetWrap}>
          <Text style={styles.sheetTitle}>Mover a proyecto</Text>
          {projects.map((project) => (
            <Pressable
              key={project.id}
              onPress={() => assignItem && void onMoveInboxItem(assignItem, project.id)}
              style={({ pressed }) => [styles.assignRow, pressed ? styles.pressed : null]}
            >
              <View style={[styles.badgeMini, { backgroundColor: project.accent || Colors.heroBg }]}>
                <Text style={styles.badgeMiniText}>{project.title.charAt(0).toUpperCase()}</Text>
              </View>
              <Text numberOfLines={1} style={styles.assignTitle}>{project.title}</Text>
              <ChevronRight color={Colors.text3} size={16} />
            </Pressable>
          ))}
        </View>
      </Sheet>
    </View>
  );
};

const ProjectCard = memo(({ project, items, onOpen }: { project: Project; items: ProjectItem[]; onOpen: (projectId: string) => void }) => {
  const stats = useMemo(() => summarizeProject(items), [items]);
  const initial = project.title.trim().charAt(0).toUpperCase() || 'P';
  const handlePress = useCallback(() => onOpen(project.id), [onOpen, project.id]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir proyecto ${project.title}`}
      onPress={handlePress}
      style={({ pressed }) => (pressed ? styles.cardPressed : null)}
    >
      <Card style={styles.projectCard}>
        <View style={styles.projectHead}>
          <View style={[styles.medallion, { backgroundColor: project.accent || Colors.heroBg }]}>
            <Text style={styles.medallionText}>{initial}</Text>
          </View>
          <View style={styles.projectCopy}>
            <View style={styles.projectTitleRow}>
              <Text numberOfLines={1} style={styles.projectTitle}>{project.title}</Text>
              {project.pinned ? <Pin color={Colors.text3} size={13} strokeWidth={2.2} /> : null}
            </View>
            {project.summary ? (
              <Text numberOfLines={1} style={styles.projectSummary}>{project.summary}</Text>
            ) : (
              <Text style={styles.projectSummary}>
                {formatNumber(stats.docs)} docs · {formatNumber(stats.tasksTotal)} tareas · {formatNumber(stats.links + stats.intakes)} fuentes
              </Text>
            )}
          </View>
          <View style={[styles.statusChip, project.status === 'active' ? styles.statusChipActive : null]}>
            <Text style={[styles.statusChipText, project.status === 'active' ? styles.statusChipTextActive : null]}>
              {PROJECT_STATUS_LABELS[project.status]}
            </Text>
          </View>
        </View>

        <View style={styles.metaBar}>
          <Text style={styles.metaText}>{formatNumber(stats.docs)} docs</Text>
          <Text style={styles.metaText}>
            {stats.tasksTotal > 0 ? `${formatNumber(stats.tasksDone)}/${formatNumber(stats.tasksTotal)} tareas` : 'Sin tareas'}
          </Text>
          <Text style={styles.metaText}>{formatNumber(stats.links + stats.intakes)} fuentes</Text>
        </View>

        {stats.tasksTotal > 0 ? (
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${stats.tasksPct}%`, backgroundColor: stats.tasksPct >= 100 ? Colors.success : Colors.heroBg },
              ]}
            />
          </View>
        ) : null}

        {stats.latestExternal ? (
          <View style={styles.externalStrip}>
            <Sparkles color={Colors.ink} size={12} strokeWidth={2.2} />
            <Text numberOfLines={1} style={styles.externalText}>
              {SOURCE_LABELS[stats.latestExternal.source]}: {stats.latestExternal.title}
            </Text>
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  content: { paddingHorizontal: Spacing.lg, gap: Spacing.md },
  hero: { padding: 18, gap: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  heroCopy: { flex: 1, minWidth: 0, gap: 2 },
  kicker: { ...Type.label, ...tabular, fontSize: 10.5, color: Colors.heroSubtle, letterSpacing: 0.9 },
  title: { ...Type.title, fontSize: 28, lineHeight: 33, letterSpacing: -0.7, color: Colors.heroText },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
  },
  newBtnText: { ...Type.bodyStrong, fontSize: 13.5, color: Colors.heroBg },
  skeletons: { gap: Spacing.md },
  list: { gap: Spacing.md },
  cardPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  projectCard: { padding: 16, gap: 12 },
  projectHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  medallion: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  medallionText: { ...Type.bodyStrong, fontSize: 16, color: '#FFFFFF' },
  projectCopy: { flex: 1, minWidth: 0, gap: 2 },
  projectTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  projectTitle: { ...Type.section, fontSize: 16.5, color: Colors.ink, flexShrink: 1 },
  projectSummary: { ...Type.caption, fontSize: 12.5, color: Colors.text3 },
  statusChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.fill,
  },
  statusChipActive: { backgroundColor: Colors.successSoft },
  statusChipText: { ...Type.caption, fontSize: 11, color: Colors.text2, fontFamily: 'Inter_600SemiBold' },
  statusChipTextActive: { color: Colors.success },
  metaBar: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  metaText: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.text3 },
  progressTrack: { height: 4, borderRadius: 99, backgroundColor: Colors.track, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 99 },
  externalStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.sm,
    backgroundColor: Colors.fill,
  },
  externalText: { ...Type.caption, fontSize: 12, color: Colors.text2, flex: 1 },
  inboxCard: { padding: 14, gap: 10 },
  inboxMain: { gap: 4 },
  inboxHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  inboxTitle: { ...Type.bodyStrong, fontSize: 15, color: Colors.ink, flex: 1 },
  sourcePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.pill, backgroundColor: Colors.fill },
  sourcePillText: { ...Type.caption, fontSize: 11, color: Colors.text2, fontFamily: 'Inter_600SemiBold' },
  inboxBody: { ...Type.caption, fontSize: 13, lineHeight: 19, color: Colors.text2 },
  moveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.line,
  },
  moveBtnText: { ...Type.caption, fontSize: 12.5, color: Colors.ink, fontFamily: 'Inter_600SemiBold' },
  sheetWrap: { gap: Spacing.md },
  sheetTitle: { ...Type.headline, fontSize: 20, color: Colors.ink },
  assignRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.fill,
  },
  badgeMini: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  badgeMiniText: { ...Type.caption, color: '#FFFFFF', fontFamily: 'Inter_600SemiBold' },
  assignTitle: { ...Type.bodyStrong, fontSize: 15, color: Colors.ink, flex: 1 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
});
