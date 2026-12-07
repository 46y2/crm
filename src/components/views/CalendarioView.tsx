import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Person as User,
  Envelope as Mail,
  Whatsapp as MessageCircle,
  Lightbulb,
  FileEarmarkText as FileText,
  Plus,
  NodePlus as GitBranchPlus,
  InfoCircle as Info,
  Pencil,
  Trash as Trash2,
  Eye,
  Diagram3 as GitFork,
  Calendar3 as CalendarDays,
  Table as Table2,
  GeoAlt as MapPin,
  ArrowRepeat as Loader2,
  BoxArrowUpRight as ExternalLink,
  Link45deg,
} from 'react-bootstrap-icons';
import { AppData, Entregable, GlobalFilters, Hito, RoadmapChannelId, RoadmapLaneId } from '../../types';
import {
  buildClienteSelectOptions,
  buildProyectoSelectOptions,
  DEFAULT_CATALOG_FALLBACKS,
  extractDriveFileId,
  extractHttpsUrlFromText,
  extractProjectKey,
  formatDateDisplay,
  inferChannel,
  inferLane,
  matchesCommonFilters,
  mergeSelectOptions,
  sanitizeHttpsUrl,
} from '../../services/api';
import {
  ConfirmDeleteModal,
  getStatusAccentTone,
  IconActionBtn,
  ModalShell,
  ModuleHeaderCard,
  SemanticCard,
  StatusDotBadge,
} from '../ui/CardPrimitives';
import { ModalAuditMenuButton } from '../ui/AuditPopover';

interface CalendarioViewProps {
  data: AppData;
  filters: GlobalFilters;
  isSyncing?: boolean;
  externalCreateTrigger?: number;
  externalEditHito?: Hito | null;
  onClearExternalEdit?: () => void;
  onCreateHito: (payload: Omit<Hito, 'id'>) => Promise<void>;
  onUpdateHito: (id: string, updates: Partial<Hito>) => Promise<void>;
  onDeleteHito: (id: string) => Promise<void>;
  onSyncCalendar?: () => Promise<void>;
  onViewEntregable?: (doc: Entregable) => void;
}

const LANES: Array<{ id: RoadmapLaneId; label: string; dot: string }> = [
  { id: 'minuta', label: 'Minuta / Acta', dot: '#71717a' },
  { id: 'benchmark', label: 'Benchmark Report', dot: '#71717a' },
  { id: 'tronco', label: 'Tronco Comercial', dot: '#a1a1aa' },
  { id: 'insumo', label: 'Insumo Cliente', dot: '#71717a' },
  { id: 'propuesta', label: 'Propuesta & Alcance', dot: '#71717a' },
];

const CHANNELS: Record<
  RoadmapChannelId,
  { label: string; iconColor: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }> }
> = {
  lead: { label: 'Lead / Contacto', iconColor: '#6366f1', icon: User },
  mail: { label: 'Mail', iconColor: '#818cf8', icon: Mail },
  whatsapp: { label: 'WhatsApp', iconColor: '#34d399', icon: MessageCircle },
  reunion: { label: 'Reunión / Workshop', iconColor: '#a78bfa', icon: Lightbulb },
  entregable: { label: 'Propuesta / Entregable', iconColor: '#f59e0b', icon: FileText },
};

const STATUS_LIST = ['Todos', 'Confirmado', 'Programado', 'Por Confirmar', 'Rechazado', 'Realizado'];

const STATUS_DOT: Record<string, { color: string; label: string }> = {
  Confirmado: { color: '#22c55e', label: 'Confirmado' },
  Realizado: { color: '#22c55e', label: 'Realizado' },
  Rechazado: { color: '#ef4444', label: 'Rechazado' },
  'Por Confirmar': { color: '#eab308', label: 'Por Confirmar' },
  Programado: { color: '#94a3b8', label: 'Programado' },
};

