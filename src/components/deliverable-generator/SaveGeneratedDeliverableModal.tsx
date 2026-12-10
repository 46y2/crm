import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRepeat,
  CalendarPlus,
  CheckCircle,
  ChevronRight,
  CloudArrowUp,
  Folder2Open,
  Kanban,
  ShieldLock,
} from 'react-bootstrap-icons';
import {
  buildClienteSelectOptions,
  buildProyectoSelectOptions,
  DEFAULT_CATALOG_FALLBACKS,
  DEFAULT_DRIVE_ROOT_FOLDERS,
  DRIVE_ROOT_FOLDER_ID,
  extractDriveFileId,
  matchOptionByNormalized,
  mergeSelectOptions,
  ROADMAP_LANE_OPTIONS,
} from '../../services/api';
import { listWorkspaceDrive, WorkspaceAuthRequiredError } from '../../services/cloudApi';
import type {
  AppData,
  DriveItemFolder,
  DriveRootFolderConfig,
  Entregable,
  Hito,
  Proyecto,
  RoadmapLaneId,
} from '../../types';
import type {
  ClientContext,
  DeliverablePayload,
  DeliverableSpec,
  OutsideStage,
} from '../../types/outsideDeliverable';
import { ModalShell } from '../ui/CardPrimitives';
import {
  buildOutsideDeliverableGoogleDocHtml,
  buildOutsideDeliverableHtml,
} from './exportDocumentHtml';

interface SaveGeneratedDeliverableModalProps {
  open: boolean;
  onClose: () => void;
  spec: DeliverableSpec;
  stage: OutsideStage;
  payload: DeliverablePayload;
  clientContext: ClientContext;
  data: AppData;
  isAuthenticated: boolean;
  hasWorkspaceToken: boolean;
  allowedFolders?: string[];
  currentUserNombre?: string;
  onReconnectWorkspace: () => Promise<void>;
  onWorkspaceAuthExpired?: () => void;
  onCreateEntregable: (payload: {
    cliente: string;
    proyecto: string;
    categoria: string;
    titulo: string;
    version: string;
    estadoDoc: string;
    driveUrl: string;
    notas: string;
    folderPath?: string;
    rootFolderKey?: string;
    targetFolderId?: string;
    fileBase64?: string;
    fileName?: string;
    fileMimeType?: string;
    targetDriveMimeType?: string;
    localPreviewUrl?: string;
  }) => Promise<Entregable>;
  onCreateHito: (payload: Omit<Hito, 'id'>) => Promise<void>;
  onUpdateHito?: (id: string, updates: Partial<Hito>) => Promise<void>;
  onUpdateProyecto?: (id: string, updates: Partial<Proyecto>) => Promise<void>;
  onSaved?: (saved: Entregable) => void;
}

