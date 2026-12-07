import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileEarmarkSpreadsheet as FileSpreadsheet,
  Plus,
  ArrowClockwise as RefreshCw,
  Briefcase,
  ClockHistory as ClockAlert,
  Wallet2 as Wallet,
  CashCoin as BadgeDollarSign,
  Pencil,
  FileEarmarkText as FileText,
  Upload,
  CheckCircle as CheckCircle2,
  Download,
  FileEarmarkCheck as FileCheck2,
  Trash as Trash2,
  ArrowRepeat as Loader2,
  CalendarPlus,
} from 'react-bootstrap-icons';
import {
  AppData,
  GlobalFilters,
  Hito,
  MovimientoTesoreria,
  RoadmapLaneId,
  RoadmapPreset,
  TreasuryAttachment,
} from '../../types';
import {
  buildClienteSelectOptions,
  buildHitoPresetFromMovimiento,
  buildProyectoSelectOptions,
  DEFAULT_CATALOG_FALLBACKS,
  extractProjectKey,
  formatCLP,
  formatDateDisplay,
  formatShortCLP,
  matchOptionByNormalized,
  matchesCommonFilters,
  mergeSelectOptions,
  ROADMAP_LANE_OPTIONS,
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

interface FinanzasViewProps {
  data: AppData;
  filters: GlobalFilters;
  isSyncing: boolean;
  onSync: () => void;
  onCreateMovimiento: (payload: Omit<MovimientoTesoreria, 'id'>) => Promise<void>;
  onUpdateMovimiento: (id: string, updates: Partial<MovimientoTesoreria>) => Promise<void>;
  onDeleteMovimiento: (id: string) => Promise<void>;
  onCreateHito: (payload: Omit<Hito, 'id'>) => Promise<void>;
  onSendToRoadmap: (preset: RoadmapPreset) => void;
}

const COLLECTION_STATES = DEFAULT_CATALOG_FALLBACKS.estadosCobranza;

const CURRENT_MONTH_KEY = '2026-12';
const PREV_MONTH_KEY = '2026-11';

function build13MonthWindow() {
  const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const baseYear = 2026;
  const baseMonth = 11; // Dec 2026
  const out: Array<{
    key: string;
    label: string;
    offset: number;
    isCurrent: boolean;
    facturadoReal: number;
    porFacturar: number;
    cajaReal: number;
  }> = [];

  for (let offset = -6; offset <= 6; offset++) {
    const d = new Date(baseYear, baseMonth + offset, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    out.push({
      key: `${y}-${String(m + 1).padStart(2, '0')}`,
      label: `${monthNames[m]} ${String(y).slice(2)}`,
      offset,
      isCurrent: offset === 0,
      facturadoReal: 0,
      porFacturar: 0,
      cajaReal: 0,
    });
  }
  return out;
}

function formatDiffText(curr: number, prev: number) {
  const diff = curr - prev;
  const pct = prev > 0 ? Math.round((diff / prev) * 100) : curr > 0 ? 100 : 0;
  const sign = diff >= 0 ? '+' : '-';
  return `${sign}${formatShortCLP(Math.abs(diff))} (${sign}${Math.abs(pct)}%) vs mes ant.`;
}

export const FinanzasView: React.FC<FinanzasViewProps> = ({
  data,
  filters,
  isSyncing,
  onSync,
  onCreateMovimiento,
  onUpdateMovimiento,
  onDeleteMovimiento,
  onCreateHito,
  onSendToRoadmap,
}) => {
  const [localEstado, setLocalEstado] = useState<string>('ALL');
  const [localBanco, setLocalBanco] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRec, setEditingRec] = useState<MovimientoTesoreria | null>(null);
  const [modalMode, setModalMode] = useState<'new' | 'edit' | 'payment'>('new');
  const [viewerRec, setViewerRec] = useState<MovimientoTesoreria | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MovimientoTesoreria | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [sendToRoadmap, setSendToRoadmap] = useState(false);
  const [hitoFecha, setHitoFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [hitoLane, setHitoLane] = useState<RoadmapLaneId>('tronco');

  const tableScrollRef = useRef<HTMLDivElement>(null);

  const [formState, setFormState] = useState({
    fecha: '2026-12-01',
    tipoDocumento: 'Factura',
    numDocumento: '',
    glosa: '',
    cliente: '',
    proyecto: '',
    neto: 0,
    fechaPago: '',
    montoPago: 0,
    estado: 'Aprobado x Facturar',
    tipoPago: 'Transferencia',
    bancoAbono: 'Santander',
    notas: '',
    docCategory: 'Copia de Factura',
  });
  const [pendingAttachment, setPendingAttachment] = useState<TreasuryAttachment | null>(null);

  const collectionStates = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.estadosCobranza, COLLECTION_STATES),
    [data.sheetOptions?.estadosCobranza]
  );

  const formEstadoOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.estadosCobranza,
        COLLECTION_STATES,
        formState.estado,
        Boolean(editingRec)
      ),
    [data.sheetOptions?.estadosCobranza, formState.estado, editingRec]
  );

  const tipoDocumentoOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.tiposDocumento,
        DEFAULT_CATALOG_FALLBACKS.tiposDocumento,
        formState.tipoDocumento,
        Boolean(editingRec)
      ),
    [data.sheetOptions?.tiposDocumento, formState.tipoDocumento, editingRec]
  );

  const tipoPagoOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.tiposPago,
        DEFAULT_CATALOG_FALLBACKS.tiposPago,
        formState.tipoPago,
        Boolean(editingRec)
      ),
    [data.sheetOptions?.tiposPago, formState.tipoPago, editingRec]
  );

  const bancoAbonoOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.bancos,
        DEFAULT_CATALOG_FALLBACKS.bancos,
        formState.bancoAbono,
        Boolean(editingRec)
      ),
    [data.sheetOptions?.bancos, formState.bancoAbono, editingRec]
  );

  const bancos = useMemo(
    () =>
      Array.from(
        new Set([
          ...(data.sheetOptions?.bancos || []),
          ...data.tesoreria.map((r) => r.bancoAbono).filter(Boolean),
        ])
      ),
    [data.sheetOptions?.bancos, data.tesoreria]
  );

  const formClienteOptions = useMemo(
    () => buildClienteSelectOptions(data, formState.cliente, Boolean(editingRec)),
    [data, formState.cliente, editingRec]
  );

  const formProyectoOptions = useMemo(
    () => buildProyectoSelectOptions(data, formState.cliente, formState.proyecto, Boolean(editingRec)),
    [data, formState.cliente, formState.proyecto, editingRec]
  );

  // Records matching global cascading filters + local banco filter
  const baseRecords = useMemo(() => {
    return data.tesoreria.filter((r) => {
      const okCommon = matchesCommonFilters(
        r as unknown as Record<string, unknown>,
        { ...filters, estado: '' },
        data.proyectos,
        `${r.id} ${r.cliente} ${r.proyecto} ${r.glosa} ${r.numDocumento} ${r.tipoDocumento} ${r.bancoAbono} ${r.notas}`
      );
      if (!okCommon) return false;
      if (localBanco !== 'ALL' && r.bancoAbono !== localBanco) return false;
      return true;
    });
  }, [data.tesoreria, data.proyectos, filters, localBanco]);

  const tableRecords = useMemo(() => {
    if (localEstado === 'ALL') return baseRecords;
    return baseRecords.filter((r) => r.estado === localEstado);
  }, [baseRecords, localEstado]);

  // 4 KPI Metrics
  const kpis = useMemo(() => {
    const committedStates = ['Aprobado x Facturar', 'Facturado x Pagar', 'Pagado'];
    const billedStates = ['Facturado x Pagar', 'Pagado'];

    const committed = baseRecords.filter((r) => committedStates.includes(r.estado));
    const billed = baseRecords.filter((r) => billedStates.includes(r.estado));
    const payable = baseRecords.filter((r) => r.estado === 'Facturado x Pagar');
    const paid = baseRecords.filter((r) => r.estado === 'Pagado');

    const sumNeto = (arr: MovimientoTesoreria[]) => arr.reduce((a, r) => a + (r.neto || 0), 0);
    const sumPaid = (arr: MovimientoTesoreria[]) =>
      arr.reduce((a, r) => a + (r.montoPago || r.neto || 0), 0);

    const prevCommitted = sumNeto(committed.filter((r) => (r.fecha || '') <= `${PREV_MONTH_KEY}-31`));
    const currCommitted = sumNeto(committed.filter((r) => (r.fecha || '') <= `${CURRENT_MONTH_KEY}-31`));
    const prevBilled = sumNeto(billed.filter((r) => (r.fecha || '') <= `${PREV_MONTH_KEY}-31`));
    const currBilled = sumNeto(billed.filter((r) => (r.fecha || '') <= `${CURRENT_MONTH_KEY}-31`));
    const prevPayable = sumNeto(payable.filter((r) => (r.fecha || '') <= `${PREV_MONTH_KEY}-31`));
    const currPayable = sumNeto(payable.filter((r) => (r.fecha || '') <= `${CURRENT_MONTH_KEY}-31`));
    const prevPaid = sumPaid(paid.filter((r) => (r.fechaPago || r.fecha || '') <= `${PREV_MONTH_KEY}-31`));
    const currPaid = sumPaid(paid.filter((r) => (r.fechaPago || r.fecha || '') <= `${CURRENT_MONTH_KEY}-31`));

    return {
      totalCommitted: sumNeto(committed),
      totalBilled: sumNeto(billed),
      totalPayable: sumNeto(payable),
      totalPaid: sumPaid(paid),
      diffCommitted: formatDiffText(currCommitted, prevCommitted),
      diffBilled: formatDiffText(currBilled, prevBilled),
      diffPayable: formatDiffText(currPayable, prevPayable),
      diffPaid: formatDiffText(currPaid, prevPaid),
      projectsCount: new Set(committed.map((r) => r.proyecto)).size,
      billedCount: billed.length,
      payableCount: payable.length,
      paidCount: paid.length,
    };
  }, [baseRecords]);

  // 13-Month Chart Data
  const cashflow13M = useMemo(() => {
    const months = build13MonthWindow();
    const map = Object.fromEntries(months.map((m) => [m.key, m]));

    baseRecords.forEach((r) => {
      if (['Rechazado', 'Anulado'].includes(r.estado)) return;
      if (['Facturado x Pagar', 'Pagado'].includes(r.estado) && r.fecha) {
        const k = r.fecha.slice(0, 7);
        if (map[k]) map[k].facturadoReal += r.neto || 0;
      }
      if (['Aprobado x Facturar', 'Presupuesto'].includes(r.estado) && r.fecha) {
        const k = r.fecha.slice(0, 7);
        if (map[k]) map[k].porFacturar += r.neto || 0;
      }
      if (r.estado === 'Pagado') {
        const payDate = r.fechaPago || r.fecha;
        if (payDate) {
          const k = payDate.slice(0, 7);
          if (map[k] && map[k].offset <= 0) {
            map[k].cajaReal += r.montoPago || r.neto || 0;
          }
        }
      }
    });

    const maxVal = Math.max(
      ...months.map((m) => Math.max(m.facturadoReal + m.porFacturar, m.offset <= 0 ? m.cajaReal : 0)),
      1000000
    );
    return { months, maxVal };
  }, [baseRecords]);

  // Horizontal 3-tone breakdown builder
  const buildHorizontalBreakdown = (groupKey: 'cliente' | 'proyecto') => {
    const active = baseRecords.filter((r) => !['Rechazado', 'Anulado'].includes(r.estado));
    const groups: Record<string, { name: string; ppto: number; facturado: number; porFacturar: number }> = {};

    active.forEach((r) => {
      const k = r[groupKey] || 'Sin asignar';
      if (!groups[k]) groups[k] = { name: k, ppto: 0, facturado: 0, porFacturar: 0 };
      const amt = r.neto || 0;
      if (r.estado === 'Presupuesto') groups[k].ppto += amt;
      else if (['Facturado x Pagar', 'Pagado'].includes(r.estado)) groups[k].facturado += amt;
      else if (r.estado === 'Aprobado x Facturar') groups[k].porFacturar += amt;
    });

    const sorted = Object.values(groups)
      .map((g) => ({ ...g, total: g.ppto + g.facturado + g.porFacturar }))
      .sort((a, b) => b.total - a.total);
    const maxTotal = Math.max(...sorted.map((s) => s.total), 1);
    return { sorted, maxTotal };
  };

  const ventasPorCliente = useMemo(() => buildHorizontalBreakdown('cliente'), [baseRecords]);
  const ventasPorProyecto = useMemo(() => buildHorizontalBreakdown('proyecto'), [baseRecords]);

  // Drag-to-scroll on table
  useEffect(() => {
    const el = tableScrollRef.current;
    if (!el) return;
    let isDown = false;
    let hasDragged = false;
    let startX = 0;
    let scrollLeft = 0;

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isDown = true;
      hasDragged = false;
      startX = e.clientX;
      scrollLeft = el.scrollLeft;
    };
    const onMove = (e: PointerEvent) => {
      if (!isDown) return;
      const dx = e.clientX - startX;
      if (!hasDragged && Math.abs(dx) > 5) {
        hasDragged = true;
        el.classList.add('is-dragging');
      }
      if (hasDragged) el.scrollLeft = scrollLeft - dx;
    };
    const onUp = () => {
      if (!isDown) return;
      isDown = false;
      setTimeout(() => {
        el.classList.remove('is-dragging');
        hasDragged = false;
      }, 40);
    };
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const openMovementModal = (rec: MovimientoTesoreria | null, mode: 'new' | 'edit' | 'payment') => {
    setEditingRec(rec);
    setModalMode(mode);
    const defaultTipoDoc =
      mergeSelectOptions(data.sheetOptions?.tiposDocumento, DEFAULT_CATALOG_FALLBACKS.tiposDocumento)[0] ||
      'Factura';
    const defaultEstadoNew =
      collectionStates.find((s) => s.toLowerCase().includes('aprobado')) ||
      collectionStates[0] ||
      'Aprobado x Facturar';
    const defaultTipoPago =
      mergeSelectOptions(data.sheetOptions?.tiposPago, DEFAULT_CATALOG_FALLBACKS.tiposPago)[0] ||
      'Transferencia';
    const defaultBanco =
      mergeSelectOptions(data.sheetOptions?.bancos, DEFAULT_CATALOG_FALLBACKS.bancos)[0] ||
      'Santander';

    if (rec) {
      const pagoEstado =
        collectionStates.find((s) => s.toLowerCase() === 'pagado') || 'Pagado';
      const tipoDocOpts = mergeSelectOptions(
        data.sheetOptions?.tiposDocumento,
        DEFAULT_CATALOG_FALLBACKS.tiposDocumento,
        rec.tipoDocumento,
        true
      );
      const estOpts = mergeSelectOptions(
        data.sheetOptions?.estadosCobranza,
        COLLECTION_STATES,
        rec.estado,
        true
      );
      const tpOpts = mergeSelectOptions(
        data.sheetOptions?.tiposPago,
        DEFAULT_CATALOG_FALLBACKS.tiposPago,
        rec.tipoPago,
        true
      );
      const bOpts = mergeSelectOptions(
        data.sheetOptions?.bancos,
        DEFAULT_CATALOG_FALLBACKS.bancos,
        rec.bancoAbono,
        true
      );
      const rawProyKey = extractProjectKey(rec.proyecto || '').toLowerCase();
      const matchedProy = rawProyKey
        ? data.proyectos.find(
            (p) =>
              p.id.toLowerCase() === rawProyKey ||
              p.iniciativa.toLowerCase() === (rec.proyecto || '').trim().toLowerCase()
          )
        : null;
      setFormState({
        fecha: rec.fecha || new Date().toISOString().slice(0, 10),
        tipoDocumento: matchOptionByNormalized(tipoDocOpts, rec.tipoDocumento || defaultTipoDoc),
        numDocumento: rec.numDocumento || '',
        glosa: rec.glosa || '',
        cliente: rec.cliente || '',
        proyecto: matchedProy ? matchedProy.id : rec.proyecto || '',
        neto: rec.neto || 0,
        fechaPago: mode === 'payment' ? rec.fechaPago || new Date().toISOString().slice(0, 10) : rec.fechaPago || '',
        montoPago: mode === 'payment' ? rec.montoPago || rec.neto || 0 : rec.montoPago || 0,
        estado:
          mode === 'payment'
            ? pagoEstado
            : matchOptionByNormalized(estOpts, rec.estado || 'Presupuesto'),
        tipoPago: matchOptionByNormalized(tpOpts, rec.tipoPago || defaultTipoPago),
        bancoAbono: matchOptionByNormalized(bOpts, rec.bancoAbono || defaultBanco),
        notas: rec.notas || '',
        docCategory: rec.attachment?.category || 'Copia de Factura',
      });
      setPendingAttachment(rec.attachment ? { ...rec.attachment } : null);
    } else {
      const matchedProy = filters.proyecto
        ? data.proyectos.find(
            (p) =>
              p.id.toLowerCase() === filters.proyecto.toLowerCase() ||
              p.iniciativa.toLowerCase() === filters.proyecto.toLowerCase()
          )
        : null;
      const defaultCli = filters.cliente || matchedProy?.cliente || '';
      const firstCliProj = defaultCli
        ? data.proyectos.find((p) => p.cliente.trim().toLowerCase() === defaultCli.trim().toLowerCase())
        : null;
      setFormState({
        fecha: new Date().toISOString().slice(0, 10),
        tipoDocumento: defaultTipoDoc,
        numDocumento: '',
        glosa: '',
        cliente: defaultCli,
        proyecto: matchedProy ? matchedProy.id : filters.proyecto || firstCliProj?.id || '',
        neto: 0,
        fechaPago: '',
        montoPago: 0,
        estado: defaultEstadoNew,
        tipoPago: defaultTipoPago,
        bancoAbono: defaultBanco,
        notas: '',
        docCategory: 'Copia de Factura',
      });
      setPendingAttachment(null);
    }
    setSendToRoadmap(false);
    setHitoFecha(new Date().toISOString().slice(0, 10));
    setHitoLane('tronco');
    setModalOpen(true);
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    const objectUrl = URL.createObjectURL(file);
    const reader = new FileReader();
    reader.onload = () => {
      setPendingAttachment({
        name: file.name,
        category: formState.docCategory,
        url: objectUrl,
        isImage: file.type.startsWith('image/'),
        sizeKB: Math.max(1, Math.round(file.size / 1024)),
      });
      setUploadingFile(false);
    };
    reader.onerror = () => {
      setPendingAttachment({
        name: file.name,
        category: formState.docCategory,
        url: objectUrl,
        isImage: file.type.startsWith('image/'),
        sizeKB: Math.max(1, Math.round(file.size / 1024)),
      });
      setUploadingFile(false);
    };
    reader.readAsArrayBuffer(file);
  };

  const handleSaveMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const attachment = pendingAttachment
        ? { ...pendingAttachment, category: formState.docCategory }
        : null;
      const payload: Omit<MovimientoTesoreria, 'id'> = {
        fecha: formState.fecha,
        tipoDocumento: formState.tipoDocumento,
        numDocumento: formState.numDocumento.trim(),
        glosa: formState.glosa.trim(),
        cliente: formState.cliente.trim(),
        proyecto: formState.proyecto.trim(),
        neto: Number(formState.neto) || 0,
        fechaPago: formState.fechaPago,
        montoPago: Number(formState.montoPago) || 0,
        estado: formState.estado,
        tipoPago: formState.tipoPago,
        bancoAbono: formState.bancoAbono,
        notas: formState.notas.trim(),
        attachment,
      };
      if (editingRec) {
        await onUpdateMovimiento(editingRec.id, payload);
      } else {
        await onCreateMovimiento(payload);
        if (sendToRoadmap) {
          const preset = buildHitoPresetFromMovimiento(payload, data.sheetOptions);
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
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  // SVG constants for 13M Combined Chart (aligned scale for crisp CRM typography)
  const svgW = 1060;
  const svgH = 236;
  const padL = 48;
  const padR = 20;
  const padT = 22;
  const padB = 38;
  const chartW = svgW - padL - padR;
  const chartH = svgH - padT - padB;
  const stepX = chartW / cashflow13M.months.length;
  const barW = 24;
  const baseY = padT + chartH;

  const linePoints = cashflow13M.months
    .map((m, idx) => {
      if (m.offset > 0) return null;
      const cx = padL + stepX * idx + stepX / 2;
      const yLine = baseY - (m.cajaReal / cashflow13M.maxVal) * chartH;
      return { x: cx, y: yLine, val: m.cajaReal, label: m.label };
    })
    .filter((x): x is { x: number; y: number; val: number; label: string } => x !== null);

  const polylineD = linePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const docsAttachedCount = tableRecords.filter((r) => Boolean(r.attachment)).length;

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      {/* HEADER BAR */}
      <ModuleHeaderCard
        accent="emerald"
        title={`Finanzas & Tesorería (${tableRecords.length})`}
        subtitle="Control exclusivo de documentos, bancos, abonos, proyecciones y respaldos · Outside Co."
        actions={
          <>
            <button
              type="button"
              onClick={onSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--ink-primary)] transition cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar'}</span>
            </button>

            <button
              type="button"
              onClick={() => openMovementModal(null, 'new')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Movimiento</span>
            </button>
          </>
        }
        subToolbar={
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="finanzas-banco-filter"
                className="text-[11px] font-semibold text-[var(--ink-secondary)]"
              >
                Banco de abono:
              </label>
              <select
                id="finanzas-banco-filter"
                value={localBanco}
                onChange={(e) => setLocalBanco(e.target.value)}
                aria-label="Filtrar por Banco de Abono"
                className="px-3 py-1.5 rounded-lg bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--ink-primary)] cursor-pointer"
              >
                <option value="ALL">Todos los Bancos</option>
                {bancos.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              {localBanco !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setLocalBanco('ALL')}
                  className="text-[11px] font-semibold text-indigo-600 dark:text-[#BFB2EA] hover:underline cursor-pointer"
                >
                  Limpiar filtro
                </button>
              )}
            </div>

            <span className="text-[11px] text-[var(--ink-secondary)] tabular-nums">
              {baseRecords.length} registro{baseRecords.length === 1 ? '' : 's'} en vista actual
            </span>
          </div>
        }
      />

      {/* 4 KPI CARDS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <SemanticCard accent="indigo" className="p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                Honorarios Comprometidos
              </span>
              <div className="text-xl sm:text-2xl font-extrabold text-[var(--ink-primary)] mt-1 tabular-nums truncate">
                {formatCLP(kpis.totalCommitted)}
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-indigo-600 dark:text-[#BFB2EA] flex items-center justify-center shrink-0">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex flex-col gap-0.5 text-[11px]">
            <span className="font-medium text-[var(--ink-primary)] tabular-nums">{kpis.diffCommitted}</span>
            <span className="text-[var(--ink-muted)]">{kpis.projectsCount} proyectos aprobados</span>
          </div>
        </SemanticCard>

        <SemanticCard accent="sky" className="p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                Total Facturado
              </span>
              <div className="text-xl sm:text-2xl font-extrabold text-[var(--ink-primary)] mt-1 tabular-nums truncate">
                {formatCLP(kpis.totalBilled)}
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex flex-col gap-0.5 text-[11px]">
            <span className="font-medium text-[var(--ink-primary)] tabular-nums">{kpis.diffBilled}</span>
            <span className="text-[var(--ink-muted)]">{kpis.billedCount} documentos emitidos</span>
          </div>
        </SemanticCard>

        <SemanticCard accent="amber" className="p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                Por Pagar
              </span>
              <div className="text-xl sm:text-2xl font-extrabold text-[var(--ink-primary)] mt-1 tabular-nums truncate">
                {formatCLP(kpis.totalPayable)}
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ClockAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex flex-col gap-0.5 text-[11px]">
            <span className="font-medium text-[var(--ink-primary)] tabular-nums">{kpis.diffPayable}</span>
            <span className="text-[var(--ink-muted)]">{kpis.payableCount} facturas por cobrar</span>
          </div>
        </SemanticCard>

        <SemanticCard accent="emerald" className="p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                Total Pagado
              </span>
              <div className="text-xl sm:text-2xl font-extrabold text-[var(--ink-primary)] mt-1 tabular-nums truncate">
                {formatCLP(kpis.totalPaid)}
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex flex-col gap-0.5 text-[11px]">
            <span className="font-medium text-[var(--ink-primary)] tabular-nums">{kpis.diffPaid}</span>
            <span className="text-[var(--ink-muted)]">{kpis.paidCount} pagos conciliados</span>
          </div>
        </SemanticCard>
      </section>

      {/* COMBINED 13-MONTH CASHFLOW SVG CHART */}
      <SemanticCard accent="indigo" className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-2.5">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight">
              Evolución &amp; Proyección Financiera · 13 Meses (-6M / Actual / +6M)
            </h3>
            <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
              Facturación real, por facturar y línea de caja real (pagado)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[10px] sm:text-[11px] text-[var(--ink-secondary)] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-xs bg-indigo-500/85 inline-block" />
              Facturado Real
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-xs bg-stone-400/60 dark:bg-slate-600/80 inline-block" />
              x Facturar / PPTO
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
              <span className="w-3.5 h-0.5 bg-emerald-500 dark:bg-emerald-300 inline-block relative">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-300 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
              </span>
              Caja Real (hasta mes actual)
            </span>
          </div>
        </div>

        <div className="w-full overflow-x-auto custom-scrollbar pt-1">
          <div className="min-w-[820px] w-full">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto max-h-[255px] block select-none">
              {/* Grid lines */}
              {[0, 1, 2, 3, 4].map((i) => {
                const ratio = i / 4;
                const y = padT + chartH - ratio * chartH;
                return (
                  <g key={i}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={svgW - padR}
                      y2={y}
                      stroke="currentColor"
                      className="text-stone-400/20 dark:text-slate-700/60"
                      strokeWidth={1}
                      strokeDasharray={i === 0 ? '0' : '3 3'}
                    />
                    <text
                      x={padL - 8}
                      y={y + 3}
                      textAnchor="end"
                      fill="currentColor"
                      className="text-[var(--ink-muted)] tabular-nums"
                      fontSize="9"
                      fontWeight="500"
                    >
                      {formatShortCLP(cashflow13M.maxVal * ratio)}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {cashflow13M.months.map((m, idx) => {
                const cx = padL + stepX * idx + stepX / 2;
                const bx = cx - barW / 2;
                const hReal = (m.facturadoReal / cashflow13M.maxVal) * chartH;
                const hPend = (m.porFacturar / cashflow13M.maxVal) * chartH;
                const totalBarVal = m.facturadoReal + m.porFacturar;

                return (
                  <g key={m.key}>
                    {m.isCurrent && (
                      <rect
                        x={cx - stepX * 0.42}
                        y={padT - 6}
                        width={stepX * 0.84}
                        height={chartH + 12}
                        rx={8}
                        fill="currentColor"
                        className="text-indigo-500/10 dark:text-slate-400/10"
                        stroke="currentColor"
                        strokeOpacity={0.3}
                        strokeDasharray="3 3"
                      />
                    )}
                    {hReal > 0 && (
                      <rect
                        x={bx}
                        y={baseY - hReal}
                        width={barW}
                        height={hReal}
                        rx={4}
                        fill="#6366f1"
                        fillOpacity={0.82}
                      >
                        <title>{`${m.label} · Facturado Real: ${formatCLP(m.facturadoReal)}`}</title>
                      </rect>
                    )}
                    {hPend > 0 && (
                      <rect
                        x={bx}
                        y={baseY - hReal - hPend}
                        width={barW}
                        height={hPend}
                        rx={4}
                        fill="currentColor"
                        className="text-stone-400/55 dark:text-slate-600/75"
                      >
                        <title>{`${m.label} · Por Facturar: ${formatCLP(m.porFacturar)}`}</title>
                      </rect>
                    )}
                    {totalBarVal > 0 && (
                      <text
                        x={cx}
                        y={Math.max(11, baseY - hReal - hPend - 5)}
                        textAnchor="middle"
                        fill="currentColor"
                        className="text-[var(--ink-secondary)] tabular-nums"
                        fontSize="8.5"
                        fontWeight="600"
                      >
                        {formatShortCLP(totalBarVal)}
                      </text>
                    )}
                    <text
                      x={cx}
                      y={baseY + 16}
                      textAnchor="middle"
                      fill="currentColor"
                      className={m.isCurrent ? 'text-[var(--ink-primary)]' : 'text-[var(--ink-muted)]'}
                      fontSize="9"
                      fontWeight={m.isCurrent ? '700' : '500'}
                    >
                      {m.label}
                    </text>
                    {m.isCurrent && (
                      <text
                        x={cx}
                        y={baseY + 28}
                        textAnchor="middle"
                        fill="currentColor"
                        className="text-indigo-600 dark:text-[#BFB2EA]"
                        fontSize="7.5"
                        fontWeight="700"
                        letterSpacing="0.05em"
                      >
                        ACTUAL
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Cashflow Real Line (stops cleanly at current month) */}
              {linePoints.length > 0 && (
                <>
                  <path
                    d={polylineD}
                    fill="none"
                    stroke="#10b981"
                    strokeOpacity={0.9}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {linePoints.map((p) => (
                    <circle
                      key={p.label}
                      cx={p.x}
                      cy={p.y}
                      r={p.val > 0 ? 3.5 : 2.25}
                      fill="var(--bg-surface)"
                      stroke="#10b981"
                      strokeWidth={1.75}
                    >
                      <title>{`${p.label} · Caja Real Pagada: ${formatCLP(p.val)}`}</title>
                    </circle>
                  ))}
                </>
              )}
            </svg>
          </div>
        </div>
      </SemanticCard>

      {/* 2 HORIZONTAL 3-TONE BAR CHARTS */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {[
          { title: 'Ventas por Cliente', data: ventasPorCliente },
          { title: 'Ventas por Proyecto', data: ventasPorProyecto },
        ].map((chart) => (
          <SemanticCard key={chart.title} accent="sky" className="p-4 sm:p-5 flex flex-col justify-between space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight">{chart.title}</h3>
                <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                  Mayor a menor · 3 tonos: PPTO, Facturado y Por Facturar
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-[10px] text-[var(--ink-secondary)] shrink-0">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-indigo-700 dark:bg-indigo-600" />
                  PPTO
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-indigo-500 dark:bg-violet-400" />
                  Facturado
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-indigo-300 dark:bg-[#BFB2EA]" />
                  x Facturar
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {chart.data.sorted.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--ink-muted)] border border-dashed border-[var(--border-subtle)] rounded-xl">
                  Sin datos comerciales para mostrar.
                </div>
              ) : (
                chart.data.sorted.map((item) => {
                  const barWidthPct = Math.max(10, Math.round((item.total / chart.data.maxTotal) * 100));
                  const pptoPct = item.total > 0 ? Math.round((item.ppto / item.total) * 100) : 0;
                  const factPct = item.total > 0 ? Math.round((item.facturado / item.total) * 100) : 0;
                  const xFactPct = Math.max(0, 100 - pptoPct - factPct);

                  return (
                    <div
                      key={item.name}
                      className="space-y-1.5 bg-[var(--bg-well)] p-3 rounded-xl border border-[var(--border-subtle)]"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[var(--ink-primary)] truncate" title={item.name}>
                          {item.name}
                        </span>
                        <span className="text-[var(--ink-primary)] font-extrabold shrink-0 text-[11px] tabular-nums">
                          {formatCLP(item.total)}
                        </span>
                      </div>

                      <div className="w-full h-3 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
                        <div style={{ width: `${barWidthPct}%` }} className="h-full flex rounded-full overflow-hidden">
                          {item.ppto > 0 && (
                            <div style={{ width: `${pptoPct}%` }} className="h-full bg-indigo-700 dark:bg-indigo-600" />
                          )}
                          {item.facturado > 0 && (
                            <div style={{ width: `${factPct}%` }} className="h-full bg-indigo-500 dark:bg-violet-400" />
                          )}
                          {item.porFacturar > 0 && (
                            <div style={{ width: `${xFactPct}%` }} className="h-full bg-indigo-300 dark:bg-[#BFB2EA]" />
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] pt-0.5 text-[var(--ink-secondary)] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-700 dark:bg-indigo-600" />
                          PPTO: {formatShortCLP(item.ppto)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-violet-400" />
                          Facturado: {formatShortCLP(item.facturado)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-primary)]">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-300 dark:bg-[#BFB2EA]" />
                          x Facturar: {formatShortCLP(item.porFacturar)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </SemanticCard>
        ))}
      </section>

      {/* DETALLE DE MOVIMIENTOS · TESORERÍA */}
      <SemanticCard accent="emerald" className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight">
              Detalle de Movimientos · Tesorería
            </h3>
            <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
              Registro documental, banco de abono, pagos recibidos, proyecciones y respaldos
            </p>
          </div>
          <span className="text-[11px] font-medium text-[var(--ink-secondary)] self-start sm:self-auto tabular-nums">
            {docsAttachedCount} respaldo{docsAttachedCount === 1 ? '' : 's'} adjunto
            {docsAttachedCount === 1 ? '' : 's'}
          </span>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLocalEstado('ALL')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition border cursor-pointer whitespace-nowrap tabular-nums ${
              localEstado === 'ALL'
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                : 'bg-[var(--bg-well)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:text-[var(--ink-primary)]'
            }`}
          >
            Todos los estados ({baseRecords.length})
          </button>

          {collectionStates.map((st) => {
            const count = baseRecords.filter((r) => r.estado === st).length;
            const active = localEstado === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setLocalEstado(active ? 'ALL' : st)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition border cursor-pointer whitespace-nowrap tabular-nums ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                    : 'bg-[var(--bg-well)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <span>
                  {st} ({count})
                </span>
              </button>
            );
          })}
        </div>

        {/* Compact Drag-Scroll Table */}
        <div
          ref={tableScrollRef}
          className="overflow-x-auto custom-scrollbar drag-scroll-canvas border border-[var(--border-subtle)] rounded-xl"
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-well)] border-b border-[var(--border-subtle)] text-[var(--ink-muted)] uppercase text-[10px] tracking-wider leading-tight">
                <th className="py-2.5 px-2.5 w-[88px]">
                  Fecha
                  <br />
                  Documento
                </th>
                <th className="py-2.5 px-2 w-[72px]">
                  N° Doc /
                  <br />
                  PPTO
                </th>
                <th className="py-2.5 px-2.5">Cliente</th>
                <th className="py-2.5 px-2.5">Proyecto</th>
                <th className="py-2.5 px-2 w-[96px]">
                  Banco
                  <br />
                  Abono
                </th>
                <th className="py-2.5 px-2.5 text-right w-[105px]">
                  Monto Doc.
                  <br />
                  (Neto)
                </th>
                <th className="py-2.5 px-2.5 w-[88px]">
                  Fecha
                  <br />
                  Pago
                </th>
                <th className="py-2.5 px-2.5 text-right w-[105px]">
                  Monto
                  <br />
                  Movimiento
                </th>
                <th className="py-2.5 px-2.5 w-[135px]">
                  Estado
                  <br />
                  Cobranza
                </th>
                <th className="py-2.5 px-2.5 text-right w-[125px]">
                  Acciones /
                  <br />
                  Respaldo
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {tableRecords.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-[var(--ink-muted)]">
                    No hay registros en Tesorería que coincidan con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                tableRecords.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setViewerRec(r)}
                    className="hover:bg-[var(--bg-elevated)]/70 transition cursor-pointer"
                  >
                    <td className="py-2.5 px-2.5 font-mono text-[11px] text-[var(--ink-secondary)] whitespace-nowrap">
                      {formatDateDisplay(r.fecha)}
                    </td>
                    <td
                      className="py-2.5 px-2 font-mono font-semibold text-[11px] text-[var(--ink-primary)] whitespace-nowrap max-w-[72px] truncate"
                      title={`${r.tipoDocumento} ${r.numDocumento}`}
                    >
                      {r.numDocumento || '—'}
                    </td>
                    <td
                      className="py-2.5 px-2.5 font-semibold text-[var(--ink-primary)] whitespace-nowrap max-w-[135px] truncate"
                      title={r.cliente}
                    >
                      {r.cliente}
                    </td>
                    <td
                      className="py-2.5 px-2.5 text-[var(--ink-secondary)] max-w-[175px] truncate"
                      title={`${r.proyecto} · ${r.glosa}`}
                    >
                      {r.proyecto}
                    </td>
                    <td className="py-2.5 px-2 text-[var(--ink-secondary)] text-[11px] whitespace-nowrap max-w-[96px] truncate">
                      {r.bancoAbono || '—'}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-bold text-[var(--ink-primary)] whitespace-nowrap tabular-nums">
                      {formatCLP(r.neto)}
                    </td>
                    <td className="py-2.5 px-2.5 font-mono text-[11px] text-[var(--ink-secondary)] whitespace-nowrap">
                      {formatDateDisplay(r.fechaPago)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-semibold text-[var(--ink-primary)] whitespace-nowrap tabular-nums">
                      {formatCLP(r.montoPago)}
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      <StatusDotBadge label={r.estado} tone={getStatusAccentTone(r.estado)} />
                    </td>
                    <td
                      className="py-2.5 px-2.5 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1">
                        <IconActionBtn
                          icon={BadgeDollarSign}
                          tone="emerald"
                          title="Registrar Pago"
                          onClick={() => openMovementModal(r, 'payment')}
                        />
                        <IconActionBtn
                          icon={Pencil}
                          title="Editar Movimiento"
                          onClick={() => openMovementModal(r, 'edit')}
                        />
                        {r.attachment ? (
                          <IconActionBtn
                            icon={FileText}
                            tone="amber"
                            title={`Ver Documento: ${r.attachment.name}`}
                            onClick={() => setViewerRec(r)}
                          />
                        ) : (
                          <IconActionBtn
                            icon={Upload}
                            tone="indigo"
                            title="Subir Documento de Respaldo"
                            onClick={() => openMovementModal(r, 'edit')}
                          />
                        )}
                        <IconActionBtn
                          icon={Trash2}
                          tone="rose"
                          title="Eliminar Movimiento"
                          onClick={() => setDeleteTarget(r)}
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

      {/* MOVEMENT CREATE / EDIT / PAYMENT MODAL */}
      <ModalShell
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          modalMode === 'payment' && editingRec
            ? `Registrar Pago · ${editingRec.cliente}`
            : editingRec
            ? `Editar Movimiento · ${editingRec.cliente}`
            : 'Nuevo Movimiento en Tesorería'
        }
        subtitle="Hoja de Cálculo: Tesorería"
        maxWidthClass="max-w-2xl"
        headerActions={
          editingRec ? (
            <ModalAuditMenuButton entityType="tesoreria" entityId={editingRec.id} />
          ) : undefined
        }
      >
        <form onSubmit={handleSaveMovement} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Fecha Documento</label>
              <input
                type="date"
                required
                value={formState.fecha}
                onChange={(e) => setFormState((s) => ({ ...s, fecha: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Tipo Documento</label>
              <select
                value={formState.tipoDocumento}
                onChange={(e) => setFormState((s) => ({ ...s, tipoDocumento: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {tipoDocumentoOptions.map((td) => (
                  <option key={td} value={td}>
                    {td}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">N° Documento / PPTO</label>
              <input
                type="text"
                value={formState.numDocumento}
                onChange={(e) => setFormState((s) => ({ ...s, numDocumento: e.target.value }))}
                placeholder="Ej. 112, PPTO-04"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Cliente</label>
              <select
                required
                value={formState.cliente}
                onChange={(e) => {
                  const nextCli = e.target.value;
                  setFormState((s) => {
                    const matchingProjects = data.proyectos.filter(
                      (p) => p.cliente.trim().toLowerCase() === nextCli.trim().toLowerCase()
                    );
                    const stillValid = matchingProjects.some((p) => p.id === s.proyecto);
                    return {
                      ...s,
                      cliente: nextCli,
                      proyecto: stillValid ? s.proyecto : matchingProjects[0]?.id || '',
                    };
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
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Glosa</label>
              <input
                type="text"
                required
                value={formState.glosa}
                onChange={(e) => setFormState((s) => ({ ...s, glosa: e.target.value }))}
                placeholder="Ej. EEPP 1 / Anticipo 30%"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Monto Doc. (Neto $)</label>
              <input
                type="number"
                min={0}
                required
                value={formState.neto}
                onChange={(e) => setFormState((s) => ({ ...s, neto: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Fecha Pago (Real o Est.)</label>
              <input
                type="date"
                value={formState.fechaPago}
                onChange={(e) => setFormState((s) => ({ ...s, fechaPago: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Monto Movimiento ($)</label>
              <input
                type="number"
                min={0}
                value={formState.montoPago}
                onChange={(e) => setFormState((s) => ({ ...s, montoPago: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-emerald-600 dark:text-emerald-300 font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Estado Cobranza</label>
              <select
                value={formState.estado}
                onChange={(e) => setFormState((s) => ({ ...s, estado: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-semibold"
              >
                {formEstadoOptions.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Tipo de Pago</label>
              <select
                value={formState.tipoPago}
                onChange={(e) => setFormState((s) => ({ ...s, tipoPago: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {tipoPagoOptions.map((tp) => (
                  <option key={tp} value={tp}>
                    {tp}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Banco Abono</label>
              <select
                value={formState.bancoAbono}
                onChange={(e) => setFormState((s) => ({ ...s, bancoAbono: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {bancoAbonoOptions.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Notas de Tesorería</label>
              <textarea
                rows={3}
                value={formState.notas}
                onChange={(e) => setFormState((s) => ({ ...s, notas: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                Documento de Respaldo
              </label>
              <div className="border border-dashed border-[var(--border-strong)] rounded-xl p-3 bg-[var(--bg-well)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/15 hover:bg-indigo-600/25 text-indigo-700 dark:text-indigo-300 font-semibold cursor-pointer">
                    {uploadingFile ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{uploadingFile ? 'Subiendo...' : 'Subir Archivo'}</span>
                    <input
                      type="file"
                      disabled={uploadingFile}
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.docx"
                      className="hidden"
                      onChange={handleFileSelected}
                    />
                  </label>
                  <select
                    value={formState.docCategory}
                    onChange={(e) => setFormState((s) => ({ ...s, docCategory: e.target.value }))}
                    className="px-2 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px]"
                  >
                    <option value="Copia de Factura">Copia de Factura</option>
                    <option value="Copia de Boleta">Copia de Boleta</option>
                    <option value="Copia de Presupuesto">Copia de Presupuesto</option>
                    <option value="Comprobante Transferencia">Comprobante Transferencia</option>
                    <option value="Orden de Compra">Orden de Compra</option>
                  </select>
                </div>

                {pendingAttachment ? (
                  <div className="flex items-center justify-between gap-2 text-[11px] pt-1">
                    <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-300 font-medium truncate">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{pendingAttachment.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingAttachment(null)}
                      className="text-rose-500 font-semibold cursor-pointer shrink-0"
                    >
                      Quitar
                    </button>
                  </div>
                ) : (
                  <div className="text-[11px] text-[var(--ink-muted)] pt-1">
                    Ningún archivo adjunto aún (PDF, JPG, PNG).
                  </div>
                )}
              </div>
            </div>
          </div>

          {!editingRec && (
            <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-2.5">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={sendToRoadmap}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSendToRoadmap(checked);
                    if (checked) {
                      const preset = buildHitoPresetFromMovimiento(formState, data.sheetOptions);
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

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5 flex-wrap">
              {editingRec && (
                <>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(editingRec)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToRoadmap(buildHitoPresetFromMovimiento(formState, data.sheetOptions))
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
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || uploadingFile}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                <span>{saving ? (editingRec ? 'Actualizando...' : 'Guardando...') : 'Guardar en Tesorería'}</span>
              </button>
            </div>
          </div>
        </form>
      </ModalShell>

      {/* DETAIL & DOCUMENT VIEWER MODAL (WITH EDIT BUTTON) */}
      <ModalShell
        open={Boolean(viewerRec)}
        onClose={() => setViewerRec(null)}
        title={viewerRec?.attachment?.name || `${viewerRec?.tipoDocumento || 'Movimiento'} · ${viewerRec?.glosa || ''}`}
        subtitle={
          viewerRec
            ? `${viewerRec.attachment?.category || viewerRec.estado} · ${viewerRec.cliente} (${viewerRec.proyecto})`
            : ''
        }
        maxWidthClass="max-w-xl"
        headerActions={
          viewerRec && (
            <>
              <button
                type="button"
                onClick={() => {
                  const target = viewerRec;
                  setViewerRec(null);
                  openMovementModal(target, 'edit');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Editar</span>
              </button>
              <ModalAuditMenuButton entityType="tesoreria" entityId={viewerRec.id} />
            </>
          )
        }
      >
        {viewerRec && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
              <div>
                <span className="text-[var(--ink-muted)] block">Monto Neto</span>
                <span className="font-extrabold text-[var(--ink-primary)] tabular-nums">
                  {formatCLP(viewerRec.neto)}
                </span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Banco Abono</span>
                <span className="font-semibold text-[var(--ink-primary)]">{viewerRec.bancoAbono}</span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Estado</span>
                <div className="mt-0.5">
                  <StatusDotBadge label={viewerRec.estado} />
                </div>
              </div>
            </div>

            <div className="bg-[var(--bg-well)] border border-[var(--border-subtle)] rounded-xl p-4 min-h-[190px] flex flex-col items-center justify-center text-center">
              {viewerRec.attachment?.url && viewerRec.attachment.isImage ? (
                <img
                  src={viewerRec.attachment.url}
                  alt={viewerRec.attachment.name}
                  className="max-h-72 rounded-lg object-contain border border-[var(--border-subtle)]"
                />
              ) : viewerRec.attachment?.url ? (
                <iframe
                  src={viewerRec.attachment.url}
                  title={viewerRec.attachment.name}
                  className="w-full h-72 rounded-lg border border-[var(--border-subtle)] bg-white"
                />
              ) : (
                <>
                  <div className="w-12 h-12 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-indigo-600 dark:text-[#BFB2EA] flex items-center justify-center mb-3">
                    <FileCheck2 className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-bold text-[var(--ink-primary)]">
                    {viewerRec.attachment ? viewerRec.attachment.name : viewerRec.glosa}
                  </p>
                  <p className="text-[11px] text-[var(--ink-secondary)] mt-1 max-w-sm">
                    {viewerRec.tipoDocumento || 'Documento'} N° {viewerRec.numDocumento || 'S/N'} ·{' '}
                    {viewerRec.notas || 'Sin notas adicionales.'}
                  </p>
                </>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
              {viewerRec.attachment?.url ? (
                <a
                  href={viewerRec.attachment.url}
                  download={viewerRec.attachment.name}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar</span>
                </a>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onSendToRoadmap(buildHitoPresetFromMovimiento(viewerRec, data.sheetOptions))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-well)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-indigo-600 dark:text-[#BFB2EA] font-semibold cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Enviar a Cronograma</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(viewerRec)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewerRec;
                    setViewerRec(null);
                    openMovementModal(target, 'edit');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar Movimiento</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewerRec(null)}
                  className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        itemLabel={deleteTarget ? `${deleteTarget.id} · ${deleteTarget.cliente} (${deleteTarget.glosa})` : ''}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await onDeleteMovimiento(deleteTarget.id);
          if (editingRec?.id === deleteTarget.id) setModalOpen(false);
          if (viewerRec?.id === deleteTarget.id) setViewerRec(null);
        }}
      />
    </div>
  );
};
