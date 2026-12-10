import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRepeat,
  BoxArrowUpRight,
  CheckCircle,
  Cloud,
  CloudArrowUp,
  CloudCheck,
  ExclamationTriangle,
  FileCode,
  Folder2Open,
  FolderCheck,
  People,
  Plus,
  Trash,
  XLg,
} from 'react-bootstrap-icons';
import { auth } from '../../lib/firebase';
import { sanitizeHttpsUrl } from '../../services/api';
import {
  fetchAuthorizedUsers,
  listWorkspaceDrive,
  readDriveMasterJson,
  saveDriveMasterJson,
  WorkspaceAuthRequiredError,
} from '../../services/cloudApi';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  deleteCloudMasterProject,
  listCloudMasterProjects,
  saveCloudMasterProject,
  type CloudMasterDriveLink,
  type CloudMasterProjectRecord,
} from '../../services/masterProjectsFirestore';
import type {
  AuthorizedUserEntry,
  DriveItemFile,
  DriveItemFolder,
  ToastItem,
} from '../../types';
import type { ClientContext, DeliverablePayload } from '../../types/outsideDeliverable';
import { buildMasterProjectJson, isMasterProjectJson } from '../../utils/masterJson';
import { ConfirmDeleteModal, ModalShell } from '../ui/CardPrimitives';

interface MasterCloudDriveModalProps {
  open: boolean;
  initialTab?: 'cloud' | 'drive';
  onClose: () => void;
  clientContext: ClientContext;
  draftsByDeliverable: Record<string, DeliverablePayload>;
  projectDriveUrl?: string;
  isAuthenticated: boolean;
  hasWorkspaceToken: boolean;
  isAdmin?: boolean;
  activeCloudProjectId: string | null;
  activeDriveLink: CloudMasterDriveLink | null;
  activeMemberEmails: string[];
  onReconnectWorkspace: () => Promise<void>;
  onWorkspaceAuthExpired?: () => void;
  onLoadCloudRecord: (record: CloudMasterProjectRecord) => void;
  onLoadDriveMasterJson: (
    masterObj: Record<string, unknown>,
    driveLink: CloudMasterDriveLink,
    cloudRecord?: CloudMasterProjectRecord | null
  ) => void;
  onCloudSaved: (record: CloudMasterProjectRecord) => void;
  onCloudDeleted: (deletedId: string) => void;
  onNotify: (message: string, type?: ToastItem['type']) => void;
}

function buildDefaultFileName(clientName?: string): string {
  const slug = String(clientName || 'proyecto-outside')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return `${slug || 'proyecto-outside'}-master.json`;
}