function normalizeFolderKey(name: string): string {
  return String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function sanitizeFileSlug(raw: string): string {
  return (
    String(raw || 'entregable-outside')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'entregable-outside'
  );
}

export const SaveGeneratedDeliverableModal: React.FC<SaveGeneratedDeliverableModalProps> = ({
  open,
  onClose,
  spec,
  stage,
  payload,
  clientContext,
  data,
  isAuthenticated,
  hasWorkspaceToken,
  allowedFolders,
  currentUserNombre,
  onReconnectWorkspace,
  onWorkspaceAuthExpired,
  onCreateEntregable,
  onCreateHito,
  onUpdateHito,
  onUpdateProyecto,
  onSaved,
}) => {
  const configuredRoots = useMemo<DriveRootFolderConfig[]>(() => {
    const raw =
      data.driveRootFolders && data.driveRootFolders.length
        ? data.driveRootFolders
        : DEFAULT_DRIVE_ROOT_FOLDERS;
    const allowedSet = new Set(
      (allowedFolders || []).map((f) => normalizeFolderKey(f)).filter(Boolean)
    );
    if (allowedSet.size === 0) return raw;
    const filtered = raw.filter(
      (rf) => allowedSet.has(normalizeFolderKey(rf.id)) || allowedSet.has(normalizeFolderKey(rf.name))
    );
    return filtered.length ? filtered : raw;
  }, [data.driveRootFolders, allowedFolders]);

  const etapaOptions = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.etapas, DEFAULT_CATALOG_FALLBACKS.etapas, stage.crmStageMatch, false),
    [data.sheetOptions?.etapas, stage.crmStageMatch]
  );
  const categoriaOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.categoriasDoc,
        DEFAULT_CATALOG_FALLBACKS.categoriasDoc,
        'Entregable Final',
        false
      ),
    [data.sheetOptions?.categoriasDoc]
  );
  const estadoDocOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.estadosDoc,
        DEFAULT_CATALOG_FALLBACKS.estadosDoc,
        'Borrador',
        false
      ),
    [data.sheetOptions?.estadosDoc]
  );
  const responsableOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.responsables,
        DEFAULT_CATALOG_FALLBACKS.responsables,
        currentUserNombre || '',
        false
      ),
    [data.sheetOptions?.responsables, currentUserNombre]
  );
  const tipoEventoOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.tiposEvento,
        DEFAULT_CATALOG_FALLBACKS.tiposEvento,
        'Entrega Hito',
        false
      ),
    [data.sheetOptions?.tiposEvento]
  );
  const estadoHitoOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.estadosHito,
        DEFAULT_CATALOG_FALLBACKS.estadosHito,
        'Programado',
        false
      ),
    [data.sheetOptions?.estadosHito]
  );

  const [titulo, setTitulo] = useState('');
  const [cliente, setCliente] = useState('');
  const [proyectoId, setProyectoId] = useState('');
  const [etapaFramework, setEtapaFramework] = useState('');
  const [categoria, setCategoria] = useState('Entregable Final');
  const [version, setVersion] = useState('v1.0');
  const [estadoDoc, setEstadoDoc] = useState('Borrador');
  const [responsable, setResponsable] = useState('');
  const [notas, setNotas] = useState('');
  const [fileFormat, setFileFormat] = useState<'gdoc' | 'html' | 'json'>('gdoc');

  // Drive folder selection state
  const [selectedRootId, setSelectedRootId] = useState('clientes');
  const [driveTrail, setDriveTrail] = useState<Array<{ id: string; name: string }>>([]);
  const [liveSubfolders, setLiveSubfolders] = useState<DriveItemFolder[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [useProjectDriveFolder, setUseProjectDriveFolder] = useState(false);

  // Project stage sync & Hito / Roadmap association
  const [updateProjectStage, setUpdateProjectStage] = useState(false);
  const [associateHito, setAssociateHito] = useState(false);
  const [hitoMode, setHitoMode] = useState<'new' | 'existing'>('new');
  const [existingHitoId, setExistingHitoId] = useState('');
  const [hitoFecha, setHitoFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [hitoBloque, setHitoBloque] = useState('10:00');
  const [hitoLane, setHitoLane] = useState<RoadmapLaneId>('propuesta');
  const [hitoTipoEvento, setHitoTipoEvento] = useState('Entrega Hito');
  const [hitoEstado, setHitoEstado] = useState('Programado');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Initialize form whenever modal opens
  useEffect(() => {
    if (!open) return;
    const defaultClient =
      clientContext.crmCliente ||
      (data.clientes.find(
        (c) => normalizeFolderKey(c.empresa) === normalizeFolderKey(clientContext.client)
      )?.empresa ?? '');
    const defaultProy =
      (clientContext.crmProyectoId &&
        data.proyectos.find((p) => p.id === clientContext.crmProyectoId)?.id) ||
      '';
    const docTitle =
      payload.metadata?.title ||
      `${spec.title}${clientContext.client ? ` — ${clientContext.client}` : ''}`;

    setTitulo(docTitle);
    setCliente(defaultClient);
    setProyectoId(defaultProy);
    setEtapaFramework(matchOptionByNormalized(etapaOptions, stage.crmStageMatch));
    setCategoria(matchOptionByNormalized(categoriaOptions, 'Entregable Final'));
    setVersion('v1.0');
    setEstadoDoc(matchOptionByNormalized(estadoDocOptions, 'Borrador'));
    setResponsable(
      matchOptionByNormalized(responsableOptions, currentUserNombre || payload.metadata?.owner || '')
    );
    setNotas(
      `${stage.code}: ${stage.name} · ${spec.code} (${spec.title})${
        payload.metadata?.horizon ? ` · Horizonte: ${payload.metadata.horizon}` : ''
      }`
    );
    setFileFormat('gdoc');

    const clientesRoot =
      configuredRoots.find((r) => r.kind === 'clients' || r.id === 'clientes') || configuredRoots[0];
    setSelectedRootId(clientesRoot?.id || 'clientes');
    setDriveTrail([]);
    setUseProjectDriveFolder(false);
    setUpdateProjectStage(false);
    setAssociateHito(false);
    setHitoMode('new');
    setExistingHitoId('');
    setHitoFecha(new Date().toISOString().slice(0, 10));
    setHitoBloque('10:00');
    setHitoLane(stage.id === 'stage-2' ? 'benchmark' : stage.id === 'stage-4' ? 'propuesta' : 'tronco');
    setHitoTipoEvento(matchOptionByNormalized(tipoEventoOptions, 'Entrega Hito'));
    setHitoEstado(matchOptionByNormalized(estadoHitoOptions, 'Programado'));
    setErrorMsg('');
  }, [
    open,
    spec,
    stage,
    payload,
    clientContext,
    data.clientes,
    data.proyectos,
    configuredRoots,
    etapaOptions,
    categoriaOptions,
    estadoDocOptions,
    responsableOptions,
    tipoEventoOptions,
    estadoHitoOptions,
    currentUserNombre,
  ]);

  const clienteOptions = useMemo(
    () => buildClienteSelectOptions(data, cliente, true),
    [data, cliente]
  );

  const proyectoOptions = useMemo(
    () => buildProyectoSelectOptions(data, cliente, proyectoId, true),
    [data, cliente, proyectoId]
  );

  const selectedProyecto = useMemo(
    () => data.proyectos.find((p) => p.id === proyectoId) || null,
    [data.proyectos, proyectoId]
  );

  const projectDriveFolderId = useMemo(
    () => (selectedProyecto?.driveUrl ? extractDriveFileId(selectedProyecto.driveUrl) : ''),
    [selectedProyecto]
  );

  const selectedRoot = useMemo(
    () => configuredRoots.find((r) => r.id === selectedRootId) || configuredRoots[0],
    [configuredRoots, selectedRootId]
  );

  const isClientesRoot = Boolean(
    selectedRoot && (selectedRoot.kind === 'clients' || selectedRoot.id === 'clientes')
  );

  const existingHitosFiltered = useMemo(() => {
    const cliNorm = normalizeFolderKey(cliente);
    const list = cliNorm
      ? data.calendario.filter((h) => normalizeFolderKey(h.cliente) === cliNorm)
      : data.calendario;
    return [...list].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  }, [data.calendario, cliente]);

  // Load Drive subfolders for interactive folder browser when Drive is connected
  useEffect(() => {
    if (!open || !isAuthenticated || !hasWorkspaceToken || !selectedRoot) {
      setLiveSubfolders([]);
      return;
    }

    let cancelled = false;
    const fetchSubfolders = async () => {
      setLoadingFolders(true);
      try {
        let targetId = selectedRoot.driveFolderId || DRIVE_ROOT_FOLDER_ID;
        if (driveTrail.length > 0) {
          targetId = driveTrail[driveTrail.length - 1].id;
        } else if (isClientesRoot && !selectedRoot.driveFolderId) {
          // Discover 'Clientes' folder under root if needed
          const rootRes = await listWorkspaceDrive({
            folderId: DRIVE_ROOT_FOLDER_ID,
            ignoreProjectFolder: true,
          });
          const cliFolder = rootRes.folders.find(
            (f) => normalizeFolderKey(f.name) === 'clientes'
          );
          if (cliFolder) targetId = cliFolder.id;
        }
        const res = await listWorkspaceDrive({
          folderId: targetId,
          ignoreProjectFolder: true,
        });
        if (!cancelled) {
          setLiveSubfolders(res.folders || []);
        }
      } catch (err) {
        if (err instanceof WorkspaceAuthRequiredError) {
          onWorkspaceAuthExpired?.();
        }
        if (!cancelled) {
          setLiveSubfolders([]);
        }
      } finally {
        if (!cancelled) setLoadingFolders(false);
      }
    };

    void fetchSubfolders();
    return () => {
      cancelled = true;
    };
  }, [open, isAuthenticated, hasWorkspaceToken, selectedRoot, isClientesRoot, driveTrail, onWorkspaceAuthExpired]);

  const computedFolderPath = useMemo(() => {
    if (useProjectDriveFolder && selectedProyecto) {
      return [
        selectedRoot?.name || 'Clientes',
        cliente || selectedProyecto.cliente,
        selectedProyecto.iniciativa,
      ]
        .filter(Boolean)
        .join(' / ');
    }
    if (!selectedRoot) return cliente || '';
    if (isClientesRoot) {
      if (driveTrail.length > 0) {
        return [selectedRoot.name, ...driveTrail.map((t) => t.name)].join(' / ');
      }
      return [selectedRoot.name, cliente].filter(Boolean).join(' / ');
    }
    return [selectedRoot.name, ...driveTrail.map((t) => t.name)].filter(Boolean).join(' / ');
  }, [useProjectDriveFolder, selectedProyecto, selectedRoot, isClientesRoot, driveTrail, cliente]);

  const computedTargetFolderId = useMemo(() => {
    if (useProjectDriveFolder && projectDriveFolderId) {
      return projectDriveFolderId;
    }
    if (driveTrail.length > 0) {
      return driveTrail[driveTrail.length - 1].id;
    }
    if (isClientesRoot && cliente && liveSubfolders.length > 0) {
      const autoMatched = liveSubfolders.find(
        (sf) => normalizeFolderKey(sf.name) === normalizeFolderKey(cliente)
      );
      if (autoMatched) return autoMatched.id;
    }
    return selectedRoot?.driveFolderId || undefined;
  }, [useProjectDriveFolder, projectDriveFolderId, driveTrail, isClientesRoot, cliente, liveSubfolders, selectedRoot]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanTitulo = titulo.trim();
    const cleanCliente = cliente.trim();
    if (!cleanTitulo) {
      setErrorMsg('Ingresa un título para el documento.');
      return;
    }
    if (isClientesRoot && !cleanCliente) {
      setErrorMsg('Selecciona un cliente para asociar y archivar este entregable.');
      return;
    }

    setSaving(true);
    try {
      const slug = sanitizeFileSlug(cleanTitulo);
      const isGdoc = fileFormat === 'gdoc';
      const isHtml = fileFormat === 'html';
      const fileName = isGdoc ? cleanTitulo : `${slug}.${isHtml ? 'html' : 'json'}`;
      const fileMimeType = isGdoc || isHtml ? 'text/html' : 'application/json';
      const targetDriveMimeType = isGdoc ? 'application/vnd.google-apps.document' : undefined;

      const commonHtmlParams = {
        spec,
        stage,
        payload,
        frameworkStageLabel: etapaFramework,
        crmMeta: {
          cliente: cleanCliente,
          proyecto: selectedProyecto ? `${selectedProyecto.id} · ${selectedProyecto.iniciativa}` : '',
          estadoDoc,
          version: version.trim() || 'v1.0',
          responsable,
          carpetaDrive: computedFolderPath,
        },
      };

      const fileContent = isGdoc
        ? buildOutsideDeliverableGoogleDocHtml(commonHtmlParams)
        : isHtml
        ? buildOutsideDeliverableHtml(commonHtmlParams)
        : JSON.stringify(payload, null, 2);

      const previewContent = isGdoc ? buildOutsideDeliverableHtml(commonHtmlParams) : fileContent;
      const previewMime = isGdoc ? 'text/html' : fileMimeType;

      const fileBase64 = encodeUtf8Base64(fileContent);
      const localPreviewUrl = URL.createObjectURL(
        new Blob([previewContent], { type: `${previewMime};charset=utf-8` })
      );

      const enrichedNotes = [
        notas.trim(),
        etapaFramework ? `Etapa Framework: ${etapaFramework}` : '',
      ]
        .filter(Boolean)
        .join(' · ');

      const savedDoc = await onCreateEntregable({
        cliente: cleanCliente,
        proyecto: proyectoId.trim(),
        categoria,
        titulo: cleanTitulo,
        version: version.trim() || 'v1.0',
        estadoDoc,
        driveUrl: '',
        notas: enrichedNotes,
        folderPath: computedFolderPath || undefined,
        rootFolderKey: selectedRoot?.id,
        targetFolderId: computedTargetFolderId,
        fileBase64,
        fileName,
        fileMimeType,
        targetDriveMimeType,
        localPreviewUrl,
      });

      if (updateProjectStage && selectedProyecto && etapaFramework && onUpdateProyecto) {
        await onUpdateProyecto(selectedProyecto.id, { etapa: etapaFramework });
      }

      if (associateHito) {
        if (hitoMode === 'existing' && existingHitoId && onUpdateHito) {
          const existing = data.calendario.find((h) => h.id === existingHitoId);
          if (existing) {
            const docNote = `Entregable vinculado: ${savedDoc.titulo} (${savedDoc.version})${
              savedDoc.driveUrl ? ` · ${savedDoc.driveUrl}` : ''
            }`;
            const nextNotas = existing.notas ? `${existing.notas}\n${docNote}` : docNote;
            await onUpdateHito(existing.id, {
              notas: nextNotas,
              mapsUrl: existing.mapsUrl || savedDoc.driveUrl || '',
            });
          }
        } else {
          await onCreateHito({
            fecha: hitoFecha || new Date().toISOString().slice(0, 10),
            bloque: hitoBloque || '10:00',
            cliente: cleanCliente || savedDoc.cliente,
            proyecto: proyectoId.trim() || savedDoc.proyecto || '',
            tipoEvento: hitoTipoEvento || 'Entrega Hito',
            titulo: `Entrega: ${cleanTitulo}`,
            participantes: responsable || '',
            estado: hitoEstado || 'Programado',
            notas: `${enrichedNotes}${savedDoc.driveUrl ? ` · Drive: ${savedDoc.driveUrl}` : ''}`,
            ubicacion: savedDoc.driveUrl ? 'Google Drive' : 'Repositorio Outside Co.',
            mapsUrl: savedDoc.driveUrl || '',
            syncCalendar: 'Programado',
            lane: hitoLane || 'propuesta',
            channel: 'entregable',
          });
        }
      }

      onSaved?.(savedDoc);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo guardar el entregable en Drive / CRM.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      title="Guardar Entregable en Drive & CRM"
      subtitle={`${stage.code} · ${spec.title} (${spec.code})`}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* Drive Destination Picker */}
        <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-[var(--ink-primary)]">
              <Folder2Open className="w-4 h-4 text-indigo-600 dark:text-[#BFB2EA]" />
              <span>Carpeta destino en Google Drive</span>
            </div>
            {!hasWorkspaceToken && (
              <button
                type="button"
                onClick={() => void onReconnectWorkspace()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] font-semibold cursor-pointer"
              >
                <ShieldLock className="w-3 h-3" />
                <span>Conectar Google Drive</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                Carpeta Raíz
              </label>
              <select
                value={selectedRoot?.id || ''}
                onChange={(e) => {
                  setSelectedRootId(e.target.value);
                  setDriveTrail([]);
                  setUseProjectDriveFolder(false);
                }}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {configuredRoots.map((rf) => (
                  <option key={rf.id} value={rf.id}>
                    {rf.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                Formato de Archivo
              </label>
              <select
                value={fileFormat}
                onChange={(e) => setFileFormat(e.target.value as 'gdoc' | 'html' | 'json')}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                <option value="gdoc">Google Docs (Legible y editable desde Drive)</option>
                <option value="html">Archivo Web (.html — Descarga local)</option>
                <option value="json">Payload Estructurado (.json)</option>
              </select>
            </div>
          </div>

          {projectDriveFolderId && selectedProyecto && (
            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] cursor-pointer">
              <input
                type="checkbox"
                checked={useProjectDriveFolder}
                onChange={(e) => setUseProjectDriveFolder(e.target.checked)}
                className="accent-indigo-600"
              />
              <span className="text-[11px] text-[var(--ink-primary)] font-medium">
                Subir directamente a la carpeta Drive vinculada al proyecto{' '}
                <strong>{selectedProyecto.iniciativa}</strong>
              </span>
            </label>
          )}

          {!useProjectDriveFolder && hasWorkspaceToken && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1 flex-wrap text-[11px]">
                  <button
                    type="button"
                    onClick={() => setDriveTrail([])}
                    className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-semibold cursor-pointer"
                  >
                    {selectedRoot?.name}
                  </button>
                  {driveTrail.map((item, idx) => (
                    <React.Fragment key={item.id}>
                      <ChevronRight className="w-3 h-3 text-[var(--ink-muted)]" />
                      <button
                        type="button"
                        onClick={() => setDriveTrail((prev) => prev.slice(0, idx + 1))}
                        className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-semibold cursor-pointer"
                      >
                        {item.name}
                      </button>
                    </React.Fragment>
                  ))}
                  {driveTrail.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDriveTrail((prev) => prev.slice(0, -1))}
                      className="inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      <span>Subir</span>
                    </button>
                  )}
                </div>
                {loadingFolders && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                    <ArrowRepeat className="w-3 h-3 animate-spin" />
                    <span>Cargando carpetas...</span>
                  </span>
                )}
              </div>

              {liveSubfolders.length > 0 && (
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto custom-scrollbar">
                  {liveSubfolders.map((folder) => (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => setDriveTrail((prev) => [...prev, { id: folder.id, name: folder.name }])}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] text-[var(--ink-primary)] cursor-pointer"
                    >
                      <Folder2Open className="w-3 h-3 text-amber-500" />
                      <span>{folder.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-[var(--ink-secondary)]">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="truncate">
              Ruta de archivo: <strong className="text-[var(--ink-primary)]">{computedFolderPath || 'Drive Outside Co.'}</strong>
            </span>
          </div>
        </div>

        {/* CRM Metadata & Associations */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Cliente</label>
            <select
              required={isClientesRoot}
              value={cliente}
              onChange={(e) => {
                const nextCli = e.target.value;
                setCliente(nextCli);
                const belongs = data.proyectos.some(
                  (p) =>
                    p.id === proyectoId &&
                    p.cliente.trim().toLowerCase() === nextCli.trim().toLowerCase()
                );
                if (!belongs) setProyectoId('');
              }}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              {isClientesRoot ? (
                <option value="" disabled>
                  Selecciona un cliente...
                </option>
              ) : (
                <option value="">— Carpeta general ({selectedRoot?.name}) —</option>
              )}
              {clienteOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Proyecto</label>
            <select
              value={proyectoId}
              onChange={(e) => setProyectoId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              <option value="">— Sin proyecto específico —</option>
              {proyectoOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
            Título del Entregable
          </label>
          <input
            type="text"
            required
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
              Etapa Framework Outside
            </label>
            <select
              value={etapaFramework}
              onChange={(e) => setEtapaFramework(e.target.value)}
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
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Categoría</label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              {categoriaOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Versión</label>
            <input
              type="text"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Estado</label>
            <select
              value={estadoDoc}
              onChange={(e) => setEstadoDoc(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              {estadoDocOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Responsable</label>
            <select
              value={responsable}
              onChange={(e) => setResponsable(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              <option value="">— Seleccionar —</option>
              {responsableOptions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Notas</label>
          <textarea
            rows={2}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
          />
        </div>

        {/* Project Stage Sync Option */}
        {selectedProyecto && onUpdateProyecto && (
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] cursor-pointer">
            <input
              type="checkbox"
              checked={updateProjectStage}
              onChange={(e) => setUpdateProjectStage(e.target.checked)}
              className="accent-indigo-600"
            />
            <Kanban className="w-4 h-4 text-indigo-600 dark:text-[#BFB2EA] shrink-0" />
            <span className="text-[11px] font-semibold text-[var(--ink-primary)]">
              Actualizar etapa del proyecto "{selectedProyecto.iniciativa}" a{' '}
              <span className="text-indigo-600 dark:text-[#BFB2EA]">{etapaFramework}</span>
            </span>
          </label>
        )}

        {/* Hito / Cronograma & Roadmap Integration */}
        <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-3">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={associateHito}
              onChange={(e) => setAssociateHito(e.target.checked)}
              className="accent-indigo-600"
            />
            <CalendarPlus className="w-4 h-4 text-indigo-600 dark:text-[#BFB2EA] shrink-0" />
            <span className="font-semibold text-[var(--ink-primary)]">
              Asociar a Hito / Cronograma & Roadmap
            </span>
          </label>

          {associateHito && (
            <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHitoMode('new')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    hitoMode === 'new'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border border-[var(--border-subtle)]'
                  }`}
                >
                  Crear nuevo hito en Cronograma
                </button>
                {onUpdateHito && (
                  <button
                    type="button"
                    onClick={() => setHitoMode('existing')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      hitoMode === 'existing'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border border-[var(--border-subtle)]'
                    }`}
                  >
                    Vincular a hito existente ({existingHitosFiltered.length})
                  </button>
                )}
              </div>

              {hitoMode === 'existing' ? (
                <div>
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                    Seleccionar Hito existente
                  </label>
                  <select
                    required={associateHito && hitoMode === 'existing'}
                    value={existingHitoId}
                    onChange={(e) => setExistingHitoId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                  >
                    <option value="">— Selecciona un hito del calendario —</option>
                    {existingHitosFiltered.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.fecha} · {h.titulo} ({h.cliente})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                      Fecha del Hito
                    </label>
                    <input
                      type="date"
                      value={hitoFecha}
                      onChange={(e) => setHitoFecha(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                      Bloque Horario
                    </label>
                    <input
                      type="time"
                      value={hitoBloque}
                      onChange={(e) => setHitoBloque(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                      Carril Roadmap
                    </label>
                    <select
                      value={hitoLane}
                      onChange={(e) => setHitoLane(e.target.value as RoadmapLaneId)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                    >
                      {ROADMAP_LANE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                      Tipo / Estado Hito
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={hitoTipoEvento}
                        onChange={(e) => setHitoTipoEvento(e.target.value)}
                        className="w-full px-2 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                      >
                        {tipoEventoOptions.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <select
                        value={hitoEstado}
                        onChange={(e) => setHitoEstado(e.target.value)}
                        className="w-full px-2 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                      >
                        {estadoHitoOptions.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] font-semibold cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-sm cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <>
                <ArrowRepeat className="w-4 h-4 animate-spin" />
                <span>Guardando en Drive...</span>
              </>
            ) : (
              <>
                <CloudArrowUp className="w-4 h-4" />
                <span>Guardar en Drive & CRM</span>
              </>
            )}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
