import React, { useEffect, useMemo, useState } from 'react';
import {
  FileEarmarkText as FileText,
  Eye,
  Pencil,
  BoxArrowUpRight as ExternalLink,
  Plus,
  Upload,
  Folder2Open as FolderOpen,
  Search,
  ArrowLeft,
  CheckCircle as CheckCircle2,
  XLg as X,
  ArrowRepeat as Loader2,
  Trash as Trash2,
} from 'react-bootstrap-icons';
import { AppData, DriveItemFile, DriveItemFolder, Entregable, GlobalFilters } from '../../types';
import {
  buildClienteSelectOptions,
  buildProyectoSelectOptions,
  DEFAULT_CATALOG_FALLBACKS,
  extractProjectKey,
  fetchDriveListing,
  formatDateDisplay,
  matchOptionByNormalized,
  matchesCommonFilters,
  mergeSelectOptions,
  sanitizeHttpsUrl,
  toDrivePreviewUrl,
} from '../../services/api';
import {
  ConfirmDeleteModal,
  getStatusAccentTone,
  IconActionBtn,
  ModalShell,
  SemanticCard,
  StatusDotBadge,
} from '../ui/CardPrimitives';

interface EntregablesViewProps {
  data: AppData;
  filters: GlobalFilters;
  scriptUrl: string;
  authToken: string;
  externalViewerDoc?: Entregable | null;
  onClearExternalViewer?: () => void;
  onCreateEntregable: (payload: {
    cliente: string;
    proyecto: string;
    categoria: string;
    titulo: string;
    version: string;
    estadoDoc: string;
    driveUrl: string;
    notas: string;
    fileBase64?: string;
    fileName?: string;
    fileMimeType?: string;
    localPreviewUrl?: string;
  }) => Promise<void>;
  onUpdateEntregable: (id: string, updates: Partial<Entregable>) => Promise<void>;
  onDeleteEntregable: (id: string) => Promise<void>;
}

const ESTADOS = DEFAULT_CATALOG_FALLBACKS.estadosDoc;
const CATEGORIAS = DEFAULT_CATALOG_FALLBACKS.categoriasDoc;

