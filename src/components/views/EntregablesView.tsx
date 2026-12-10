import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  FileEarmarkText,
  FileEarmarkPdf,
  FileEarmarkSpreadsheet,
  FileEarmarkWord,
  FileEarmarkSlides,
  FileEarmarkImage,
  FileEarmarkPlay,
  FileEarmarkZip,
  Eye,
  Pencil,
  BoxArrowUpRight as ExternalLink,
  Plus,
  Upload,
  Folder2Open as FolderOpen,
  Search,
  ArrowLeft,
  ArrowClockwise,
  CheckCircle as CheckCircle2,
  XLg as X,
  ArrowRepeat as Loader2,
  Trash as Trash2,
  Grid,
  ListUl,
  ChevronRight,
  ShieldLock,
  CalendarPlus,
} from 'react-bootstrap-icons';
import {
  AppData,
  DriveItemFile,
  DriveItemFolder,
  DriveRootFolderConfig,
  Entregable,
  GlobalFilters,
  Hito,
  Proyecto,
  RoadmapLaneId,
  RoadmapPreset,
  ToastItem,
} from '../../types';
import { DeliverableGeneratorWorkspace } from '../deliverable-generator/DeliverableGeneratorWorkspace';
import {
  buildClienteSelectOptions,
  buildHitoPresetFromEntregable,
  buildProyectoSelectOptions,
  DEFAULT_CATALOG_FALLBACKS,
  DEFAULT_DRIVE_ROOT_FOLDERS,
  DRIVE_ROOT_FOLDER_ID,
  DRIVE_ROOT_FOLDER_URL,
  extractProjectKey,
  FileTypeKind,
  formatDateDisplay,
  inferFileTypeInfo,
  matchOptionByNormalized,
  matchesCommonFilters,
  mergeSelectOptions,
  ROADMAP_LANE_OPTIONS,
  sanitizeHttpsUrl,
  toDrivePreviewUrl,
} from '../../services/api';
import {
  listWorkspaceDrive,
  WorkspaceAuthRequiredError,
} from '../../services/cloudApi';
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

interface EntregablesViewProps {
  data: AppData;
  filters: GlobalFilters;
  isAuthenticated: boolean;
  hasWorkspaceToken: boolean;
  isAdmin?: boolean;
  allowedFolders?: string[];
  isSyncing?: boolean;
  externalViewerDoc?: Entregable | null;
  onClearExternalViewer?: () => void;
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
    localPreviewUrl?: string;
  }) => Promise<Entregable>;
  onUpdateEntregable: (id: string, updates: Partial<Entregable>) => Promise<void>;
  onDeleteEntregable: (id: string, trashDrive?: boolean) => Promise<void>;
  onSyncDriveEntregables: (clienteFilter?: string) => Promise<void>;
  onCreateHito: (payload: Omit<Hito, 'id'>) => Promise<void>;
  onUpdateHito?: (id: string, updates: Partial<Hito>) => Promise<void>;
  onUpdateProyecto?: (id: string, updates: Partial<Proyecto>) => Promise<void>;
  onNotify?: (message: string, type?: ToastItem['type']) => void;
  currentUserNombre?: string;
  subModule?: 'documentos' | 'generador';
  onSubModuleChange?: (sub: 'documentos' | 'generador') => void;
  onSendToRoadmap: (preset: RoadmapPreset) => void;
}

const ESTADOS = DEFAULT_CATALOG_FALLBACKS.estadosDoc;
const CATEGORIAS = DEFAULT_CATALOG_FALLBACKS.categoriasDoc;

