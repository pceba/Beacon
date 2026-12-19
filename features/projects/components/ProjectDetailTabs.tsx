import React, { memo, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowUp, ArrowUpRight, Copy, ExternalLink, FileText, Link2, Pin, Plus, Sparkles, SquareCheck, Webhook } from 'lucide-react-native';
import { Card } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { SwipeRow } from '../../../components/ui/SwipeRow';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { selection } from '../../../lib/haptics';
import { toast } from '../../../lib/toast';
import { Project, ProjectItem, ProjectItemStatus } from '../../../types/database';
import { formatNumber } from '../../../utils/format';
import { extractProjectTags } from '../docBlocks';
import { parseLinkedTaskId } from '../projectTaskBridge';
import { buildMcpPrompt, buildWebhookSnippet, SOURCE_LABELS, summarizeProject, TASK_STATUS_LABELS } from '../projectStats';

export type SectionTab = 'overview' | 'docs' | 'tasks' | 'sources';

type OverviewProps = {
  stats: ReturnType<typeof summarizeProject>;
  pinnedItems: ProjectItem[];
  docs: ProjectItem[];
  onSelectTab: (tab: SectionTab) => void;
  onCreateItem: (kind: 'doc' | 'link') => void;
  onOpenItem: (itemId: string) => void;
};

