import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import {
  ArrowClockwise,
  ArrowLeft,
  ArrowRepeat,
  Check,
  CheckSquare,
  Clipboard,
  Cloud,
  CloudArrowUp,
  FileEarmarkPdf,
  FileEarmarkSlides,
  FileEarmarkSpreadsheet,
  FileEarmarkText,
  Folder2Open,
  FolderSymlink,
  Plus,
  Square,
  XLg,
} from 'react-bootstrap-icons';
import { buildAiPrompt } from '../../data/deliverables/catalog';
import { CLIENT_CONTEXT_PRESETS, createBlankClientContext } from '../../data/deliverables/presets';
import { listWorkspaceDrive, WorkspaceAuthRequiredError } from '../../services/cloudApi';
import type { DriveItemFile, DriveItemFolder } from '../../types';
import type { ClientContext, DeliverableSpec, OutsideStage } from '../../types/outsideDeliverable';
import { isMasterProjectJson } from '../../utils/masterJson';
import type { SequentialStageItem } from '../../utils/sequentialContext';
import { SemanticCard } from '../ui/CardPrimitives';

export interface SelectedDriveContextFile {
  id: string;
  name: string;
  mimeType: string;
}

interface ContextBuilderViewProps {
  spec: DeliverableSpec;
  stage: OutsideStage;
  clientContext: ClientContext;
  projectDriveUrl?: string;
  hasWorkspaceToken: boolean;
  onReconnectWorkspace: () => Promise<void>;
  onWorkspaceAuthExpired?: () => void;
  priorStages: SequentialStageItem[];
  selectedPriorIds: string[];
  onTogglePriorId: (id: string) => void;
  includeCrmHistory: boolean;
  onToggleIncludeCrmHistory: () => void;
  crmHistoryStats: {
    hasProject: boolean;
    hitosCount: number;
    commsCount: number;
    docsCount: number;
  };
  selectedDriveFiles: SelectedDriveContextFile[];
  onToggleDriveFile: (file: SelectedDriveContextFile) => void;
  onClearDriveFiles: () => void;
  onChangeContext: (next: ClientContext) => void;
  onSyncContextToDocument: () => void;
  onImportMasterJson: (masterObj: Record<string, unknown>) => void;
  onOpenCloudDriveManager?: (tab: 'cloud' | 'drive') => void;
  onNotify: (message: string) => void;
}

const MAX_DRIVE_CONTEXT_FILES = 5;

function getDriveFileKindInfo(file: DriveItemFile): {
  label: string;
  supported: boolean;
  kind: 'doc' | 'slides' | 'sheet' | 'pdf' | 'text' | 'other';
} {
  const mime = (file.mimeType || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  if (mime === 'application/vnd.google-apps.document') {
    return { label: 'Google Doc', supported: true, kind: 'doc' };
  }
  if (mime === 'application/vnd.google-apps.presentation') {
    return { label: 'Google Slides', supported: true, kind: 'slides' };
  }
  if (mime === 'application/vnd.google-apps.spreadsheet') {
    return { label: 'Google Sheet', supported: true, kind: 'sheet' };
  }
  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    const tooLarge = file.size > 6 * 1024 * 1024;
    return {
      label: tooLarge ? 'PDF (>6 MB)' : 'PDF',
      supported: !tooLarge,
      kind: 'pdf',
    };
  }
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    /\.(txt|md|json|csv|html|htm)$/i.test(name)
  ) {
    return {
      label: name.endsWith('.html') || name.endsWith('.htm') ? 'HTML' : 'Texto / JSON',
      supported: true,
      kind: 'text',
    };
  }
  return { label: 'Otro formato', supported: false, kind: 'other' };
}

function DriveFileIcon({ kind }: { kind: ReturnType<typeof getDriveFileKindInfo>['kind'] }) {
  if (kind === 'pdf') return <FileEarmarkPdf className="w-4 h-4 text-rose-500 shrink-0" />;
  if (kind === 'slides') return <FileEarmarkSlides className="w-4 h-4 text-amber-500 shrink-0" />;
  if (kind === 'sheet') return <FileEarmarkSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />;
  return <FileEarmarkText className="w-4 h-4 text-indigo-500 dark:text-[#BFB2EA] shrink-0" />;
}

