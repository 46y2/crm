import React, { useMemo, useState } from 'react';
import {
  Grid as LayoutGrid,
  Table as Table2,
  Plus,
  Envelope as Mail,
  Whatsapp as MessageCircle,
  Pencil,
  BoxArrowUpRight as ExternalLink,
  XLg as X,
  Eye,
  ArrowRepeat as Loader2,
  Trash as Trash2,
} from 'react-bootstrap-icons';
import { AppData, Entregable, GlobalFilters, Proyecto } from '../../types';
import {
  buildResponsableOptions,
  formatCLP,
  formatShortCLP,
  matchOptionByNormalized,
  matchesCommonFilters,
  mergeSelectOptions,
} from '../../services/api';
import {
  ConfirmDeleteModal,
  getStatusAccentTone,
  IconActionBtn,
  ModalShell,
  SemanticCard,
  StatusDotBadge,
} from '../ui/CardPrimitives';

interface ProyectosViewProps {
  data: AppData;
  filters: GlobalFilters;
  externalEditingId?: string | null;
  onClearExternalEditing?: () => void;
  onCreateProyecto: (payload: Omit<Proyecto, 'id'>) => Promise<void>;
  onUpdateProyecto: (id: string, updates: Partial<Proyecto>) => Promise<void>;
  onDeleteProyecto: (id: string) => Promise<void>;
  onOpenEmail: (cliente?: string, proyectoId?: string) => void;
  onOpenWhatsApp: (cliente?: string, proyectoId?: string) => void;
  onViewEntregable: (doc: Entregable) => void;
}

const ETAPAS = [
  'Etapa 1: Conocer (Know / Diagnóstico)',
  'Etapa 2: Diseñar (Design / Solución)',
  'Etapa 3: Activar (Activate / Implementación)',
  'Etapa 4: Operate (Optimización)',
  'Etapa 5: Medir (Measure / Cierre)',
];

const ESTADOS = [
  'Lead / Descubrimiento',
  'Propuesta Enviada',
  'En Negociación',
  'En Ejecución',
  'En Revisión',
  'Cerrado',
];

const LINEAS = [
  '01 · Loyalty & Benefits',
  '02 · Subscription & Retention',
  '03 · Margin & Pricing Architecture',
  '04 · Customer Strategy & CX',
];