function normalizeFolderKey(name: string): string {
  return String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseFolderPathParts(folderPath?: string): string[] {
  const parts = String(folderPath || '')
    .split('/')
    .map((p) => normalizeFolderKey(p))
    .filter(Boolean);
  if (
    parts[0] === 'drive outside co.' ||
    parts[0] === 'repositorio outside co.' ||
    parts[0] === 'outside co.'
  ) {
    return parts.slice(1);
  }
  return parts;
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

interface DisplayFolderCard {
  key: string;
  id?: string;
  name: string;
  countLabel?: string;
  driveUrl?: string;
  onOpen: () => void;
}

interface UnifiedFileRow {
  key: string;
  isDriveOnly?: boolean;
  entregable?: Entregable;
  driveFile?: DriveItemFile;
  idLabel: string;
  titulo: string;
  categoria: string;
  fecha: string;
  version: string;
  estado: string;
  notas: string;
  cliente: string;
  proyecto: string;
  driveUrl: string;
  previewUrl: string;
  localPreviewUrl?: string;
  mimeType?: string;
  canEdit: boolean;
}

/**
 * Ilustración de carpeta inspirada en Finder / macOS, adaptada estrictamente a los tokens
 * Papel Claro y Modo Oscuro (--folder-back, --folder-paper, --folder-front-top/bottom).
 */
const ThemedFolderGraphic: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'lg' }) => {
  const uid = useId();
  const safeId = uid.replace(/:/g, '');
  const gradId = `outside-folder-grad-${size}-${safeId}`;
  const backGradId = `outside-folder-back-${size}-${safeId}`;
  const dims = size === 'sm' ? 'w-9 h-7' : 'w-16 h-13';

  return (
    <svg
      viewBox="0 0 88 70"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${dims} shrink-0`}
      style={{ filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.14))' }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={backGradId} x1="44" y1="6" x2="44" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--folder-back)" />
          <stop offset="100%" stopColor="var(--folder-front-bottom)" />
        </linearGradient>
        <linearGradient id={gradId} x1="44" y1="18" x2="44" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--folder-front-top)" />
          <stop offset="100%" stopColor="var(--folder-front-bottom)" />
        </linearGradient>
      </defs>

      {/* Back plate with smooth Finder-style rounded tab */}
      <path
        d="M6 15C6 9.47715 10.4772 5 16 5H30.3431C32.4649 5 34.4997 5.84285 36 7.34315L39.6569 11C41.1571 12.5003 43.192 13.3431 45.3137 13.3431H72C77.5228 13.3431 82 17.8203 82 23.3431V54C82 59.5228 77.5228 64 72 64H16C10.4772 64 6 59.5228 6 54V15Z"
        fill={`url(#${backGradId})`}
        stroke="var(--folder-stroke)"
        strokeWidth="1"
      />

      {/* Crisp document sheet peeking cleanly */}
      <rect
        x="11.5"
        y="15.5"
        width="65"
        height="18"
        rx="4.5"
        fill="var(--folder-paper)"
        stroke="var(--folder-stroke)"
        strokeWidth="0.75"
      />

      {/* Rounded front body */}
      <rect
        x="6"
        y="20"
        width="76"
        height="44"
        rx="10"
        fill={`url(#${gradId})`}
        stroke="var(--folder-stroke)"
        strokeWidth="1"
      />

      {/* Subtle top rim highlight */}
      <path
        d="M15 21.25H73"
        stroke="var(--folder-highlight)"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </svg>
  );
};

const FILE_KIND_STYLE: Record<
  FileTypeKind,
  {
    Icon: React.ComponentType<{ className?: string }>;
    boxClass: string;
    iconClass: string;
  }
> = {
  pdf: {
    Icon: FileEarmarkPdf,
    boxClass: 'bg-rose-500/12 border-rose-500/25',
    iconClass: 'text-rose-600 dark:text-rose-400',
  },
  spreadsheet: {
    Icon: FileEarmarkSpreadsheet,
    boxClass: 'bg-emerald-500/12 border-emerald-500/25',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
  },
  document: {
    Icon: FileEarmarkWord,
    boxClass: 'bg-sky-500/12 border-sky-500/25',
    iconClass: 'text-sky-600 dark:text-sky-400',
  },
  presentation: {
    Icon: FileEarmarkSlides,
    boxClass: 'bg-amber-500/12 border-amber-500/25',
    iconClass: 'text-amber-600 dark:text-amber-400',
  },
  image: {
    Icon: FileEarmarkImage,
    boxClass: 'bg-violet-500/12 border-violet-500/25',
    iconClass: 'text-violet-600 dark:text-violet-400',
  },
  video: {
    Icon: FileEarmarkPlay,
    boxClass: 'bg-indigo-500/12 border-indigo-500/25',
    iconClass: 'text-indigo-600 dark:text-[#BFB2EA]',
  },
  archive: {
    Icon: FileEarmarkZip,
    boxClass: 'bg-slate-500/12 border-slate-500/25',
    iconClass: 'text-slate-600 dark:text-slate-300',
  },
  text: {
    Icon: FileEarmarkText,
    boxClass: 'bg-[var(--bg-well)] border-[var(--border-subtle)]',
    iconClass: 'text-[var(--ink-secondary)]',
  },
};

const FileTypeBadgeIcon: React.FC<{
  name: string;
  driveUrl?: string;
  mimeType?: string;
  size?: 'sm' | 'md';
}> = ({ name, driveUrl, mimeType, size = 'md' }) => {
  const { kind, label } = inferFileTypeInfo(name, driveUrl, mimeType);
  const { Icon, boxClass, iconClass } = FILE_KIND_STYLE[kind];
  return (
    <span
      title={label}
      className={`inline-flex items-center justify-center border shrink-0 ${boxClass} ${
        size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl'
      }`}
    >
      <Icon className={`${size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'} ${iconClass}`} />
    </span>
  );
};

const DEMO_SECTION_CONTENT: Record<
  'Legal' | 'Biblioteca de Conocimiento',
  {
    subfolders: Array<{ id: string; name: string; files: DriveItemFile[] }>;
    files: DriveItemFile[];
  }
> = {
  Legal: {
    subfolders: [
      {
        id: 'demo-legal-nda',
        name: 'Contratos & NDA',
        files: [
          {
            id: 'demo-legal-f1',
            name: 'NDA_Bilateral_OutsideCo_Template_2026.docx',
            mimeType: 'application/vnd.google-apps.document',
            url: DRIVE_ROOT_FOLDER_URL,
            size: 320000,
            updatedAt: '2026-11-18',
            canEdit: true,
            accessRole: 'Google Drive',
          },
          {
            id: 'demo-legal-f2',
            name: 'Contrato_Marco_Servicios_Consultoria.pdf',
            mimeType: 'application/pdf',
            url: DRIVE_ROOT_FOLDER_URL,
            size: 1120000,
            updatedAt: '2026-11-22',
            canEdit: true,
            accessRole: 'Google Drive',
          },
        ],
      },
    ],
    files: [
      {
        id: 'demo-legal-root-1',
        name: 'Anexo_Confidencialidad_Datos_Clientes.pdf',
        mimeType: 'application/pdf',
        url: DRIVE_ROOT_FOLDER_URL,
        size: 640000,
        updatedAt: '2026-11-25',
        canEdit: true,
        accessRole: 'Google Drive',
      },
    ],
  },
  'Biblioteca de Conocimiento': {
    subfolders: [
      {
        id: 'demo-bib-framework',
        name: 'Framework & Benchmarks',
        files: [
          {
            id: 'demo-bib-f1',
            name: 'Playbook_Outside_Framework_5_Etapas.pptx',
            mimeType: 'application/vnd.google-apps.presentation',
            url: DRIVE_ROOT_FOLDER_URL,
            size: 4800000,
            updatedAt: '2026-11-20',
            canEdit: true,
            accessRole: 'Google Drive',
          },
          {
            id: 'demo-bib-f2',
            name: 'Modelo_Unit_Economics_Suscripciones.xlsx',
            mimeType: 'application/vnd.google-apps.spreadsheet',
            url: DRIVE_ROOT_FOLDER_URL,
            size: 980000,
            updatedAt: '2026-11-26',
            canEdit: true,
            accessRole: 'Google Drive',
          },
        ],
      },
    ],
    files: [
      {
        id: 'demo-bib-root-1',
        name: 'Guia_Metricas_Loyalty_Latam_2026.pdf',
        mimeType: 'application/pdf',
        url: DRIVE_ROOT_FOLDER_URL,
        size: 2150000,
        updatedAt: '2026-11-27',
        canEdit: true,
        accessRole: 'Google Drive',
      },
    ],
  },
};

export const EntregablesView: React.FC<EntregablesViewProps> = ({
  data,
  filters,
  isAuthenticated,
  hasWorkspaceToken,
  isAdmin = false,
  allowedFolders,
  isSyncing = false,
  externalViewerDoc,
  onClearExternalViewer,
  onReconnectWorkspace,
  onWorkspaceAuthExpired,
  onCreateEntregable,
  onUpdateEntregable,
  onDeleteEntregable,
  onSyncDriveEntregables,
  onCreateHito,
  onUpdateHito,
  onUpdateProyecto,
  onNotify,
  currentUserNombre,
  subModule: controlledSubModule,
  onSubModuleChange,
  onSendToRoadmap,
}) => {
  const [localSubModule, setLocalSubModule] = useState<'documentos' | 'generador'>('documentos');
  const subModule = controlledSubModule ?? localSubModule;
  const setSubModule = onSubModuleChange ?? setLocalSubModule;
  const [estadoFilter, setEstadoFilter] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Navigation within Outside Co. Drive structure (Root ID: 1IuifGGgeLQR44UhD0bNin6gvJj4caBku)
  const [rootFolders, setRootFolders] = useState<DriveItemFolder[]>([]);
  const [activeRootFolderId, setActiveRootFolderId] = useState<string | null>(null);
  const [activeSectionFolderId, setActiveSectionFolderId] = useState<string | null>(null);
  const [activeClienteFolder, setActiveClienteFolder] = useState<string | null>(null);
  const [activeClienteFolderId, setActiveClienteFolderId] = useState<string | null>(null);
  const [driveTrail, setDriveTrail] = useState<Array<{ id: string; name: string; url?: string }>>([]);

  // Live Drive listing for current folder
  const [liveFolderUrl, setLiveFolderUrl] = useState<string>(DRIVE_ROOT_FOLDER_URL);
  const [liveSubfolders, setLiveSubfolders] = useState<DriveItemFolder[]>([]);
  const [liveFiles, setLiveFiles] = useState<DriveItemFile[]>([]);
  const [driveSectionLoading, setDriveSectionLoading] = useState(false);
  const [driveWarnings, setDriveWarnings] = useState<string[]>([]);

  const [viewerDoc, setViewerDoc] = useState<Entregable | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editDoc, setEditDoc] = useState<Entregable | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Entregable | null>(null);
  const [trashDriveOnDelete, setTrashDriveOnDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [formError, setFormError] = useState('');
  const [sendToRoadmap, setSendToRoadmap] = useState(false);
  const [hitoFecha, setHitoFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [hitoLane, setHitoLane] = useState<RoadmapLaneId>('propuesta');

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

  // Drive explorer modal state (inside Create modal)
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveQuery, setDriveQuery] = useState('');
  const [driveFolderName, setDriveFolderName] = useState('Repositorio Outside Co.');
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

  const configuredRootFolders = useMemo<DriveRootFolderConfig[]>(() => {
    const raw =
      data.driveRootFolders && data.driveRootFolders.length > 0
        ? data.driveRootFolders
        : DEFAULT_DRIVE_ROOT_FOLDERS;
    if (isAuthenticated && allowedFolders) {
      const allowedSet = new Set(allowedFolders);
      return raw.filter((f) => allowedSet.has(f.id));
    }
    return raw;
  }, [data.driveRootFolders, isAuthenticated, allowedFolders]);

  const activeRootFolder = useMemo(
    () => configuredRootFolders.find((f) => f.id === activeRootFolderId) || null,
    [configuredRootFolders, activeRootFolderId]
  );

  const isLiveConnected = Boolean(isAuthenticated && hasWorkspaceToken);
  const activeSection = activeRootFolder?.name || null;
  const isClientesSection = Boolean(
    activeRootFolder && (activeRootFolder.kind === 'clients' || activeRootFolder.id === 'clientes')
  );
  const isInsideTargetFolder = Boolean(activeRootFolder && (!isClientesSection || activeClienteFolder));

  useEffect(() => {
    if (activeRootFolderId && !configuredRootFolders.some((f) => f.id === activeRootFolderId)) {
      setActiveRootFolderId(null);
      setActiveSectionFolderId(null);
      setActiveClienteFolder(null);
      setActiveClienteFolderId(null);
      setDriveTrail([]);
    }
  }, [activeRootFolderId, configuredRootFolders]);

  useEffect(() => {
    setTrashDriveOnDelete(false);
  }, [deleteTarget?.id]);

  useEffect(() => {
    if (externalViewerDoc) {
      setViewerDoc(externalViewerDoc);
      onClearExternalViewer?.();
    }
  }, [externalViewerDoc, onClearExternalViewer]);

  // Keep global cliente filter aligned if browsing Clientes/<Cliente>
  useEffect(() => {
    if (
      filters.cliente &&
      isClientesSection &&
      activeClienteFolder &&
      activeClienteFolder.toLowerCase() !== filters.cliente.toLowerCase()
    ) {
      setActiveClienteFolder(filters.cliente);
      setActiveClienteFolderId(null);
      setDriveTrail([]);
    }
  }, [filters.cliente, isClientesSection, activeClienteFolder]);

  // Fetch Drive folder contents for current directory level via direct Google Drive OAuth
  const loadActiveDirectory = useCallback(async () => {
    setDriveWarnings([]);

    if (!isAuthenticated) {
      setLiveFolderUrl(activeRootFolder?.driveUrl || DRIVE_ROOT_FOLDER_URL);
      if (!activeRootFolder || isClientesSection) {
        setLiveSubfolders([]);
        setLiveFiles([]);
        return;
      }
      const normName = normalizeFolderKey(activeRootFolder.name);
      const demoKey: keyof typeof DEMO_SECTION_CONTENT | null =
        activeRootFolder.id === 'legal' || normName === 'legal'
          ? 'Legal'
          : activeRootFolder.id === 'biblioteca' || normName.includes('biblioteca')
          ? 'Biblioteca de Conocimiento'
          : null;
      if (!demoKey) {
        setLiveSubfolders([]);
        setLiveFiles([]);
        return;
      }
      const demoSec = DEMO_SECTION_CONTENT[demoKey];
      const currentTrail = driveTrail[driveTrail.length - 1];
      if (currentTrail) {
        const matchedSub = demoSec.subfolders.find((sf) => sf.id === currentTrail.id);
        setLiveSubfolders([]);
        setLiveFiles(matchedSub ? matchedSub.files : []);
      } else {
        setLiveSubfolders(
          demoSec.subfolders.map((sf) => ({ id: sf.id, name: sf.name, itemCount: sf.files.length }))
        );
        setLiveFiles(demoSec.files);
      }
      return;
    }

    if (!hasWorkspaceToken) {
      setLiveFolderUrl(activeRootFolder?.driveUrl || DRIVE_ROOT_FOLDER_URL);
      setLiveSubfolders([]);
      setLiveFiles([]);
      setDriveWarnings([
        'Conecta permisos de Google Drive en esta sesión para explorar carpetas reales y sincronizar archivos.',
      ]);
      return;
    }

    setDriveSectionLoading(true);
    try {
      // 1) Resolve root children inside DRIVE_ROOT_FOLDER_ID when at root or not yet cached
      let knownRootFolders = rootFolders;
      if (
        !activeRootFolder ||
        (knownRootFolders.length === 0 && !activeSectionFolderId && !activeRootFolder.driveFolderId)
      ) {
        const rootRes = await listWorkspaceDrive({
          folderId: DRIVE_ROOT_FOLDER_ID,
          ignoreProjectFolder: true,
        });
        knownRootFolders = rootRes.folders;
        setRootFolders(rootRes.folders);

        if (!activeRootFolder) {
          setLiveFolderUrl(rootRes.folderUrl || DRIVE_ROOT_FOLDER_URL);
          setLiveSubfolders([]);
          setLiveFiles([]);
          setDriveWarnings(rootRes.warnings || []);
          return;
        }
      }

      // 2) Deepest trail subfolder (explicit ID)
      const deepestTrail = driveTrail[driveTrail.length - 1];
      if (deepestTrail) {
        if (deepestTrail.id.startsWith('virtual:')) {
          setLiveSubfolders([]);
          setLiveFiles([]);
          return;
        }
        const res = await listWorkspaceDrive({
          folderId: deepestTrail.id,
          rootFolderKey: activeRootFolder.id,
          ignoreProjectFolder: true,
        });
        setLiveFolderUrl(res.folderUrl || deepestTrail.url || DRIVE_ROOT_FOLDER_URL);
        setLiveSubfolders(res.folders);
        setLiveFiles(res.files);
        setDriveWarnings(res.warnings || []);
        return;
      }

      // 3) Resolve exact Drive folder ID for activeRootFolder
      const matchedSection = knownRootFolders.find(
        (f) =>
          (activeRootFolder.driveFolderId && f.id === activeRootFolder.driveFolderId) ||
          normalizeFolderKey(f.name) === normalizeFolderKey(activeRootFolder.name)
      );
      const targetSectionId =
        activeRootFolder.driveFolderId || activeSectionFolderId || matchedSection?.id || '';

      if (!targetSectionId) {
        setLiveFolderUrl(activeRootFolder.driveUrl || DRIVE_ROOT_FOLDER_URL);
        setLiveSubfolders([]);
        setLiveFiles([]);
        setDriveWarnings([
          `La carpeta "${activeRootFolder.name}" aún no está vinculada en Google Drive. Puedes asignar su enlace en Variables & Catálogo → Carpetas & Drive.`,
        ]);
        return;
      }

      // 4) Inside Clientes/<Cliente>
      if (isClientesSection && activeClienteFolder) {
        let targetCliId = activeClienteFolderId || '';
        let targetCliUrl = '';
        if (!targetCliId) {
          const cliListRes = await listWorkspaceDrive({
            folderId: targetSectionId,
            rootFolderKey: activeRootFolder.id,
            ignoreProjectFolder: true,
          });
          const matchedCli = cliListRes.folders.find(
            (sf) => normalizeFolderKey(sf.name) === normalizeFolderKey(activeClienteFolder)
          );
          if (matchedCli) {
            targetCliId = matchedCli.id;
            targetCliUrl = matchedCli.url || '';
          }
        }
        if (!targetCliId) {
          setLiveFolderUrl(DRIVE_ROOT_FOLDER_URL);
          setLiveSubfolders([]);
          setLiveFiles([]);
          setDriveWarnings([
            `Aún no existe la subcarpeta "${activeClienteFolder}" dentro de "${activeRootFolder.name}" en Google Drive.`,
          ]);
          return;
        }
        const cliRes = await listWorkspaceDrive({
          folderId: targetCliId,
          rootFolderKey: activeRootFolder.id,
          ignoreProjectFolder: true,
        });
        setLiveFolderUrl(cliRes.folderUrl || targetCliUrl || DRIVE_ROOT_FOLDER_URL);
        setLiveSubfolders(cliRes.folders);
        setLiveFiles(cliRes.files);
        setDriveWarnings(cliRes.warnings || []);
        return;
      }

      // 5) Inside activeRootFolder (Clientes root -> folders only; general root folder -> subfolders & files)
      const secRes = await listWorkspaceDrive({
        folderId: targetSectionId,
        rootFolderKey: activeRootFolder.id,
        ignoreProjectFolder: true,
      });
      setLiveFolderUrl(
        secRes.folderUrl || activeRootFolder.driveUrl || matchedSection?.url || DRIVE_ROOT_FOLDER_URL
      );
      setLiveSubfolders(secRes.folders);
      setLiveFiles(isClientesSection ? [] : secRes.files);
      setDriveWarnings(secRes.warnings || []);
    } catch (err) {
      setLiveSubfolders([]);
      setLiveFiles([]);
      if (err instanceof WorkspaceAuthRequiredError) {
        onWorkspaceAuthExpired?.();
        setDriveWarnings([
          'Tu permiso de Google Drive expiró. Haz clic en "Conectar Google Drive" para continuar.',
        ]);
      } else {
        setDriveWarnings([
          err instanceof Error
            ? err.message
            : 'No se pudo acceder a la carpeta en Google Drive según tus permisos.',
        ]);
      }
    } finally {
      setDriveSectionLoading(false);
    }
  }, [
    isAuthenticated,
    hasWorkspaceToken,
    activeRootFolder,
    isClientesSection,
    activeSectionFolderId,
    activeClienteFolder,
    activeClienteFolderId,
    driveTrail,
    rootFolders,
    onWorkspaceAuthExpired,
  ]);

  useEffect(() => {
    void loadActiveDirectory();
  }, [loadActiveDirectory]);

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

  const nonClientRootKeys = useMemo(() => {
    const keys = new Set<string>();
    configuredRootFolders.forEach((rf) => {
      if (rf.kind !== 'clients' && rf.id !== 'clientes') {
        keys.add(normalizeFolderKey(rf.id));
        keys.add(normalizeFolderKey(rf.name));
      }
    });
    return keys;
  }, [configuredRootFolders]);

  const scopedEntregables = useMemo(() => {
    if (!isInsideTargetFolder || !activeRootFolder) return [];
    let list = baseList;
    const expectedSubParts = driveTrail.map((t) => normalizeFolderKey(t.name));

    if (isClientesSection && activeClienteFolder) {
      const targetCli = normalizeFolderKey(activeClienteFolder);
      list = list.filter((d) => {
        if (normalizeFolderKey(d.cliente) !== targetCli) return false;
        const parts = parseFolderPathParts(d.folderPath);
        if (parts.length > 0 && nonClientRootKeys.has(parts[0])) return false;

        if (parts.length >= 2) {
          const docSubParts = parts.slice(2);
          if (expectedSubParts.length === 0) {
            return docSubParts.length === 0 || (d.driveFileId ? liveFiles.some((lf) => lf.id === d.driveFileId) : false);
          }
          return (
            arraysEqual(docSubParts, expectedSubParts) ||
            (d.driveFileId ? liveFiles.some((lf) => lf.id === d.driveFileId) : false)
          );
        }
        return expectedSubParts.length === 0;
      });
    } else if (!isClientesSection) {
      const rootNameNorm = normalizeFolderKey(activeRootFolder.name);
      const rootIdNorm = normalizeFolderKey(activeRootFolder.id);
      list = list.filter((d) => {
        const parts = parseFolderPathParts(d.folderPath);
        if (parts.length === 0) return false;
        if (parts[0] !== rootNameNorm && parts[0] !== rootIdNorm) return false;
        const docSubParts = parts.slice(1);
        return (
          arraysEqual(docSubParts, expectedSubParts) ||
          (d.driveFileId ? liveFiles.some((lf) => lf.id === d.driveFileId) : false)
        );
      });
    }

    if (estadoFilter) {
      list = list.filter((d) => d.estado.toLowerCase() === estadoFilter.toLowerCase());
    }
    return list;
  }, [
    isInsideTargetFolder,
    activeRootFolder,
    baseList,
    driveTrail,
    isClientesSection,
    activeClienteFolder,
    nonClientRootKeys,
    liveFiles,
    estadoFilter,
  ]);

  const clientFolderNames = useMemo(() => {
    const seen = new Map<string, string>();
    const pushName = (raw: string) => {
      const clean = String(raw || '').trim();
      if (!clean || normalizeFolderKey(clean) === 'general') return;
      const key = normalizeFolderKey(clean);
      if (!seen.has(key)) seen.set(key, clean);
    };
    if (isLiveConnected && isClientesSection && !activeClienteFolder) {
      // Prioritize real folders inside Drive/Clientes first
      liveSubfolders.forEach((f) => pushName(f.name));
    }
    data.clientes.forEach((c) => pushName(c.empresa));
    data.entregables.forEach((d) => {
      const parts = parseFolderPathParts(d.folderPath);
      if (parts.length > 0 && nonClientRootKeys.has(parts[0])) return;
      pushName(d.cliente);
    });

    const all = Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'es'));
    if (filters.cliente) {
      return all.filter((n) => normalizeFolderKey(n) === normalizeFolderKey(filters.cliente));
    }
    if (filters.search) {
      const q = filters.search.trim().toLowerCase();
      return all.filter((n) => n.toLowerCase().includes(q));
    }
    return all;
  }, [
    isLiveConnected,
    isClientesSection,
    activeClienteFolder,
    liveSubfolders,
    data.clientes,
    data.entregables,
    nonClientRootKeys,
    filters.cliente,
    filters.search,
  ]);

  // Folders to display for current level (no filler subtitles)
  const visibleFolders = useMemo<DisplayFolderCard[]>(() => {
    if (!activeRootFolder) {
      const q = filters.search.trim().toLowerCase();
      const filteredRoots = configuredRootFolders.filter(
        (cfg) => !q || cfg.name.toLowerCase().includes(q)
      );

      return filteredRoots.map((cfg) => {
        const matchedDrive = rootFolders.find(
          (rf) =>
            (cfg.driveFolderId && rf.id === cfg.driveFolderId) ||
            normalizeFolderKey(rf.name) === normalizeFolderKey(cfg.name)
        );
        const isCli = cfg.kind === 'clients' || cfg.id === 'clientes';
        let countLabel: string | undefined;
        if (isCli) {
          countLabel = `${clientFolderNames.length} carpeta${clientFolderNames.length === 1 ? '' : 's'}`;
        } else {
          const folderDocsCount = baseList.filter((d) => {
            const parts = parseFolderPathParts(d.folderPath);
            return (
              parts.length > 0 &&
              (parts[0] === normalizeFolderKey(cfg.name) || parts[0] === normalizeFolderKey(cfg.id))
            );
          }).length;
          if (folderDocsCount > 0) {
            countLabel = `${folderDocsCount} archivo${folderDocsCount === 1 ? '' : 's'}`;
          }
        }
        return {
          key: `root-${cfg.id}`,
          id: cfg.driveFolderId || matchedDrive?.id,
          name: cfg.name,
          countLabel,
          driveUrl: cfg.driveUrl || matchedDrive?.url,
          onOpen: () => {
            setActiveRootFolderId(cfg.id);
            setActiveSectionFolderId(cfg.driveFolderId || matchedDrive?.id || null);
            setActiveClienteFolder(null);
            setActiveClienteFolderId(null);
            setDriveTrail([]);
          },
        };
      });
    }

    if (isClientesSection && !activeClienteFolder) {
      return clientFolderNames.map((cliName) => {
        const cliDocs = baseList.filter((d) => {
          if (normalizeFolderKey(d.cliente) !== normalizeFolderKey(cliName)) return false;
          const parts = parseFolderPathParts(d.folderPath);
          return !(parts.length > 0 && nonClientRootKeys.has(parts[0]));
        }).length;
        const matchedDriveFolder = liveSubfolders.find(
          (sf) => normalizeFolderKey(sf.name) === normalizeFolderKey(cliName)
        );
        return {
          key: `cli-${cliName}`,
          id: matchedDriveFolder?.id,
          name: cliName,
          countLabel: cliDocs > 0 ? `${cliDocs} archivo${cliDocs === 1 ? '' : 's'}` : undefined,
          driveUrl: matchedDriveFolder?.url,
          onOpen: () => {
            setActiveClienteFolder(cliName);
            setActiveClienteFolderId(matchedDriveFolder?.id || null);
            setDriveTrail([]);
          },
        };
      });
    }

    // Subfolders inside Clientes/<Cliente>, Legal, Biblioteca, or custom root folder
    if (liveSubfolders.length > 0) {
      return liveSubfolders.map((sf) => ({
        key: `sub-${sf.id}`,
        id: sf.id,
        name: sf.name,
        countLabel: sf.itemCount !== undefined ? `${sf.itemCount} archivos` : undefined,
        driveUrl: sf.url,
        onOpen: () => {
          setDriveTrail((prev) => [...prev, { id: sf.id, name: sf.name, url: sf.url }]);
        },
      }));
    }

    // Synthesize subfolder navigation from synced DB folderPath when Drive live listing isn't available
    if (activeRootFolder && driveTrail.length === 0) {
      const subMap = new Map<string, { name: string; count: number }>();
      baseList.forEach((d) => {
        const parts = parseFolderPathParts(d.folderPath);
        if (isClientesSection && activeClienteFolder) {
          if (normalizeFolderKey(d.cliente) !== normalizeFolderKey(activeClienteFolder)) return;
          if (parts.length > 2 && !nonClientRootKeys.has(parts[0])) {
            const rawParts = String(d.folderPath || '')
              .split('/')
              .map((s) => s.trim())
              .filter(Boolean);
            const subRaw = rawParts[2];
            const subKey = parts[2];
            if (subRaw && subKey) {
              const prev = subMap.get(subKey);
              subMap.set(subKey, { name: prev?.name || subRaw, count: (prev?.count || 0) + 1 });
            }
          }
        } else if (!isClientesSection && parts.length > 1) {
          if (
            parts[0] === normalizeFolderKey(activeRootFolder.name) ||
            parts[0] === normalizeFolderKey(activeRootFolder.id)
          ) {
            const rawParts = String(d.folderPath || '')
              .split('/')
              .map((s) => s.trim())
              .filter(Boolean);
            const subRaw = rawParts[1];
            const subKey = parts[1];
            if (subRaw && subKey) {
              const prev = subMap.get(subKey);
              subMap.set(subKey, { name: prev?.name || subRaw, count: (prev?.count || 0) + 1 });
            }
          }
        }
      });
      return Array.from(subMap.entries()).map(([k, v]) => ({
        key: `virtual-sub-${k}`,
        id: `virtual:${k}`,
        name: v.name,
        countLabel: `${v.count} archivo${v.count === 1 ? '' : 's'}`,
        onOpen: () => {
          setDriveTrail((prev) => [...prev, { id: `virtual:${k}`, name: v.name }]);
        },
      }));
    }

    return [];
  }, [
    activeRootFolder,
    configuredRootFolders,
    rootFolders,
    filters.search,
    clientFolderNames,
    isClientesSection,
    activeClienteFolder,
    baseList,
    nonClientRootKeys,
    liveSubfolders,
    driveTrail.length,
  ]);

  const openCreateModal = (prefill?: {
    titulo?: string;
    driveUrl?: string;
    mimeType?: string;
    cliente?: string;
    categoria?: string;
  }) => {
    setFormError('');
    const defaultEstado =
      createEstadoOptions.find((st) => st.toLowerCase() === 'borrador') ||
      createEstadoOptions[0] ||
      'Borrador';
    const targetCliente =
      prefill?.cliente !== undefined
        ? prefill.cliente
        : activeRootFolder && !isClientesSection
        ? ''
        : activeClienteFolder || filters.cliente || '';
    const matchedProy = filters.proyecto
      ? data.proyectos.find(
          (p) =>
            p.id.toLowerCase() === filters.proyecto.toLowerCase() ||
            p.iniciativa.toLowerCase() === filters.proyecto.toLowerCase()
        )
      : null;
    setCreateForm({
      cliente: targetCliente || (!activeRootFolder || isClientesSection ? matchedProy?.cliente || '' : ''),
      proyecto: targetCliente || !activeRootFolder || isClientesSection ? (matchedProy ? matchedProy.id : filters.proyecto || '') : '',
      categoria: prefill?.categoria || createCategoriaOptions[0] || 'Entregable Final',
      titulo: prefill?.titulo || '',
      version: 'v1.0',
      estadoDoc: defaultEstado,
      driveUrl: prefill?.driveUrl || '',
      notas: '',
      fileName: prefill?.titulo || '',
      fileMimeType: prefill?.mimeType || '',
      fileBase64: '',
      localPreviewUrl: '',
    });
    setSendToRoadmap(false);
    setHitoFecha(new Date().toISOString().slice(0, 10));
    setHitoLane('propuesta');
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

  // Unified list of files to display ONLY when inside a target folder (never at root or Clientes root)
  const visibleFiles = useMemo<UnifiedFileRow[]>(() => {
    if (!isInsideTargetFolder || !activeRootFolder) {
      return [];
    }

    const rows: UnifiedFileRow[] = scopedEntregables.map((d) => ({
      key: d.id,
      entregable: d,
      idLabel: d.id,
      titulo: d.titulo,
      categoria: d.categoria,
      fecha: d.fecha,
      version: d.version,
      estado: d.estado,
      notas: d.notas,
      cliente: d.cliente,
      proyecto: d.proyecto,
      driveUrl: d.driveUrl,
      previewUrl: d.previewUrl,
      localPreviewUrl: d.localPreviewUrl,
      mimeType: d.mimeType,
      canEdit: true,
    }));

    if (liveFiles.length > 0) {
      const knownIds = new Set(scopedEntregables.map((d) => d.driveFileId).filter(Boolean));
      const knownNames = new Set(scopedEntregables.map((d) => d.titulo.trim().toLowerCase()));
      const q = filters.search.trim().toLowerCase();
      liveFiles.forEach((f) => {
        if (knownIds.has(f.id) || knownNames.has(f.name.trim().toLowerCase())) return;
        if (q && !f.name.toLowerCase().includes(q)) return;
        const folderLabel = !isClientesSection
          ? driveTrail.length
            ? `${activeRootFolder.name} / ${driveTrail.map((t) => t.name).join(' / ')}`
            : activeRootFolder.name
          : driveTrail.length
          ? `${activeRootFolder.name} / ${activeClienteFolder} / ${driveTrail.map((t) => t.name).join(' / ')}`
          : `${activeRootFolder.name} / ${activeClienteFolder}`;
        rows.push({
          key: `drv-${f.id}`,
          isDriveOnly: true,
          driveFile: f,
          idLabel: 'DRIVE',
          titulo: f.name,
          categoria: isClientesSection ? 'Drive' : activeRootFolder.name,
          fecha: f.updatedAt,
          version: 'v1.0',
          estado: f.accessRole || (!isClientesSection ? 'Google Drive' : 'En Drive'),
          notas: folderLabel,
          cliente: isClientesSection ? activeClienteFolder || '' : '',
          proyecto: '',
          driveUrl: sanitizeHttpsUrl(f.url) || DRIVE_ROOT_FOLDER_URL,
          previewUrl: f.previewUrl || toDrivePreviewUrl(f.url),
          mimeType: f.mimeType,
          canEdit: f.canEdit !== false,
        });
      });
    }

    return rows;
  }, [
    isInsideTargetFolder,
    activeRootFolder,
    scopedEntregables,
    liveFiles,
    filters.search,
    isClientesSection,
    activeClienteFolder,
    driveTrail,
  ]);

  const handleRowOpenViewer = (row: UnifiedFileRow) => {
    if (row.entregable) {
      setViewerDoc(row.entregable);
      return;
    }
    if (row.driveFile) {
      setViewerDoc({
        id: row.idLabel,
        cliente: row.cliente || row.categoria,
        proyecto: row.proyecto,
        categoria: row.categoria,
        titulo: row.titulo,
        version: row.version,
        estado: row.estado,
        fecha: row.fecha,
        driveUrl: row.driveUrl,
        previewUrl: row.previewUrl,
        responsable: 'Google Drive',
        notas: row.notas,
        mimeType: row.mimeType,
      });
    }
  };

  const handleRowEdit = (row: UnifiedFileRow) => {
    if (row.entregable) {
      openEditModal(row.entregable);
      return;
    }
    if (row.driveFile) {
      openCreateModal({
        titulo: row.driveFile.name,
        driveUrl: row.driveUrl,
        mimeType: row.driveFile.mimeType,
        cliente: row.cliente || '',
        categoria: createCategoriaOptions[0],
      });
    }
  };

  const handleRowSendToRoadmap = (row: UnifiedFileRow) => {
    const docPayload: Partial<Entregable> = row.entregable || {
      id: row.idLabel,
      cliente: row.cliente || filters.cliente || data.clientes[0]?.empresa || '',
      proyecto: row.proyecto || filters.proyecto || '',
      categoria: row.categoria,
      titulo: row.titulo,
      version: row.version,
      estado: row.estado,
      fecha: row.fecha,
      driveUrl: row.driveUrl,
      notas: row.notas,
    };
    onSendToRoadmap(buildHitoPresetFromEntregable(docPayload, data.sheetOptions));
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

  const loadDriveFolder = async (folderId = DRIVE_ROOT_FOLDER_ID, query = '') => {
    setDriveLoading(true);
    setFormError('');
    try {
      if (isAuthenticated && hasWorkspaceToken) {
        const res = await listWorkspaceDrive({
          folderId: folderId || DRIVE_ROOT_FOLDER_ID,
          query,
          ignoreProjectFolder: true,
        });
        setDriveFolderName(res.folderName || 'Repositorio Outside Co.');
        setDriveFolders(res.folders);
        setDriveFiles(folderId === DRIVE_ROOT_FOLDER_ID && !query ? [] : res.files);
      } else if (isAuthenticated && !hasWorkspaceToken) {
        setDriveFolderName('Google Drive (Permisos pendientes)');
        setDriveFolders([]);
        setDriveFiles([]);
        setFormError('Conecta Google Drive para explorar tus carpetas reales.');
      } else {
        setDriveFolderName('Repositorio Outside Co. (Demo)');
        setDriveFolders(
          configuredRootFolders.map((rf) => ({
            id: rf.driveFolderId || `demo-${rf.id}`,
            name: rf.name,
            url: rf.driveUrl,
          }))
        );
        setDriveFiles([]);
      }
    } catch (err) {
      if (err instanceof WorkspaceAuthRequiredError) {
        onWorkspaceAuthExpired?.();
        setFormError('Tu permiso de Google Drive expiró. Vuelve a conectar Google Workspace.');
      } else {
        setFormError(err instanceof Error ? err.message : 'Error listando Google Drive');
      }
    } finally {
      setDriveLoading(false);
    }
  };

  const openDriveExplorer = () => {
    setDriveStack([]);
    setDriveQuery('');
    setDriveModalOpen(true);
    void loadDriveFolder(DRIVE_ROOT_FOLDER_ID, '');
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createForm.driveUrl && !sanitizeHttpsUrl(createForm.driveUrl)) {
      setFormError('El enlace de Google Drive debe comenzar con https://');
      return;
    }
    const cleanCli = createForm.cliente.trim();
    if ((isClientesSection || !activeRootFolder) && !cleanCli) {
      setFormError('Selecciona un cliente para este entregable.');
      return;
    }

    const clientesCfg = configuredRootFolders.find((rf) => rf.kind === 'clients' || rf.id === 'clientes');
    let computedFolderPath = '';
    let computedRootKey = activeRootFolder?.id;
    let computedTargetFolderId: string | undefined;

    if (activeRootFolder && !isClientesSection) {
      computedFolderPath = [activeRootFolder.name, ...driveTrail.map((t) => t.name)]
        .filter(Boolean)
        .join(' / ');
      computedRootKey = activeRootFolder.id;
      const trailId = driveTrail[driveTrail.length - 1]?.id;
      computedTargetFolderId =
        (trailId && !trailId.startsWith('virtual:') ? trailId : undefined) ||
        activeSectionFolderId ||
        activeRootFolder.driveFolderId ||
        undefined;
    } else if (cleanCli) {
      const sameCliAsCurrent =
        isClientesSection &&
        activeClienteFolder &&
        normalizeFolderKey(activeClienteFolder) === normalizeFolderKey(cleanCli);
      const rootLabel = (isClientesSection ? activeRootFolder?.name : clientesCfg?.name) || 'Clientes';
      computedRootKey = (isClientesSection ? activeRootFolder?.id : clientesCfg?.id) || 'clientes';
      computedFolderPath = [
        rootLabel,
        cleanCli,
        ...(sameCliAsCurrent ? driveTrail.map((t) => t.name) : []),
      ]
        .filter(Boolean)
        .join(' / ');
      if (sameCliAsCurrent) {
        const trailId = driveTrail[driveTrail.length - 1]?.id;
        computedTargetFolderId =
          (trailId && !trailId.startsWith('virtual:') ? trailId : undefined) ||
          activeClienteFolderId ||
          undefined;
      }
    }

    setSaving(true);
    try {
      const savedDoc = await onCreateEntregable({
        cliente: cleanCli,
        proyecto: createForm.proyecto.trim(),
        categoria: createForm.categoria,
        titulo: createForm.titulo.trim(),
        version: createForm.version.trim(),
        estadoDoc: createForm.estadoDoc,
        driveUrl: createForm.driveUrl ? sanitizeHttpsUrl(createForm.driveUrl) : '',
        notas: createForm.notas.trim(),
        folderPath: computedFolderPath || undefined,
        rootFolderKey: computedRootKey,
        targetFolderId: computedTargetFolderId,
        fileBase64: createForm.fileBase64 || undefined,
        fileName: createForm.fileName || undefined,
        fileMimeType: createForm.fileMimeType || undefined,
        localPreviewUrl: createForm.localPreviewUrl || undefined,
      });
      if (sendToRoadmap) {
        const preset = buildHitoPresetFromEntregable(savedDoc, data.sheetOptions);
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
          mapsUrl: preset.mapsUrl || '',
          syncCalendar: 'Programado',
          lane: hitoLane || preset.lane,
          channel: preset.channel,
        });
      }
      setCreateOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el entregable.');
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
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo actualizar el entregable.');
    } finally {
      setSaving(false);
    }
  };

  const handleNavigateBack = () => {
    if (driveTrail.length > 0) {
      setDriveTrail((prev) => prev.slice(0, -1));
      return;
    }
    if (activeClienteFolder) {
      setActiveClienteFolder(null);
      setActiveClienteFolderId(null);
      return;
    }
    setActiveRootFolderId(null);
    setActiveSectionFolderId(null);
  };

  const isDriveOnlyViewer = viewerDoc?.id === 'DRIVE';

  return (
    <div className="space-y-4 sm:space-y-5 pb-8 print:pb-0">
      {subModule === 'generador' ? (
        <DeliverableGeneratorWorkspace
          data={data}
          filters={filters}
          isAuthenticated={isAuthenticated}
          hasWorkspaceToken={hasWorkspaceToken}
          isAdmin={isAdmin}
          allowedFolders={allowedFolders}
          currentUserNombre={currentUserNombre}
          onReconnectWorkspace={onReconnectWorkspace}
          onWorkspaceAuthExpired={onWorkspaceAuthExpired}
          onCreateEntregable={onCreateEntregable}
          onCreateHito={onCreateHito}
          onUpdateHito={onUpdateHito}
          onUpdateProyecto={onUpdateProyecto}
          onNotify={onNotify}
          onSavedToDocuments={() => setSubModule('documentos')}
        />
      ) : (
        <>
      {/* Toolbar */}
      <ModuleHeaderCard
        accent="amber"
        title={
          !activeRootFolder
            ? `Entregables & Repositorio Drive (${visibleFolders.length})`
            : isClientesSection && !activeClienteFolder
            ? `${activeRootFolder.name} · Clientes (${visibleFolders.length})`
            : `${activeClienteFolder || activeSection} · Entregables (${visibleFiles.length})`
        }
        subtitle={
          !activeRootFolder
            ? 'Selecciona una carpeta raíz para explorar y sincronizar documentos en Google Drive'
            : isClientesSection && !activeClienteFolder
            ? `Selecciona un cliente dentro de ${activeRootFolder.name} para explorar sus documentos`
            : 'Explorador documental sincronizado con Google Drive y visor integrado'
        }
        actions={
          <>
            <div
              className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]"
              role="group"
              aria-label="Modo de visualización"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === 'grid'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
                title="Vista en cuadrícula"
              >
                <Grid className="w-3.5 h-3.5" />
                <span>Cuadrícula</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === 'list'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
                title="Vista en lista"
              >
                <ListUl className="w-3.5 h-3.5" />
                <span>Lista</span>
              </button>
            </div>

            <button
              type="button"
              disabled={isSyncing}
              onClick={() =>
                void onSyncDriveEntregables(
                  isClientesSection && activeClienteFolder ? activeClienteFolder : undefined
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60 transition whitespace-nowrap"
              title="Rescatar y sincronizar archivos desde Drive/Clientes"
            >
              <ArrowClockwise
                className={`w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA] ${isSyncing ? 'animate-spin' : ''}`}
              />
              <span>
                {isSyncing
                  ? 'Sincronizando...'
                  : activeClienteFolder
                  ? `Sincronizar ${activeClienteFolder}`
                  : 'Sincronizar Drive'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Vincular Entregable</span>
            </button>
          </>
        }
        subToolbar={
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <nav className="flex items-center gap-1 flex-wrap" aria-label="Ruta de Google Drive">
                {(activeSection || activeClienteFolder || driveTrail.length > 0) && (
                  <button
                    type="button"
                    onClick={handleNavigateBack}
                    className="inline-flex items-center gap-1 px-2 py-1 mr-1 rounded-lg bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] text-[11px] font-semibold cursor-pointer"
                    title="Subir un nivel"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Volver</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setActiveRootFolderId(null);
                    setActiveSectionFolderId(null);
                    setActiveClienteFolder(null);
                    setActiveClienteFolderId(null);
                    setDriveTrail([]);
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                    !activeSection
                      ? 'bg-indigo-600/12 text-indigo-700 dark:text-[#BFB2EA]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-well)]'
                  }`}
                >
                  Drive Outside Co.
                </button>

                {activeSection && (
                  <>
                    <ChevronRight className="w-3 h-3 text-[var(--ink-muted)] shrink-0" />
                    <button
                      type="button"
                      onClick={() => {
                        setActiveClienteFolder(null);
                        setActiveClienteFolderId(null);
                        setDriveTrail([]);
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                        activeSection && !activeClienteFolder && driveTrail.length === 0
                          ? 'bg-indigo-600/12 text-indigo-700 dark:text-[#BFB2EA]'
                          : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-well)]'
                      }`}
                    >
                      {activeSection}
                    </button>
                  </>
                )}

                {activeClienteFolder && (
                  <>
                    <ChevronRight className="w-3 h-3 text-[var(--ink-muted)] shrink-0" />
                    <button
                      type="button"
                      onClick={() => setDriveTrail([])}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                        driveTrail.length === 0
                          ? 'bg-indigo-600/12 text-indigo-700 dark:text-[#BFB2EA]'
                          : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-well)]'
                      }`}
                    >
                      {activeClienteFolder}
                    </button>
                  </>
                )}

                {driveTrail.map((item, idx) => {
                  const isLast = idx === driveTrail.length - 1;
                  return (
                    <React.Fragment key={item.id}>
                      <ChevronRight className="w-3 h-3 text-[var(--ink-muted)] shrink-0" />
                      <button
                        type="button"
                        onClick={() => setDriveTrail((prev) => prev.slice(0, idx + 1))}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                          isLast
                            ? 'bg-indigo-600/12 text-indigo-700 dark:text-[#BFB2EA]'
                            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-well)]'
                        }`}
                      >
                        {item.name}
                      </button>
                    </React.Fragment>
                  );
                })}
              </nav>

              <div className="flex items-center gap-3 flex-wrap">
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]"
                  title="La visibilidad y acceso de carpetas y documentos respetan los permisos configurados en Google Drive"
                >
                  <ShieldLock className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
                  <span>Permisos según Google Drive</span>
                </span>

                <a
                  href={liveFolderUrl || DRIVE_ROOT_FOLDER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-[#BFB2EA] hover:underline whitespace-nowrap"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Abrir carpeta en Drive</span>
                </a>
              </div>
            </div>

            {isInsideTargetFolder && (
              <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-[var(--border-subtle)]/70">
                {filterEstadoTabs.map((st) => {
                  const active = estadoFilter === st;
                  return (
                    <button
                      key={st || 'all'}
                      type="button"
                      onClick={() => setEstadoFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition border cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                          : 'bg-[var(--bg-well)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {st || 'Todos los estados'}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        }
      />

      {/* Drive permission / folder warnings */}
      {driveWarnings.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2.5 text-xs text-amber-800 dark:text-amber-200">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <ShieldLock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="space-y-0.5">
              {driveWarnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </div>
          </div>
          {isAuthenticated && !hasWorkspaceToken && (
            <button
              type="button"
              onClick={() => void onReconnectWorkspace()}
              className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 font-bold text-amber-900 dark:text-amber-100 cursor-pointer shrink-0"
            >
              Conectar Google Drive
            </button>
          )}
        </div>
      )}

      {/* Folders Section */}
      {(visibleFolders.length > 0 || driveSectionLoading || !isInsideTargetFolder) && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              {!activeSection
                ? `Carpetas (${visibleFolders.length})`
                : isClientesSection && !activeClienteFolder
                ? `Clientes (${visibleFolders.length})`
                : `Subcarpetas (${visibleFolders.length})`}
            </h2>
            {driveSectionLoading && (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-[#BFB2EA]" />
                <span>Consultando Google Drive...</span>
              </span>
            )}
          </div>

          {visibleFolders.length === 0 && !driveSectionLoading ? (
            <div className="py-10 px-4 text-center text-xs text-[var(--ink-muted)] rounded-2xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)] space-y-1">
              <p className="font-semibold text-[var(--ink-secondary)]">
                {!activeRootFolder
                  ? 'Tu perfil no tiene carpetas asignadas o no coinciden con la búsqueda.'
                  : 'No tienes carpetas de clientes visibles para tu perfil o los filtros actuales.'}
              </p>
              <p>
                {!activeRootFolder
                  ? 'Un administrador puede habilitar carpetas desde Variables & Catálogo → Carpetas & Drive.'
                  : 'Ingresa a un proyecto asignado o ajusta tus filtros para explorar carpetas.'}
              </p>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
              {visibleFolders.map((folder) => (
                <button
                  key={folder.key}
                  type="button"
                  onClick={folder.onOpen}
                  className="group p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:-translate-y-0.5 hover:shadow-md transition-all flex flex-col items-center text-center gap-2.5 cursor-pointer"
                >
                  <ThemedFolderGraphic size="lg" />
                  <div className="w-full min-w-0 space-y-0.5">
                    <div className="text-xs font-bold text-[var(--ink-primary)] truncate group-hover:text-indigo-600 dark:group-hover:text-[#BFB2EA] transition-colors">
                      {folder.name}
                    </div>
                    {folder.countLabel && (
                      <div className="text-[11px] text-[var(--ink-muted)] truncate">{folder.countLabel}</div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden divide-y divide-[var(--border-subtle)]">
              {visibleFolders.map((folder) => (
                <button
                  key={folder.key}
                  type="button"
                  onClick={folder.onOpen}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg-well)] transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ThemedFolderGraphic size="sm" />
                    <div className="text-xs font-bold text-[var(--ink-primary)] truncate">{folder.name}</div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {folder.countLabel && (
                      <span className="text-[11px] text-[var(--ink-muted)] hidden sm:inline">
                        {folder.countLabel}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Files Section: STRICT Drive hierarchy — only render inside a target folder */}
      {isInsideTargetFolder && (
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            {activeSection && !isClientesSection
              ? driveTrail.length > 0
                ? `Archivos en ${activeSection} / ${driveTrail.map((t) => t.name).join(' / ')} (${visibleFiles.length})`
                : `Archivos en ${activeSection} (${visibleFiles.length})`
              : driveTrail.length > 0
              ? `Documentos en ${activeClienteFolder} / ${driveTrail.map((t) => t.name).join(' / ')} (${visibleFiles.length})`
              : `Documentos de ${activeClienteFolder} (${visibleFiles.length})`}
          </h2>
        </div>

        {visibleFiles.length === 0 ? (
          <div className="py-12 text-center text-xs text-[var(--ink-muted)] rounded-2xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)]">
            {driveSectionLoading
              ? 'Cargando archivos desde Google Drive...'
              : 'No hay archivos para esta carpeta o los filtros actuales.'}
          </div>
        ) : viewMode === 'grid' ? (
          /* CUADRÍCULA (GRID VIEW) */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleFiles.map((row) => (
              <SemanticCard
                key={row.key}
                accent={getStatusAccentTone(row.estado)}
                hoverable
                onClick={() => handleRowOpenViewer(row)}
                className="p-4 sm:p-5 flex flex-col justify-between gap-3.5 text-xs cursor-pointer"
              >
                <div className="space-y-3">
                  {/* Top meta + status */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-indigo-600 dark:text-[#BFB2EA]">
                      {row.idLabel} · {row.version}
                    </span>
                    <StatusDotBadge label={row.estado} />
                  </div>

                  {/* File-type icon + Nombre */}
                  <div className="flex items-start gap-3">
                    <FileTypeBadgeIcon
                      name={row.titulo}
                      driveUrl={row.driveUrl}
                      mimeType={row.mimeType}
                      size="md"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-sm font-bold text-[var(--ink-primary)] leading-snug break-words">
                        {row.titulo}
                      </h3>
                      {(row.cliente || row.proyecto) && (
                        <div className="text-[11px] text-[var(--ink-secondary)] truncate">
                          {row.cliente}
                          {row.proyecto ? ` · ${row.proyecto}` : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Detail block: Categoría, Fecha, Versión, Estado, Notas */}
                  <div className="p-2.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-1.5 text-[11px]">
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                      <div>
                        <span className="text-[var(--ink-muted)]">Categoría: </span>
                        <span className="font-semibold text-[var(--ink-primary)]">{row.categoria}</span>
                      </div>
                      <div>
                        <span className="text-[var(--ink-muted)]">Fecha: </span>
                        <span className="font-mono font-medium text-[var(--ink-primary)]">
                          {formatDateDisplay(row.fecha)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--ink-muted)]">Versión: </span>
                        <span className="font-mono font-semibold text-[var(--ink-primary)]">{row.version}</span>
                      </div>
                      <div>
                        <span className="text-[var(--ink-muted)]">Estado: </span>
                        <span className="font-medium text-[var(--ink-primary)]">{row.estado}</span>
                      </div>
                    </div>
                    <div className="pt-1 border-t border-[var(--border-subtle)]">
                      <span className="text-[var(--ink-muted)]">Notas: </span>
                      <span className="text-[var(--ink-secondary)] line-clamp-2">
                        {row.notas || 'Sin notas registradas.'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action icons: Editar, Abrir en Drive, Abrir Visor */}
                <div
                  className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="text-[10px] font-mono text-[var(--ink-muted)]">
                    {inferFileTypeInfo(row.titulo, row.driveUrl, row.mimeType).label}
                  </span>
                  <div className="flex items-center gap-1">
                    <IconActionBtn
                      icon={CalendarPlus}
                      tone="indigo"
                      title="Enviar a Cronograma / Roadmap"
                      onClick={() => handleRowSendToRoadmap(row)}
                    />
                    {row.canEdit && (
                      <IconActionBtn
                        icon={Pencil}
                        title={row.isDriveOnly ? 'Catalogar / Editar entregable' : 'Editar entregable'}
                        onClick={() => handleRowEdit(row)}
                      />
                    )}
                    {row.driveUrl && (
                      <IconActionBtn
                        icon={ExternalLink}
                        tone="sky"
                        title="Abrir en Google Drive"
                        href={row.driveUrl}
                      />
                    )}
                    <IconActionBtn
                      icon={Eye}
                      tone="sky"
                      title="Abrir Visor"
                      onClick={() => handleRowOpenViewer(row)}
                    />
                  </div>
                </div>
              </SemanticCard>
            ))}
          </div>
        ) : (
          /* LISTA (LIST VIEW) */
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden shadow-sm">
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-xs min-w-[880px]">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-well)] text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    <th className="py-3 px-4">Archivo</th>
                    <th className="py-3 px-3">Categoría</th>
                    <th className="py-3 px-3 whitespace-nowrap">Fecha</th>
                    <th className="py-3 px-3 whitespace-nowrap">Versión</th>
                    <th className="py-3 px-3">Estado</th>
                    <th className="py-3 px-3">Notas</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {visibleFiles.map((row) => (
                    <tr
                      key={row.key}
                      onClick={() => handleRowOpenViewer(row)}
                      className="hover:bg-[var(--bg-well)]/70 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 max-w-[280px]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileTypeBadgeIcon
                            name={row.titulo}
                            driveUrl={row.driveUrl}
                            mimeType={row.mimeType}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-[var(--ink-primary)] truncate" title={row.titulo}>
                              {row.titulo}
                            </div>
                            <div className="text-[11px] text-[var(--ink-muted)] truncate">
                              <span className="font-mono text-indigo-600 dark:text-[#BFB2EA]">{row.idLabel}</span>
                              {row.cliente ? ` · ${row.cliente}` : ''}
                              {row.proyecto ? ` · ${row.proyecto}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[var(--ink-secondary)] font-medium whitespace-nowrap">
                        {row.categoria}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[var(--ink-secondary)] whitespace-nowrap">
                        {formatDateDisplay(row.fecha)}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] font-semibold text-[var(--ink-primary)] whitespace-nowrap">
                        {row.version}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusDotBadge label={row.estado} />
                      </td>
                      <td className="py-3 px-3 max-w-[240px]">
                        <p className="text-[11px] text-[var(--ink-muted)] line-clamp-2">
                          {row.notas || '—'}
                        </p>
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <IconActionBtn
                            icon={CalendarPlus}
                            tone="indigo"
                            title="Enviar a Cronograma / Roadmap"
                            onClick={() => handleRowSendToRoadmap(row)}
                          />
                          {row.canEdit && (
                            <IconActionBtn
                              icon={Pencil}
                              title={row.isDriveOnly ? 'Catalogar / Editar entregable' : 'Editar entregable'}
                              onClick={() => handleRowEdit(row)}
                            />
                          )}
                          {row.driveUrl && (
                            <IconActionBtn
                              icon={ExternalLink}
                              tone="sky"
                              title="Abrir en Google Drive"
                              href={row.driveUrl}
                            />
                          )}
                          <IconActionBtn
                            icon={Eye}
                            tone="sky"
                            title="Abrir Visor"
                            onClick={() => handleRowOpenViewer(row)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
      )}
        </>
      )}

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
                <FolderOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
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
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                {activeRootFolder && !isClientesSection
                  ? `Cliente (opcional · se guardará en ${activeRootFolder.name})`
                  : 'Cliente'}
              </label>
              <select
                required={Boolean(!activeRootFolder || isClientesSection)}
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
                {activeRootFolder && !isClientesSection ? (
                  <option value="">— Carpeta general ({activeRootFolder.name}) —</option>
                ) : (
                  <option value="" disabled>
                    Selecciona un cliente...
                  </option>
                )}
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

          <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-2.5">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sendToRoadmap}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setSendToRoadmap(checked);
                  if (checked) {
                    const preset = buildHitoPresetFromEntregable(
                      {
                        titulo: createForm.titulo,
                        categoria: createForm.categoria,
                        estado: createForm.estadoDoc,
                      },
                      data.sheetOptions
                    );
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
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Fecha Hito</label>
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
        headerActions={
          editDoc ? (
            <ModalAuditMenuButton entityType="entregable" entityId={editDoc.id} />
          ) : undefined
        }
      >
        <form onSubmit={handleEditSubmit} className="space-y-3 text-xs">
          {formError && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                {editDoc?.folderPath && !editForm.cliente ? 'Cliente (opcional · carpeta general)' : 'Cliente'}
              </label>
              <select
                required={!editDoc?.folderPath || Boolean(editForm.cliente)}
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
                {editDoc?.folderPath && !editForm.cliente ? (
                  <option value="">— Carpeta general ({editDoc.folderPath}) —</option>
                ) : (
                  <option value="" disabled>
                    Selecciona un cliente...
                  </option>
                )}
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

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-2 flex-wrap">
              {editDoc && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToRoadmap(
                        buildHitoPresetFromEntregable({ ...editDoc, ...editForm }, data.sheetOptions)
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-well)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-indigo-600 dark:text-[#BFB2EA] font-semibold cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Enviar a Cronograma</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(editDoc)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                </>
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
          viewerDoc && !isDriveOnlyViewer ? (
            <>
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
              <ModalAuditMenuButton entityType="entregable" entityId={viewerDoc.id} />
            </>
          ) : undefined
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
              <div className="p-8 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-center space-y-2.5">
                <div className="flex justify-center">
                  <FileTypeBadgeIcon
                    name={viewerDoc.titulo}
                    driveUrl={viewerDoc.driveUrl}
                    mimeType={viewerDoc.mimeType}
                    size="md"
                  />
                </div>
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
                  onClick={() =>
                    onSendToRoadmap(
                      buildHitoPresetFromEntregable(
                        {
                          ...viewerDoc,
                          cliente:
                            viewerDoc.cliente && viewerDoc.cliente !== viewerDoc.categoria
                              ? viewerDoc.cliente
                              : filters.cliente || data.clientes[0]?.empresa || '',
                          proyecto: viewerDoc.proyecto || filters.proyecto || '',
                        },
                        data.sheetOptions
                      )
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-well)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-indigo-600 dark:text-[#BFB2EA] font-semibold cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Enviar a Cronograma</span>
                </button>
                {!isDriveOnlyViewer && (
                  <>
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
                  </>
                )}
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
        subtitle="Carpeta raíz Outside Co. (Permisos según Google Drive)"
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
                  void loadDriveFolder(prevFolder?.id || DRIVE_ROOT_FOLDER_ID, '');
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
                    const currFolder = driveStack[driveStack.length - 1]?.id || DRIVE_ROOT_FOLDER_ID;
                    void loadDriveFolder(currFolder, driveQuery);
                  }
                }}
                placeholder="Buscar archivo en Drive..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]"
              />
            </div>
            <button
              type="button"
              disabled={driveLoading}
              onClick={() => {
                const currFolder = driveStack[driveStack.length - 1]?.id || DRIVE_ROOT_FOLDER_ID;
                void loadDriveFolder(currFolder, driveQuery);
              }}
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
                      void loadDriveFolder(f.id, '');
                    }}
                    className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-left cursor-pointer"
                  >
                    <ThemedFolderGraphic size="sm" />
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
                        fileMimeType: file.mimeType,
                        titulo: prev.titulo.trim() ? prev.titulo : file.name,
                      }));
                      setDriveModalOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FileTypeBadgeIcon name={file.name} driveUrl={file.url} mimeType={file.mimeType} size="sm" />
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
        onClose={() => {
          setDeleteTarget(null);
          setTrashDriveOnDelete(false);
        }}
        itemLabel={deleteTarget ? `${deleteTarget.id} · ${deleteTarget.titulo}` : ''}
        extraCheckbox={
          deleteTarget?.driveFileId
            ? {
                label: 'También mover archivo a la papelera de Google Drive',
                checked: trashDriveOnDelete,
                onChange: setTrashDriveOnDelete,
              }
            : undefined
        }
        onConfirm={async () => {
          if (!deleteTarget) return;
          await onDeleteEntregable(deleteTarget.id, Boolean(deleteTarget.driveFileId && trashDriveOnDelete));
          if (viewerDoc?.id === deleteTarget.id) setViewerDoc(null);
          if (editDoc?.id === deleteTarget.id) setEditDoc(null);
        }}
      />
    </div>
  );
};
