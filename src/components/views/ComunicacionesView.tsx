import React, { useEffect, useMemo, useState } from 'react';
import {
  Envelope as Mail,
  Whatsapp as MessageCircle,
  CameraVideo as Video,
  People as Users,
  Telephone as Phone,
  Globe,
  Instagram,
  Tiktok,
  Facebook,
  Linkedin,
  Stars as Sparkles,
  Plus,
  Eye,
  Pencil,
  Trash as Trash2,
  ArrowRepeat as Loader2,
  CalendarPlus,
} from 'react-bootstrap-icons';
import { AppData, Comunicacion, GlobalFilters, Hito, RoadmapLaneId, RoadmapPreset } from '../../types';
import {
  buildClienteSelectOptions,
  buildHitoPresetFromComunicacion,
  buildProyectoSelectOptions,
  buildResponsableOptions,
  DEFAULT_CATALOG_FALLBACKS,
  extractProjectKey,
  formatDateDisplay,
  matchOptionByNormalized,
  matchesCommonFilters,
  mergeSelectOptions,
  ROADMAP_LANE_OPTIONS,
} from '../../services/api';
import { AccentTone, ConfirmDeleteModal, IconActionBtn, ModalShell, SemanticCard } from '../ui/CardPrimitives';

interface ComunicacionesViewProps {
  data: AppData;
  filters: GlobalFilters;
  externalEditCom?: Comunicacion | null;
  onClearExternalEdit?: () => void;
  onCreateComunicacion: (payload: Omit<Comunicacion, 'id'>) => Promise<void>;
  onUpdateComunicacion: (id: string, updates: Partial<Comunicacion>) => Promise<void>;
  onDeleteComunicacion: (id: string) => Promise<void>;
  onCreateHito: (payload: Omit<Hito, 'id'>) => Promise<void>;
  onSendToRoadmap: (preset: RoadmapPreset) => void;
}

function canalMatchesFilter(itemCanal: string, filterCanal: string): boolean {
  if (!filterCanal) return true;
  const a = itemCanal.toLowerCase();
  const b = filterCanal.toLowerCase();
  if (b === 'mail') return a.includes('mail') || a.includes('correo');
  if (b === 'tiktok') return a.includes('tiktok') || a.includes('tik tok');
  return a.includes(b);
}

function getCanalMeta(canal: string, resumen: string) {
  const low = canal.toLowerCase();
  if (low.includes('instagram')) {
    return { icon: Instagram, accent: 'indigo' as AccentTone, color: 'text-indigo-600 dark:text-[#BFB2EA]' };
  }
  if (low.includes('tiktok') || low.includes('tik tok')) {
    return { icon: Tiktok, accent: 'indigo' as AccentTone, color: 'text-indigo-600 dark:text-[#BFB2EA]' };
  }
  if (low.includes('facebook')) {
    return { icon: Facebook, accent: 'indigo' as AccentTone, color: 'text-indigo-600 dark:text-[#BFB2EA]' };
  }
  if (low.includes('linkedin')) {
    return { icon: Linkedin, accent: 'indigo' as AccentTone, color: 'text-indigo-600 dark:text-[#BFB2EA]' };
  }
  if (low.includes('web')) {
    return { icon: Globe, accent: 'indigo' as AccentTone, color: 'text-indigo-600 dark:text-[#BFB2EA]' };
  }
  if (low.includes('whatsapp')) {
    return { icon: MessageCircle, accent: 'sky' as AccentTone, color: 'text-sky-600 dark:text-sky-400' };
  }
  if (low.includes('video')) {
    return { icon: Video, accent: 'sky' as AccentTone, color: 'text-sky-600 dark:text-sky-400' };
  }
  if (low.includes('reuni') || low.includes('workshop')) {
    return { icon: Users, accent: 'sky' as AccentTone, color: 'text-sky-600 dark:text-sky-400' };
  }
  if (low.includes('tel')) {
    return { icon: Phone, accent: 'sky' as AccentTone, color: 'text-sky-600 dark:text-sky-400' };
  }
  if (low.includes('radar')) {
    return { icon: Sparkles, accent: 'amber' as AccentTone, color: 'text-amber-600 dark:text-amber-400' };
  }
  if (resumen.startsWith('[Enviado]')) {
    return { icon: Mail, accent: 'sky' as AccentTone, color: 'text-sky-600 dark:text-sky-400' };
  }
  return { icon: Mail, accent: 'sky' as AccentTone, color: 'text-sky-600 dark:text-sky-400' };
}