function formatDateTimeShort(iso: string): string {
  if (!iso) return 'Recién guardado';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-CL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isJsonDriveFile(file: DriveItemFile): boolean {
  const name = (file.name || '').toLowerCase();
  const mime = (file.mimeType || '').toLowerCase();
  return name.endsWith('.json') || mime === 'application/json';
}

export const MasterCloudDriveModal: React.FC<MasterCloudDriveModalProps> = ({
  open,
  initialTab = 'cloud',
  onClose,
  clientContext,
  draftsByDeliverable,
  projectDriveUrl,
  isAuthenticated,
  hasWorkspaceToken,
  isAdmin = false,
  activeCloudProjectId,
  activeDriveLink,
  activeMemberEmails,
  onReconnectWorkspace,
  onWorkspaceAuthExpired,
  onLoadCloudRecord,
  onLoadDriveMasterJson,
  onCloudSaved,
  onCloudDeleted,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'cloud' | 'drive'>(initialTab);

  // Firestore Cloud state
  const [cloudProjects, setCloudProjects] = useState<CloudMasterProjectRecord[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudSaving, setCloudSaving] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [memberEmailsDraft, setMemberEmailsDraft] = useState<string[]>([]);
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [teamSuggestions, setTeamSuggestions] = useState<AuthorizedUserEntry[]>([]);
  const [pendingDeleteProject, setPendingDeleteProject] =
    useState<CloudMasterProjectRecord | null>(null);

  // Drive Browser & Save state
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveBusyAction, setDriveBusyAction] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveFolderId, setDriveFolderId] = useState('');
  const [driveFolderName, setDriveFolderName] = useState('Carpeta del Cliente');
  const [driveFolderUrl, setDriveFolderUrl] = useState('');
  const [driveFolders, setDriveFolders] = useState<DriveItemFolder[]>([]);
  const [driveFiles, setDriveFiles] = useState<DriveItemFile[]>([]);
  const [folderStack, setFolderStack] = useState<Array<{ id: string; name: string }>>([]);
  const [targetFileName, setTargetFileName] = useState('');
  const [pendingOverwrite, setPendingOverwrite] = useState<{
    fileId: string;
    fileName: string;
  } | null>(null);

  const currentUser = auth.currentUser;
  const currentUserEmail = (currentUser?.email || '').toLowerCase();
  const isVerifiedAuth = Boolean(
    isAuthenticated && currentUser && currentUser.email && currentUser.emailVerified
  );
  const effectiveIsAdmin =
    Boolean(isAdmin) || currentUserEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  const loadedCount = useMemo(
    () => Object.keys(draftsByDeliverable).length,
    [draftsByDeliverable]
  );

  const activeCloudRecord = useMemo(
    () => cloudProjects.find((p) => p.id === activeCloudProjectId) || null,
    [cloudProjects, activeCloudProjectId]
  );

  const canEditMembers = useMemo(() => {
    if (!activeCloudRecord) return true;
    if (effectiveIsAdmin) return true;
    return Boolean(currentUser?.uid && activeCloudRecord.ownerUid === currentUser.uid);
  }, [activeCloudRecord, effectiveIsAdmin, currentUser?.uid]);

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setPendingOverwrite(null);
    setCloudError(null);
    setDriveError(null);
    setTargetFileName(
      activeDriveLink?.driveFileName || buildDefaultFileName(clientContext.client)
    );
    const seedEmails = Array.from(
      new Set(
        [
          ...(activeMemberEmails || []),
          currentUserEmail,
          BOOTSTRAP_ADMIN_EMAIL,
        ]
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean)
      )
    );
    setMemberEmailsDraft(seedEmails);
  }, [
    open,
    initialTab,
    activeDriveLink?.driveFileName,
    clientContext.client,
    activeMemberEmails,
    currentUserEmail,
  ]);

  const loadCloudProjects = useCallback(async () => {
    if (!isVerifiedAuth) {
      setCloudProjects([]);
      return;
    }
    setCloudLoading(true);
    setCloudError(null);
    try {
      const list = await listCloudMasterProjects(effectiveIsAdmin);
      setCloudProjects(list);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'No se pudo consultar Firestore.';
      let friendly = rawMsg;
      try {
        const parsed = JSON.parse(rawMsg) as { error?: string };
        if (parsed?.error) friendly = parsed.error;
      } catch {
        // plain string message
      }
      setCloudError(friendly);
    } finally {
      setCloudLoading(false);
    }
  }, [isVerifiedAuth, effectiveIsAdmin]);

  useEffect(() => {
    if (!open || !isVerifiedAuth) return;
    void loadCloudProjects();
    fetchAuthorizedUsers()
      .then((res) => setTeamSuggestions(res.users || []))
      .catch(() => {
        // Non-admin users may not have access to list all users; ignore silently
      });
  }, [open, isVerifiedAuth, loadCloudProjects]);

  const loadDriveFolder = useCallback(
    async (explicitFolderId?: string) => {
      if (!hasWorkspaceToken) return;
      setDriveLoading(true);
      setDriveError(null);
      try {
        const clientLookup = (clientContext.crmCliente || clientContext.client || '').trim();
        const useProjectUrl = !explicitFolderId && projectDriveUrl ? projectDriveUrl : undefined;
        const res = await listWorkspaceDrive({
          rootFolderKey: useProjectUrl ? undefined : 'clientes',
          cliente: !explicitFolderId && !useProjectUrl && clientLookup ? clientLookup : undefined,
          projectDriveUrl: useProjectUrl,
          folderId: explicitFolderId,
          limit: 80,
        });
        setDriveFolderId(res.folderId || '');
        setDriveFolderName(res.folderName || 'Google Drive');
        setDriveFolderUrl(res.folderUrl || '');
        setDriveFolders(res.folders || []);
        setDriveFiles(res.files || []);
      } catch (err) {
        if (err instanceof WorkspaceAuthRequiredError) {
          onWorkspaceAuthExpired?.();
          setDriveError('Tu sesión de Google Drive expiró. Conecta permisos nuevamente.');
        } else {
          setDriveError(
            err instanceof Error ? err.message : 'No se pudo explorar Google Drive.'
          );
        }
      } finally {
        setDriveLoading(false);
      }
    },
    [hasWorkspaceToken, clientContext.crmCliente, clientContext.client, projectDriveUrl, onWorkspaceAuthExpired]
  );

  useEffect(() => {
    if (!open || activeTab !== 'drive' || !hasWorkspaceToken) return;
    setFolderStack([]);
    void loadDriveFolder(activeDriveLink?.driveFolderId || undefined);
  }, [open, activeTab, hasWorkspaceToken, activeDriveLink?.driveFolderId, loadDriveFolder]);

  const handleAddMemberEmail = (emailRaw: string) => {
    const clean = emailRaw.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      onNotify('Ingresa un correo electrónico válido para compartir.', 'warning');
      return;
    }
    if (memberEmailsDraft.length >= 25) {
      onNotify('Máximo 25 integrantes por proyecto en Firestore.', 'warning');
      return;
    }
    if (!memberEmailsDraft.includes(clean)) {
      setMemberEmailsDraft((prev) => [...prev, clean]);
    }
    setNewMemberEmail('');
  };

  const handleRemoveMemberEmail = (emailToRemove: string) => {
    if (
      emailToRemove === currentUserEmail ||
      (activeCloudRecord && emailToRemove === activeCloudRecord.ownerEmail.toLowerCase())
    ) {
      return;
    }
    setMemberEmailsDraft((prev) => prev.filter((e) => e !== emailToRemove));
  };

  const handleSaveToFirestore = async () => {
    if (!isVerifiedAuth) {
      onNotify(
        'Inicia sesión con tu cuenta verificada de Google para guardar en Firestore.',
        'warning'
      );
      return;
    }
    if (!clientContext.client.trim()) {
      onNotify('Define el nombre del cliente en Contexto antes de guardar en Firestore.', 'warning');
      return;
    }
    setCloudSaving(true);
    setCloudError(null);
    try {
      const saved = await saveCloudMasterProject({
        projectId: activeCloudProjectId || undefined,
        clientContext,
        deliverables: draftsByDeliverable,
        memberEmails: memberEmailsDraft,
        driveLink: activeDriveLink || undefined,
        isAdminHint: effectiveIsAdmin,
      });
      onCloudSaved(saved);
      await loadCloudProjects();
      onNotify(
        `Proyecto "${saved.clientName}" guardado en Firestore (${saved.loadedCount}/16 entregables).`,
        'success'
      );
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'No se pudo guardar en Firestore.';
      let friendly = rawMsg;
      try {
        const parsed = JSON.parse(rawMsg) as { error?: string };
        if (parsed?.error) friendly = parsed.error;
      } catch {
        // plain string message
      }
      setCloudError(friendly);
      onNotify(friendly, 'error');
    } finally {
      setCloudSaving(false);
    }
  };

  const handleConfirmDeleteFirestore = async () => {
    if (!pendingDeleteProject) return;
    await deleteCloudMasterProject(pendingDeleteProject.id);
    onCloudDeleted(pendingDeleteProject.id);
    setCloudProjects((prev) => prev.filter((p) => p.id !== pendingDeleteProject.id));
    onNotify(`Proyecto "${pendingDeleteProject.clientName}" eliminado de Firestore.`, 'info');
  };

  const handleOpenSubfolder = (folder: DriveItemFolder) => {
    setFolderStack((prev) => [...prev, { id: folder.id, name: folder.name }]);
    setPendingOverwrite(null);
    void loadDriveFolder(folder.id);
  };

  const handleBackFolder = () => {
    if (folderStack.length === 0) return;
    const next = folderStack.slice(0, -1);
    setFolderStack(next);
    setPendingOverwrite(null);
    void loadDriveFolder(next[next.length - 1]?.id);
  };

  const handleOpenFromDrive = async (file: DriveItemFile) => {
    setDriveBusyAction(`open:${file.id}`);
    setDriveError(null);
    try {
      const res = await readDriveMasterJson(file.id);
      if (!isMasterProjectJson(res.json)) {
        throw new Error(
          `El archivo "${res.fileName}" no tiene la estructura de un JSON Maestro Outside.`
        );
      }
      const driveLink: CloudMasterDriveLink = {
        driveFileId: res.driveFileId,
        driveUrl: res.driveUrl,
        driveFileName: res.fileName,
        driveFolderId: res.folderId || driveFolderId,
        driveFolderName: res.folderName || driveFolderName,
      };
      // Find matching cloud project if any
      const matchingCloud =
        cloudProjects.find((p) => p.driveFileId === res.driveFileId) || null;
      onLoadDriveMasterJson(res.json, driveLink, matchingCloud);
      onClose();
    } catch (err) {
      if (err instanceof WorkspaceAuthRequiredError) {
        onWorkspaceAuthExpired?.();
        setDriveError('Tu sesión de Google Drive expiró. Vuelve a conectar permisos.');
      } else {
        const msg =
          err instanceof Error ? err.message : 'No se pudo abrir el JSON Maestro desde Drive.';
        setDriveError(msg);
        onNotify(msg, 'error');
      }
    } finally {
      setDriveBusyAction(null);
    }
  };

  const performSaveToDrive = async (overwriteTarget?: {
    fileId: string;
    fileName: string;
  }) => {
    if (!clientContext.client.trim() && !clientContext.crmCliente?.trim()) {
      onNotify('Define un cliente antes de guardar el JSON Maestro en Drive.', 'warning');
      return;
    }
    const cleanName = (overwriteTarget?.fileName || targetFileName || buildDefaultFileName(clientContext.client))
      .trim()
      .replace(/[/\\]/g, '-');
    const finalFileName = cleanName.toLowerCase().endsWith('.json')
      ? cleanName
      : `${cleanName}.json`;

    setDriveBusyAction(overwriteTarget ? `overwrite:${overwriteTarget.fileId}` : 'save-new');
    setDriveError(null);
    try {
      const masterBundle = buildMasterProjectJson(clientContext, draftsByDeliverable);
      const savedDrive = await saveDriveMasterJson({
        clientName: clientContext.crmCliente || clientContext.client || 'Outside Project',
        fileName: finalFileName,
        folderId: driveFolderId || undefined,
        projectDriveUrl: !driveFolderId ? projectDriveUrl : undefined,
        existingFileId: overwriteTarget?.fileId,
        confirmOverwrite: Boolean(overwriteTarget),
        masterJson: masterBundle,
      });

      const driveLink: CloudMasterDriveLink = {
        driveFileId: savedDrive.driveFileId,
        driveUrl: savedDrive.driveUrl,
        driveFileName: savedDrive.fileName,
        driveFolderId: savedDrive.folderId,
        driveFolderName: savedDrive.folderName,
      };

      let updatedCloud: CloudMasterProjectRecord | undefined;
      if (isVerifiedAuth) {
        try {
          updatedCloud = await saveCloudMasterProject({
            projectId: activeCloudProjectId || undefined,
            clientContext,
            deliverables: draftsByDeliverable,
            memberEmails: memberEmailsDraft,
            driveLink,
            isAdminHint: effectiveIsAdmin,
          });
          onCloudSaved(updatedCloud);
        } catch {
          // Drive save succeeded even if Firestore sync failed; surface Drive link anyway
        }
      }

      setPendingOverwrite(null);
      setTargetFileName(savedDrive.fileName);
      onNotify(
        savedDrive.overwritten
          ? `JSON Maestro actualizado en "${savedDrive.folderName}/${savedDrive.fileName}".`
          : `JSON Maestro guardado en "${savedDrive.folderName}/${savedDrive.fileName}".`,
        'success'
      );
      await loadDriveFolder(savedDrive.folderId || driveFolderId || undefined);
      if (updatedCloud) {
        await loadCloudProjects();
      }
    } catch (err) {
      if (err instanceof WorkspaceAuthRequiredError) {
        onWorkspaceAuthExpired?.();
        setDriveError('Tu sesión de Google Drive expiró. Conecta permisos nuevamente.');
      } else {
        const msg =
          err instanceof Error ? err.message : 'No se pudo guardar el JSON Maestro en Drive.';
        setDriveError(msg);
        onNotify(msg, 'error');
      }
    } finally {
      setDriveBusyAction(null);
    }
  };

  const jsonFilesInFolder = useMemo(
    () => driveFiles.filter(isJsonDriveFile),
    [driveFiles]
  );

  const matchingFileInFolder = useMemo(() => {
    const desired = (targetFileName || '').trim().toLowerCase();
    if (!desired) return null;
    return (
      jsonFilesInFolder.find((f) => f.name.trim().toLowerCase() === desired) || null
    );
  }, [jsonFilesInFolder, targetFileName]);

  const overwriteCandidate = useMemo(() => {
    if (
      activeDriveLink?.driveFileId &&
      (!driveFolderId || activeDriveLink.driveFolderId === driveFolderId)
    ) {
      return {
        fileId: activeDriveLink.driveFileId,
        fileName: activeDriveLink.driveFileName || targetFileName,
      };
    }
    if (matchingFileInFolder) {
      return {
        fileId: matchingFileInFolder.id,
        fileName: matchingFileInFolder.name,
      };
    }
    return null;
  }, [activeDriveLink, driveFolderId, matchingFileInFolder, targetFileName]);

  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        title="Nube Firestore & Google Drive (JSON Maestro)"
        subtitle="Persistencia en tiempo real y repositorio por cliente"
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4 text-xs">
          {/* Segmented Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div
              className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]"
              role="tablist"
              aria-label="Destino de almacenamiento"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'cloud'}
                onClick={() => setActiveTab('cloud')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'cloud'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>Nube Firestore ({cloudProjects.length})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'drive'}
                onClick={() => setActiveTab('drive')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'drive'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Folder2Open className="w-3.5 h-3.5" />
                <span>Carpeta Google Drive</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)]">
              <span>
                Proyecto activo:{' '}
                <strong className="text-[var(--ink-primary)]">
                  {clientContext.client || 'Sin definir'}
                </strong>{' '}
                ({loadedCount}/16 etapas)
              </span>
            </div>
          </div>

          {/* ==============================================================
              TAB 1: FIRESTORE CLOUD PERSISTENCE
          ============================================================== */}
          {activeTab === 'cloud' && (
            <div className="space-y-4">
              {!isVerifiedAuth ? (
                <div className="rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-strong)] p-5 text-center space-y-2">
                  <Cloud className="w-7 h-7 text-indigo-600 dark:text-[#BFB2EA] mx-auto" />
                  <p className="text-xs font-semibold text-[var(--ink-primary)]">
                    Inicia sesión con tu cuenta verificada de Google
                  </p>
                  <p className="text-[11px] text-[var(--ink-secondary)] max-w-md mx-auto">
                    La persistencia en la nube Firestore sincroniza las 5 etapas entre dispositivos y usuarios autorizados de Outside Co.
                  </p>
                </div>
              ) : (
                <>
                  {/* Current Workspace Save Card */}
                  <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[var(--ink-primary)]">
                            {clientContext.client || 'Proyecto sin nombre'}
                          </span>
                          {activeCloudProjectId && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                              <CloudCheck className="w-3 h-3" />
                              Vinculado en nube
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--ink-secondary)]">
                          {loadedCount} de 16 entregables cargados
                          {clientContext.crmProyectoId ? ` · CRM ${clientContext.crmProyectoId}` : ''}
                          {activeDriveLink?.driveFileName
                            ? ` · Drive: ${activeDriveLink.driveFileName}`
                            : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={cloudSaving}
                        onClick={() => void handleSaveToFirestore()}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-60 shrink-0"
                      >
                        {cloudSaving ? (
                          <ArrowRepeat className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CloudArrowUp className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {cloudSaving
                            ? 'Guardando...'
                            : activeCloudProjectId
                            ? 'Actualizar en Firestore'
                            : 'Guardar en Firestore'}
                        </span>
                      </button>
                    </div>

                    {/* Team Sharing */}
                    <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                          <People className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
                          Equipo con acceso en Firestore ({memberEmailsDraft.length}/25)
                        </span>
                        {!canEditMembers && (
                          <span className="text-[10px] text-[var(--ink-muted)]">
                            Solo propietario o admin edita permisos
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {memberEmailsDraft.map((email) => {
                          const locked =
                            email === currentUserEmail ||
                            (activeCloudRecord &&
                              email === activeCloudRecord.ownerEmail.toLowerCase());
                          return (
                            <span
                              key={email}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] text-[var(--ink-primary)]"
                            >
                              <span className="truncate max-w-[200px]">{email}</span>
                              {canEditMembers && !locked && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMemberEmail(email)}
                                  aria-label={`Quitar acceso a ${email}`}
                                  className="text-[var(--ink-muted)] hover:text-rose-500 cursor-pointer"
                                >
                                  <XLg className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </span>
                          );
                        })}
                      </div>

                      {canEditMembers && (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="email"
                            value={newMemberEmail}
                            onChange={(e) => setNewMemberEmail(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddMemberEmail(newMemberEmail);
                              }
                            }}
                            placeholder="Agregar correo de consultor Outside..."
                            list="outside-team-emails"
                            className="flex-1 min-w-[200px] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                          />
                          <datalist id="outside-team-emails">
                            {teamSuggestions.map((u) => (
                              <option key={u.email} value={u.email}>
                                {u.nombre || u.email}
                              </option>
                            ))}
                          </datalist>
                          <button
                            type="button"
                            onClick={() => handleAddMemberEmail(newMemberEmail)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Compartir</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {cloudError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300"
                    >
                      {cloudError}
                    </div>
                  )}

                  {/* Saved Cloud Projects List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                        Proyectos Guardados en Firestore
                      </h4>
                      <button
                        type="button"
                        onClick={() => void loadCloudProjects()}
                        disabled={cloudLoading}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--ink-primary)] cursor-pointer disabled:opacity-60"
                      >
                        <ArrowRepeat className={`w-3 h-3 ${cloudLoading ? 'animate-spin' : ''}`} />
                        <span>Actualizar</span>
                      </button>
                    </div>

                    {cloudLoading ? (
                      <div className="py-8 flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
                        <ArrowRepeat className="w-4 h-4 animate-spin" />
                        <span>Cargando proyectos desde Firestore...</span>
                      </div>
                    ) : cloudProjects.length === 0 ? (
                      <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--ink-muted)]">
                        Aún no tienes proyectos maestros guardados en Firestore. Usa{' '}
                        <strong className="text-[var(--ink-primary)]">Guardar en Firestore</strong>{' '}
                        arriba para persistir el proyecto actual en la nube.
                      </div>
                    ) : (
                      <div className="custom-scrollbar max-h-64 overflow-y-auto space-y-2 pr-1">
                        {cloudProjects.map((proj) => {
                          const isActive = proj.id === activeCloudProjectId;
                          const safeDriveUrl = sanitizeHttpsUrl(proj.driveUrl);
                          const canDelete =
                            effectiveIsAdmin ||
                            Boolean(currentUser?.uid && proj.ownerUid === currentUser.uid);

                          return (
                            <div
                              key={proj.id}
                              className={`rounded-xl p-3 border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                isActive
                                  ? 'bg-indigo-500/8 dark:bg-indigo-500/12 border-indigo-500/40'
                                  : 'bg-[var(--bg-well)] border-[var(--border-subtle)]'
                              }`}
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-xs sm:text-sm text-[var(--ink-primary)] truncate">
                                    {proj.clientName}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]">
                                    {proj.loadedCount}/16 etapas
                                  </span>
                                  {proj.crmProyectoId && (
                                    <span className="text-[10px] font-mono text-[var(--ink-muted)]">
                                      {proj.crmProyectoId}
                                    </span>
                                  )}
                                  {isActive && (
                                    <span className="text-[10px] font-semibold text-indigo-600 dark:text-[#BFB2EA]">
                                      · Abierto ahora
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--ink-muted)]">
                                  <span>
                                    Actualizado: {formatDateTimeShort(proj.updatedAtIso)} por{' '}
                                    {proj.updatedByEmail}
                                  </span>
                                  {safeDriveUrl && (
                                    <a
                                      href={safeDriveUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 hover:underline"
                                    >
                                      <FolderCheck className="w-3 h-3" />
                                      <span>{proj.driveFileName || 'Ver en Drive'}</span>
                                      <BoxArrowUpRight className="w-2.5 h-2.5" />
                                    </a>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onLoadCloudRecord(proj);
                                    onClose();
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer transition"
                                >
                                  Abrir
                                </button>
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteProject(proj)}
                                    title="Eliminar de Firestore"
                                    aria-label={`Eliminar ${proj.clientName}`}
                                    className="w-8 h-8 rounded-lg bg-[var(--bg-surface)] hover:bg-rose-500/15 border border-[var(--border-subtle)] hover:border-rose-500/35 text-[var(--ink-secondary)] hover:text-rose-500 inline-flex items-center justify-center cursor-pointer transition"
                                  >
                                    <Trash className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                    Nota: El acceso y edición en Firestore están protegidos por las reglas de seguridad configuradas; revísalas periódicamente antes de compartir proyectos con más usuarios.
                  </p>
                </>
              )}
            </div>
          )}

          {/* ==============================================================
              TAB 2: GOOGLE DRIVE CLIENT FOLDER (SAVE & OPEN MASTER JSON)
          ============================================================== */}
          {activeTab === 'drive' && (
            <div className="space-y-4">
              {!hasWorkspaceToken ? (
                <div className="rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-strong)] p-5 text-center space-y-3">
                  <Folder2Open className="w-7 h-7 text-indigo-600 dark:text-[#BFB2EA] mx-auto" />
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[var(--ink-primary)]">
                      Conecta Google Drive para abrir o guardar el JSON Maestro
                    </p>
                    <p className="text-[11px] text-[var(--ink-secondary)] max-w-md mx-auto">
                      Cada archivo JSON Maestro se guarda directamente dentro de la carpeta del cliente en tu Google Drive autorizado y queda vinculado en Firestore.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onReconnectWorkspace()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer"
                  >
                    <CloudArrowUp className="w-3.5 h-3.5" />
                    <span>Conectar Google Drive</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Save Master JSON directly to Drive Folder */}
                  <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-[#BFB2EA]">
                          Guardar JSON Maestro (16 Etapas) en Google Drive
                        </span>
                        <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                          Carpeta destino:{' '}
                          <strong className="text-[var(--ink-primary)]">{driveFolderName}</strong>
                        </p>
                      </div>
                      {sanitizeHttpsUrl(driveFolderUrl) && (
                        <a
                          href={sanitizeHttpsUrl(driveFolderUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-[#BFB2EA] hover:underline"
                        >
                          <span>Ver carpeta en Drive</span>
                          <BoxArrowUpRight className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={targetFileName}
                        onChange={(e) => setTargetFileName(e.target.value)}
                        placeholder="cliente-master.json"
                        aria-label="Nombre del archivo JSON Maestro"
                        className="flex-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--ink-primary)] font-mono focus:outline-none focus:border-[var(--border-strong)]"
                      />
                      <button
                        type="button"
                        disabled={Boolean(driveBusyAction) || driveLoading}
                        onClick={() => void performSaveToDrive()}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {driveBusyAction === 'save-new' ? (
                          <ArrowRepeat className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CloudArrowUp className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {driveBusyAction === 'save-new' ? 'Guardando...' : 'Guardar Nuevo en Drive'}
                        </span>
                      </button>

                      {overwriteCandidate && (
                        <button
                          type="button"
                          disabled={Boolean(driveBusyAction) || driveLoading}
                          onClick={() => setPendingOverwrite(overwriteCandidate)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600/15 hover:bg-amber-600/25 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Actualizar Existente</span>
                        </button>
                      )}
                    </div>

                    {pendingOverwrite && (
                      <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 p-3 space-y-2.5">
                        <div className="flex items-start gap-2 text-amber-800 dark:text-amber-200">
                          <ExclamationTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div className="text-[11px] leading-relaxed">
                            <strong className="font-semibold">Confirmar sobrescritura en Drive:</strong>{' '}
                            Se reemplazará el contenido de{' '}
                            <span className="font-mono font-semibold">
                              {pendingOverwrite.fileName}
                            </span>{' '}
                            en la carpeta <strong>{driveFolderName}</strong> con los datos actuales del proyecto.
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setPendingOverwrite(null)}
                            disabled={Boolean(driveBusyAction)}
                            className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--ink-secondary)] cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(driveBusyAction)}
                            onClick={() => void performSaveToDrive(pendingOverwrite)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                          >
                            {driveBusyAction?.startsWith('overwrite:') && (
                              <ArrowRepeat className="w-3 h-3 animate-spin" />
                            )}
                            <span>Sí, sobrescribir archivo</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {driveError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300"
                    >
                      {driveError}
                    </div>
                  )}

                  {/* Browse Folder & Open Master JSON */}
                  <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Folder2Open className="w-4 h-4 text-amber-500 shrink-0" />
                        <span className="text-xs font-bold text-[var(--ink-primary)] truncate">
                          {driveFolderName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {folderStack.length > 0 && (
                          <button
                            type="button"
                            onClick={handleBackFolder}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                          >
                            <ArrowLeft className="w-3 h-3" />
                            <span>Atrás</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void loadDriveFolder(driveFolderId || undefined)}
                          disabled={driveLoading}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--ink-primary)] cursor-pointer disabled:opacity-60"
                        >
                          <ArrowRepeat className={`w-3 h-3 ${driveLoading ? 'animate-spin' : ''}`} />
                          <span>Actualizar</span>
                        </button>
                      </div>
                    </div>

                    {driveLoading ? (
                      <div className="py-7 flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
                        <ArrowRepeat className="w-4 h-4 animate-spin" />
                        <span>Explorando carpeta en Google Drive...</span>
                      </div>
                    ) : driveFolders.length === 0 && jsonFilesInFolder.length === 0 ? (
                      <div className="py-6 text-center text-xs text-[var(--ink-muted)] space-y-1">
                        <p>No hay archivos .json ni subcarpetas en esta ubicación.</p>
                        <p className="text-[11px]">
                          Usa <strong className="text-[var(--ink-primary)]">Guardar Nuevo en Drive</strong> arriba para crear el JSON Maestro de {clientContext.client || 'este cliente'} aquí.
                        </p>
                      </div>
                    ) : (
                      <div className="custom-scrollbar max-h-64 overflow-y-auto space-y-1.5 pr-1">
                        {driveFolders.map((folder) => (
                          <button
                            key={folder.id}
                            type="button"
                            onClick={() => handleOpenSubfolder(folder)}
                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--bg-elevated)] border border-transparent hover:border-[var(--border-subtle)] transition flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Folder2Open className="w-4 h-4 text-amber-500 shrink-0" />
                              <span className="text-xs font-medium text-[var(--ink-primary)] truncate">
                                {folder.name}
                              </span>
                            </div>
                            <span className="text-[10px] text-[var(--ink-muted)] shrink-0">
                              Explorar carpeta
                            </span>
                          </button>
                        ))}

                        {jsonFilesInFolder.map((file) => {
                          const isOpening = driveBusyAction === `open:${file.id}`;
                          const isLinked = activeDriveLink?.driveFileId === file.id;
                          return (
                            <div
                              key={file.id}
                              className={`px-3 py-2 rounded-lg border transition flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                                isLinked
                                  ? 'bg-emerald-500/8 border-emerald-500/35'
                                  : 'bg-[var(--bg-surface)] border-[var(--border-subtle)]'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <FileCode className="w-4 h-4 text-indigo-600 dark:text-[#BFB2EA] shrink-0" />
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                                    {file.name}
                                  </div>
                                  <div className="text-[10px] text-[var(--ink-muted)]">
                                    Modificado: {formatDateTimeShort(file.updatedAt)}
                                    {isLinked ? ' · Vinculado' : ''}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={Boolean(driveBusyAction)}
                                  onClick={() => void handleOpenFromDrive(file)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                                >
                                  {isOpening && <ArrowRepeat className="w-3 h-3 animate-spin" />}
                                  <span>{isOpening ? 'Abriendo...' : 'Abrir'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={Boolean(driveBusyAction)}
                                  onClick={() =>
                                    setPendingOverwrite({
                                      fileId: file.id,
                                      fileName: file.name,
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--ink-primary)] cursor-pointer disabled:opacity-60"
                                >
                                  Sobrescribir
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </ModalShell>

      <ConfirmDeleteModal
        open={Boolean(pendingDeleteProject)}
        onClose={() => setPendingDeleteProject(null)}
        onConfirm={handleConfirmDeleteFirestore}
        itemLabel={
          pendingDeleteProject
            ? `${pendingDeleteProject.clientName} (${pendingDeleteProject.loadedCount}/16 etapas)`
            : ''
        }
        warningText="Esto eliminará el registro de Firestore en la nube. Si guardaste una copia .json en Google Drive, ese archivo en Drive permanecerá intacto."
        confirmLabel="Eliminar de Firestore"
      />
    </>
  );
};