export function ContextBuilderView({
  spec,
  stage,
  clientContext,
  projectDriveUrl,
  hasWorkspaceToken,
  onReconnectWorkspace,
  onWorkspaceAuthExpired,
  priorStages,
  selectedPriorIds,
  onTogglePriorId,
  includeCrmHistory,
  onToggleIncludeCrmHistory,
  crmHistoryStats,
  selectedDriveFiles,
  onToggleDriveFile,
  onClearDriveFiles,
  onChangeContext,
  onSyncContextToDocument,
  onImportMasterJson,
  onOpenCloudDriveManager,
  onNotify,
}: ContextBuilderViewProps) {
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Google Drive browser state
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveFolderName, setDriveFolderName] = useState<string>('Carpeta del Cliente');
  const [driveFolders, setDriveFolders] = useState<DriveItemFolder[]>([]);
  const [driveFiles, setDriveFiles] = useState<DriveItemFile[]>([]);
  const [folderStack, setFolderStack] = useState<Array<{ id: string; name: string }>>([]);

  const promptText = buildAiPrompt(spec, clientContext);

  const loadDriveFolder = useCallback(
    async (targetFolderId?: string) => {
      if (!hasWorkspaceToken) return;
      setDriveLoading(true);
      setDriveError(null);
      try {
        const res = await listWorkspaceDrive({
          rootFolderKey: 'clientes',
          cliente: clientContext.crmCliente || clientContext.client || undefined,
          projectDriveUrl: !targetFolderId ? projectDriveUrl : undefined,
          folderId: targetFolderId,
          limit: 60,
        });
        setDriveFolderName(res.folderName || 'Google Drive');
        setDriveFolders(res.folders || []);
        setDriveFiles(res.files || []);
      } catch (err) {
        if (err instanceof WorkspaceAuthRequiredError) {
          onWorkspaceAuthExpired?.();
          setDriveError('Tu sesión de Google Drive expiró. Vuelve a conectar permisos.');
        } else {
          setDriveError(
            err instanceof Error ? err.message : 'No se pudo explorar la carpeta en Drive.'
          );
        }
      } finally {
        setDriveLoading(false);
      }
    },
    [
      hasWorkspaceToken,
      clientContext.crmCliente,
      clientContext.client,
      projectDriveUrl,
      onWorkspaceAuthExpired,
    ]
  );

  // Auto-load Drive folder when client/project or Workspace connection updates
  useEffect(() => {
    setFolderStack([]);
    if (!hasWorkspaceToken) {
      setDriveFolders([]);
      setDriveFiles([]);
      setDriveError(null);
      return;
    }
    void loadDriveFolder(undefined);
  }, [hasWorkspaceToken, clientContext.crmCliente, clientContext.crmProyectoId, projectDriveUrl, loadDriveFolder]);

  const handleOpenSubfolder = (folder: DriveItemFolder) => {
    setFolderStack((prev) => [...prev, { id: folder.id, name: folder.name }]);
    void loadDriveFolder(folder.id);
  };

  const handleBackFolder = () => {
    if (folderStack.length === 0) return;
    const nextStack = folderStack.slice(0, -1);
    setFolderStack(nextStack);
    const parent = nextStack[nextStack.length - 1];
    void loadDriveFolder(parent?.id);
  };

  const handleResetToClientRoot = () => {
    setFolderStack([]);
    void loadDriveFolder(undefined);
  };

  const handleField = (field: keyof ClientContext, value: string) => {
    onChangeContext({
      ...clientContext,
      [field]: value,
    });
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedPrompt(true);
      onNotify('Prompt + Schema JSON copiado al portapapeles.');
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      onNotify('No se pudo copiar automáticamente; selecciona el texto manualmente.');
    }
  };

  const handleImportMasterFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!isMasterProjectJson(parsed)) {
          onNotify('El archivo no contiene etapas o entregables de JSON Maestro reconocibles.');
          return;
        }
        onImportMasterJson(parsed as Record<string, unknown>);
      } catch (err) {
        onNotify(err instanceof Error ? `JSON inválido: ${err.message}` : 'Archivo JSON inválido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const selectedDriveIds = new Set(selectedDriveFiles.map((f) => f.id));

  return (
    <div className="space-y-4 sm:space-y-5">
      <SemanticCard accent="indigo" className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-[#BFB2EA]">
              Contexto del Cliente · {stage.code}
            </span>
            <h3 className="text-base sm:text-lg font-bold text-[var(--ink-primary)] mt-0.5">
              Contexto CRM y Carga de JSON Maestro
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Sube un archivo JSON Maestro de proyecto para cargar múltiples etapas a la vez, o define el contexto manual para generar con IA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition cursor-pointer">
              <FolderSymlink className="w-3.5 h-3.5" />
              <span>Subir JSON Maestro</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportMasterFile}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={async () => {
                const { IPLACEX_MASTER_PROJECT } = await import('../../data/deliverables/iplacexMaster');
                onImportMasterJson(IPLACEX_MASTER_PROJECT);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 transition cursor-pointer"
              title="Cargar directamente los 16 entregables (Etapas 1 a 5) de IPLACEX"
            >
              <FolderSymlink className="w-3.5 h-3.5" />
              <span>Cargar Maestro IPLACEX</span>
            </button>
            {onOpenCloudDriveManager && (
              <button
                type="button"
                onClick={() => onOpenCloudDriveManager('drive')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-500/12 hover:bg-indigo-500/22 border border-indigo-500/35 text-indigo-700 dark:text-[#BFB2EA] transition cursor-pointer"
                title="Guardar o abrir JSON Maestro desde la carpeta del cliente en Google Drive o Firestore"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>Drive / Firestore</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onChangeContext({ ...CLIENT_CONTEXT_PRESETS.metromuv });
                onNotify('Preset MetroMUV cargado.');
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] transition cursor-pointer"
            >
              Preset MetroMUV
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeContext({ ...CLIENT_CONTEXT_PRESETS.cduc });
                onNotify('Preset CDUC cargado.');
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] transition cursor-pointer"
            >
              Preset CDUC
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeContext(createBlankClientContext());
                onNotify('Formulario limpiado para nuevo cliente.');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Limpiar</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <label htmlFor="ctx-client" className="block font-semibold text-[var(--ink-secondary)]">
              Cliente / Organización
            </label>
            <input
              id="ctx-client"
              type="text"
              value={clientContext.client}
              onChange={(e) => handleField('client', e.target.value)}
              placeholder="Ej. MetroMUV (Metro Emisora de Medios de Pago S.A.)"
              className="w-full rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ctx-industry" className="block font-semibold text-[var(--ink-secondary)]">
              Industria / Entorno Competitivo
            </label>
            <input
              id="ctx-industry"
              type="text"
              value={clientContext.industry}
              onChange={(e) => handleField('industry', e.target.value)}
              placeholder="Ej. Medios de Pago Prepago & Movilidad Urbana"
              className="w-full rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ctx-horizon" className="block font-semibold text-[var(--ink-secondary)]">
              Horizonte / Alcance
            </label>
            <input
              id="ctx-horizon"
              type="text"
              value={clientContext.horizon}
              onChange={(e) => handleField('horizon', e.target.value)}
              placeholder="Ej. Q1–Q2 (Piloto 8 semanas)"
              className="w-full rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ctx-sponsor" className="block font-semibold text-[var(--ink-secondary)]">
              Mandante / Patrocinador
            </label>
            <input
              id="ctx-sponsor"
              type="text"
              value={clientContext.sponsor}
              onChange={(e) => handleField('sponsor', e.target.value)}
              placeholder="Ej. Gerencia Comercial & Producto"
              className="w-full rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>
        </div>

        <div className="space-y-1.5 text-xs">
          <label htmlFor="ctx-challenge" className="block font-semibold text-[var(--ink-secondary)]">
            Solicitud / Desafío y Contexto de Negocio
          </label>
          <textarea
            id="ctx-challenge"
            rows={3}
            value={clientContext.challenge}
            onChange={(e) => handleField('challenge', e.target.value)}
            placeholder="Describe el mandato inicial, la brecha actual y el objetivo estratégico..."
            className="w-full rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-2.5 text-xs sm:text-sm text-[var(--ink-primary)] leading-relaxed focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="space-y-1.5 text-xs">
          <label htmlFor="ctx-environment" className="block font-semibold text-[var(--ink-secondary)]">
            Activos, Datos, Competidores y Restricciones Conocidas
          </label>
          <textarea
            id="ctx-environment"
            rows={3}
            value={clientContext.environment}
            onChange={(e) => handleField('environment', e.target.value)}
            placeholder="Lista activos existentes, referentes directos/análogos y restricciones operativas..."
            className="w-full rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-2.5 text-xs sm:text-sm text-[var(--ink-primary)] leading-relaxed focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onSyncContextToDocument}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition cursor-pointer"
          >
            <ArrowClockwise className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
            <span>Aplicar metadata al documento</span>
          </button>

          <button
            type="button"
            onClick={handleCopyPrompt}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition cursor-pointer"
          >
            {copiedPrompt ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Clipboard className="w-3.5 h-3.5" />}
            <span>{copiedPrompt ? 'Prompt copiado' : 'Copiar Prompt + Schema JSON'}</span>
          </button>
        </div>
      </SemanticCard>

      {/* Memoria Secuencial de Etapas & Documentos de Google Drive */}
      <SemanticCard accent="amber" className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
              Contexto Extendido para Generar IA
            </span>
            <h3 className="text-base sm:text-lg font-bold text-[var(--ink-primary)] mt-0.5">
              Memoria Secuencial &amp; Documentos de Google Drive
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Al pulsar <strong className="font-semibold text-[var(--ink-primary)]">Generar IA</strong>, Gemini leerá las etapas previas seleccionadas, la historia del CRM y los archivos de Drive adjuntos.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-well)] border border-[var(--border-subtle)] font-medium">
              {selectedPriorIds.length} etapa{selectedPriorIds.length === 1 ? '' : 's'} ·{' '}
              {selectedDriveFiles.length}/{MAX_DRIVE_CONTEXT_FILES} Drive
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Columna 1: Memoria Secuencial + Historia CRM */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                1. Memoria Secuencial (Etapas 1 → 5 &amp; CRM)
              </h4>
            </div>

            {/* Toggle Historia Operativa CRM */}
            <button
              type="button"
              onClick={onToggleIncludeCrmHistory}
              className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-start gap-2.5 ${
                includeCrmHistory
                  ? 'bg-indigo-500/8 dark:bg-indigo-500/15 border-indigo-500/40'
                  : 'bg-[var(--bg-well)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
              }`}
            >
              {includeCrmHistory ? (
                <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-[#BFB2EA] mt-0.5 shrink-0" />
              ) : (
                <Square className="w-4 h-4 text-[var(--ink-muted)] mt-0.5 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-[var(--ink-primary)]">
                    Incluir Historia Operativa del CRM
                  </span>
                  <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                    {crmHistoryStats.hitosCount} hitos · {crmHistoryStats.commsCount} mins/correos ·{' '}
                    {crmHistoryStats.docsCount} docs
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                  Cruza ficha del proyecto, cronograma de hitos, bitácora de reuniones y entregables registrados.
                </p>
              </div>
            </button>

            {/* Lista de Entregables cargados / trabajados del cliente */}
            <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[var(--ink-secondary)]">
                <span className="font-semibold">
                  Entregables del proyecto ({priorStages.length})
                </span>
                <span className="text-[var(--ink-muted)]">
                  Previamente generados o cargados
                </span>
              </div>

              {priorStages.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)] py-3 text-center leading-relaxed">
                  Aún no hay otros entregables guardados para este cliente. Conforme generes etapas previas o cargues un JSON Maestro, aparecerán aquí automáticamente.
                </p>
              ) : (
                <div className="custom-scrollbar max-h-60 overflow-y-auto space-y-1.5 pr-1">
                  {priorStages.map((item) => {
                    const checked = selectedPriorIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onTogglePriorId(item.id)}
                        className={`w-full text-left p-2.5 rounded-lg border transition cursor-pointer flex items-start gap-2.5 ${
                          checked
                            ? 'bg-[var(--bg-elevated)] border-indigo-500/40'
                            : 'bg-transparent border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/60'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-[#BFB2EA] mt-0.5 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-[var(--ink-muted)] mt-0.5 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                              {item.code} · {item.title}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                                item.isPrior
                                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] border border-[var(--border-subtle)]'
                              }`}
                            >
                              {item.stageCode}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--ink-muted)] truncate mt-0.5">
                            {item.summary.replace(/\n+/g, ' · ')}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Columna 2: Documentos en Google Drive */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                2. Documentos de Google Drive (máx. {MAX_DRIVE_CONTEXT_FILES})
              </h4>
              {hasWorkspaceToken && (
                <div className="flex items-center gap-1.5">
                  {folderStack.length > 0 && (
                    <button
                      type="button"
                      onClick={handleBackFolder}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      <span>Atrás</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void loadDriveFolder(folderStack[folderStack.length - 1]?.id)
                    }
                    disabled={driveLoading}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--ink-primary)] cursor-pointer disabled:opacity-60"
                  >
                    <ArrowRepeat
                      className={`w-3 h-3 ${driveLoading ? 'animate-spin' : ''}`}
                    />
                    <span>Actualizar</span>
                  </button>
                </div>
              )}
            </div>

            {!hasWorkspaceToken ? (
              <div className="rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-strong)] p-5 text-center space-y-3">
                <Folder2Open className="w-7 h-7 text-indigo-600 dark:text-[#BFB2EA] mx-auto" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[var(--ink-primary)]">
                    Conecta Google Drive para leer documentos del cliente
                  </p>
                  <p className="text-[11px] text-[var(--ink-secondary)] max-w-sm mx-auto">
                    Permite a la IA leer Google Docs, Slides, Sheets, PDFs (hasta 6 MB) y entregables previos guardados en la carpeta del proyecto.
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
              <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] border-b border-[var(--border-subtle)] pb-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Folder2Open className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="font-semibold text-[var(--ink-primary)] truncate">
                      {driveFolderName}
                    </span>
                  </div>
                  {folderStack.length > 0 && (
                    <button
                      type="button"
                      onClick={handleResetToClientRoot}
                      className="text-[11px] font-medium text-indigo-600 dark:text-[#BFB2EA] hover:underline shrink-0 cursor-pointer"
                    >
                      Ir a carpeta base
                    </button>
                  )}
                </div>

                {driveError && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg px-2.5 py-2">
                    {driveError}
                  </p>
                )}

                {driveLoading ? (
                  <div className="py-6 flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
                    <ArrowRepeat className="w-4 h-4 animate-spin" />
                    <span>Explorando carpeta de Google Drive...</span>
                  </div>
                ) : driveFolders.length === 0 && driveFiles.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)] py-5 text-center">
                    No se encontraron subcarpetas o archivos en esta ubicación.
                  </p>
                ) : (
                  <div className="custom-scrollbar max-h-56 overflow-y-auto space-y-1 pr-1">
                    {driveFolders.map((folder) => (
                      <button
                        key={folder.id}
                        type="button"
                        onClick={() => handleOpenSubfolder(folder)}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--bg-elevated)] border border-transparent hover:border-[var(--border-subtle)] transition flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Folder2Open className="w-4 h-4 text-amber-500 shrink-0" />
                          <span className="text-xs font-medium text-[var(--ink-primary)] truncate">
                            {folder.name}
                          </span>
                        </div>
                        <span className="text-[10px] text-[var(--ink-muted)] shrink-0">
                          Abrir
                        </span>
                      </button>
                    ))}

                    {driveFiles.map((file) => {
                      const info = getDriveFileKindInfo(file);
                      const checked = selectedDriveIds.has(file.id);
                      const limitReached =
                        !checked && selectedDriveFiles.length >= MAX_DRIVE_CONTEXT_FILES;
                      const disabled = !info.supported || limitReached;

                      return (
                        <button
                          key={file.id}
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            onToggleDriveFile({
                              id: file.id,
                              name: file.name,
                              mimeType: file.mimeType,
                            })
                          }
                          className={`w-full text-left px-2.5 py-2 rounded-lg border transition flex items-center gap-2.5 ${
                            checked
                              ? 'bg-[var(--bg-elevated)] border-indigo-500/40'
                              : disabled
                              ? 'opacity-50 border-transparent cursor-not-allowed'
                              : 'border-transparent hover:bg-[var(--bg-elevated)] hover:border-[var(--border-subtle)] cursor-pointer'
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-[#BFB2EA] shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                          )}
                          <DriveFileIcon kind={info.kind} />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-[var(--ink-primary)] truncate">
                              {file.name}
                            </div>
                          </div>
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-muted)] shrink-0">
                            {info.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedDriveFiles.length > 0 && (
                  <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[var(--ink-secondary)]">
                        Adjuntos para Gemini ({selectedDriveFiles.length}/{MAX_DRIVE_CONTEXT_FILES})
                      </span>
                      <button
                        type="button"
                        onClick={onClearDriveFiles}
                        className="text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                      >
                        Quitar todos
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedDriveFiles.map((f) => (
                        <span
                          key={f.id}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] text-[var(--ink-primary)] max-w-full"
                        >
                          <span className="truncate max-w-[180px]">{f.name}</span>
                          <button
                            type="button"
                            onClick={() => onToggleDriveFile(f)}
                            aria-label={`Quitar ${f.name}`}
                            className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                          >
                            <XLg className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </SemanticCard>

      {/* Prompt Preview */}
      <SemanticCard accent="neutral" className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-indigo-600 dark:text-[#BFB2EA]">
            Vista previa del Prompt Base ({stage.code} · {spec.title})
          </span>
          <span className="font-mono text-[11px] text-[var(--ink-muted)]">
            + {selectedPriorIds.length} etapas previas
            {includeCrmHistory ? ' + historia CRM' : ''}
            {selectedDriveFiles.length > 0 ? ` + ${selectedDriveFiles.length} archivos Drive` : ''}
          </span>
        </div>
        <pre className="custom-scrollbar max-h-72 overflow-y-auto rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-4 text-[11px] font-mono text-[var(--ink-secondary)] whitespace-pre-wrap leading-relaxed">
          {promptText}
        </pre>
      </SemanticCard>
    </div>
  );
}
