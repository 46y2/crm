import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowClockwise,
  ArrowRepeat as Loader2,
  Calendar3,
  ClockHistory,
  PencilSquare,
  Person,
  PlusCircle,
  Search,
  Trash as Trash2,
} from 'react-bootstrap-icons';
import type {
  AuditAction,
  AuditDateRangePreset,
  AuditEntityType,
  GlobalAuditResponse,
} from '../../types';
import { fetchGlobalAuditLogs } from '../../services/cloudApi';
import { AUDIT_SOURCE_LABELS, formatAuditDateTime } from '../ui/AuditPopover';

interface AuditSettingsPanelProps {
  open: boolean;
  isAuthenticated: boolean;
  isLiveConnected: boolean;
  onClose: () => void;
  onOpenLogin?: () => void;
}

const RANGE_OPTIONS: Array<{ id: AuditDateRangePreset; label: string }> = [
  { id: '1w', label: '1 semana' },
  { id: '1m', label: '1 mes' },
  { id: '12m', label: '12 meses' },
];

const ACTION_OPTIONS: Array<{ id: 'all' | AuditAction; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'create', label: 'Creados' },
  { id: 'update', label: 'Modificados' },
  { id: 'delete', label: 'Eliminados' },
];

const ENTITY_OPTIONS: Array<{ id: 'all' | AuditEntityType; label: string }> = [
  { id: 'all', label: 'Todos los elementos' },
  { id: 'proyecto', label: 'Proyectos' },
  { id: 'cliente', label: 'Clientes' },
  { id: 'contacto', label: 'Contactos' },
  { id: 'comunicacion', label: 'Comunicaciones' },
  { id: 'entregable', label: 'Entregables' },
  { id: 'hito', label: 'Hitos / Calendario' },
  { id: 'tesoreria', label: 'Tesorería' },
];

const ENTITY_BADGE_LABELS: Record<AuditEntityType, string> = {
  proyecto: 'Proyecto',
  cliente: 'Cliente',
  contacto: 'Contacto',
  comunicacion: 'Comunicación',
  entregable: 'Entregable',
  hito: 'Hito',
  tesoreria: 'Tesorería',
};