export const ComunicacionesView: React.FC<ComunicacionesViewProps> = ({
  data,
  filters,
  externalEditCom,
  onClearExternalEdit,
  onCreateComunicacion,
  onUpdateComunicacion,
  onDeleteComunicacion,
  onCreateHito,
  onSendToRoadmap,
}) => {
  const [canalFilter, setCanalFilter] = useState('');
  const [detailCom, setDetailCom] = useState<Comunicacion | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Comunicacion | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sendToRoadmap, setSendToRoadmap] = useState(false);
  const [hitoFecha, setHitoFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [hitoLane, setHitoLane] = useState<RoadmapLaneId>('tronco');

  const [formState, setFormState] = useState({
    fecha: new Date().toISOString().slice(0, 10),
    canal: 'Mail',
    sentido: 'generado' as 'generado' | 'recibido',
    cliente: '',
    proyecto: '',
    participantes: '',
    resumen: '',
    acuerdos: '',
    proximaAccion: '',
    responsable: 'Christian Díaz',
    fechaLimite: '',
  });

  useEffect(() => {
    if (externalEditCom) {
      openEdit(externalEditCom);
      onClearExternalEdit?.();
    }
  }, [externalEditCom]);

  const createCanalOptions = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.canales, DEFAULT_CATALOG_FALLBACKS.canales),
    [data.sheetOptions?.canales]
  );

  const formCanalOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.canales,
        DEFAULT_CATALOG_FALLBACKS.canales,
        formState.canal,
        Boolean(editingId)
      ),
    [data.sheetOptions?.canales, formState.canal, editingId]
  );

  const filterCanalTabs = useMemo(() => ['', ...createCanalOptions], [createCanalOptions]);

  const formClienteOptions = useMemo(
    () => buildClienteSelectOptions(data, formState.cliente, Boolean(editingId)),
    [data, formState.cliente, editingId]
  );

  const formProyectoOptions = useMemo(
    () => buildProyectoSelectOptions(data, formState.cliente, formState.proyecto, Boolean(editingId)),
    [data, formState.cliente, formState.proyecto, editingId]
  );

  const baseList = useMemo(
    () =>
      data.comunicaciones.filter((m) =>
        matchesCommonFilters(
          m as unknown as Record<string, unknown>,
          filters,
          data.proyectos,
          `${m.id} ${m.cliente} ${m.proyecto} ${m.canal} ${m.resumen} ${m.acuerdos} ${m.proximaAccion}`
        )
      ),
    [data.comunicaciones, data.proyectos, filters]
  );

  const filteredList = useMemo(() => {
    if (!canalFilter) return baseList;
    return baseList.filter((m) => canalMatchesFilter(m.canal, canalFilter));
  }, [baseList, canalFilter]);

  const openCreate = () => {
    const defaultCanal =
      createCanalOptions.find((c) => c.toLowerCase() === 'mail') || createCanalOptions[0] || 'Mail';
    const defaultResp = buildResponsableOptions(data)[0] || 'Christian Díaz';
    const matchedProy = filters.proyecto
      ? data.proyectos.find(
          (p) =>
            p.id.toLowerCase() === filters.proyecto.toLowerCase() ||
            p.iniciativa.toLowerCase() === filters.proyecto.toLowerCase()
        )
      : null;
    setEditingId(null);
    setFormState({
      fecha: new Date().toISOString().slice(0, 10),
      canal: defaultCanal,
      sentido: 'generado',
      cliente: filters.cliente || matchedProy?.cliente || '',
      proyecto: matchedProy ? matchedProy.id : filters.proyecto || '',
      participantes: '',
      resumen: '',
      acuerdos: '',
      proximaAccion: '',
      responsable: defaultResp,
      fechaLimite: '',
    });
    setSendToRoadmap(false);
    setHitoFecha(new Date().toISOString().slice(0, 10));
    setHitoLane('tronco');
    setFormOpen(true);
  };

  const openEdit = (m: Comunicacion) => {
    setEditingId(m.id);
    const normalizedCanal = m.canal.toLowerCase() === 'email' ? 'Mail' : m.canal || 'Mail';
    const canalOpts = mergeSelectOptions(
      data.sheetOptions?.canales,
      DEFAULT_CATALOG_FALLBACKS.canales,
      normalizedCanal,
      true
    );
    const respOpts = buildResponsableOptions(data, m.responsable, true);
    const rawProyKey = extractProjectKey(m.proyecto || '').toLowerCase();
    const matchedProy = rawProyKey
      ? data.proyectos.find(
          (p) =>
            p.id.toLowerCase() === rawProyKey ||
            p.iniciativa.toLowerCase() === (m.proyecto || '').trim().toLowerCase()
        )
      : null;
    setFormState({
      fecha: m.fecha || new Date().toISOString().slice(0, 10),
      canal: matchOptionByNormalized(canalOpts, normalizedCanal),
      sentido: m.sentido || 'generado',
      cliente: m.cliente || '',
      proyecto: matchedProy ? matchedProy.id : m.proyecto || '',
      participantes: m.participantes || '',
      resumen: m.resumen || '',
      acuerdos: m.acuerdos || '',
      proximaAccion: m.proximaAccion || '',
      responsable: matchOptionByNormalized(respOpts, m.responsable || 'Christian Díaz'),
      fechaLimite: m.fechaLimite || '',
    });
    setSendToRoadmap(false);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await onUpdateComunicacion(editingId, formState);
      } else {
        await onCreateComunicacion(formState);
        if (sendToRoadmap) {
          const preset = buildHitoPresetFromComunicacion(formState, data.sheetOptions);
          await onCreateHito({
            fecha: hitoFecha || preset.fecha,
            bloque: preset.bloque,
            cliente: preset.cliente,
            proyecto: preset.proyecto,
            tipoEvento: preset.tipoEvento,
            titulo: preset.titulo,
            participantes: preset.participantes,
            estado: preset.estado,
            notas: preset.notas,
            ubicacion: preset.ubicacion,
            mapsUrl: '',
            syncCalendar: 'Programado',
            lane: hitoLane,
            channel: preset.channel,
          });
        }
      }
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      {/* Filter Toolbar */}
      <SemanticCard accent="indigo" className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {filterCanalTabs.map((c) => {
              const count = c
                ? baseList.filter((x) => canalMatchesFilter(x.canal, c)).length
                : baseList.length;
              const active = canalFilter === c;
              return (
                <button
                  key={c || 'all'}
                  type="button"
                  onClick={() => setCanalFilter(c)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition border cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                      : 'bg-[var(--bg-well)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {c || 'Todos los canales'} ({count})
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[var(--ink-secondary)]">
            Haz clic en cualquier tarjeta para ver el detalle completo o editar los acuerdos registrados.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Registrar Bitácora</span>
        </button>
      </SemanticCard>

      {/* Communications Feed */}
      <div className="space-y-3">
        {filteredList.length === 0 ? (
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)] p-10 text-center text-xs text-[var(--ink-muted)]">
            No hay registros en bitácora para los filtros seleccionados.
          </div>
        ) : (
          filteredList.map((m) => {
            const meta = getCanalMeta(m.canal, m.resumen);
            const Icon = meta.icon;
            return (
              <SemanticCard
                key={m.id}
                accent={meta.accent}
                hoverable
                onClick={() => setDetailCom(m)}
                className="p-4 sm:p-5 space-y-2.5 text-xs cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 font-mono font-bold text-indigo-600 dark:text-[#BFB2EA]">
                      <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
                      {m.id}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]">
                      {m.canal}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        m.sentido === 'recibido'
                          ? 'text-indigo-600 dark:text-[#BFB2EA]'
                          : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {m.sentido === 'recibido' ? 'Recibido' : 'Generado'}
                    </span>
                    <span className="font-bold text-[var(--ink-primary)]">{m.cliente}</span>
                    {m.proyecto && <span className="text-[var(--ink-muted)]">· {m.proyecto}</span>}
                  </div>

                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <span className="font-mono text-[11px] text-[var(--ink-muted)]">{formatDateDisplay(m.fecha)}</span>
                    <IconActionBtn icon={Eye} tone="sky" title="Ver detalle" onClick={() => setDetailCom(m)} />
                    <IconActionBtn icon={Pencil} title="Editar registro" onClick={() => openEdit(m)} />
                    <IconActionBtn
                      icon={Trash2}
                      tone="rose"
                      title="Eliminar registro"
                      onClick={() => setDeleteTarget(m)}
                    />
                  </div>
                </div>

                <p className="text-[var(--ink-primary)] leading-relaxed">{m.resumen}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)]">
                  <span>
                    Participantes: <strong className="text-[var(--ink-primary)]">{m.participantes || '—'}</strong>
                  </span>
                  {m.proximaAccion && (
                    <span>
                      Próxima acción:{' '}
                      <strong className="text-emerald-700 dark:text-emerald-400">{m.proximaAccion}</strong>
                    </span>
                  )}
                </div>
              </SemanticCard>
            );
          })
        )}
      </div>

      {/* DETAIL MODAL (WITH EDIT BUTTON) */}
      <ModalShell
        open={Boolean(detailCom)}
        onClose={() => setDetailCom(null)}
        title={detailCom ? `${detailCom.cliente} · ${detailCom.canal}` : ''}
        subtitle={detailCom ? `${detailCom.id} · ${formatDateDisplay(detailCom.fecha)}` : ''}
        maxWidthClass="max-w-xl"
      >
        {detailCom && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
              <div>
                <span className="text-[var(--ink-muted)] block">Proyecto</span>
                <span className="font-bold text-[var(--ink-primary)]">{detailCom.proyecto || '—'}</span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Responsable</span>
                <span className="font-bold text-[var(--ink-primary)]">{detailCom.responsable || '—'}</span>
              </div>
              <div className="col-span-2">
                <span className="text-[var(--ink-muted)] block">Participantes</span>
                <span className="font-medium text-[var(--ink-primary)]">{detailCom.participantes || '—'}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">Resumen Ejecutivo</span>
              <p className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] leading-relaxed">
                {detailCom.resumen}
              </p>
            </div>

            {detailCom.acuerdos && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">Acuerdos / Compromisos</span>
                <p className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] leading-relaxed">
                  {detailCom.acuerdos}
                </p>
              </div>
            )}

            {detailCom.proximaAccion && (
              <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 block">
                    Próxima Acción
                  </span>
                  <span className="font-semibold text-[var(--ink-primary)]">{detailCom.proximaAccion}</span>
                </div>
                {detailCom.fechaLimite && (
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                    {formatDateDisplay(detailCom.fechaLimite)}
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setDeleteTarget(detailCom)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar</span>
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSendToRoadmap(buildHitoPresetFromComunicacion(detailCom, data.sheetOptions))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-well)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-indigo-600 dark:text-[#BFB2EA] font-semibold cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Enviar a Cronograma</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailCom;
                    setDetailCom(null);
                    openEdit(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailCom(null)}
                  className="px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      {/* CREATE / EDIT COMUNICACION MODAL */}
      <ModalShell
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? `Editar Bitácora · ${editingId}` : 'Registrar Nueva Comunicación'}
        subtitle="Bitácora Multicanal Outside Co."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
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
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Canal</label>
              <select
                value={formState.canal}
                onChange={(e) => setFormState((s) => ({ ...s, canal: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {formCanalOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Sentido</label>
              <select
                value={formState.sentido}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, sentido: e.target.value as 'generado' | 'recibido' }))
                }
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                <option value="generado">Generado (Saliente)</option>
                <option value="recibido">Recibido (Entrante)</option>
              </select>
            </div>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Participantes</label>
              <input
                type="text"
                value={formState.participantes}
                onChange={(e) => setFormState((s) => ({ ...s, participantes: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Responsable Seguimiento</label>
              <select
                value={matchOptionByNormalized(
                  buildResponsableOptions(data, formState.responsable, Boolean(editingId)),
                  formState.responsable
                )}
                onChange={(e) => setFormState((s) => ({ ...s, responsable: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {buildResponsableOptions(data, formState.responsable, Boolean(editingId)).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Resumen Ejecutivo</label>
            <textarea
              rows={3}
              required
              value={formState.resumen}
              onChange={(e) => setFormState((s) => ({ ...s, resumen: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Acuerdos / Compromisos</label>
              <input
                type="text"
                value={formState.acuerdos}
                onChange={(e) => setFormState((s) => ({ ...s, acuerdos: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Próxima Acción</label>
              <input
                type="text"
                value={formState.proximaAccion}
                onChange={(e) => setFormState((s) => ({ ...s, proximaAccion: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          {!editingId && (
            <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-2.5">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={sendToRoadmap}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSendToRoadmap(checked);
                    if (checked) {
                      const preset = buildHitoPresetFromComunicacion(formState, data.sheetOptions);
                      setHitoFecha(preset.fecha);
                      setHitoLane(preset.lane);
                    }
                  }}
                  className="rounded border-[var(--border-strong)] accent-indigo-600"
                />
                <CalendarPlus className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA] shrink-0" />
                <span className="font-semibold text-[var(--ink-primary)]">
                  Enviar también al Roadmap / Cronograma / Tabla
                </span>
              </label>
              {sendToRoadmap && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
                  <div>
                    <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Fecha en Cronograma</label>
                    <input
                      type="date"
                      value={hitoFecha}
                      onChange={(e) => setHitoFecha(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Carril Roadmap</label>
                    <select
                      value={hitoLane}
                      onChange={(e) => setHitoLane(e.target.value as RoadmapLaneId)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                    >
                      {ROADMAP_LANE_OPTIONS.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5 flex-wrap">
              {editingId && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const found = data.comunicaciones.find((c) => c.id === editingId) || null;
                      if (found) setDeleteTarget(found);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToRoadmap(buildHitoPresetFromComunicacion(formState, data.sheetOptions))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-well)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-indigo-600 dark:text-[#BFB2EA] font-semibold cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Enviar a Cronograma</span>
                  </button>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                <span>{saving ? (editingId ? 'Actualizando...' : 'Guardando...') : editingId ? 'Guardar Cambios' : 'Registrar'}</span>
              </button>
            </div>
          </div>
        </form>
      </ModalShell>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        itemLabel={deleteTarget ? `${deleteTarget.id} · ${deleteTarget.cliente}` : ''}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await onDeleteComunicacion(deleteTarget.id);
          if (detailCom?.id === deleteTarget.id) setDetailCom(null);
          if (editingId === deleteTarget.id) setFormOpen(false);
        }}
      />
    </div>
  );
};