export const ProyectosView: React.FC<ProyectosViewProps> = ({
  data,
  filters,
  externalEditingId,
  onClearExternalEditing,
  onCreateProyecto,
  onUpdateProyecto,
  onDeleteProyecto,
  onOpenEmail,
  onOpenWhatsApp,
  onViewEntregable,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [createOpen, setCreateOpen] = useState(false);
  const [drawerProyectoId, setDrawerProyectoId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Proyecto | null>(null);
  const [saving, setSaving] = useState(false);
  const drawerMouseDownBackdropRef = React.useRef(false);

  const activeDrawerId = externalEditingId || drawerProyectoId;
  const activeProyecto = useMemo(
    () => (activeDrawerId ? data.proyectos.find((p) => p.id === activeDrawerId) || null : null),
    [activeDrawerId, data.proyectos]
  );

  // Create form state
  const [newForm, setNewForm] = useState({
    cliente: '',
    iniciativa: '',
    linea: LINEAS[0],
    etapa: ETAPAS[0],
    estado: ESTADOS[0],
    prioridad: 'Alta',
    avance: 10,
    honorarios: 0,
    fechaEntrega: '2027-01-30',
    responsable: 'Christian Díaz',
    driveUrl: '',
    proximoPaso: '',
  });

  // Edit drawer local draft synced via key on form
  const [editDraft, setEditDraft] = useState<Partial<Proyecto>>({});

  const responsableOptions = useMemo(
    () => buildResponsableOptions(data, editDraft.responsable || newForm.responsable),
    [data, editDraft.responsable, newForm.responsable]
  );
  const lineaOptions = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.lineas, LINEAS, editDraft.linea),
    [data.sheetOptions?.lineas, editDraft.linea]
  );
  const etapaOptions = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.etapas, ETAPAS, editDraft.etapa),
    [data.sheetOptions?.etapas, editDraft.etapa]
  );
  const estadoOptions = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.estados, ESTADOS, editDraft.estado),
    [data.sheetOptions?.estados, editDraft.estado]
  );
  const prioridadOptions = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.prioridades, ['Alta', 'Media', 'Baja'], editDraft.prioridad),
    [data.sheetOptions?.prioridades, editDraft.prioridad]
  );

  React.useEffect(() => {
    if (activeProyecto) {
      const sheetRespOpts = buildResponsableOptions(data, activeProyecto.responsable);
      setEditDraft({
        iniciativa: activeProyecto.iniciativa,
        linea: activeProyecto.linea,
        etapa: activeProyecto.etapa,
        estado: activeProyecto.estado,
        prioridad: activeProyecto.prioridad,
        avance: activeProyecto.avance,
        honorarios: activeProyecto.honorarios,
        fechaEntrega: activeProyecto.fechaEntrega,
        responsable: matchOptionByNormalized(sheetRespOpts, activeProyecto.responsable),
        proximoPaso: activeProyecto.proximoPaso,
        hitoFacturacion: activeProyecto.hitoFacturacion,
        driveUrl: activeProyecto.driveUrl,
      });
    }
  }, [activeProyecto, data]);

  const filteredList = useMemo(
    () =>
      data.proyectos.filter((p) =>
        matchesCommonFilters(
          p as unknown as Record<string, unknown>,
          filters,
          data.proyectos,
          `${p.id} ${p.cliente} ${p.iniciativa} ${p.linea} ${p.proximoPaso}`
        )
      ),
    [data.proyectos, filters]
  );

  const closeDrawer = React.useCallback(() => {
    setDrawerProyectoId(null);
    onClearExternalEditing?.();
  }, [onClearExternalEditing]);

  React.useEffect(() => {
    if (!activeProyecto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleteTarget) closeDrawer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeProyecto, deleteTarget, closeDrawer]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onCreateProyecto({
        cliente: newForm.cliente.trim(),
        iniciativa: newForm.iniciativa.trim(),
        linea: newForm.linea,
        etapa: newForm.etapa,
        estado: newForm.estado,
        prioridad: newForm.prioridad,
        avance: Number(newForm.avance) || 0,
        honorarios: Number(newForm.honorarios) || 0,
        facturado: 0,
        pagado: 0,
        proximoPagoMonto: 0,
        fechaProximoPago: newForm.fechaEntrega,
        estadoCobranza: 'Por Facturar',
        hitoFacturacion: '',
        fechaInicio: new Date().toISOString().slice(0, 10),
        fechaEntrega: newForm.fechaEntrega,
        responsable: newForm.responsable,
        proximoPaso: newForm.proximoPaso.trim(),
        ultimoResumen: 'Creado desde Portal SaaS Outside Co.',
        driveUrl: newForm.driveUrl.trim(),
      });
      setCreateOpen(false);
      setNewForm({
        cliente: '',
        iniciativa: '',
        linea: LINEAS[0],
        etapa: ETAPAS[0],
        estado: ESTADOS[0],
        prioridad: 'Alta',
        avance: 10,
        honorarios: 0,
        fechaEntrega: '2027-01-30',
        responsable: 'Christian Díaz',
        driveUrl: '',
        proximoPaso: '',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProyecto) return;
    setSaving(true);
    try {
      await onUpdateProyecto(activeProyecto.id, editDraft);
      closeDrawer();
    } finally {
      setSaving(false);
    }
  };

  const kanbanCols = [
    { key: 'Conocer', label: 'Conocer (Know)' },
    { key: 'Diseñar', label: 'Diseñar (Design)' },
    { key: 'Activar', label: 'Activar / Operar' },
    { key: 'Medir', label: 'Medir (Measure)' },
  ];

  const linkedDocs = activeProyecto
    ? data.entregables.filter(
        (d) =>
          (d.proyecto && d.proyecto.includes(activeProyecto.id)) ||
          d.cliente === activeProyecto.cliente
      )
    : [];

  const linkedComs = activeProyecto
    ? data.comunicaciones.filter(
        (c) =>
          (c.proyecto && c.proyecto.includes(activeProyecto.id)) ||
          c.cliente === activeProyecto.cliente
      )
    : [];

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      {/* Top Toolbar */}
      <SemanticCard accent="indigo" className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[var(--ink-primary)]">
            Portafolio de Proyectos &amp; Solicitudes ({filteredList.length})
          </h2>
          <p className="text-[11px] text-[var(--ink-secondary)]">
            Gestión de iniciativas bajo Framework Outside · Conocer, Diseñar, Activar y Medir
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-1">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              title="Vista Tabla"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Tabla</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              title="Vista Kanban"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'kanban'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Kanban</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Proyecto</span>
          </button>
        </div>
      </SemanticCard>

      {/* Kanban or Table */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {kanbanCols.map((col) => {
            const cols = filteredList.filter((p) => {
              const e = p.etapa.toLowerCase();
              if (col.key === 'Activar') return e.includes('activar') || e.includes('operate');
              return e.includes(col.key.toLowerCase());
            });
            return (
              <div
                key={col.key}
                className="rounded-2xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-4 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-[var(--ink-primary)]">{col.label}</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-bold tabular-nums">
                    {cols.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {cols.length === 0 ? (
                    <div className="text-[11px] text-[var(--ink-muted)] text-center py-6 border border-dashed border-[var(--border-subtle)] rounded-xl">
                      Sin iniciativas
                    </div>
                  ) : (
                    cols.map((p) => (
                      <SemanticCard
                        key={p.id}
                        accent={getStatusAccentTone(p.estado)}
                        hoverable
                        onClick={() => setDrawerProyectoId(p.id)}
                        className="p-4 cursor-pointer space-y-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-indigo-600 dark:text-[#BFB2EA]">
                            {p.id}
                          </span>
                          <StatusDotBadge label={p.estado} />
                        </div>
                        <div className="font-bold text-[var(--ink-primary)]">{p.cliente}</div>
                        <div className="text-[11px] text-[var(--ink-secondary)] line-clamp-2">
                          {p.iniciativa}
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                          <span className="font-extrabold text-[var(--ink-primary)] tabular-nums">
                            {formatShortCLP(p.honorarios)} · {p.avance}%
                          </span>
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <IconActionBtn
                              icon={Mail}
                              tone="indigo"
                              title="Enviar Mail"
                              onClick={() => onOpenEmail(p.cliente, p.id)}
                            />
                            <IconActionBtn
                              icon={MessageCircle}
                              tone="emerald"
                              title="WhatsApp"
                              onClick={() => onOpenWhatsApp(p.cliente, p.id)}
                            />
                            <IconActionBtn
                              icon={Pencil}
                              title="Editar Proyecto"
                              onClick={() => setDrawerProyectoId(p.id)}
                            />
                          </div>
                        </div>
                      </SemanticCard>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <SemanticCard accent="neutral" className="overflow-hidden p-0">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-[var(--ink-muted)] bg-[var(--bg-well)]">
                  <th className="py-3 px-4">Proyecto / Cliente</th>
                  <th className="py-3 px-4">Etapa Framework</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4">Avance</th>
                  <th className="py-3 px-4 text-right">Honorarios</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[var(--ink-muted)]">
                      No hay proyectos para los filtros actuales.
                    </td>
                  </tr>
                ) : (
                  filteredList.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => setDrawerProyectoId(p.id)}
                      className="hover:bg-[var(--bg-elevated)]/60 transition cursor-pointer"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[var(--ink-primary)]">
                          <span className="font-mono text-indigo-600 dark:text-[#BFB2EA]">{p.id}</span> ·{' '}
                          {p.cliente}
                        </div>
                        <div className="text-[11px] text-[var(--ink-secondary)]">{p.iniciativa}</div>
                      </td>
                      <td className="py-3.5 px-4 text-[11px] text-[var(--ink-secondary)]">{p.etapa}</td>
                      <td className="py-3.5 px-4">
                        <StatusDotBadge label={p.estado} />
                      </td>
                      <td className="py-3.5 px-4 font-bold tabular-nums text-[var(--ink-primary)]">
                        {p.avance}%
                      </td>
                      <td className="py-3.5 px-4 text-right font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {formatCLP(p.honorarios)}
                      </td>
                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <IconActionBtn
                            icon={Mail}
                            tone="indigo"
                            title="Enviar Mail"
                            onClick={() => onOpenEmail(p.cliente, p.id)}
                          />
                          <IconActionBtn
                            icon={MessageCircle}
                            tone="emerald"
                            title="WhatsApp"
                            onClick={() => onOpenWhatsApp(p.cliente, p.id)}
                          />
                          {p.driveUrl && (
                            <IconActionBtn
                              icon={ExternalLink}
                              tone="sky"
                              title="Abrir Carpeta Drive"
                              href={p.driveUrl}
                            />
                          )}
                          <IconActionBtn
                            icon={Pencil}
                            title="Editar / Gestionar Proyecto"
                            onClick={() => setDrawerProyectoId(p.id)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </SemanticCard>
      )}

      {/* CREATE PROYECTO MODAL */}
      <ModalShell
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nuevo Proyecto / Iniciativa"
        subtitle="Portafolio Outside Co."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Cliente</label>
              <input
                type="text"
                required
                list="proyClientesList"
                value={newForm.cliente}
                onChange={(e) => setNewForm((f) => ({ ...f, cliente: e.target.value }))}
                placeholder="Ej. Nuevo Pudahuel"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
              <datalist id="proyClientesList">
                {data.clientes.map((c) => (
                  <option key={c.id} value={c.empresa} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Línea de Servicio</label>
              <select
                value={newForm.linea}
                onChange={(e) => setNewForm((f) => ({ ...f, linea: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {lineaOptions.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Nombre Iniciativa</label>
            <input
              type="text"
              required
              value={newForm.iniciativa}
              onChange={(e) => setNewForm((f) => ({ ...f, iniciativa: e.target.value }))}
              placeholder="Ej. Programa Lealtad Q1"
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Etapa Framework</label>
              <select
                value={newForm.etapa}
                onChange={(e) => setNewForm((f) => ({ ...f, etapa: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {etapaOptions.map((et) => (
                  <option key={et} value={et}>
                    {et}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Estado</label>
              <select
                value={newForm.estado}
                onChange={(e) => setNewForm((f) => ({ ...f, estado: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {estadoOptions.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Honorarios ($)</label>
              <input
                type="number"
                min={0}
                value={newForm.honorarios}
                onChange={(e) => setNewForm((f) => ({ ...f, honorarios: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">% Avance</label>
              <input
                type="number"
                min={0}
                max={100}
                value={newForm.avance}
                onChange={(e) => setNewForm((f) => ({ ...f, avance: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Entrega</label>
              <input
                type="date"
                value={newForm.fechaEntrega}
                onChange={(e) => setNewForm((f) => ({ ...f, fechaEntrega: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Responsable</label>
              <select
                value={matchOptionByNormalized(responsableOptions, newForm.responsable)}
                onChange={(e) => setNewForm((f) => ({ ...f, responsable: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {responsableOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Carpeta Drive (https://)</label>
              <input
                type="url"
                value={newForm.driveUrl}
                onChange={(e) => setNewForm((f) => ({ ...f, driveUrl: e.target.value }))}
                placeholder="https://drive.google.com/..."
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Próximo Paso</label>
            <input
              type="text"
              value={newForm.proximoPaso}
              onChange={(e) => setNewForm((f) => ({ ...f, proximoPaso: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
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
              <span>{saving ? 'Guardando...' : 'Crear Proyecto'}</span>
            </button>
          </div>
        </form>
      </ModalShell>

      {/* PROYECTO DETAIL / FULL EDIT DRAWER */}
      {activeProyecto && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex justify-end"
          onMouseDown={(e) => {
            drawerMouseDownBackdropRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (drawerMouseDownBackdropRef.current && e.target === e.currentTarget) closeDrawer();
            drawerMouseDownBackdropRef.current = false;
          }}
        >
          <div className="w-full max-w-lg h-full bg-[var(--bg-surface)] border-l border-[var(--border-strong)] p-5 sm:p-6 overflow-y-auto custom-scrollbar space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div className="min-w-0">
                <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-[#BFB2EA]">
                  {activeProyecto.id} · {activeProyecto.cliente}
                </span>
                <h3 className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)] mt-0.5">
                  {activeProyecto.iniciativa}
                </h3>
                <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                  {activeProyecto.linea} · Honorarios: {formatCLP(activeProyecto.honorarios)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="w-8 h-8 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Cerrar panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Iniciativa</label>
                <input
                  type="text"
                  required
                  value={editDraft.iniciativa || ''}
                  onChange={(e) => setEditDraft((d) => ({ ...d, iniciativa: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Estado</label>
                  <select
                    value={editDraft.estado || ''}
                    onChange={(e) => setEditDraft((d) => ({ ...d, estado: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                  >
                    {estadoOptions.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Etapa Framework</label>
                  <select
                    value={editDraft.etapa || ''}
                    onChange={(e) => setEditDraft((d) => ({ ...d, etapa: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                  >
                    {etapaOptions.map((et) => (
                      <option key={et} value={et}>
                        {et}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">% Avance</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editDraft.avance ?? 0}
                    onChange={(e) => setEditDraft((d) => ({ ...d, avance: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Honorarios ($)</label>
                  <input
                    type="number"
                    min={0}
                    value={editDraft.honorarios ?? 0}
                    onChange={(e) => setEditDraft((d) => ({ ...d, honorarios: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Entrega</label>
                  <input
                    type="date"
                    value={editDraft.fechaEntrega || ''}
                    onChange={(e) => setEditDraft((d) => ({ ...d, fechaEntrega: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Responsable</label>
                  <select
                    value={matchOptionByNormalized(responsableOptions, editDraft.responsable)}
                    onChange={(e) => setEditDraft((d) => ({ ...d, responsable: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                  >
                    {responsableOptions.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Prioridad</label>
                  <select
                    value={editDraft.prioridad || 'Media'}
                    onChange={(e) => setEditDraft((d) => ({ ...d, prioridad: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                  >
                    {prioridadOptions.map((pr) => (
                      <option key={pr} value={pr}>
                        {pr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Próximo Paso</label>
                <input
                  type="text"
                  value={editDraft.proximoPaso || ''}
                  onChange={(e) => setEditDraft((d) => ({ ...d, proximoPaso: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Carpeta Drive</label>
                <input
                  type="url"
                  value={editDraft.driveUrl || ''}
                  onChange={(e) => setEditDraft((d) => ({ ...d, driveUrl: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <div className="flex items-center gap-1.5">
                  <IconActionBtn
                    icon={Mail}
                    size="md"
                    tone="indigo"
                    title="Enviar Correo"
                    onClick={() => onOpenEmail(activeProyecto.cliente, activeProyecto.id)}
                  />
                  <IconActionBtn
                    icon={MessageCircle}
                    size="md"
                    tone="emerald"
                    title="Enviar WhatsApp"
                    onClick={() => onOpenWhatsApp(activeProyecto.cliente, activeProyecto.id)}
                  />
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(activeProyecto)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                  <span>{saving ? 'Guardando...' : 'Guardar Cambios'}</span>
                </button>
              </div>
            </form>

            {activeProyecto.ultimoResumen && (
              <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-xs space-y-1">
                <div className="text-[10px] font-bold uppercase text-indigo-600 dark:text-[#BFB2EA]">
                  Último Resumen Correo
                </div>
                <p className="text-[var(--ink-secondary)] leading-relaxed">{activeProyecto.ultimoResumen}</p>
              </div>
            )}

            <div className="space-y-2 text-xs">
              <div className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">
                Entregables Asociados ({linkedDocs.length})
              </div>
              {linkedDocs.length === 0 ? (
                <div className="text-[var(--ink-muted)]">Sin entregables vinculados</div>
              ) : (
                linkedDocs.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]"
                  >
                    <span className="font-semibold truncate text-[var(--ink-primary)]">{d.titulo}</span>
                    <IconActionBtn
                      icon={Eye}
                      tone="sky"
                      title="Abrir Visor"
                      onClick={() => onViewEntregable(d)}
                    />
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">
                Bitácora Reciente ({linkedComs.length})
              </div>
              {linkedComs.length === 0 ? (
                <div className="text-[var(--ink-muted)]">Sin comunicaciones registradas</div>
              ) : (
                linkedComs.slice(0, 6).map((c) => (
                  <div
                    key={c.id}
                    className="p-2.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-1"
                  >
                    <div className="flex justify-between text-[10px] text-[var(--ink-muted)]">
                      <span>{c.canal}</span>
                      <span className="font-mono">{c.fecha}</span>
                    </div>
                    <p className="text-[var(--ink-secondary)]">{c.resumen}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        itemLabel={deleteTarget ? `${deleteTarget.id} · ${deleteTarget.iniciativa}` : ''}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await onDeleteProyecto(deleteTarget.id);
          if (activeProyecto?.id === deleteTarget.id) closeDrawer();
        }}
      />
    </div>
  );
};