export const AuditSettingsPanel: React.FC<AuditSettingsPanelProps> = ({
  open,
  isAuthenticated,
  isLiveConnected,
  onClose,
  onOpenLogin,
}) => {
  const [range, setRange] = useState<AuditDateRangePreset>('1m');
  const [action, setAction] = useState<'all' | AuditAction>('all');
  const [entityType, setEntityType] = useState<'all' | AuditEntityType>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [data, setData] = useState<GlobalAuditResponse | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const loadLogs = useCallback(async () => {
    if (!isAuthenticated || !isLiveConnected) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchGlobalAuditLogs({
        range,
        action,
        entityType,
        search: debouncedSearch,
      });
      setData(res);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo cargar el registro de auditoría.'
      );
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, isLiveConnected, range, action, entityType, debouncedSearch]);

  useEffect(() => {
    if (!open) return;
    void loadLogs();
  }, [open, loadLogs]);

  if (!isAuthenticated || !isLiveConnected) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-4 space-y-2.5">
          <div className="flex items-center gap-2 font-bold text-[var(--ink-primary)]">
            <ClockHistory className="w-4 h-4 text-indigo-500 dark:text-[#BFB2EA]" />
            <span>Registro de Auditoría del CRM</span>
          </div>
          <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
            Inicia sesión con tu cuenta autorizada de Google para consultar el historial en Cloud SQL de elementos creados, modificados y eliminados.
          </p>
          {onOpenLogin && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLogin();
              }}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
            >
              Ingresar con Google
            </button>
          )}
        </div>
        <div className="flex justify-end pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-primary)] font-semibold cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Filter Toolbar */}
      <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mr-1">
              <Calendar3 className="w-3 h-3" />
              Rango:
            </span>
            <div className="inline-flex p-0.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              {RANGE_OPTIONS.map((opt) => {
                const active = range === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRange(opt.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadLogs()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--ink-primary)] cursor-pointer disabled:opacity-50"
          >
            <ArrowClockwise className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px_170px] gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por elemento, usuario, correo o detalle..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)] text-[11px] focus:outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={entityType}
            onChange={(e) => setEntityType(e.target.value as 'all' | AuditEntityType)}
            aria-label="Filtrar por tipo de elemento"
            className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)] text-[11px]"
          >
            {ENTITY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={action}
            onChange={(e) => setAction(e.target.value as 'all' | AuditAction)}
            aria-label="Filtrar por acción"
            className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)] text-[11px]"
          >
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                Acción: {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="p-2.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
            <PlusCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            Creados
          </span>
          <span className="text-sm font-bold font-mono tabular-nums text-[var(--ink-primary)]">
            {data?.counts.create ?? 0}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
            <PencilSquare className="w-3.5 h-3.5 text-indigo-500 dark:text-[#BFB2EA] shrink-0" />
            Modificados
          </span>
          <span className="text-sm font-bold font-mono tabular-nums text-[var(--ink-primary)]">
            {data?.counts.update ?? 0}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
            <Trash2 className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            Eliminados
          </span>
          <span className="text-sm font-bold font-mono tabular-nums text-[var(--ink-primary)]">
            {data?.counts.delete ?? 0}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Event Feed */}
      <div className="max-h-[340px] overflow-y-auto custom-scrollbar space-y-2 pr-1">
        {loading && !data ? (
          <div className="py-10 flex items-center justify-center gap-2 text-[var(--ink-muted)]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Cargando registro de auditoría...</span>
          </div>
        ) : !data || data.logs.length === 0 ? (
          <div className="p-6 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-center text-[var(--ink-muted)]">
            No se encontraron movimientos registrados en este rango de fecha y filtros.
          </div>
        ) : (
          data.logs.map((entry) => {
            const actionBadge =
              entry.action === 'create'
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                : entry.action === 'update'
                ? 'bg-indigo-500/15 text-indigo-700 dark:text-[#BFB2EA] border-indigo-500/30'
                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
            const actionText =
              entry.action === 'create'
                ? 'Creado'
                : entry.action === 'update'
                ? 'Modificado'
                : 'Eliminado';

            return (
              <div
                key={entry.id}
                className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${actionBadge}`}
                    >
                      {actionText}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-secondary)]">
                      {ENTITY_BADGE_LABELS[entry.entityType] || entry.entityType}
                    </span>
                    <span className="font-bold text-[var(--ink-primary)] truncate max-w-[260px]">
                      {entry.entityLabel || entry.entityId}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--ink-muted)]">
                      {entry.entityId}
                    </span>
                  </div>

                  <span className="text-[10px] font-mono tabular-nums text-[var(--ink-muted)] shrink-0">
                    {formatAuditDateTime(entry.createdAt)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Person className="w-3 h-3 text-[var(--ink-muted)] shrink-0" />
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {entry.actorName || entry.actorEmail || 'Sistema CRM'}
                    </span>
                    {entry.actorEmail && (
                      <span className="text-[var(--ink-muted)] truncate">
                        ({entry.actorEmail})
                      </span>
                    )}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-muted)]">
                    {AUDIT_SOURCE_LABELS[entry.source] || entry.source}
                  </span>
                </div>

                {entry.changes && entry.changes.length > 0 ? (
                  <div className="pt-1.5 border-t border-[var(--border-subtle)] flex flex-wrap gap-1.5">
                    {entry.changes.slice(0, 6).map((ch, idx) => (
                      <span
                        key={`${entry.id}-${ch.field}-${idx}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[10px]"
                      >
                        <strong className="text-[var(--ink-secondary)]">{ch.label}:</strong>
                        <span className="line-through text-[var(--ink-muted)] max-w-[110px] truncate">
                          {ch.before}
                        </span>
                        <span className="text-[var(--ink-primary)] max-w-[140px] truncate">
                          → {ch.after}
                        </span>
                      </span>
                    ))}
                    {entry.changes.length > 6 && (
                      <span className="text-[10px] text-[var(--ink-muted)] self-center">
                        +{entry.changes.length - 6} campo(s)
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="text-[11px] text-[var(--ink-muted)]">{entry.summary}</div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
        <span className="text-[11px] text-[var(--ink-muted)]">
          Mostrando {data?.logs.length ?? 0} movimiento(s) · límite 300 recientes
        </span>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-primary)] font-semibold cursor-pointer"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};
