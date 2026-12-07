import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowClockwise,
  ArrowRepeat as Loader2,
  ClockHistory,
  Person,
  PlusCircle,
  PencilSquare,
  ThreeDotsVertical,
  XLg as X,
} from 'react-bootstrap-icons';
import type { AuditEntityType, EntityAuditDetailResponse } from '../../types';
import { fetchEntityAuditHistory } from '../../services/cloudApi';

export const AUDIT_SOURCE_LABELS: Record<string, string> = {
  crm: 'CRM',
  siwa: 'Siwa IA',
  gmail: 'Gmail',
  drive: 'Drive',
  calendar: 'Calendar',
  webhook: 'Web / Lead',
  system: 'Sistema',
};

export function formatAuditDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Sin fecha';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

interface ModalAuditMenuButtonProps {
  entityType: AuditEntityType;
  entityId?: string | null;
}

export const ModalAuditMenuButton: React.FC<ModalAuditMenuButtonProps> = ({
  entityType,
  entityId,
}) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [detail, setDetail] = useState<EntityAuditDetailResponse | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadHistory = useCallback(async () => {
    if (!entityId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchEntityAuditHistory(entityType, entityId);
      setDetail(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo cargar la auditoría.';
      if (msg.toLowerCase().includes('sesión') || msg.includes('401')) {
        setErrorMsg('Inicia sesión con Google para consultar la trazabilidad en Cloud SQL.');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId]);

  useEffect(() => {
    if (!open) return;
    void loadHistory();
  }, [open, loadHistory]);

  useEffect(() => {
    setDetail(null);
    setOpen(false);
    setErrorMsg('');
  }, [entityType, entityId]);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  if (!entityId) return null;

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Auditoría del elemento"
        aria-label="Auditoría del elemento"
        aria-expanded={open}
        className={`w-8 h-8 rounded-xl border inline-flex items-center justify-center transition cursor-pointer ${
          open
            ? 'bg-indigo-600/15 border-indigo-500/50 text-indigo-600 dark:text-[#BFB2EA]'
            : 'bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
        }`}
      >
        <ThreeDotsVertical className="w-4 h-4" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Historial de auditoría"
          className="absolute right-0 top-10 w-[320px] sm:w-[370px] max-w-[calc(100vw-2rem)] z-[90] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl p-4 space-y-3 text-xs text-[var(--ink-primary)]"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2 min-w-0">
              <ClockHistory className="w-4 h-4 text-indigo-500 dark:text-[#BFB2EA] shrink-0" />
              <div className="min-w-0">
                <div className="font-bold text-[var(--ink-primary)] truncate">
                  Auditoría del elemento
                </div>
                <div className="text-[10px] font-mono text-[var(--ink-muted)] truncate">
                  {entityId}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => void loadHistory()}
                disabled={loading}
                title="Actualizar historial"
                className="w-7 h-7 rounded-lg bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <ArrowClockwise className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Cerrar"
                className="w-7 h-7 rounded-lg bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {loading && !detail ? (
            <div className="py-6 flex items-center justify-center gap-2 text-[var(--ink-muted)]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Consultando historial...</span>
            </div>
          ) : errorMsg ? (
            <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)] leading-relaxed">
              {errorMsg}
            </div>
          ) : detail ? (
            <div className="space-y-3">
              {/* Creación */}
              <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    <PlusCircle className="w-3 h-3" />
                    Creación
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-muted)]">
                    {AUDIT_SOURCE_LABELS[detail.created.source] || detail.created.source}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                  <Person className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
                  <span className="truncate">{detail.created.actorName}</span>
                </div>
                {detail.created.actorEmail && (
                  <div className="text-[11px] text-[var(--ink-muted)] truncate pl-5">
                    {detail.created.actorEmail}
                  </div>
                )}
                <div className="text-[11px] font-mono tabular-nums text-[var(--ink-secondary)] pl-5">
                  {detail.created.createdAt
                    ? formatAuditDateTime(detail.created.createdAt)
                    : 'Fecha no registrada'}
                </div>
              </div>

              {/* Modificaciones */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-0.5">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    <PencilSquare className="w-3 h-3 text-indigo-500 dark:text-[#BFB2EA]" />
                    Modificaciones ({detail.modifications.length})
                  </span>
                </div>

                {detail.modifications.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[11px] text-[var(--ink-muted)]">
                    Sin modificaciones registradas aún.
                  </div>
                ) : (
                  <div className="max-h-56 overflow-y-auto custom-scrollbar space-y-2 pr-0.5">
                    {detail.modifications.map((mod) => (
                      <div
                        key={mod.id}
                        className="p-2.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--ink-primary)] truncate">
                            {mod.actorName || mod.actorEmail || 'Usuario CRM'}
                          </span>
                          <span className="text-[10px] font-mono tabular-nums text-[var(--ink-muted)] shrink-0">
                            {formatAuditDateTime(mod.createdAt)}
                          </span>
                        </div>
                        {mod.actorEmail && (
                          <div className="text-[10px] text-[var(--ink-muted)] truncate">
                            {mod.actorEmail} · {AUDIT_SOURCE_LABELS[mod.source] || mod.source}
                          </div>
                        )}
                        {mod.changes && mod.changes.length > 0 ? (
                          <ul className="pt-1 space-y-1 border-t border-[var(--border-subtle)] text-[11px]">
                            {mod.changes.slice(0, 6).map((ch, idx) => (
                              <li key={`${mod.id}-${ch.field}-${idx}`} className="leading-snug">
                                <span className="font-semibold text-[var(--ink-secondary)]">
                                  {ch.label}:
                                </span>{' '}
                                <span className="line-through text-[var(--ink-muted)]">
                                  {ch.before}
                                </span>{' '}
                                <span className="text-[var(--ink-primary)]">→ {ch.after}</span>
                              </li>
                            ))}
                            {mod.changes.length > 6 && (
                              <li className="text-[10px] text-[var(--ink-muted)]">
                                +{mod.changes.length - 6} cambio(s) adicional(es)
                              </li>
                            )}
                          </ul>
                        ) : (
                          <div className="text-[11px] text-[var(--ink-secondary)]">{mod.summary}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