export const EntregablesView: React.FC<EntregablesViewProps> = ({
  data,
  filters,
  scriptUrl,
  authToken,
  externalViewerDoc,
  onClearExternalViewer,
  onCreateEntregable,
  onUpdateEntregable,
  onDeleteEntregable,
}) => {
  const [estadoFilter, setEstadoFilter] = useState('');
  const [viewerDoc, setViewerDoc] = useState<Entregable | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editDoc, setEditDoc] = useState<Entregable | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Entregable | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [formError, setFormError] = useState('');

  // Create form state
  const [createForm, setCreateForm] = useState({
    cliente: '',
    proyecto: '',
    categoria: 'Entregable Final',
    titulo: '',
    version: 'v1.0',
    estadoDoc: 'Borrador',
    driveUrl: '',
    notas: '',
    fileName: '',
    fileMimeType: '',
    fileBase64: '',
    localPreviewUrl: '',
  });

  // Drive explorer modal state
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveQuery, setDriveQuery] = useState('');
  const [driveFolderName, setDriveFolderName] = useState('Mi Drive');
  const [driveFolders, setDriveFolders] = useState<DriveItemFolder[]>([]);
  const [driveFiles, setDriveFiles] = useState<DriveItemFile[]>([]);
  const [driveStack, setDriveStack] = useState<Array<{ id: string; name: string }>>([]);

  // Edit form state
  const [editForm, setEditForm] = useState({
    cliente: '',
    proyecto: '',
    categoria: 'Entregable Final',
    version: 'v1.0',
    estado: 'Borrador',
    titulo: '',
    driveUrl: '',
    notas: '',
  });

  useEffect(() => {
    if (externalViewerDoc) {
      setViewerDoc(externalViewerDoc);
      onClearExternalViewer?.();
    }
  }, [externalViewerDoc]);

  const createCategoriaOptions = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.categoriasDoc, CATEGORIAS),
    [data.sheetOptions?.categoriasDoc]
  );

  const createEstadoOptions = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.estadosDoc, ESTADOS),
    [data.sheetOptions?.estadosDoc]
  );

  const editCategoriaOptions = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.categoriasDoc, CATEGORIAS, editForm.categoria, true),
    [data.sheetOptions?.categoriasDoc, editForm.categoria]
  );

  const editEstadoOptions = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.estadosDoc, ESTADOS, editForm.estado, true),
    [data.sheetOptions?.estadosDoc, editForm.estado]
  );

  const filterEstadoTabs = useMemo(() => ['', ...createEstadoOptions], [createEstadoOptions]);

  const createClienteOptions = useMemo(
    () => buildClienteSelectOptions(data, createForm.cliente, false),
    [data, createForm.cliente]
  );

  const createProyectoOptions = useMemo(
    () => buildProyectoSelectOptions(data, createForm.cliente, createForm.proyecto, false),
    [data, createForm.cliente, createForm.proyecto]
  );

  const editClienteOptions = useMemo(
    () => buildClienteSelectOptions(data, editForm.cliente, true),
    [data, editForm.cliente]
  );

  const editProyectoOptions = useMemo(
    () => buildProyectoSelectOptions(data, editForm.cliente, editForm.proyecto, true),
    [data, editForm.cliente, editForm.proyecto]
  );

  const baseList = useMemo(
    () =>
      data.entregables.filter((d) =>
        matchesCommonFilters(
          d as unknown as Record<string, unknown>,
          filters,
          data.proyectos,
          `${d.id} ${d.cliente} ${d.proyecto} ${d.titulo} ${d.categoria} ${d.notas}`
        )
      ),
    [data.entregables, data.proyectos, filters]
  );

  const filteredList = useMemo(() => {
    if (!estadoFilter) return baseList;
    return baseList.filter((d) => d.estado.toLowerCase() === estadoFilter.toLowerCase());
  }, [baseList, estadoFilter]);

  const openCreateModal = () => {
    setFormError('');
    const defaultEstado =
      createEstadoOptions.find((st) => st.toLowerCase() === 'borrador') ||
      createEstadoOptions[0] ||
      'Borrador';
    const matchedProy = filters.proyecto
      ? data.proyectos.find(
          (p) =>
            p.id.toLowerCase() === filters.proyecto.toLowerCase() ||
            p.iniciativa.toLowerCase() === filters.proyecto.toLowerCase()
        )
      : null;
    setCreateForm({
      cliente: filters.cliente || matchedProy?.cliente || '',
      proyecto: matchedProy ? matchedProy.id : filters.proyecto || '',
      categoria: createCategoriaOptions[0] || 'Entregable Final',
      titulo: '',
      version: 'v1.0',
      estadoDoc: defaultEstado,
      driveUrl: '',
      notas: '',
      fileName: '',
      fileMimeType: '',
      fileBase64: '',
      localPreviewUrl: '',
    });
    setCreateOpen(true);
  };

  const openEditModal = (doc: Entregable) => {
    setFormError('');
    setEditDoc(doc);
    const catOpts = mergeSelectOptions(data.sheetOptions?.categoriasDoc, CATEGORIAS, doc.categoria, true);
    const estOpts = mergeSelectOptions(data.sheetOptions?.estadosDoc, ESTADOS, doc.estado, true);
    const rawProyKey = extractProjectKey(doc.proyecto || '').toLowerCase();
    const matchedProy = rawProyKey
      ? data.proyectos.find(
          (p) =>
            p.id.toLowerCase() === rawProyKey ||
            p.iniciativa.toLowerCase() === (doc.proyecto || '').trim().toLowerCase()
        )
      : null;
    setEditForm({
      cliente: doc.cliente,
      proyecto: matchedProy ? matchedProy.id : doc.proyecto || '',
      categoria: matchOptionByNormalized(catOpts, doc.categoria),
      version: doc.version,
      estado: matchOptionByNormalized(estOpts, doc.estado),
      titulo: doc.titulo,
      driveUrl: doc.driveUrl,
      notas: doc.notas,
    });
  };

  const handlePcFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setFormError('El archivo supera el máximo permitido (15 MB).');
      return;
    }
    setFormError('');
    setUploadingFile(true);
    const objectUrl = URL.createObjectURL(file);
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setCreateForm((prev) => ({
        ...prev,
        fileName: file.name,
        fileMimeType: file.type || 'application/octet-stream',
        fileBase64: base64,
        localPreviewUrl: objectUrl,
        titulo: prev.titulo.trim() ? prev.titulo : file.name,
      }));
      setUploadingFile(false);
    };
    reader.onerror = () => {
      setFormError('No se pudo leer el archivo seleccionado.');
      setUploadingFile(false);
    };
    reader.readAsDataURL(file);
  };

  const loadDriveFolder = async (folderId = '', query = '') => {
    setDriveLoading(true);
    try {
      if (scriptUrl && authToken) {
        const res = await fetchDriveListing(scriptUrl, authToken, { folderId, query });
        setDriveFolderName(res.folderName || 'Mi Drive');
        setDriveFolders(res.folders);
        setDriveFiles(res.files);
      } else {
        setDriveFolderName('Drive Demo Outside Co.');
        setDriveFolders([{ id: 'demo-f1', name: '01 · Entregables Clientes' }]);
        setDriveFiles([
          {
            id: 'demo-doc1',
            name: 'Benchmark_Lealtad_2026.pdf',
            mimeType: 'application/pdf',
            url: 'https://drive.google.com',
            size: 2400000,
            updatedAt: '2026-11-28',
          },
          {
            id: 'demo-doc2',
            name: 'Propuesta_Comercial_OutsideCo.pdf',
            mimeType: 'application/pdf',
            url: 'https://drive.google.com',
            size: 1850000,
            updatedAt: '2026-11-29',
          },
        ]);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error listando Google Drive');
    } finally {
      setDriveLoading(false);
    }
  };

  const openDriveExplorer = () => {
    setDriveStack([]);
    setDriveQuery('');
    setDriveModalOpen(true);
    loadDriveFolder('', '');
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createForm.driveUrl && !sanitizeHttpsUrl(createForm.driveUrl)) {
      setFormError('El enlace de Google Drive debe comenzar con https://');
      return;
    }
    setSaving(true);
    try {
      await onCreateEntregable({
        cliente: createForm.cliente.trim(),
        proyecto: createForm.proyecto.trim(),
        categoria: createForm.categoria,
        titulo: createForm.titulo.trim(),
        version: createForm.version.trim(),
        estadoDoc: createForm.estadoDoc,
        driveUrl: createForm.driveUrl ? sanitizeHttpsUrl(createForm.driveUrl) : '',
        notas: createForm.notas.trim(),
        fileBase64: createForm.fileBase64 || undefined,
        fileName: createForm.fileName || undefined,
        fileMimeType: createForm.fileMimeType || undefined,
        localPreviewUrl: createForm.localPreviewUrl || undefined,
      });
      setCreateOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDoc) return;
    if (editForm.driveUrl && !sanitizeHttpsUrl(editForm.driveUrl)) {
      setFormError('El enlace de Google Drive debe comenzar con https://');
      return;
    }
    setSaving(true);
    try {
      const cleanUrl = editForm.driveUrl ? sanitizeHttpsUrl(editForm.driveUrl) : '';
      await onUpdateEntregable(editDoc.id, {
        ...editForm,
        driveUrl: cleanUrl,
        previewUrl: toDrivePreviewUrl(cleanUrl),
      });
      setEditDoc(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      {/* Toolbar */}
      <SemanticCard accent="amber" className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {filterEstadoTabs.map((st) => {
            const count = st
              ? baseList.filter((x) => x.estado.toLowerCase() === st.toLowerCase()).length
              : baseList.length;
            const active = estadoFilter === st;
            return (
              <button
                key={st || 'all'}
                type="button"
                onClick={() => setEstadoFilter(st)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition border cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                    : 'bg-[var(--bg-well)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {st || 'Todos los estados'} ({count})
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Vincular Entregable</span>
        </button>
      </SemanticCard>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredList.length === 0 ? (
          <div className="col-span-full py-12 text-center text-xs text-[var(--ink-muted)] rounded-2xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)]">
            No hay entregables para los filtros actuales.
          </div>
        ) : (
          filteredList.map((d) => (
            <SemanticCard
              key={d.id}
              accent={getStatusAccentTone(d.estado)}
              hoverable
              onClick={() => setViewerDoc(d)}
              className="p-4 sm:p-5 flex flex-col justify-between gap-3 text-xs cursor-pointer"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-indigo-600 dark:text-[#BFB2EA]">
                    {d.id} · {d.version}
                  </span>
                  <StatusDotBadge label={d.estado} />
                </div>
                <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>{d.categoria}</span>
                </div>
                <h3 className="text-sm font-bold text-[var(--ink-primary)]">{d.titulo}</h3>
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  {d.cliente} {d.proyecto ? `· ${d.proyecto}` : ''}
                </div>
                {d.notas && <p className="text-[11px] text-[var(--ink-muted)] pt-1 line-clamp-2">{d.notas}</p>}
              </div>

              <div
                className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">{formatDateDisplay(d.fecha)}</span>
                <div className="flex items-center gap-1">
                  <IconActionBtn icon={Pencil} title="Editar entregable" onClick={() => openEditModal(d)} />
                  {d.driveUrl && (
                    <IconActionBtn
                      icon={ExternalLink}
                      tone="sky"
                      title="Abrir en Google Drive"
                      href={d.driveUrl}
                    />
                  )}
                  <IconActionBtn
                    icon={Eye}
                    tone="sky"
                    title="Abrir Visor"
                    onClick={() => setViewerDoc(d)}
                  />
                </div>
              </div>
            </SemanticCard>
          ))
        )}
      </div>

      {/* CREATE ENTREGABLE MODAL */}
      <ModalShell
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Vincular / Subir Entregable"
        subtitle="Google Drive & Repositorio Outside Co."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-3 text-xs">
          {formError && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300">
              {formError}
            </div>
          )}

          {/* Upload PC or Explore Drive */}
          <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-strong)] space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] font-semibold cursor-pointer transition">
                {uploadingFile ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-[#BFB2EA] shrink-0" />
                ) : (
                  <Upload className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA] shrink-0" />
                )}
                <span>{uploadingFile ? 'Subiendo...' : 'Subir desde PC'}</span>
                <input type="file" disabled={uploadingFile} className="hidden" onChange={handlePcFile} />
              </label>

              <button
                type="button"
                onClick={openDriveExplorer}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] font-semibold cursor-pointer transition"
              >
                <FolderOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Explorar Google Drive</span>
              </button>
            </div>

            {createForm.fileName && (
              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold truncate">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{createForm.fileName}</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCreateForm((p) => ({
                      ...p,
                      fileName: '',
                      fileBase64: '',
                      fileMimeType: '',
                      localPreviewUrl: '',
                    }))
                  }
                  className="text-rose-500 p-1 cursor-pointer"
                  aria-label="Quitar archivo"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Cliente</label>
              <select
                required
                value={createForm.cliente}
                onChange={(e) => {
                  const nextCli = e.target.value;
                  setCreateForm((f) => {
                    const belongs = data.proyectos.some(
                      (p) =>
                        p.id === f.proyecto &&
                        p.cliente.trim().toLowerCase() === nextCli.trim().toLowerCase()
                    );
                    return { ...f, cliente: nextCli, proyecto: belongs ? f.proyecto : '' };
                  });
                }}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                <option value="" disabled>
                  Selecciona un cliente...
                </option>
                {createClienteOptions.map((empresa) => (
                  <option key={empresa} value={empresa}>
                    {empresa}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Proyecto</label>
              <select
                value={createForm.proyecto}
                onChange={(e) => setCreateForm((f) => ({ ...f, proyecto: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                <option value="">— Sin proyecto específico —</option>
                {createProyectoOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Título del Documento</label>
            <input
              type="text"
              required
              value={createForm.titulo}
              onChange={(e) => setCreateForm((f) => ({ ...f, titulo: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Categoría</label>
              <select
                value={createForm.categoria}
                onChange={(e) => setCreateForm((f) => ({ ...f, categoria: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {createCategoriaOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Versión</label>
              <input
                type="text"
                value={createForm.version}
                onChange={(e) => setCreateForm((f) => ({ ...f, version: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Estado</label>
              <select
                value={createForm.estadoDoc}
                onChange={(e) => setCreateForm((f) => ({ ...f, estadoDoc: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {createEstadoOptions.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Enlace Google Drive (https://)</label>
            <input
              type="url"
              value={createForm.driveUrl}
              onChange={(e) => setCreateForm((f) => ({ ...f, driveUrl: e.target.value }))}
              placeholder="https://drive.google.com/file/d/.../view"
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Notas de Respaldo</label>
            <textarea
              rows={2}
              value={createForm.notas}
              onChange={(e) => setCreateForm((f) => ({ ...f, notas: e.target.value }))}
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
              disabled={saving || uploadingFile}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
              <span>
                {saving
                  ? createForm.fileBase64
                    ? 'Subiendo...'
                    : 'Guardando...'
                  : 'Vincular Entregable'}
              </span>
            </button>
          </div>
        </form>
      </ModalShell>

      {/* EDIT ENTREGABLE MODAL */}
      <ModalShell
        open={Boolean(editDoc)}
        onClose={() => setEditDoc(null)}
        title={editDoc ? `Editar Entregable · ${editDoc.id}` : 'Editar Entregable'}
        subtitle={editDoc?.cliente}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleEditSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Cliente</label>
              <select
                required
                value={editForm.cliente}
                onChange={(e) => {
                  const nextCli = e.target.value;
                  setEditForm((f) => {
                    const belongs = data.proyectos.some(
                      (p) =>
                        p.id === f.proyecto &&
                        p.cliente.trim().toLowerCase() === nextCli.trim().toLowerCase()
                    );
                    return { ...f, cliente: nextCli, proyecto: belongs ? f.proyecto : '' };
                  });
                }}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                <option value="" disabled>
                  Selecciona un cliente...
                </option>
                {editClienteOptions.map((empresa) => (
                  <option key={empresa} value={empresa}>
                    {empresa}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Proyecto</label>
              <select
                value={editForm.proyecto}
                onChange={(e) => setEditForm((f) => ({ ...f, proyecto: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                <option value="">— Sin proyecto específico —</option>
                {editProyectoOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Título</label>
            <input
              type="text"
              required
              value={editForm.titulo}
              onChange={(e) => setEditForm((f) => ({ ...f, titulo: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Categoría</label>
              <select
                value={editForm.categoria}
                onChange={(e) => setEditForm((f) => ({ ...f, categoria: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {editCategoriaOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Versión</label>
              <input
                type="text"
                value={editForm.version}
                onChange={(e) => setEditForm((f) => ({ ...f, version: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Estado</label>
              <select
                value={editForm.estado}
                onChange={(e) => setEditForm((f) => ({ ...f, estado: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {editEstadoOptions.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Enlace Google Drive</label>
            <input
              type="url"
              value={editForm.driveUrl}
              onChange={(e) => setEditForm((f) => ({ ...f, driveUrl: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Notas</label>
            <textarea
              rows={2}
              value={editForm.notas}
              onChange={(e) => setEditForm((f) => ({ ...f, notas: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <div>
              {editDoc && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(editDoc)}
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
                onClick={() => setEditDoc(null)}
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
                <span>{saving ? 'Actualizando...' : 'Guardar Cambios'}</span>
              </button>
            </div>
          </div>
        </form>
      </ModalShell>

      {/* DRIVE VIEWER MODAL (WITH EDIT BUTTON) */}
      <ModalShell
        open={Boolean(viewerDoc)}
        onClose={() => setViewerDoc(null)}
        title={viewerDoc?.titulo || 'Visor de Entregable'}
        subtitle={viewerDoc ? `${viewerDoc.id} · ${viewerDoc.cliente} · ${viewerDoc.version}` : ''}
        maxWidthClass="max-w-3xl"
        headerActions={
          viewerDoc && (
            <button
              type="button"
              onClick={() => {
                const doc = viewerDoc;
                setViewerDoc(null);
                openEditModal(doc);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>
          )
        }
      >
        {viewerDoc && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <StatusDotBadge label={viewerDoc.estado} />
                <span className="text-[var(--ink-secondary)]">{viewerDoc.categoria}</span>
              </div>
              <span className="font-mono text-[var(--ink-muted)]">{formatDateDisplay(viewerDoc.fecha)}</span>
            </div>

            {viewerDoc.localPreviewUrl ? (
              <iframe
                src={viewerDoc.localPreviewUrl}
                title={viewerDoc.titulo}
                className="w-full h-80 rounded-xl border border-[var(--border-subtle)] bg-white"
              />
            ) : viewerDoc.previewUrl && viewerDoc.previewUrl.includes('/preview') ? (
              <iframe
                src={viewerDoc.previewUrl}
                title={viewerDoc.titulo}
                className="w-full h-80 rounded-xl border border-[var(--border-subtle)] bg-white"
              />
            ) : (
              <div className="p-8 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-center space-y-2">
                <FileText className="w-10 h-10 text-amber-500 mx-auto" />
                <p className="font-bold text-[var(--ink-primary)]">{viewerDoc.titulo}</p>
                <p className="text-[var(--ink-secondary)] max-w-md mx-auto">
                  {viewerDoc.notas || 'Documento respaldado en Google Drive Outside Co.'}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
              {viewerDoc.driveUrl ? (
                <a
                  href={viewerDoc.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-indigo-600 dark:text-[#BFB2EA] font-semibold hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir en Google Drive</span>
                </a>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(viewerDoc)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const doc = viewerDoc;
                    setViewerDoc(null);
                    openEditModal(doc);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewerDoc(null)}
                  className="px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      {/* GOOGLE DRIVE EXPLORER MODAL */}
      <ModalShell
        open={driveModalOpen}
        onClose={() => setDriveModalOpen(false)}
        title={`Explorar Google Drive · ${driveFolderName}`}
        subtitle="Selecciona un archivo existente"
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-3 text-xs">
          <div className="flex items-center gap-2">
            {driveStack.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const next = [...driveStack];
                  next.pop();
                  const prevFolder = next[next.length - 1];
                  setDriveStack(next);
                  loadDriveFolder(prevFolder?.id || '', '');
                }}
                className="p-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] cursor-pointer"
                title="Volver"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            )}
            <div className="flex-1 relative">
              <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={driveQuery}
                onChange={(e) => setDriveQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    loadDriveFolder('', driveQuery);
                  }
                }}
                placeholder="Buscar archivo en Drive..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]"
              />
            </div>
            <button
              type="button"
              disabled={driveLoading}
              onClick={() => loadDriveFolder('', driveQuery)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-semibold cursor-pointer"
            >
              {driveLoading && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
              <span>{driveLoading ? 'Cargando...' : 'Buscar'}</span>
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto custom-scrollbar space-y-1.5">
            {driveLoading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-[var(--ink-muted)]">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-[#BFB2EA]" />
                <span>Cargando Drive...</span>
              </div>
            ) : (
              <>
                {driveFolders.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setDriveStack((s) => [...s, { id: f.id, name: f.name }]);
                      loadDriveFolder(f.id, '');
                    }}
                    className="w-full flex items-center gap-2 p-2.5 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-left cursor-pointer"
                  >
                    <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="font-semibold truncate">{f.name}</span>
                  </button>
                ))}
                {driveFiles.map((file) => (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => {
                      setCreateForm((prev) => ({
                        ...prev,
                        driveUrl: file.url,
                        fileName: file.name,
                        titulo: prev.titulo.trim() ? prev.titulo : file.name,
                      }));
                      setDriveModalOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="font-medium truncate">{file.name}</span>
                    </span>
                    <span className="text-[10px] font-mono text-[var(--ink-muted)] shrink-0">
                      {formatDateDisplay(file.updatedAt)}
                    </span>
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      </ModalShell>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        itemLabel={deleteTarget ? `${deleteTarget.id} · ${deleteTarget.titulo}` : ''}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await onDeleteEntregable(deleteTarget.id);
          if (viewerDoc?.id === deleteTarget.id) setViewerDoc(null);
          if (editDoc?.id === deleteTarget.id) setEditDoc(null);
        }}
      />
    </div>
  );
};