export const OverviewTab = memo(({ stats, pinnedItems, docs, onSelectTab, onCreateItem, onOpenItem }: OverviewProps) => (
  <View style={styles.sectionStack}>
    <Card style={styles.overviewCard}>
      <View style={styles.kpiGrid}>
        <Pressable style={styles.kpiTile} onPress={() => onSelectTab('docs')}>
          <Text style={styles.kpiNum}>{formatNumber(stats.docs)}</Text>
          <Text style={styles.kpiLabel}>Docs</Text>
        </Pressable>
        <Pressable style={styles.kpiTile} onPress={() => onSelectTab('tasks')}>
          <Text style={styles.kpiNum}>{formatNumber(stats.tasksDone)}/{formatNumber(stats.tasksTotal)}</Text>
          <Text style={styles.kpiLabel}>Tareas</Text>
        </Pressable>
        <Pressable style={styles.kpiTile} onPress={() => onSelectTab('sources')}>
          <Text style={styles.kpiNum}>{formatNumber(stats.links + stats.intakes)}</Text>
          <Text style={styles.kpiLabel}>Fuentes</Text>
        </Pressable>
      </View>
      {stats.tasksTotal > 0 ? (
        <View style={styles.progressWrap}>
          <View style={styles.progressHead}>
            <Text style={styles.progressLabel}>Progreso de tareas</Text>
            <Text style={styles.progressPct}>{formatNumber(stats.tasksPct)} %</Text>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${stats.tasksPct}%`, backgroundColor: stats.tasksPct >= 100 ? Colors.success : Colors.heroBg },
              ]}
            />
          </View>
        </View>
      ) : null}
    </Card>

    <View style={styles.quickRow}>
      <Pressable onPress={() => onCreateItem('doc')} style={({ pressed }) => [styles.quickBtn, pressed ? styles.pressed : null]}>
        <FileText color={Colors.ink} size={15} strokeWidth={2.2} />
        <Text style={styles.quickBtnText}>Nuevo doc</Text>
      </Pressable>
      <Pressable onPress={() => onSelectTab('tasks')} style={({ pressed }) => [styles.quickBtn, pressed ? styles.pressed : null]}>
        <SquareCheck color={Colors.ink} size={15} strokeWidth={2.2} />
        <Text style={styles.quickBtnText}>Tarea</Text>
      </Pressable>
      <Pressable onPress={() => onCreateItem('link')} style={({ pressed }) => [styles.quickBtn, pressed ? styles.pressed : null]}>
        <Link2 color={Colors.ink} size={15} strokeWidth={2.2} />
        <Text style={styles.quickBtnText}>Enlace</Text>
      </Pressable>
    </View>

    {pinnedItems.length > 0 ? (
      <View style={styles.block}>
        <Text style={styles.blockTitle}>FIJADOS</Text>
        <Card inset>
          {pinnedItems.map((item, idx) => (
            <Pressable
              key={item.id}
              onPress={() => onOpenItem(item.id)}
              style={({ pressed }) => [styles.row, idx === pinnedItems.length - 1 ? styles.rowLast : null, pressed ? styles.pressed : null]}
            >
              <Pin color={Colors.text3} size={14} strokeWidth={2.2} />
              <View style={styles.rowCopy}>
                <Text numberOfLines={1} style={styles.rowTitle}>{item.title}</Text>
                {item.content ? <Text numberOfLines={1} style={styles.rowSub}>{item.content}</Text> : null}
              </View>
            </Pressable>
          ))}
        </Card>
      </View>
    ) : null}

    <View style={styles.block}>
      <View style={styles.blockHead}>
        <Text style={styles.blockTitle}>DOCUMENTOS RECIENTES</Text>
        <Pressable onPress={() => onSelectTab('docs')}>
          <Text style={styles.blockLink}>Ver todos</Text>
        </Pressable>
      </View>
      {docs.length === 0 ? (
        <Card style={styles.emptyMini}>
          <Text style={styles.emptyMiniText}>Aún no hay documentos. Crea la primera página del proyecto.</Text>
        </Card>
      ) : (
        <Card inset>
          {docs.slice(0, 3).map((doc, idx) => (
            <Pressable
              key={doc.id}
              onPress={() => onOpenItem(doc.id)}
              style={({ pressed }) => [styles.row, idx === Math.min(docs.length, 3) - 1 ? styles.rowLast : null, pressed ? styles.pressed : null]}
            >
              <FileText color={Colors.ink} size={15} strokeWidth={2.1} />
              <View style={styles.rowCopy}>
                <Text numberOfLines={1} style={styles.rowTitle}>{doc.title}</Text>
                {doc.content ? <Text numberOfLines={1} style={styles.rowSub}>{doc.content}</Text> : null}
              </View>
            </Pressable>
          ))}
        </Card>
      )}
    </View>
  </View>
));

type DocsProps = {
  docs: ProjectItem[];
  onCreateDoc: () => void;
  onOpenItem: (itemId: string) => void;
  onDeleteItem: (item: ProjectItem) => void;
};

export const DocsTab = memo(({ docs, onCreateDoc, onOpenItem, onDeleteItem }: DocsProps) => {
  const [docTag, setDocTag] = useState<string | null>(null);
  const docTags = useMemo(() => extractProjectTags(docs), [docs]);
  const visibleDocs = useMemo(
    () => (docTag ? docs.filter((doc) => doc.tags.some((t) => t.toLowerCase() === docTag.toLowerCase())) : docs),
    [docTag, docs],
  );

  return (
    <View style={styles.sectionStack}>
      <Pressable onPress={onCreateDoc} style={({ pressed }) => [styles.createBar, pressed ? styles.pressed : null]}>
        <Plus color={Colors.surface} size={16} strokeWidth={2.5} />
        <Text style={styles.createBarText}>Nuevo documento</Text>
      </Pressable>
      {docTags.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagFilterRow}>
          {docTags.map((tag) => {
            const active = docTag?.toLowerCase() === tag.toLowerCase();
            return (
              <Pressable
                key={tag}
                onPress={() => {
                  selection();
                  setDocTag((current) => (current?.toLowerCase() === tag.toLowerCase() ? null : tag));
                }}
                style={[styles.filterPill, active ? styles.filterPillOn : null]}
              >
                <Text style={[styles.filterPillText, active ? styles.filterPillTextOn : null]}>#{tag}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
      {visibleDocs.length === 0 ? (
        <EmptyState
          icon={FileText}
          color={Colors.ink}
          soft={Colors.fill}
          title="Sin documentos"
          body={docTag ? `No hay documentos con #${docTag}.` : 'Crea páginas de notas, especificaciones, resúmenes o listas dentro de este proyecto.'}
        />
      ) : (
        visibleDocs.map((doc) => (
          <SwipeRow key={doc.id} label={`Eliminar ${doc.title}`} onDelete={() => onDeleteItem(doc)}>
            <Pressable onPress={() => onOpenItem(doc.id)}>
              <Card style={styles.docCard}>
                <View style={styles.docHead}>
                  <Text numberOfLines={1} style={styles.docTitle}>{doc.title}</Text>
                  <View style={styles.sourcePill}>
                    <Text style={styles.sourcePillText}>{SOURCE_LABELS[doc.source]}</Text>
                  </View>
                </View>
                {doc.content ? <Text numberOfLines={3} style={styles.docBody}>{doc.content}</Text> : null}
                {doc.tags.length > 0 ? (
                  <View style={styles.tagsRow}>
                    {doc.tags.map((tag) => (
                      <View key={tag} style={styles.tagChip}>
                        <Text style={styles.tagChipText}>#{tag}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </Card>
            </Pressable>
          </SwipeRow>
        ))
      )}
    </View>
  );
});

type TasksProps = {
  tasks: ProjectItem[];
  onQuickAdd: (title: string) => Promise<boolean>;
  onCycleTask: (item: ProjectItem) => void;
  onOpenItem: (itemId: string) => void;
  onSendToToday: (item: ProjectItem) => void;
  onDeleteItem: (item: ProjectItem) => void;
};

export const TasksTab = memo(({ tasks, onQuickAdd, onCycleTask, onOpenItem, onSendToToday, onDeleteItem }: TasksProps) => {
  const [draft, setDraft] = useState('');
  const [filter, setFilter] = useState<'all' | ProjectItemStatus>('all');
  const filteredTasks = useMemo(
    () => (filter === 'all' ? tasks : tasks.filter((item) => item.status === filter)),
    [filter, tasks],
  );

  const submit = async () => {
    const title = draft.trim();
    if (!title) return;
    setDraft('');
    if (!(await onQuickAdd(title))) setDraft(title);
  };

  return (
    <View style={styles.sectionStack}>
      <Card style={styles.taskCard}>
        <View style={styles.draftRow}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={() => void submit()}
            placeholder="Nueva tarea del proyecto…"
            placeholderTextColor={Colors.text4}
            returnKeyType="done"
            style={styles.draftInput}
          />
          {draft.trim().length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Añadir tarea"
              onPress={() => void submit()}
              style={({ pressed }) => [styles.sendBtn, pressed ? styles.pressed : null]}
            >
              <ArrowUp color={Colors.surface} size={15} strokeWidth={2.6} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          {(['all', 'todo', 'doing', 'done'] as const).map((key) => {
            const on = filter === key;
            const label = key === 'all' ? 'Todas' : TASK_STATUS_LABELS[key];
            return (
              <Pressable
                key={key}
                onPress={() => {
                  selection();
                  setFilter(key);
                }}
                style={[styles.filterPill, on ? styles.filterPillOn : null]}
              >
                <Text style={[styles.filterPillText, on ? styles.filterPillTextOn : null]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        {filteredTasks.length === 0 ? (
          <Text style={styles.emptyInline}>No hay tareas en este estado.</Text>
        ) : (
          filteredTasks.map((item, idx) => (
            <SwipeRow key={item.id} label={`Eliminar ${item.title}`} onDelete={() => onDeleteItem(item)}>
              <View style={[styles.taskRow, idx === filteredTasks.length - 1 ? styles.rowLast : null]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Cambiar estado de ${item.title}`}
                  onPress={() => onCycleTask(item)}
                  style={[
                    styles.taskStatePill,
                    item.status === 'done' ? styles.taskDonePill : item.status === 'doing' ? styles.taskDoingPill : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.taskStateText,
                      item.status === 'done' ? styles.taskDoneText : item.status === 'doing' ? styles.taskDoingText : null,
                    ]}
                  >
                    {TASK_STATUS_LABELS[item.status]}
                  </Text>
                </Pressable>
                <Pressable onPress={() => onOpenItem(item.id)} style={styles.taskTitleBtn}>
                  <Text numberOfLines={2} style={[styles.taskTitle, item.status === 'done' ? styles.taskTitleDone : null]}>
                    {item.title}
                  </Text>
                </Pressable>
                {parseLinkedTaskId(item.url) ? (
                  <View style={styles.linkedPill}>
                    <Text style={styles.linkedPillText}>En Hoy</Text>
                  </View>
                ) : item.status !== 'done' ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Enviar ${item.title} a Hoy`}
                    onPress={() => onSendToToday(item)}
                    style={({ pressed }) => [styles.sendTodayBtn, pressed ? styles.pressed : null]}
                  >
                    <ArrowUpRight color={Colors.ink} size={12} strokeWidth={2.4} />
                    <Text style={styles.sendTodayText}>Hoy</Text>
                  </Pressable>
                ) : null}
              </View>
            </SwipeRow>
          ))
        )}
      </Card>
    </View>
  );
});

type SourcesProps = {
  project: Project;
  links: ProjectItem[];
  intakes: ProjectItem[];
  onCopyText: (value: string, label: string) => void;
  onAddLink: () => void;
  onOpenItem: (itemId: string) => void;
  onConvertIntake: (item: ProjectItem, kind: 'doc' | 'task') => void;
  onDeleteItem: (item: ProjectItem) => void;
};

export const SourcesTab = memo(({ project, links, intakes, onCopyText, onAddLink, onOpenItem, onConvertIntake, onDeleteItem }: SourcesProps) => (
  <View style={styles.sectionStack}>
    <Card style={styles.connectorCard}>
      <View style={styles.connectorHead}>
        <Sparkles color={Colors.ink} size={16} strokeWidth={2.2} />
        <Text style={styles.connectorTitle}>Conectar IAs y servicios externos</Text>
      </View>
      <Text style={styles.connectorBody}>
        Trae información a este proyecto directamente desde Claude (MCP) o desde n8n, Make, Zapier y Atajos mediante Webhook.
      </Text>
      <View style={styles.connectorActions}>
        <Pressable
          onPress={() => onCopyText(buildMcpPrompt(project), 'Prompt MCP')}
          style={({ pressed }) => [styles.connectorBtn, pressed ? styles.pressed : null]}
        >
          <Copy color={Colors.ink} size={14} strokeWidth={2.2} />
          <Text style={styles.connectorBtnText}>Copiar prompt Claude MCP</Text>
        </Pressable>
        <Pressable
          onPress={() => onCopyText(buildWebhookSnippet(project), 'Webhook JSON')}
          style={({ pressed }) => [styles.connectorBtn, pressed ? styles.pressed : null]}
        >
          <Webhook color={Colors.ink} size={14} strokeWidth={2.2} />
          <Text style={styles.connectorBtnText}>Copiar Webhook JSON</Text>
        </Pressable>
      </View>
    </Card>

    <View style={styles.block}>
      <View style={styles.blockHead}>
        <Text style={styles.blockTitle}>ENLACES Y APPS ({formatNumber(links.length)})</Text>
        <Pressable onPress={onAddLink}>
          <Text style={styles.blockLink}>Añadir enlace</Text>
        </Pressable>
      </View>
      {links.length === 0 ? (
        <Card style={styles.emptyMini}>
          <Text style={styles.emptyMiniText}>Guarda enlaces a GitHub, Drive, Figma, Notion o documentación clave.</Text>
        </Card>
      ) : (
        <Card inset>
          {links.map((item, idx) => (
            <SwipeRow key={item.id} label={`Eliminar ${item.title}`} onDelete={() => onDeleteItem(item)}>
              <Pressable
                onPress={() => {
                  if (item.url) void Linking.openURL(item.url).catch(() => toast.show({ message: 'URL no válida', kind: 'error' }));
                  else onOpenItem(item.id);
                }}
                style={({ pressed }) => [styles.row, idx === links.length - 1 ? styles.rowLast : null, pressed ? styles.pressed : null]}
              >
                <Link2 color={Colors.ink} size={15} strokeWidth={2.1} />
                <View style={styles.rowCopy}>
                  <Text numberOfLines={1} style={styles.rowTitle}>{item.title}</Text>
                  {item.url ? <Text numberOfLines={1} style={styles.rowSub}>{item.url}</Text> : null}
                </View>
                <ExternalLink color={Colors.text3} size={14} strokeWidth={2.2} />
              </Pressable>
            </SwipeRow>
          ))}
        </Card>
      )}
    </View>

    {intakes.length > 0 ? (
      <View style={styles.block}>
        <Text style={styles.blockTitle}>RECIBIDO DE IAS Y SERVICIOS ({formatNumber(intakes.length)})</Text>
        {intakes.map((item) => (
          <SwipeRow key={item.id} label={`Eliminar ${item.title}`} onDelete={() => onDeleteItem(item)}>
            <Card style={styles.docCard}>
              <View style={styles.docHead}>
                <Text numberOfLines={1} style={styles.docTitle}>{item.title}</Text>
                <View style={styles.sourcePill}>
                  <Text style={styles.sourcePillText}>{SOURCE_LABELS[item.source]}</Text>
                </View>
              </View>
              {item.content ? <Text numberOfLines={3} style={styles.docBody}>{item.content}</Text> : null}
              <View style={styles.intakeActions}>
                <Pressable onPress={() => onConvertIntake(item, 'doc')} style={styles.intakeBtn}>
                  <Text style={styles.intakeBtnText}>Pasar a Doc</Text>
                </Pressable>
                <Pressable onPress={() => onConvertIntake(item, 'task')} style={styles.intakeBtn}>
                  <Text style={styles.intakeBtnText}>Pasar a Tarea</Text>
                </Pressable>
              </View>
            </Card>
          </SwipeRow>
        ))}
      </View>
    ) : null}
  </View>
));

const styles = StyleSheet.create({
  sectionStack: { gap: Spacing.md },
  overviewCard: { padding: 16, gap: 14 },
  kpiGrid: { flexDirection: 'row', gap: 8 },
  kpiTile: {
    flex: 1,
    backgroundColor: Colors.fill,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 2,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  kpiNum: { ...Type.headline, ...tabular, fontSize: 20, lineHeight: 24, color: Colors.ink },
  kpiLabel: { ...Type.caption, fontSize: 11.5, color: Colors.text3 },
  progressWrap: { gap: 6 },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressLabel: { ...Type.caption, fontSize: 12, color: Colors.text2 },
  progressPct: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.ink, fontFamily: 'Inter_600SemiBold' },
  progressTrack: { height: 5, borderRadius: 99, backgroundColor: Colors.track, overflow: 'hidden' },
  progressFill: { height: 5, borderRadius: 99 },
  quickRow: { flexDirection: 'row', gap: 8 },
  quickBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  quickBtnText: { ...Type.caption, fontSize: 13, color: Colors.ink, fontFamily: 'Inter_600SemiBold' },
  block: { gap: 8 },
  blockHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  blockTitle: { ...Type.label, color: Colors.text3, paddingLeft: 2 },
  blockLink: { ...Type.caption, fontSize: 12.5, color: Colors.ink, fontFamily: 'Inter_600SemiBold' },
  emptyMini: { padding: 16 },
  emptyMiniText: { ...Type.caption, fontSize: 13, color: Colors.text3 },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  rowLast: { borderBottomWidth: 0 },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { ...Type.bodyStrong, fontSize: 14.5, color: Colors.ink },
  rowSub: { ...Type.caption, fontSize: 12, color: Colors.text3 },
  createBar: {
    minHeight: 46,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  createBarText: { ...Type.bodyStrong, fontSize: 14.5, color: Colors.surface },
  docCard: { padding: 16, gap: 8 },
  docHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  docTitle: { ...Type.section, fontSize: 16, color: Colors.ink, flex: 1 },
  docBody: { ...Type.body, fontSize: 14, lineHeight: 20, color: Colors.text2 },
  sourcePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.pill, backgroundColor: Colors.fill },
  sourcePillText: { ...Type.caption, fontSize: 11, color: Colors.text2, fontFamily: 'Inter_600SemiBold' },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  tagChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.pill, backgroundColor: Colors.fill },
  tagChipText: { ...Type.caption, fontSize: 11.5, color: Colors.text2 },
  taskCard: { padding: 14, gap: 10 },
  draftRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.fill,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  draftInput: { flex: 1, minHeight: 40, ...Type.body, fontSize: 14.5, color: Colors.ink },
  sendBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.heroBg, alignItems: 'center', justifyContent: 'center' },
  filterRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  filterPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.pill, backgroundColor: Colors.fill },
  filterPillOn: { backgroundColor: Colors.heroBg },
  filterPillText: { ...Type.caption, fontSize: 11.5, color: Colors.text2, fontFamily: 'Inter_600SemiBold' },
  filterPillTextOn: { color: Colors.surface },
  emptyInline: { ...Type.caption, color: Colors.text3, paddingVertical: 8 },
  taskRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  taskStatePill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: Radius.pill, backgroundColor: Colors.fill },
  taskDoingPill: { backgroundColor: Colors.warningSoft },
  taskDonePill: { backgroundColor: Colors.successSoft },
  taskStateText: { ...Type.caption, fontSize: 11, color: Colors.text2, fontFamily: 'Inter_600SemiBold' },
  taskDoingText: { color: Colors.warning },
  taskDoneText: { color: Colors.success },
  taskTitleBtn: { flex: 1, paddingVertical: 8 },
  taskTitle: { ...Type.body, fontSize: 14.5, color: Colors.ink },
  taskTitleDone: { color: Colors.text4, textDecorationLine: 'line-through' },
  linkedPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  linkedPillText: { ...Type.caption, fontSize: 10.5, color: Colors.text2, fontFamily: 'Inter_600SemiBold' },
  sendTodayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  sendTodayText: { ...Type.caption, fontSize: 11, color: Colors.ink, fontFamily: 'Inter_600SemiBold' },
  connectorCard: { padding: 16, gap: 10 },
  connectorHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  connectorTitle: { ...Type.section, fontSize: 15.5, color: Colors.ink },
  connectorBody: { ...Type.caption, fontSize: 13, lineHeight: 19, color: Colors.text2 },
  connectorActions: { gap: 8, marginTop: 2 },
  connectorBtn: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  connectorBtnText: { ...Type.caption, fontSize: 13, color: Colors.ink, fontFamily: 'Inter_600SemiBold' },
  intakeActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  intakeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  intakeBtnText: { ...Type.caption, fontSize: 12, color: Colors.ink, fontFamily: 'Inter_600SemiBold' },
  tagFilterRow: { gap: 6, paddingVertical: 2 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
});