export const CalendarioView: React.FC<CalendarioViewProps> = ({
  data,
  filters,
  isSyncing = false,
  externalCreateTrigger,
  externalEditHito,
  onClearExternalEdit,
  onCreateHito,
  onUpdateHito,
  onDeleteHito,
  onSyncCalendar,
  onViewEntregable,
}) => {
  const [subView, setSubView] = useState<'roadmap' | 'cronograma' | 'tabla'>('roadmap');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [expandedCluster, setExpandedCluster] = useState(false);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [detailHito, setDetailHito] = useState<Hito | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Hito | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingHitoId, setEditingHitoId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [cyclingStatus, setCyclingStatus] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);

  const [formState, setFormState] = useState({
    titulo: '',
    cliente: '',
    proyecto: '',
    fecha: '2026-12-04',
    bloque: '10:00 - 11:00',
    tipoEvento: 'Reunión Comercial',
    lane: 'tronco' as RoadmapLaneId,
    channel: 'reunion' as RoadmapChannelId,
    estado: 'Programado',
    ubicacion: 'Google Meet',
    participantes: '',
    notas: '',
    mapsUrl: '',
  });

  const createTipoEventoOptions = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.tiposEvento, DEFAULT_CATALOG_FALLBACKS.tiposEvento),
    [data.sheetOptions?.tiposEvento]
  );

  const editTipoEventoOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.tiposEvento,
        DEFAULT_CATALOG_FALLBACKS.tiposEvento,
        formState.tipoEvento,
        Boolean(editingHitoId)
      ),
    [data.sheetOptions?.tiposEvento, formState.tipoEvento, editingHitoId]
  );

  const formEstadoOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.estadosHito,
        DEFAULT_CATALOG_FALLBACKS.estadosHito,
        formState.estado,
        Boolean(editingHitoId)
      ),
    [data.sheetOptions?.estadosHito, formState.estado, editingHitoId]
  );

  const ubicacionOptions = useMemo(
    () =>
      data.sheetOptions?.ubicaciones && data.sheetOptions.ubicaciones.length > 0
        ? data.sheetOptions.ubicaciones
        : DEFAULT_CATALOG_FALLBACKS.ubicaciones,
    [data.sheetOptions?.ubicaciones]
  );

  const formClienteOptions = useMemo(
    () => buildClienteSelectOptions(data, formState.cliente, Boolean(editingHitoId)),
    [data, formState.cliente, editingHitoId]
  );

  const formProyectoOptions = useMemo(
    () => buildProyectoSelectOptions(data, formState.cliente, formState.proyecto, Boolean(editingHitoId)),
    [data, formState.cliente, formState.proyecto, editingHitoId]
  );

  useEffect(() => {
    if (externalCreateTrigger && externalCreateTrigger > 0) {
      openAddModal();
    }
  }, [externalCreateTrigger]);

  useEffect(() => {
    if (externalEditHito) {
      openEditModal(externalEditHito);
      onClearExternalEdit?.();
    }
  }, [externalEditHito]);

  const baseEvents = useMemo(
    () =>
      data.calendario
        .filter((h) =>
          matchesCommonFilters(
            h as unknown as Record<string, unknown>,
            filters,
            data.proyectos,
            `${h.id} ${h.cliente} ${h.proyecto} ${h.titulo} ${h.tipoEvento} ${h.notas}`
          )
        )
        .map((h) => ({
          ...h,
          lane: h.lane || inferLane(h),
          channel: h.channel || inferChannel(h),
        }))
        .sort((a, b) => a.fecha.localeCompare(b.fecha)),
    [data.calendario, data.proyectos, filters]
  );

  const filteredEvents = useMemo(() => {
    if (statusFilter === 'Todos') return baseEvents;
    return baseEvents.filter((h) => h.estado.toLowerCase() === statusFilter.toLowerCase());
  }, [baseEvents, statusFilter]);

  const resolveHitoDoc = (h: Hito): { url: string; entregable: Entregable | null } => {
    const directUrl = sanitizeHttpsUrl(h.mapsUrl) || extractHttpsUrlFromText(h.notas);
    const directFileId = extractDriveFileId(directUrl);

    const matchedEntregable =
      data.entregables.find((doc) => {
        if (directUrl) {
          const docFileId = doc.driveFileId || extractDriveFileId(doc.driveUrl);
          if (directFileId && docFileId && directFileId === docFileId) return true;
          if (doc.driveUrl && sanitizeHttpsUrl(doc.driveUrl) === directUrl) return true;
        }
        const hTitle = String(h.titulo || '').trim().toLowerCase();
        const dTitle = String(doc.titulo || '').trim().toLowerCase();
        const sameCli =
          !h.cliente ||
          !doc.cliente ||
          h.cliente.trim().toLowerCase() === doc.cliente.trim().toLowerCase();
        return Boolean(sameCli && dTitle.length > 3 && (hTitle === dTitle || hTitle.startsWith(`${dTitle} (`)));
      }) || null;

    return {
      url: directUrl || sanitizeHttpsUrl(matchedEntregable?.driveUrl || ''),
      entregable: matchedEntregable,
    };
  };

  const openAddModal = (preset?: Partial<Hito>) => {
    setEditingHitoId(null);
    const defaultEstado =
      mergeSelectOptions(data.sheetOptions?.estadosHito, DEFAULT_CATALOG_FALLBACKS.estadosHito).find(
        (s) => s.toLowerCase() === 'programado'
      ) ||
      mergeSelectOptions(data.sheetOptions?.estadosHito, DEFAULT_CATALOG_FALLBACKS.estadosHito)[0] ||
      'Programado';
    const rawProyKey = extractProjectKey(preset?.proyecto || filters.proyecto || '').toLowerCase();
    const matchedProy = rawProyKey
      ? data.proyectos.find(
          (p) =>
            p.id.toLowerCase() === rawProyKey ||
            p.iniciativa.toLowerCase() === (preset?.proyecto || filters.proyecto || '').trim().toLowerCase()
        )
      : null;
    setFormState({
      titulo: '',
      cliente: preset?.cliente || filters.cliente || matchedProy?.cliente || data.clientes[0]?.empresa || '',
      proyecto: matchedProy ? matchedProy.id : preset?.proyecto || filters.proyecto || '',
      fecha: preset?.fecha || new Date().toISOString().slice(0, 10),
      bloque: '10:00 - 11:00',
      tipoEvento:
        preset?.tipoEvento ||
        createTipoEventoOptions[0] ||
        DEFAULT_CATALOG_FALLBACKS.tiposEvento[0],
      lane: preset?.lane || 'tronco',
      channel: preset?.channel || 'reunion',
      estado: defaultEstado,
      ubicacion: ubicacionOptions[0] || 'Google Meet',
      participantes: '',
      notas: '',
      mapsUrl: sanitizeHttpsUrl(preset?.mapsUrl || ''),
    });
    setFormOpen(true);
  };

  const openEditModal = (h: Hito) => {
    setEditingHitoId(h.id);
    const rawProyKey = extractProjectKey(h.proyecto || '').toLowerCase();
    const matchedProy = rawProyKey
      ? data.proyectos.find(
          (p) =>
            p.id.toLowerCase() === rawProyKey ||
            p.iniciativa.toLowerCase() === (h.proyecto || '').trim().toLowerCase()
        )
      : null;
    setFormState({
      titulo: h.titulo,
      cliente: h.cliente,
      proyecto: matchedProy ? matchedProy.id : h.proyecto || '',
      fecha: h.fecha,
      bloque: h.bloque || '10:00 - 11:00',
      tipoEvento: h.tipoEvento || createTipoEventoOptions[0] || 'Reunión Comercial',
      lane: h.lane || inferLane(h),
      channel: h.channel || inferChannel(h),
      estado: h.estado || 'Programado',
      ubicacion: h.ubicacion || ubicacionOptions[0] || 'Google Meet',
      participantes: h.participantes || '',
      notas: h.notas || '',
      mapsUrl: sanitizeHttpsUrl(h.mapsUrl) || extractHttpsUrlFromText(h.notas),
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Omit<Hito, 'id'> = {
        fecha: formState.fecha,
        bloque: formState.bloque,
        cliente: formState.cliente.trim(),
        proyecto: formState.proyecto.trim(),
        tipoEvento: formState.tipoEvento,
        titulo: formState.titulo.trim(),
        participantes: formState.participantes.trim(),
        estado: formState.estado,
        notas: formState.notas.trim(),
        ubicacion: formState.ubicacion.trim(),
        mapsUrl: sanitizeHttpsUrl(formState.mapsUrl),
        syncCalendar: 'Programado',
        lane: formState.lane,
        channel: formState.channel,
      };
      if (editingHitoId) {
        await onUpdateHito(editingHitoId, payload);
      } else {
        await onCreateHito(payload);
      }
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleCycleStatus = async (h: Hito) => {
    setCyclingStatus(true);
    try {
      const order = mergeSelectOptions(
        data.sheetOptions?.estadosHito,
        DEFAULT_CATALOG_FALLBACKS.estadosHito
      );
      const idx = order.findIndex((s) => s.toLowerCase() === h.estado.toLowerCase());
      const nextStatus = order[(idx + 1) % order.length];
      await onUpdateHito(h.id, { estado: nextStatus });
      setDetailHito((prev) => (prev && prev.id === h.id ? { ...prev, estado: nextStatus } : prev));
    } finally {
      setCyclingStatus(false);
    }
  };

  // Drag-to-scroll for Roadmap canvas
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || subView !== 'roadmap') return;

    let isDown = false;
    let hasDragged = false;
    let startX = 0;
    let scrollLeft = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isDown = true;
      hasDragged = false;
      startX = e.clientX;
      scrollLeft = el.scrollLeft;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDown) return;
      const dx = e.clientX - startX;
      if (!hasDragged && Math.abs(dx) > 5) {
        hasDragged = true;
        el.classList.add('is-dragging');
      }
      if (hasDragged) {
        el.scrollLeft = scrollLeft - dx;
      }
    };

    const stopDrag = () => {
      if (!isDown) return;
      isDown = false;
      if (hasDragged) {
        setTimeout(() => {
          el.classList.remove('is-dragging');
          hasDragged = false;
        }, 40);
      } else {
        el.classList.remove('is-dragging');
      }
    };

    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
    };
  }, [subView, filteredEvents.length]);

  // Roadmap Layout Math (Regla: si existe un único elemento o no hay cluster válido, no se puede contraer)
  const clusterChildrenIds = new Set(['HIT-002', 'HIT-003', 'HIT-004']);
  const hasClusterRoot = filteredEvents.some((e) => Boolean(e.cluster));
  const hasClusterChildren = filteredEvents.some((e) => clusterChildrenIds.has(e.id));
  const collapsedCandidates = filteredEvents.filter((e) => !clusterChildrenIds.has(e.id));
  const canCollapseCluster =
    filteredEvents.length > 1 &&
    hasClusterRoot &&
    hasClusterChildren &&
    collapsedCandidates.length >= 1 &&
    collapsedCandidates.length < filteredEvents.length;

  const visibleRoadmapEvents =
    !canCollapseCluster || expandedCluster ? filteredEvents : collapsedCandidates;

  const laneIndexMap: Record<RoadmapLaneId, number> = {
    minuta: 0,
    benchmark: 1,
    tronco: 2,
    insumo: 3,
    propuesta: 4,
  };
  const rowHeight = 98;
  const topOffset = 50;
  const colWidth = 166;
  const leftOffset = 82;
  const svgWidth = Math.max(900, leftOffset + visibleRoadmapEvents.length * colWidth + 95);
  const svgHeight = topOffset + LANES.length * rowHeight + 42;
  const trunkY = topOffset + 2 * rowHeight;

  const nodes = visibleRoadmapEvents.map((ev, idx) => {
    const laneIdx = laneIndexMap[ev.lane || 'tronco'] ?? 2;
    return {
      ...ev,
      x: leftOffset + idx * colWidth,
      y: topOffset + laneIdx * rowHeight,
    };
  });

  // Grouped for Cronograma
  const groupedByDate = useMemo(() => {
    const map: Record<string, Hito[]> = {};
    filteredEvents.forEach((ev) => {
      (map[ev.fecha] = map[ev.fecha] || []).push(ev);
    });
    return Object.entries(map);
  }, [filteredEvents]);

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      {/* Top Bar: Standard Header + Status Filters Sub-Toolbar */}
      <ModuleHeaderCard
        accent="indigo"
        title={`Calendario, Hitos & Roadmap (${filteredEvents.length})`}
        subtitle="Cronograma operativo, tabla de seguimiento y Customer Journey bifurcado"
        actions={
          <>
            <div className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setSubView('cronograma')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  subView === 'cronograma'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Cronograma</span>
              </button>
              <button
                type="button"
                onClick={() => setSubView('tabla')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  subView === 'tabla'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Tabla</span>
              </button>
              <button
                type="button"
                onClick={() => setSubView('roadmap')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  subView === 'roadmap'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <GitFork className="w-3.5 h-3.5" />
                <span>Roadmap / Journey</span>
              </button>
            </div>

            {onSyncCalendar && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void onSyncCalendar()}
                title="Sincronizar hitos bidireccionalmente con Google Calendar"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] text-xs font-semibold transition cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Loader2 className={`w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA] ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar Calendar'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openAddModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Agendar Hito</span>
            </button>
          </>
        }
        subToolbar={
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_LIST.map((st) => {
              const count =
                st === 'Todos'
                  ? baseEvents.length
                  : baseEvents.filter((e) => e.estado.toLowerCase() === st.toLowerCase()).length;
              const active = statusFilter === st;
              const dotMeta = STATUS_DOT[st];
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition border cursor-pointer whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                      : 'bg-[var(--bg-well)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {dotMeta && (
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: dotMeta.color }} />
                  )}
                  <span>
                    {st} ({count})
                  </span>
                </button>
              );
            })}
          </div>
        }
      />

      {/* MAIN VIEW PANEL */}
      <SemanticCard accent="neutral" className="p-4 sm:p-5 overflow-visible">
        {subView === 'roadmap' && (
          <div className="space-y-5">
            {/* Header */}
            <div className="space-y-1 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight">
                  Journey &amp; Entregables Outside Co.
                </h3>
                <span aria-hidden="true" className="text-[var(--ink-muted)] text-xs">·</span>
                <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                  Mapa de Proceso &amp; Bifurcación
                </span>
              </div>
              <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                Nace en un contacto inicial, avanza por el tronco comercial y se bifurca por cada entregable o hito. Arrastra horizontalmente para navegar o pasa el cursor sobre cualquier nodo.
              </p>
            </div>

            {/* Swimlanes Canvas */}
            <div className="flex border border-[var(--border-subtle)] rounded-2xl bg-[var(--bg-well)] overflow-visible">
              {/* Fixed Lane Labels */}
              <div className="w-32 sm:w-44 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-l-2xl z-10">
                {LANES.map((l) => (
                  <div
                    key={l.id}
                    style={{ height: `${rowHeight}px` }}
                    className="px-3 sm:px-4 flex items-center gap-2 border-b border-[var(--border-subtle)] last:border-b-0"
                  >
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: l.dot }} />
                    <span className="text-[11px] sm:text-xs font-semibold text-[var(--ink-primary)] leading-tight">
                      {l.label}
                    </span>
                  </div>
                ))}
                <div className="h-11 flex items-center px-3 sm:px-4 text-[10px] uppercase tracking-wider text-[var(--ink-muted)] font-semibold">
                  Cronología
                </div>
              </div>

              {/* Scrollable SVG + Nodes */}
              <div
                ref={canvasRef}
                className="flex-1 overflow-x-auto custom-scrollbar drag-scroll-canvas relative rounded-r-2xl"
                style={{ minHeight: `${svgHeight + 44}px` }}
              >
                <div style={{ width: `${svgWidth}px`, height: `${svgHeight}px` }} className="relative select-none">
                  <svg width={svgWidth} height={svgHeight} className="absolute inset-0 pointer-events-none">
                    {/* Alternating vertical bands */}
                    {nodes.map(
                      (n, idx) =>
                        idx % 2 === 0 && (
                          <rect
                            key={`band-${n.id}`}
                            x={n.x - 52}
                            y={12}
                            width={104}
                            height={svgHeight - 52}
                            rx={12}
                            fill="currentColor"
                            className="text-stone-400/10 dark:text-slate-400/5"
                          />
                        )
                    )}

                    {/* Horizontal lane guides */}
                    {LANES.map((l, idx) => (
                      <line
                        key={`guide-${l.id}`}
                        x1={0}
                        y1={topOffset + idx * rowHeight}
                        x2={svgWidth}
                        y2={topOffset + idx * rowHeight}
                        stroke="currentColor"
                        className="text-stone-400/20 dark:text-slate-600/25"
                        strokeWidth={1}
                        strokeDasharray={l.id === 'tronco' ? '0' : '3 4'}
                      />
                    ))}

                    {/* Commercial Trunk Line */}
                    {nodes.length > 0 && (
                      <line
                        x1={nodes[0].x}
                        y1={trunkY}
                        x2={nodes[nodes.length - 1].x}
                        y2={trunkY}
                        stroke="currentColor"
                        className="text-stone-700 dark:text-white journey-line"
                        strokeOpacity={0.48}
                        strokeWidth={1.3}
                        strokeLinecap="round"
                      />
                    )}

                    {/* Horizontal continuity in same lane */}
                    {nodes.map((a, i) => {
                      if (i >= nodes.length - 1) return null;
                      const b = nodes[i + 1];
                      if (a.lane === b.lane && a.lane !== 'tronco') {
                        return (
                          <line
                            key={`cont-${a.id}-${b.id}`}
                            x1={a.x}
                            y1={a.y}
                            x2={b.x}
                            y2={b.y}
                            stroke="currentColor"
                            className="text-stone-700 dark:text-white journey-line"
                            strokeOpacity={0.42}
                            strokeWidth={1.25}
                          />
                        );
                      }
                      return null;
                    })}

                    {/* Bezier branches from Trunk */}
                    {nodes.map((n, idx) => {
                      if (n.lane === 'tronco') return null;
                      const prevSameLane = idx > 0 && nodes[idx - 1].lane === n.lane;
                      if (prevSameLane) return null;
                      const startX = Math.max(leftOffset, n.x - colWidth * 0.62);
                      const midX = (startX + n.x) / 2;
                      const isHovered = hoveredNodeId === n.id;
                      return (
                        <path
                          key={`branch-${n.id}`}
                          d={`M ${startX} ${trunkY} C ${midX} ${trunkY}, ${midX} ${n.y}, ${n.x} ${n.y}`}
                          fill="none"
                          stroke="currentColor"
                          className="text-stone-700 dark:text-white journey-line"
                          strokeOpacity={isHovered ? 0.92 : 0.42}
                          strokeWidth={isHovered ? 1.8 : 1.25}
                          strokeLinecap="round"
                        />
                      );
                    })}
                  </svg>

                  {/* Interactive Nodes */}
                  {nodes.map((n, idx) => {
                    const ch = CHANNELS[n.channel || 'entregable'] || CHANNELS.entregable;
                    const ChIcon = ch.icon;
                    const stDot = STATUS_DOT[n.estado] || STATUS_DOT.Programado;
                    const isClusterRoot = canCollapseCluster && Boolean(n.cluster) && !expandedCluster;
                    const openUpwards = n.lane === 'propuesta';
                    const docRef = resolveHitoDoc(n);

                    return (
                      <React.Fragment key={n.id}>
                        <div
                          onMouseEnter={() => setHoveredNodeId(n.id)}
                          onMouseLeave={() => setHoveredNodeId(null)}
                          style={{ left: `${n.x}px`, top: `${n.y}px` }}
                          className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-20 hover:z-40"
                        >
                          {isClusterRoot ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setExpandedCluster(true)}
                                className="relative w-11 h-11 rounded-full border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-indigo-500 flex items-center justify-center transition shadow-md cursor-pointer"
                              >
                                <span className="absolute inset-0 rounded-full border border-indigo-400/30 node-pulse" />
                                <ChIcon className="w-4 h-4" style={{ color: ch.iconColor }} />
                                <span className="absolute -top-1.5 -right-2 px-1.5 rounded-full bg-[var(--ink-primary)] text-[var(--bg-canvas)] text-[10px] font-bold shadow">
                                  +{(n.clusterCount || 4) - 1}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setExpandedCluster(true)}
                                className="mt-1.5 text-[11px] font-semibold text-[var(--ink-primary)] whitespace-nowrap cursor-pointer"
                              >
                                {n.clusterCount || 4} eventos (Expandir)
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setDetailHito(n)}
                                title={`${n.titulo} · ${n.estado}${docRef.url ? ' · Con documento vinculado' : ''}`}
                                className="relative w-10 h-10 rounded-full border border-[var(--border-strong)] group-hover:ring-4 group-hover:ring-indigo-500/15 bg-[var(--bg-surface)] flex items-center justify-center transition shadow-md cursor-pointer"
                              >
                                <ChIcon className="w-4 h-4" style={{ color: ch.iconColor }} />
                                <span
                                  style={{ background: stDot.color }}
                                  title={`Estado: ${n.estado}`}
                                  className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-[var(--bg-well)]"
                                />
                                {docRef.url && (
                                  <span
                                    title="Documento vinculado"
                                    className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center ring-2 ring-[var(--bg-well)] shadow-xs"
                                  >
                                    <Link45deg className="w-2.5 h-2.5" />
                                  </span>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDetailHito(n)}
                                className="mt-1.5 max-w-[136px] truncate text-[11px] font-semibold text-[var(--ink-primary)] text-center cursor-pointer"
                              >
                                {n.titulo}
                              </button>
                            </>
                          )}

                          {/* Floating Hover Quick Menu */}
                          <div
                            className={`invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all duration-150 absolute left-1/2 -translate-x-1/2 ${
                              openUpwards ? 'bottom-full pb-1.5' : 'top-full pt-1.5'
                            } z-50`}
                          >
                            <div className="w-48 rounded-xl bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-strong)] p-1 shadow-2xl text-left">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openAddModal({
                                    cliente: n.cliente,
                                    proyecto: n.proyecto,
                                    fecha: n.fecha,
                                    lane: n.lane,
                                  });
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                              >
                                <GitBranchPlus className="w-3.5 h-3.5 text-indigo-500" />
                                <span>Agregar Hito</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDetailHito(n);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                              >
                                <Info className="w-3.5 h-3.5 text-sky-500" />
                                <span>Detalle</span>
                              </button>
                              {docRef.url && (
                                <a
                                  href={docRef.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-indigo-600 dark:text-[#BFB2EA] hover:bg-[var(--bg-elevated)] cursor-pointer"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>Abrir Documento</span>
                                </a>
                              )}
                              {docRef.entregable && onViewEntregable && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onViewEntregable(docRef.entregable!);
                                  }}
                                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:bg-[var(--bg-elevated)] cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Ver en Visor</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditModal(n);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5 text-[var(--ink-secondary)]" />
                                <span>Editar</span>
                              </button>
                              <div className="my-1 border-t border-[var(--border-subtle)]" />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteTarget(n);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Eliminar</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Timeline Footer */}
                        <div
                          style={{ left: `${n.x}px`, bottom: '8px' }}
                          className="absolute -translate-x-1/2 text-center whitespace-nowrap"
                        >
                          <span className="block text-[11px] font-mono font-medium text-[var(--ink-secondary)]">
                            {formatDateDisplay(n.fecha)}
                          </span>
                          {idx === 0 && canCollapseCluster && (
                            <button
                              type="button"
                              onClick={() => setExpandedCluster((v) => !v)}
                              className="text-[10px] font-semibold text-indigo-600 dark:text-[#BFB2EA] hover:underline cursor-pointer"
                            >
                              {expandedCluster ? '− Contraer' : '+ Expandir'}
                            </button>
                          )}
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {subView === 'cronograma' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[var(--ink-primary)]">
                  Cronograma Operativo por Fecha
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Secuencia cronológica de hitos, minutas, benchmarks y propuestas
                </p>
              </div>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[var(--bg-well)] border border-[var(--border-subtle)] self-start sm:self-auto">
                {filteredEvents.length} hitos visibles
              </span>
            </div>

            {groupedByDate.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--ink-muted)]">
                Sin hitos para el filtro seleccionado.
              </div>
            ) : (
              <div className="space-y-6">
                {groupedByDate.map(([date, items]) => (
                  <div key={date} className="relative pl-6 border-l border-[var(--border-strong)] space-y-3">
                    <div className="flex items-center gap-2 -ml-[30px]">
                      <span className="w-3 h-3 rounded-full bg-indigo-500 ring-4 ring-[var(--bg-surface)]" />
                      <span className="text-xs font-mono font-bold text-[var(--ink-primary)] bg-[var(--bg-well)] px-2.5 py-0.5 rounded-md border border-[var(--border-subtle)]">
                        {formatDateDisplay(date)}
                      </span>
                      <span className="text-[11px] text-[var(--ink-muted)]">({items.length} eventos)</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {items.map((ev) => {
                        const lane = LANES.find((l) => l.id === ev.lane) || LANES[2];
                        const ch = CHANNELS[ev.channel || 'entregable'] || CHANNELS.entregable;
                        const ChIcon = ch.icon;
                        const docRef = resolveHitoDoc(ev);
                        return (
                          <SemanticCard
                            key={ev.id}
                            accent={getStatusAccentTone(ev.estado)}
                            hoverable
                            onClick={() => setDetailHito(ev)}
                            className="p-3.5 cursor-pointer space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-semibold text-[var(--ink-muted)]">
                                {lane.label}
                              </span>
                              <StatusDotBadge label={ev.estado} />
                            </div>
                            <div className="flex items-start gap-2.5">
                              <div className="w-8 h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-well)] flex items-center justify-center shrink-0">
                                <ChIcon className="w-4 h-4" style={{ color: ch.iconColor }} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <h4 className="text-xs font-bold text-[var(--ink-primary)] truncate">
                                  {ev.titulo}
                                </h4>
                                <p className="text-[11px] text-[var(--ink-secondary)] truncate">{ev.cliente}</p>
                              </div>
                            </div>
                            <div
                              className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                                {ev.bloque || '—'}
                              </span>
                              <div className="flex items-center gap-1">
                                {docRef.url && (
                                  <IconActionBtn
                                    icon={ExternalLink}
                                    tone="indigo"
                                    title="Abrir documento vinculado"
                                    href={docRef.url}
                                  />
                                )}
                                {docRef.entregable && onViewEntregable && (
                                  <IconActionBtn
                                    icon={Eye}
                                    tone="sky"
                                    title="Abrir en Visor"
                                    onClick={() => onViewEntregable(docRef.entregable!)}
                                  />
                                )}
                                <IconActionBtn
                                  icon={Eye}
                                  tone="sky"
                                  title="Ver detalle"
                                  onClick={() => setDetailHito(ev)}
                                />
                                <IconActionBtn
                                  icon={Pencil}
                                  title="Editar hito"
                                  onClick={() => openEditModal(ev)}
                                />
                                <IconActionBtn
                                  icon={Trash2}
                                  tone="rose"
                                  title="Eliminar hito"
                                  onClick={() => setDeleteTarget(ev)}
                                />
                              </div>
                            </div>
                          </SemanticCard>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {subView === 'tabla' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight">
                Tabla de Hitos &amp; Entregables
              </h3>
              <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                Vista tabular sincronizada con el Journey y filtros globales
              </p>
            </div>

            <div className="overflow-x-auto custom-scrollbar border border-[var(--border-subtle)] rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-well)] border-b border-[var(--border-subtle)] text-[var(--ink-muted)] uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Fecha</th>
                    <th className="py-3 px-4">Hito / Entregable</th>
                    <th className="py-3 px-4">Cliente</th>
                    <th className="py-3 px-4">Carril</th>
                    <th className="py-3 px-4">Canal</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredEvents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[var(--ink-muted)]">
                        Sin hitos visibles.
                      </td>
                    </tr>
                  ) : (
                    filteredEvents.map((ev) => {
                      const lane = LANES.find((l) => l.id === ev.lane) || LANES[2];
                      const ch = CHANNELS[ev.channel || 'entregable'] || CHANNELS.entregable;
                      const ChIcon = ch.icon;
                      const docRef = resolveHitoDoc(ev);
                      return (
                        <tr
                          key={ev.id}
                          onClick={() => setDetailHito(ev)}
                          className="hover:bg-[var(--bg-elevated)]/60 transition cursor-pointer"
                        >
                          <td className="py-3 px-4 font-mono text-[var(--ink-secondary)] whitespace-nowrap">
                            {formatDateDisplay(ev.fecha)}
                          </td>
                          <td className="py-3 px-4 font-semibold text-[var(--ink-primary)]">
                            <div className="flex items-center gap-1.5">
                              <span>{ev.titulo}</span>
                              {docRef.url && (
                                <a
                                  href={docRef.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  title="Abrir documento vinculado"
                                  className="text-indigo-600 dark:text-[#BFB2EA] hover:opacity-80 shrink-0"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[var(--ink-secondary)] whitespace-nowrap">{ev.cliente}</td>
                          <td className="py-3 px-4 text-[var(--ink-muted)] whitespace-nowrap">{lane.label}</td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
                              <ChIcon className="w-3.5 h-3.5" style={{ color: ch.iconColor }} />
                              <span>{ch.label}</span>
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StatusDotBadge label={ev.estado} />
                          </td>
                          <td
                            className="py-3 px-4 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              {docRef.url && (
                                <IconActionBtn
                                  icon={ExternalLink}
                                  tone="indigo"
                                  title="Abrir documento vinculado"
                                  href={docRef.url}
                                />
                              )}
                              <IconActionBtn
                                icon={Eye}
                                tone="sky"
                                title="Detalle"
                                onClick={() => setDetailHito(ev)}
                              />
                              <IconActionBtn
                                icon={Pencil}
                                title="Editar"
                                onClick={() => openEditModal(ev)}
                              />
                              <IconActionBtn
                                icon={Trash2}
                                tone="rose"
                                title="Eliminar"
                                onClick={() => setDeleteTarget(ev)}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </SemanticCard>

      {/* HITO DETAIL MODAL (WITH STATUS CYCLE & EDIT BUTTON) */}
      <ModalShell
        open={Boolean(detailHito)}
        onClose={() => setDetailHito(null)}
        title={detailHito?.titulo || ''}
        subtitle={
          detailHito
            ? `${LANES.find((l) => l.id === (detailHito.lane || inferLane(detailHito)))?.label || 'Tronco'} · ${
                detailHito.id
              }`
            : ''
        }
        headerActions={
          detailHito ? (
            <ModalAuditMenuButton entityType="hito" entityId={detailHito.id} />
          ) : undefined
        }
      >
        {detailHito && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 bg-[var(--bg-well)] p-3.5 rounded-xl border border-[var(--border-subtle)]">
              <div>
                <span className="text-[var(--ink-muted)] block">Cliente / Cuenta</span>
                <span className="font-bold text-[var(--ink-primary)] mt-0.5 block">{detailHito.cliente}</span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Fecha &amp; Bloque</span>
                <span className="font-mono font-bold text-[var(--ink-primary)] mt-0.5 block">
                  {formatDateDisplay(detailHito.fecha)} {detailHito.bloque ? `· ${detailHito.bloque}` : ''}
                </span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Canal / Ubicación</span>
                <span className="font-semibold text-[var(--ink-primary)] mt-0.5 inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                  {detailHito.ubicacion || CHANNELS[detailHito.channel || 'reunion'].label}
                </span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Estado</span>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <StatusDotBadge label={detailHito.estado} />
                  <span className="text-[10px] font-medium text-[var(--ink-muted)]">
                    {detailHito.googleEventId || detailHito.syncCalendar === 'Sincronizado'
                      ? 'Sincronizado con Google Calendar'
                      : 'Solo CRM'}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[var(--ink-secondary)] font-semibold">Nota / Respaldo:</span>
              <p className="text-[var(--ink-primary)] bg-[var(--bg-well)] p-3 rounded-xl border border-[var(--border-subtle)] leading-relaxed break-words">
                {detailHito.notas || 'Sin notas registradas.'}
              </p>
            </div>

            {(() => {
              const docRef = resolveHitoDoc(detailHito);
              if (!docRef.url && !docRef.entregable) return null;
              return (
                <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Link45deg className="w-4 h-4 text-indigo-600 dark:text-[#BFB2EA] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-[var(--ink-primary)] truncate">
                        {docRef.entregable?.titulo || 'Documento / Enlace Vinculado'}
                      </div>
                      {docRef.url && (
                        <div className="text-[10px] text-[var(--ink-muted)] truncate max-w-[260px]">
                          {docRef.url}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {docRef.entregable && onViewEntregable && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = docRef.entregable!;
                          setDetailHito(null);
                          onViewEntregable(target);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sky-600 dark:text-sky-400 text-[11px] font-semibold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ver en Visor</span>
                      </button>
                    )}
                    {docRef.url && (
                      <a
                        href={docRef.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir Documento</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={cyclingStatus}
                  onClick={() => handleCycleStatus(detailHito)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] disabled:opacity-60 font-semibold cursor-pointer"
                >
                  {cyclingStatus && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                  <span>{cyclingStatus ? 'Actualizando...' : 'Cambiar Estado'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailHito;
                    setDetailHito(null);
                    openEditModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(detailHito)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDetailHito(null)}
                className="px-4 py-1.5 rounded-xl bg-[var(--ink-primary)] text-[var(--bg-canvas)] font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* ADD / EDIT HITO MODAL */}
      <ModalShell
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingHitoId ? `Editar Hito · ${editingHitoId}` : 'Agendar Nuevo Hito'}
        subtitle="Outside Co. · Journey & Calendario"
        headerActions={
          editingHitoId ? (
            <ModalAuditMenuButton entityType="hito" entityId={editingHitoId} />
          ) : undefined
        }
      >
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
              Título del hito / entregable
            </label>
            <input
              type="text"
              required
              value={formState.titulo}
              onChange={(e) => setFormState((s) => ({ ...s, titulo: e.target.value }))}
              placeholder="Ej. Design Principles (v1.0)"
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Cliente</label>
              <select
                required
                value={formState.cliente}
                onChange={(e) => {
                  const nextCli = e.target.value;
                  setFormState((s) => {
                    const belongs = data.proyectos.some(
                      (p) =>
                        p.id === s.proyecto &&
                        p.cliente.trim().toLowerCase() === nextCli.trim().toLowerCase()
                    );
                    return { ...s, cliente: nextCli, proyecto: belongs ? s.proyecto : '' };
                  });
                }}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                <option value="" disabled>
                  Selecciona un cliente...
                </option>
                {formClienteOptions.map((empresa) => (
                  <option key={empresa} value={empresa}>
                    {empresa}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Proyecto</label>
              <select
                value={formState.proyecto}
                onChange={(e) => setFormState((s) => ({ ...s, proyecto: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                <option value="">— Sin proyecto específico —</option>
                {formProyectoOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Fecha</label>
              <input
                type="date"
                required
                value={formState.fecha}
                onChange={(e) => setFormState((s) => ({ ...s, fecha: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                Tipo de Reunión / Evento
              </label>
              <select
                value={formState.tipoEvento}
                onChange={(e) => setFormState((s) => ({ ...s, tipoEvento: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {(editingHitoId ? editTipoEventoOptions : createTipoEventoOptions).map((te) => (
                  <option key={te} value={te}>
                    {te}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Hora / Bloque</label>
              <input
                type="text"
                value={formState.bloque}
                onChange={(e) => setFormState((s) => ({ ...s, bloque: e.target.value }))}
                placeholder="10:00 - 11:00"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Carril de Bifurcación</label>
              <select
                value={formState.lane}
                onChange={(e) => setFormState((s) => ({ ...s, lane: e.target.value as RoadmapLaneId }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {LANES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Ícono Roadmap</label>
              <select
                value={formState.channel}
                onChange={(e) => setFormState((s) => ({ ...s, channel: e.target.value as RoadmapChannelId }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {(Object.keys(CHANNELS) as RoadmapChannelId[]).map((k) => (
                  <option key={k} value={k}>
                    {CHANNELS[k].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Estado</label>
              <select
                value={formState.estado}
                onChange={(e) => setFormState((s) => ({ ...s, estado: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {formEstadoOptions.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Ubicación / Sala</label>
              <input
                type="text"
                list="hitoUbicacionesList"
                value={formState.ubicacion}
                onChange={(e) => setFormState((s) => ({ ...s, ubicacion: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
              <datalist id="hitoUbicacionesList">
                {ubicacionOptions.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
              Enlace Documento / Drive (opcional)
            </label>
            <input
              type="url"
              value={formState.mapsUrl}
              onChange={(e) => setFormState((s) => ({ ...s, mapsUrl: e.target.value }))}
              placeholder="https://drive.google.com/..."
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Detalle / Respaldo</label>
            <textarea
              rows={2}
              value={formState.notas}
              onChange={(e) => setFormState((s) => ({ ...s, notas: e.target.value }))}
              placeholder="Descripción breve o referencia..."
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <div>
              {editingHitoId && (
                <button
                  type="button"
                  onClick={() => {
                    const found = data.calendario.find((h) => h.id === editingHitoId) || null;
                    if (found) setDeleteTarget(found);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                <span>{saving ? (editingHitoId ? 'Actualizando...' : 'Guardando...') : editingHitoId ? 'Actualizar Hito' : 'Guardar Hito'}</span>
              </button>
            </div>
          </div>
        </form>
      </ModalShell>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        itemLabel={deleteTarget ? `${deleteTarget.id} · ${deleteTarget.titulo}` : ''}
        warningText={
          deleteTarget?.googleEventId
            ? 'Este hito está vinculado a Google Calendar; al eliminarlo también se borrará el evento en tu calendario.'
            : undefined
        }
        onConfirm={async () => {
          if (!deleteTarget) return;
          await onDeleteHito(deleteTarget.id);
          if (detailHito?.id === deleteTarget.id) setDetailHito(null);
          if (editingHitoId === deleteTarget.id) setFormOpen(false);
        }}
      />
    </div>
  );
};
