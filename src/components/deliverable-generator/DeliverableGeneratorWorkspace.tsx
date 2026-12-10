import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  ArrowRepeat,
  Book,
  CloudArrowUp,
  CodeSlash,
  FileEarmarkText,
  Files,
  Printer,
  Sliders,
  Stars,
} from 'react-bootstrap-icons';
import {
  getDeliverableById,
  getDeliverablesForStage,
  getStageById,
} from '../../data/deliverables/catalog';
import { CLIENT_CONTEXT_PRESETS } from '../../data/deliverables/presets';
import { OUTSIDE_STAGES } from '../../data/deliverables/stages';
import { auth } from '../../lib/firebase';
import {
  generateCloudDeliverable,
  WorkspaceAuthRequiredError,
} from '../../services/cloudApi';
import {
  listCloudMasterProjects,
  saveCloudMasterProject,
  type CloudMasterDriveLink,
  type CloudMasterProjectRecord,
} from '../../services/masterProjectsFirestore';
import type { AppData, Entregable, GlobalFilters, Hito, Proyecto, ToastItem } from '../../types';
import type {
  ClientContext,
  DeliverablePayload,
  DeliverableSpec,
  GeneratorSubView,
  OutsideStage,
  StageId,
} from '../../types/outsideDeliverable';
import {
  buildMasterProjectJson,
  createClientSkeletonPayload,
  extractFromMasterJson,
  isSameClientName,
} from '../../utils/masterJson';
import {
  buildCrmHistoryContext,
  buildPriorDeliverablesContext,
} from '../../utils/sequentialContext';
import { ModuleHeaderCard, SemanticCard } from '../ui/CardPrimitives';
import {
  ContextBuilderView,
  type SelectedDriveContextFile,
} from './ContextBuilderView';
import {
  buildAllOutsideDeliverablesHtml,
  buildOutsideDeliverableHtml,
} from './exportDocumentHtml';
import { JsonEditorView } from './JsonEditorView';
import { MasterCloudDriveModal } from './MasterCloudDriveModal';
import { MethodologySpecView } from './MethodologySpecView';
import { DocumentCanvas } from './renderers/DocumentCanvas';
import { SaveGeneratedDeliverableModal } from './SaveGeneratedDeliverableModal';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class DeliverableCloudErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const raw = error instanceof Error ? error.message : String(error || 'Error inesperado');
    let friendly = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed?.error) friendly = parsed.error;
    } catch {
      // plain string error
    }
    return { hasError: true, errorMessage: friendly };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="rounded-2xl bg-[var(--bg-surface)] border border-rose-500/35 p-6 space-y-3 text-xs"
        >
          <h3 className="text-sm font-bold text-[var(--ink-primary)]">
            Se produjo un error al sincronizar el espacio de entregables
          </h3>
          <p className="text-[var(--ink-secondary)] leading-relaxed">
            {this.state.errorMessage || 'Verifica tu sesión o permisos de acceso en Firestore.'}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const LEGACY_DRAFTS_STORAGE_KEY = 'outside_crm_deliverable_drafts_v1';
const DRAFTS_BY_CLIENT_STORAGE_KEY = 'outside_crm_deliverable_drafts_by_client_v2';
const CONTEXT_STORAGE_KEY = 'outside_crm_deliverable_context_v1';

function getClientScopeKey(ctx: Partial<ClientContext>): string {
  const token = (ctx.crmCliente || ctx.id || ctx.client || 'metromuv').trim().toLowerCase();
  return token || 'metromuv';
}

function loadInitialContext(): ClientContext {
  try {
    const saved = localStorage.getItem(CONTEXT_STORAGE_KEY);
    if (saved) return JSON.parse(saved) as ClientContext;
  } catch {
    // ignore storage errors
  }
  return CLIENT_CONTEXT_PRESETS.metromuv;
}

function loadInitialDraftsByClient(
  initialCtx: ClientContext
): Record<string, Record<string, DeliverablePayload>> {
  try {
    const savedV2 = localStorage.getItem(DRAFTS_BY_CLIENT_STORAGE_KEY);
    if (savedV2) {
      const parsed = JSON.parse(savedV2) as Record<string, Record<string, DeliverablePayload>>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
    const legacy = localStorage.getItem(LEGACY_DRAFTS_STORAGE_KEY);
    if (legacy) {
      const parsedLegacy = JSON.parse(legacy) as Record<string, DeliverablePayload>;
      if (parsedLegacy && typeof parsedLegacy === 'object' && Object.keys(parsedLegacy).length > 0) {
        return { [getClientScopeKey(initialCtx)]: parsedLegacy };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

interface DeliverableGeneratorWorkspaceProps {
  data: AppData;
  filters: GlobalFilters;
  isAuthenticated: boolean;
  hasWorkspaceToken: boolean;
  isAdmin?: boolean;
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
  onNotify?: (message: string, type?: ToastItem['type']) => void;
  onSavedToDocuments?: (doc: Entregable) => void;
}

export const DeliverableGeneratorWorkspace: React.FC<DeliverableGeneratorWorkspaceProps> = ({
  data,
  filters,
  isAuthenticated,
  hasWorkspaceToken,
  isAdmin = false,
  allowedFolders,
  currentUserNombre,
  onReconnectWorkspace,
  onWorkspaceAuthExpired,
  onCreateEntregable,
  onCreateHito,
  onUpdateHito,
  onUpdateProyecto,
  onNotify,
  onSavedToDocuments,
}) => {
  const [activeDeliverableId, setActiveDeliverableId] = useState<string>('ficha-mandato');
  const [subView, setSubView] = useState<GeneratorSubView>('document');
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [cloudDriveModalOpen, setCloudDriveModalOpen] = useState(false);
  const [cloudDriveModalTab, setCloudDriveModalTab] = useState<'cloud' | 'drive'>('cloud');
  const [printAllActive, setPrintAllActive] = useState(false);

  const [clientContext, setClientContext] = useState<ClientContext>(() => loadInitialContext());
  const [draftsByClient, setDraftsByClient] = useState<
    Record<string, Record<string, DeliverablePayload>>
  >(() => loadInitialDraftsByClient(loadInitialContext()));

  const [activeCloudProjectId, setActiveCloudProjectId] = useState<string | null>(null);
  const [activeDriveLink, setActiveDriveLink] = useState<CloudMasterDriveLink | null>(null);
  const [activeMemberEmails, setActiveMemberEmails] = useState<string[]>([]);
  const [cloudSyncState, setCloudSyncState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const [aiGeneratedMap, setAiGeneratedMap] = useState<Record<string, boolean>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  const [selectedPriorIds, setSelectedPriorIds] = useState<string[]>([]);
  const [includeCrmHistory, setIncludeCrmHistory] = useState<boolean>(true);
  const [selectedDriveFiles, setSelectedDriveFiles] = useState<SelectedDriveContextFile[]>([]);

  const scopeKey = useMemo(() => getClientScopeKey(clientContext), [clientContext]);
  const draftsByDeliverable = useMemo(
    () => draftsByClient[scopeKey] || {},
    [draftsByClient, scopeKey]
  );

  const lastScopeRef = useRef<string>(scopeKey);
  const lastSpecScopeRef = useRef<string>('');
  const knownPriorIdsRef = useRef<Set<string>>(new Set());
  const skipNextScopeResetRef = useRef<boolean>(false);
  const lastCloudSignatureRef = useRef<string>('');
  const initialCloudCheckDoneRef = useRef<boolean>(false);

  const setDraftForScope = (
    targetScope: string,
    deliverableId: string,
    payload: DeliverablePayload
  ) => {
    setDraftsByClient((prev) => ({
      ...prev,
      [targetScope]: {
        ...(prev[targetScope] || {}),
        [deliverableId]: payload,
      },
    }));
  };

  const hydrateFromClientAndProject = (empresa: string, projectId?: string) => {
    if (!empresa) {
      setClientContext((prev) => ({
        ...prev,
        crmCliente: '',
        crmProyectoId: '',
      }));
      return;
    }

    const cli = data.clientes.find(
      (c) => c.empresa.trim().toLowerCase() === empresa.trim().toLowerCase()
    );
    const cliProjects = data.proyectos.filter(
      (p) => p.cliente.trim().toLowerCase() === empresa.trim().toLowerCase()
    );
    const proy =
      (projectId ? cliProjects.find((p) => p.id === projectId) : undefined) || cliProjects[0];

    const recentComms = data.comunicaciones
      .filter(
        (cm) =>
          (proy && (cm.proyecto === proy.id || cm.proyecto === proy.iniciativa)) ||
          cm.cliente.trim().toLowerCase() === empresa.trim().toLowerCase()
      )
      .slice(0, 3)
      .map((cm) => `${cm.fecha ? `[${cm.fecha}] ` : ''}${cm.resumen}`)
      .filter(Boolean);

    const envParts = [
      cli?.notas ? `Notas de cuenta: ${cli.notas}` : '',
      recentComms.length ? `Bitácora reciente:\n- ${recentComms.join('\n- ')}` : '',
    ].filter(Boolean);

    const challengeParts = proy
      ? [
          `Iniciativa: ${proy.iniciativa}${proy.linea ? ` (${proy.linea})` : ''}`,
          proy.etapa ? `Etapa actual CRM: ${proy.etapa}` : '',
          proy.ultimoResumen ? `Contexto: ${proy.ultimoResumen}` : '',
          proy.proximoPaso ? `Próximo paso esperado: ${proy.proximoPaso}` : '',
        ].filter(Boolean)
      : [];

    const horizonVal = proy
      ? [proy.fechaInicio, proy.fechaEntrega].filter(Boolean).join(' → ')
      : '';

    const isSameClient = isSameClientName(clientContext.client, cli?.empresa || empresa);

    setClientContext((prev) => ({
      id: cli?.id || `crm-${empresa.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      crmCliente: cli?.empresa || empresa,
      crmProyectoId: proy?.id || '',
      client: cli?.empresa || empresa,
      industry: cli?.industria || (isSameClient ? prev.industry : ''),
      sponsor:
        cli?.sponsor ||
        (cli?.contacto
          ? `${cli.contacto}${cli.cargo ? ` (${cli.cargo})` : ''}`
          : isSameClient
          ? prev.sponsor
          : ''),
      horizon: horizonVal || (isSameClient ? prev.horizon : ''),
      challenge: challengeParts.length
        ? challengeParts.join('\n')
        : isSameClient
        ? prev.challenge
        : '',
      environment: envParts.length
        ? envParts.join('\n\n')
        : isSameClient
        ? prev.environment
        : '',
    }));
  };

  // Auto-sync global CRM filters if set
  useEffect(() => {
    if (!filters.cliente && !filters.proyecto) return;
    const matchedCli = filters.cliente
      ? data.clientes.find(
          (c) => c.empresa.trim().toLowerCase() === filters.cliente.trim().toLowerCase()
        )
      : undefined;
    const matchedProy = filters.proyecto
      ? data.proyectos.find(
          (p) =>
            p.id.toLowerCase() === filters.proyecto.toLowerCase() ||
            p.iniciativa.toLowerCase() === filters.proyecto.toLowerCase()
        )
      : undefined;
    if (!matchedCli && !matchedProy) return;
    const targetCli = matchedCli?.empresa || matchedProy?.cliente || '';
    if (
      targetCli &&
      (clientContext.crmCliente !== targetCli ||
        (matchedProy && clientContext.crmProyectoId !== matchedProy.id))
    ) {
      hydrateFromClientAndProject(targetCli, matchedProy?.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.cliente, filters.proyecto]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFTS_BY_CLIENT_STORAGE_KEY, JSON.stringify(draftsByClient));
    } catch {
      // ignore storage errors
    }
  }, [draftsByClient]);

  useEffect(() => {
    try {
      localStorage.setItem(CONTEXT_STORAGE_KEY, JSON.stringify(clientContext));
    } catch {
      // ignore storage errors
    }
  }, [clientContext]);

  const activeSpec = useMemo(() => getDeliverableById(activeDeliverableId), [activeDeliverableId]);
  const activeStage = useMemo(() => getStageById(activeSpec.stageId), [activeSpec.stageId]);
  const stageDeliverables = useMemo(
    () => getDeliverablesForStage(activeStage.id as StageId),
    [activeStage.id]
  );

  const clientOptions = useMemo(
    () =>
      [...data.clientes]
        .sort((a, b) => a.empresa.localeCompare(b.empresa, 'es'))
        .map((c) => c.empresa),
    [data.clientes]
  );

  const filteredProjects = useMemo(() => {
    const cliNorm = (clientContext.crmCliente || '').trim().toLowerCase();
    const list = cliNorm
      ? data.proyectos.filter((p) => p.cliente.trim().toLowerCase() === cliNorm)
      : data.proyectos;
    return [...list].sort((a, b) => a.iniciativa.localeCompare(b.iniciativa, 'es'));
  }, [data.proyectos, clientContext.crmCliente]);

  const activeProjectDriveUrl = useMemo(() => {
    if (clientContext.crmProyectoId) {
      const exact = data.proyectos.find((p) => p.id === clientContext.crmProyectoId);
      if (exact?.driveUrl) return exact.driveUrl;
    }
    return filteredProjects.find((p) => p.driveUrl)?.driveUrl || undefined;
  }, [data.proyectos, clientContext.crmProyectoId, filteredProjects]);

  const availableSequentialStages = useMemo(
    () => buildPriorDeliverablesContext(activeSpec.id, draftsByDeliverable),
    [activeSpec.id, draftsByDeliverable]
  );

  const crmHistoryResult = useMemo(
    () => buildCrmHistoryContext(clientContext, data),
    [clientContext, data]
  );

  // Clear Drive attachments and cloud link when switching CRM client scope
  useEffect(() => {
    if (lastScopeRef.current !== scopeKey) {
      lastScopeRef.current = scopeKey;
      setSelectedDriveFiles([]);
      knownPriorIdsRef.current = new Set();
      if (skipNextScopeResetRef.current) {
        skipNextScopeResetRef.current = false;
      } else {
        setActiveCloudProjectId(null);
        setActiveDriveLink(null);
        setActiveMemberEmails([]);
        setCloudSyncState('idle');
        lastCloudSignatureRef.current = '';
      }
    }
  }, [scopeKey]);

  // On verified auth boot, check if a matching project already exists in Firestore (hydrate only when local scope has no drafts)
  useEffect(() => {
    const user = auth.currentUser;
    if (!isAuthenticated || !user || !user.emailVerified || initialCloudCheckDoneRef.current) {
      return;
    }
    initialCloudCheckDoneRef.current = true;
    let cancelled = false;
    void listCloudMasterProjects(isAdmin)
      .then((records) => {
        if (cancelled || records.length === 0) return;
        const matched = records.find(
          (r) =>
            (clientContext.crmProyectoId && r.crmProyectoId === clientContext.crmProyectoId) ||
            isSameClientName(r.clientName, clientContext.client)
        );
        if (!matched) return;
        if (Object.keys(draftsByDeliverable).length === 0 && matched.loadedCount > 0) {
          const nextScopeKey = getClientScopeKey(matched.clientContext);
          skipNextScopeResetRef.current = nextScopeKey !== scopeKey;
          lastCloudSignatureRef.current = JSON.stringify({
            clientContext: matched.clientContext,
            deliverables: matched.deliverables,
          });
          setClientContext(matched.clientContext);
          setDraftsByClient((prev) => ({
            ...prev,
            [nextScopeKey]: { ...matched.deliverables },
          }));
          setActiveCloudProjectId(matched.id);
          setActiveMemberEmails(matched.memberEmails);
          setActiveDriveLink(
            matched.driveFileId
              ? {
                  driveFileId: matched.driveFileId,
                  driveUrl: matched.driveUrl,
                  driveFileName: matched.driveFileName,
                  driveFolderId: matched.driveFolderId,
                  driveFolderName: matched.driveFolderName,
                }
              : null
          );
          setCloudSyncState('saved');
        }
      })
      .catch(() => {
        // Silent fallback when offline or unprovisioned; manual open/save reports detailed errors
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isAdmin]);

  // Debounced auto-save to Firestore when a cloud project is linked and content changed
  const cloudPayloadSignature = useMemo(
    () =>
      JSON.stringify({
        clientContext,
        deliverables: draftsByDeliverable,
      }),
    [clientContext, draftsByDeliverable]
  );

  useEffect(() => {
    const user = auth.currentUser;
    if (!isAuthenticated || !user || !user.emailVerified || !activeCloudProjectId) {
      return;
    }
    if (cloudPayloadSignature === lastCloudSignatureRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      setCloudSyncState('saving');
      void saveCloudMasterProject({
        projectId: activeCloudProjectId,
        clientContext,
        deliverables: draftsByDeliverable,
        memberEmails: activeMemberEmails,
        driveLink: activeDriveLink || undefined,
        isAdminHint: isAdmin,
      })
        .then((saved) => {
          lastCloudSignatureRef.current = cloudPayloadSignature;
          setActiveMemberEmails(saved.memberEmails);
          setCloudSyncState('saved');
        })
        .catch(() => {
          setCloudSyncState('error');
        });
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [
    isAuthenticated,
    isAdmin,
    activeCloudProjectId,
    cloudPayloadSignature,
    clientContext,
    draftsByDeliverable,
    activeMemberEmails,
    activeDriveLink,
  ]);

  // Auto-select prior stages whenever active deliverable/client changes or new prior stages appear
  useEffect(() => {
    const specScope = `${scopeKey}::${activeSpec.id}`;
    const validIds = new Set(availableSequentialStages.map((s) => s.id));
    const defaultPriorIds = availableSequentialStages
      .filter((s) => s.isPrior)
      .map((s) => s.id);

    if (lastSpecScopeRef.current !== specScope) {
      lastSpecScopeRef.current = specScope;
      knownPriorIdsRef.current = new Set(availableSequentialStages.map((s) => s.id));
      setSelectedPriorIds(defaultPriorIds);
      return;
    }

    const newlyAddedPriorIds = availableSequentialStages
      .filter((s) => s.isPrior && !knownPriorIdsRef.current.has(s.id))
      .map((s) => s.id);
    knownPriorIdsRef.current = validIds;

    setSelectedPriorIds((prev) => {
      const retained = prev.filter((id) => validIds.has(id));
      const merged = Array.from(new Set([...retained, ...newlyAddedPriorIds]));
      if (merged.length === prev.length && merged.every((id, i) => id === prev[i])) {
        return prev;
      }
      return merged;
    });
  }, [scopeKey, activeSpec.id, availableSequentialStages]);

  const activeData = useMemo<DeliverablePayload>(() => {
    const draft = draftsByDeliverable[activeSpec.id];
    if (draft) return draft;

    const isMetroContext =
      clientContext.id === 'metromuv' || isSameClientName(clientContext.client, 'MetroMUV');

    if (isMetroContext) {
      const base = structuredClone(activeSpec.defaultPayload) as DeliverablePayload;
      if (clientContext.client) {
        base.metadata = {
          ...(base.metadata || {}),
          client: clientContext.client,
          horizon: clientContext.horizon || base.metadata?.horizon,
        };
      }
      return base;
    }

    return createClientSkeletonPayload(activeSpec, clientContext, draftsByDeliverable);
  }, [draftsByDeliverable, activeSpec, clientContext]);

  const isCustomized = Boolean(draftsByDeliverable[activeSpec.id]);

  const orderedCatalogItems = useMemo(() => {
    const isMetroContext =
      clientContext.id === 'metromuv' || isSameClientName(clientContext.client, 'MetroMUV');
    const hasAnyCustom = Object.keys(draftsByDeliverable).length > 0;
    const list: Array<{ spec: DeliverableSpec; stage: OutsideStage; payload: DeliverablePayload }> = [];
    for (const st of OUTSIDE_STAGES) {
      for (const spec of getDeliverablesForStage(st.id)) {
        const draft = draftsByDeliverable[spec.id];
        if (draft) {
          list.push({ spec, stage: st, payload: draft });
        } else if (isMetroContext) {
          const base = structuredClone(spec.defaultPayload) as DeliverablePayload;
          if (clientContext.client) {
            base.metadata = {
              ...(base.metadata || {}),
              client: clientContext.client,
              horizon: clientContext.horizon || base.metadata?.horizon,
            };
          }
          list.push({ spec, stage: st, payload: base });
        } else if (!hasAnyCustom) {
          list.push({
            spec,
            stage: st,
            payload: createClientSkeletonPayload(spec, clientContext, draftsByDeliverable),
          });
        }
      }
    }
    return list;
  }, [clientContext, draftsByDeliverable]);

  const notify = (message: string, type: ToastItem['type'] = 'info') => {
    onNotify?.(message, type);
  };

  const handleStageChange = (stageId: StageId) => {
    const first = getDeliverablesForStage(stageId)[0];
    if (first) {
      setActiveDeliverableId(first.id);
      setGenerationError(null);
    }
  };

  const handleDeliverableChange = (deliverableId: string) => {
    setActiveDeliverableId(deliverableId);
    setGenerationError(null);
  };

  const handleSelectProject = (projectId: string) => {
    if (!projectId) {
      setClientContext((prev) => ({ ...prev, crmProyectoId: '' }));
      return;
    }
    const proy = data.proyectos.find((p) => p.id === projectId);
    if (!proy) return;
    hydrateFromClientAndProject(proy.cliente, proy.id);
    notify(`Contexto sincronizado con proyecto "${proy.iniciativa}".`, 'info');
  };

  const handleResetDeliverable = () => {
    setDraftsByClient((prev) => {
      const currentScope = { ...(prev[scopeKey] || {}) };
      delete currentScope[activeSpec.id];
      return { ...prev, [scopeKey]: currentScope };
    });
    setAiGeneratedMap((prev) => {
      const next = { ...prev };
      delete next[`${scopeKey}:${activeSpec.id}`];
      return next;
    });
    const isMetroContext =
      clientContext.id === 'metromuv' || isSameClientName(clientContext.client, 'MetroMUV');
    notify(
      isMetroContext
        ? `Entregable "${activeSpec.title}" restablecido al ejemplo base.`
        : `Entregable "${activeSpec.title}" restablecido a plantilla limpia de ${clientContext.client || 'cliente'}.`,
      'info'
    );
  };

  const handleApplyJson = (next: DeliverablePayload) => {
    setDraftForScope(scopeKey, activeSpec.id, next);
    setSubView('document');
    notify(`Documento "${activeSpec.title}" actualizado.`, 'success');
  };

  const handleImportMasterJson = (masterObj: Record<string, unknown>) => {
    const result = extractFromMasterJson(masterObj);
    if (result.loadedCount === 0) {
      notify(
        'No se encontraron entregables válidos con deliverableType en el JSON Maestro.',
        'warning'
      );
      return;
    }

    const importedClientName = result.clientContext.client || '';
    const matchedCrmClient = importedClientName
      ? data.clientes.find((c) => isSameClientName(c.empresa, importedClientName))
      : undefined;
    const isSameCurrent = isSameClientName(importedClientName, clientContext.client);

    const resolvedClientName = matchedCrmClient?.empresa || importedClientName || clientContext.client;
    const matchingProjects = matchedCrmClient
      ? data.proyectos.filter(
          (p) => p.cliente.trim().toLowerCase() === matchedCrmClient.empresa.trim().toLowerCase()
        )
      : [];
    const matchedProjectId =
      matchingProjects.find((p) => p.id === clientContext.crmProyectoId)?.id ||
      matchingProjects[0]?.id ||
      '';

    const nextContext: ClientContext = {
      id: matchedCrmClient?.id || (isSameCurrent ? clientContext.id : `master-${Date.now()}`),
      crmCliente: matchedCrmClient?.empresa || (isSameCurrent ? clientContext.crmCliente : ''),
      crmProyectoId: matchedCrmClient ? matchedProjectId : isSameCurrent ? clientContext.crmProyectoId : '',
      client: resolvedClientName,
      industry:
        result.clientContext.industry ??
        matchedCrmClient?.industria ??
        (isSameCurrent ? clientContext.industry : ''),
      horizon: result.clientContext.horizon ?? (isSameCurrent ? clientContext.horizon : ''),
      sponsor:
        result.clientContext.sponsor ??
        matchedCrmClient?.sponsor ??
        (isSameCurrent ? clientContext.sponsor : ''),
      challenge: result.clientContext.challenge ?? (isSameCurrent ? clientContext.challenge : ''),
      environment:
        result.clientContext.environment ?? (isSameCurrent ? clientContext.environment : ''),
    };

    const nextScopeKey = getClientScopeKey(nextContext);
    setClientContext(nextContext);
    setDraftsByClient((prev) => ({
      ...prev,
      [nextScopeKey]: isSameCurrent
        ? { ...(prev[nextScopeKey] || {}), ...result.deliverables }
        : { ...result.deliverables },
    }));

    const firstId = result.deliverables['ficha-mandato']
      ? 'ficha-mandato'
      : Object.keys(result.deliverables)[0];
    if (firstId) {
      setActiveDeliverableId(firstId);
    }
    setSubView('document');
    notify(
      `JSON Maestro cargado: ${result.loadedCount} entregables listos para ${
        resolvedClientName || 'el proyecto'
      }.`,
      'success'
    );
  };

  const handleExportMasterJson = () => {
    const bundle = buildMasterProjectJson(clientContext, draftsByDeliverable);
    const slug = (clientContext.client || 'proyecto-outside')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'outside'}-master.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('JSON Maestro (Etapas 1 a 5) exportado correctamente.', 'success');
  };

  const handleLoadCloudRecord = (record: CloudMasterProjectRecord) => {
    const nextCtx = record.clientContext;
    const nextScopeKey = getClientScopeKey(nextCtx);
    skipNextScopeResetRef.current = nextScopeKey !== scopeKey;
    lastCloudSignatureRef.current = JSON.stringify({
      clientContext: nextCtx,
      deliverables: record.deliverables,
    });
    setClientContext(nextCtx);
    setDraftsByClient((prev) => ({
      ...prev,
      [nextScopeKey]: { ...record.deliverables },
    }));
    setActiveCloudProjectId(record.id);
    setActiveMemberEmails(record.memberEmails);
    setActiveDriveLink(
      record.driveFileId
        ? {
            driveFileId: record.driveFileId,
            driveUrl: record.driveUrl,
            driveFileName: record.driveFileName,
            driveFolderId: record.driveFolderId,
            driveFolderName: record.driveFolderName,
          }
        : null
    );
    setCloudSyncState('saved');
    const firstId = record.deliverables['ficha-mandato']
      ? 'ficha-mandato'
      : Object.keys(record.deliverables)[0];
    if (firstId) setActiveDeliverableId(firstId);
    setSubView('document');
    notify(
      `Proyecto "${record.clientName}" cargado desde Firestore (${record.loadedCount}/16 etapas).`,
      'success'
    );
  };

  const handleLoadDriveMasterJson = (
    masterObj: Record<string, unknown>,
    driveLink: CloudMasterDriveLink,
    cloudRecord?: CloudMasterProjectRecord | null
  ) => {
    skipNextScopeResetRef.current = true;
    handleImportMasterJson(masterObj);
    setActiveDriveLink(driveLink);
    if (cloudRecord) {
      setActiveCloudProjectId(cloudRecord.id);
      setActiveMemberEmails(cloudRecord.memberEmails);
      setCloudSyncState('saved');
    } else {
      setActiveCloudProjectId(null);
      setCloudSyncState('idle');
    }
  };

  const handleCloudSaved = (record: CloudMasterProjectRecord) => {
    lastCloudSignatureRef.current = JSON.stringify({
      clientContext,
      deliverables: draftsByDeliverable,
    });
    setActiveCloudProjectId(record.id);
    setActiveMemberEmails(record.memberEmails);
    if (record.driveFileId) {
      setActiveDriveLink({
        driveFileId: record.driveFileId,
        driveUrl: record.driveUrl,
        driveFileName: record.driveFileName,
        driveFolderId: record.driveFolderId,
        driveFolderName: record.driveFolderName,
      });
    }
    setCloudSyncState('saved');
  };

  const handleCloudDeleted = (deletedId: string) => {
    if (activeCloudProjectId === deletedId) {
      setActiveCloudProjectId(null);
      setActiveDriveLink(null);
      setActiveMemberEmails([]);
      setCloudSyncState('idle');
      lastCloudSignatureRef.current = '';
    }
  };

  const handleSyncContextToDocument = () => {
    const base = structuredClone(activeData);
    base.metadata = {
      ...(base.metadata || {}),
      client: clientContext.client || base.metadata?.client,
      horizon: clientContext.horizon || base.metadata?.horizon,
      title: clientContext.client
        ? `${activeSpec.title}: ${clientContext.client}`
        : base.metadata?.title || activeSpec.title,
      date: new Date().toISOString().slice(0, 10),
      owner: currentUserNombre || base.metadata?.owner || 'OUTSIDE CO.',
    };
    setDraftForScope(scopeKey, activeSpec.id, base);
    setSubView('document');
    notify('Metadata del cliente sincronizada en el documento.', 'success');
  };

    const handleTogglePriorId = (id: string) => {
    setSelectedPriorIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleDriveFile = (file: SelectedDriveContextFile) => {
    setSelectedDriveFiles((prev) => {
      const exists = prev.some((item) => item.id === file.id);
      if (exists) return prev.filter((item) => item.id !== file.id);
      if (prev.length >= 5) {
        notify('Puedes adjuntar hasta 5 archivos de Drive por generación.', 'warning');
        return prev;
      }
      return [...prev, file];
    });
  };

  const handleGenerateWithAi = async () => {
    if (!isAuthenticated) {
      const msg =
        'Inicia sesión con tu cuenta corporativa de Google para generar entregables con IA.';
      setGenerationError(msg);
      notify(msg, 'warning');
      return;
    }
    if (!clientContext.client.trim()) {
      const msg = 'Selecciona un cliente o define el contexto antes de generar con IA.';
      setGenerationError(msg);
      setSubView('context');
      notify(msg, 'warning');
      return;
    }

    const activePriors = availableSequentialStages
      .filter((item) => selectedPriorIds.includes(item.id))
      .map(({ id, code, stageCode, title, summary }) => ({
        id,
        code,
        stageCode,
        title,
        summary,
      }));

    setIsGenerating(true);
    setGenerationError(null);
    try {
      const res = await generateCloudDeliverable({
        spec: {
          id: activeSpec.id,
          title: activeSpec.title,
          version: activeSpec.version,
          purpose: activeSpec.purpose,
          questionAnswered: activeSpec.questionAnswered,
          guidingPrinciple: activeSpec.guidingPrinciple,
          redFlags: activeSpec.redFlags,
          defaultPayload: activeSpec.defaultPayload as Record<string, unknown>,
        },
        stage: {
          code: activeStage.code,
          name: activeStage.name,
        },
        clientContext: {
          client: clientContext.client,
          industry: clientContext.industry,
          horizon: clientContext.horizon,
          sponsor: clientContext.sponsor,
          challenge: clientContext.challenge,
          environment: clientContext.environment,
        },
        priorDeliverables: activePriors,
        crmHistory: includeCrmHistory ? crmHistoryResult.history : undefined,
        driveFileIds: selectedDriveFiles.map((f) => f.id),
      });
      const generated = res.payload as DeliverablePayload;
      setDraftForScope(scopeKey, activeSpec.id, generated);
      setAiGeneratedMap((prev) => ({ ...prev, [`${scopeKey}:${activeSpec.id}`]: true }));
      setSubView('document');

      const used = res.contextUsed;
      const usedNotes: string[] = [];
      if (used?.priorDeliverablesCount) {
        usedNotes.push(`${used.priorDeliverablesCount} etapas previas`);
      }
      if (used?.driveFilesRead?.length) {
        usedNotes.push(`${used.driveFilesRead.length} archivos Drive`);
      }
      const suffix = usedNotes.length > 0 ? ` (${usedNotes.join(' · ')})` : '';
      notify(`"${activeSpec.title}" generado con Gemini IA${suffix}.`, 'success');

      if (used?.driveFilesSkipped?.length) {
        const skippedMsg = used.driveFilesSkipped
          .map((s) => `${s.name}: ${s.reason}`)
          .join(' | ');
        notify(`Algunos archivos de Drive fueron omitidos: ${skippedMsg}`, 'warning');
      }
    } catch (err) {
      if (err instanceof WorkspaceAuthRequiredError) {
        onWorkspaceAuthExpired?.();
        const msg =
          'Tu sesión de Google Drive expiró. Vuelve a conectar Google Drive en la pestaña Contexto o desmarca los archivos adjuntos.';
        setGenerationError(msg);
        notify(msg, 'warning');
        return;
      }
      const message =
        err instanceof Error ? err.message : 'No se pudo generar el entregable con IA.';
      setGenerationError(message);
      notify(message, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleIncludeKpiFromCatalog = (category: string, name: string, formula: string) => {
    const base = structuredClone(activeData);
    const list = Array.isArray(base.kpiTree) ? [...base.kpiTree] : [];
    const exists = list.some(
      (item) => item && typeof item === 'object' && 'kpiName' in item && item.kpiName === name
    );
    if (exists) {
      notify(`"${name}" ya forma parte de los KPIs activos.`, 'info');
      return;
    }
    list.push({
      kpiCategory: category,
      kpiName: name,
      causalRole: 'Comportamiento / Resultado',
      definition: formula,
      baseline: 'Por definir en piloto',
      target: 'Definir umbral Etapa 5',
    });
    base.kpiTree = list;
    setDraftForScope(scopeKey, activeSpec.id, base);
    notify(`KPI "${name}" agregado al árbol de medición.`, 'success');
  };

  const handleDownloadHtml = (silent = false) => {
    const html = buildOutsideDeliverableHtml({
      spec: activeSpec,
      stage: activeStage,
      payload: activeData,
      frameworkStageLabel: activeStage.crmStageMatch,
      crmMeta: {
        cliente: clientContext.crmCliente || clientContext.client,
        responsable: currentUserNombre || activeData.metadata?.owner || 'OUTSIDE CO.',
      },
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSpec.id}-${activeSpec.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    if (!silent) {
      notify('Documento HTML descargado.', 'success');
    }
  };

  const handlePrintDocument = () => {
    if (subView !== 'document') {
      flushSync(() => {
        setSubView('document');
      });
    }

    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    window.addEventListener('beforeprint', onBeforePrint);
    const startedAt = Date.now();

    try {
      window.print();
    } catch {
      beforePrintFired = false;
    } finally {
      window.removeEventListener('beforeprint', onBeforePrint);
    }

    const elapsedMs = Date.now() - startedAt;
    const isEmbeddedIframe = window.self !== window.top;

    // In sandboxed preview iframes without allow-modals, window.print() returns immediately and silently does nothing.
    if (!beforePrintFired && isEmbeddedIframe && elapsedMs < 120) {
      handleDownloadHtml(true);
      notify(
        'La vista previa integrada bloquea el diálogo de impresión. Usa Ctrl/Cmd+P o abre el archivo HTML descargado para imprimir o guardar PDF.',
        'warning'
      );
    }
  };

  const handleDownloadAllHtml = (silent = false) => {
    if (orderedCatalogItems.length === 0) {
      notify('No hay entregables cargados para exportar.', 'warning');
      return;
    }
    const clientName = clientContext.crmCliente || clientContext.client || 'Proyecto Outside';
    const owner = currentUserNombre || activeData.metadata?.owner || 'OUTSIDE CO.';
    const html = buildAllOutsideDeliverablesHtml({
      items: orderedCatalogItems.map((item) => ({
        spec: item.spec,
        stage: item.stage,
        payload: item.payload,
        frameworkStageLabel: item.stage.crmStageMatch,
        crmMeta: {
          cliente: clientName,
          responsable: item.payload.metadata?.owner || owner,
        },
      })),
      clientName,
      horizon: clientContext.horizon,
      sponsor: clientContext.sponsor,
      owner,
    });
    const slug = clientName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'outside'}-todos-los-entregables.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    if (!silent) {
      notify(
        `Dossier HTML descargado con ${orderedCatalogItems.length} entregables.`,
        'success'
      );
    }
  };

  const handlePrintAllDocuments = () => {
    if (orderedCatalogItems.length === 0) {
      notify('No hay entregables cargados para imprimir.', 'warning');
      return;
    }

    flushSync(() => {
      setPrintAllActive(true);
    });

    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    const onAfterPrint = () => {
      window.removeEventListener('afterprint', onAfterPrint);
      setPrintAllActive(false);
    };
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    const startedAt = Date.now();

    try {
      window.print();
    } catch {
      beforePrintFired = false;
    } finally {
      window.removeEventListener('beforeprint', onBeforePrint);
    }

    const elapsedMs = Date.now() - startedAt;
    const isEmbeddedIframe = window.self !== window.top;

    if (!beforePrintFired && isEmbeddedIframe && elapsedMs < 120) {
      window.removeEventListener('afterprint', onAfterPrint);
      setPrintAllActive(false);
      handleDownloadAllHtml(true);
      notify(
        `La vista previa integrada bloquea el diálogo de impresión. Se descargó el dossier HTML con los ${orderedCatalogItems.length} entregables; ábrelo y usa Ctrl/Cmd+P o "Imprimir / Guardar PDF".`,
        'warning'
      );
    } else if (!beforePrintFired) {
      window.setTimeout(() => {
        window.removeEventListener('afterprint', onAfterPrint);
        setPrintAllActive(false);
      }, 1000);
    }
  };

  const navButtons: Array<{
    id: GeneratorSubView;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'document', label: 'Documento', Icon: FileEarmarkText },
    { id: 'context', label: 'Contexto', Icon: Sliders },
    { id: 'json', label: 'JSON', Icon: CodeSlash },
    { id: 'methodology', label: 'Metodología', Icon: Book },
  ];

  const loadedCount = Object.keys(draftsByDeliverable).length;

  return (
    <DeliverableCloudErrorBoundary>
    <div className="space-y-4 sm:space-y-5">
      {/* Unified CRM Module Header Card — Single source of controls (zero duplicates) */}
      <ModuleHeaderCard
        accent="amber"
        className="no-print"
        title={`${activeSpec.code} · ${activeSpec.title}`}
        subtitle={`${activeStage.code}: ${activeStage.name} · ${
          clientContext.client ? `Cliente: ${clientContext.client}` : 'Sin cliente definido'
        }${isCustomized ? ' · Borrador cargado' : ''}${
          loadedCount > 1 ? ` · ${loadedCount}/16 en proyecto` : ''
        }${
          activeCloudProjectId
            ? cloudSyncState === 'saving'
              ? ' · Sincronizando nube...'
              : cloudSyncState === 'error'
              ? ' · Error de sincronización'
              : ' · Guardado en nube'
            : ''
        }`}
        actions={
          <>
            <button
              type="button"
              onClick={() => void handleGenerateWithAi()}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] text-xs font-semibold cursor-pointer disabled:opacity-60 transition whitespace-nowrap shrink-0"
              title="Generar contenido del entregable con Gemini IA"
            >
              {isGenerating ? (
                <ArrowRepeat className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-[#BFB2EA]" />
              ) : (
                <Stars className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
              )}
              <span>{isGenerating ? 'Generando...' : 'Generar IA'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintDocument}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] text-xs font-semibold cursor-pointer transition whitespace-nowrap shrink-0"
              title="Imprimir o exportar a PDF el entregable actual"
            >
              <Printer className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
              <span>Imprimir</span>
            </button>

            <button
              type="button"
              onClick={handlePrintAllDocuments}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] text-xs font-semibold cursor-pointer transition whitespace-nowrap shrink-0"
              title={`Imprimir los ${orderedCatalogItems.length} entregables del proyecto en un solo documento`}
            >
              <Files className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
              <span>Imprimir Todo ({orderedCatalogItems.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setSaveModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <CloudArrowUp className="w-4 h-4" />
              <span>Guardar en Drive</span>
            </button>
          </>
        }
        subToolbar={
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div
                className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] flex-wrap"
                role="tablist"
                aria-label="Vistas del generador"
              >
                {navButtons.map(({ id, label, Icon }) => {
                  const active = subView === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSubView(id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-[var(--ink-secondary)] hidden lg:block truncate max-w-xl">
                {activeSpec.purpose}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
              <div className="space-y-1">
                <label
                  htmlFor="gen-stage-select"
                  className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]"
                >
                  Etapa Framework
                </label>
                <select
                  id="gen-stage-select"
                  value={activeStage.id}
                  onChange={(e) => handleStageChange(e.target.value as StageId)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)] cursor-pointer"
                >
                  {OUTSIDE_STAGES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.code} · {st.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="gen-deliverable-select"
                  className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]"
                >
                  Entregable ({stageDeliverables.length})
                </label>
                <select
                  id="gen-deliverable-select"
                  value={activeSpec.id}
                  onChange={(e) => handleDeliverableChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)] cursor-pointer"
                >
                  {stageDeliverables.map((item) => {
                    const tag = aiGeneratedMap[`${scopeKey}:${item.id}`]
                      ? ' (IA)'
                      : draftsByDeliverable[item.id]
                      ? ' (Cargado)'
                      : '';
                    return (
                      <option key={item.id} value={item.id}>
                        {item.code} · {item.title}
                        {tag}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="gen-client-select"
                  className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]"
                >
                  Cliente CRM
                </label>
                <select
                  id="gen-client-select"
                  value={clientContext.crmCliente || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    hydrateFromClientAndProject(val);
                    if (val) notify(`Contexto vinculado a "${val}".`, 'info');
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)] cursor-pointer"
                >
                  <option value="">— Selección manual / Preset —</option>
                  {clientOptions.map((empresa) => (
                    <option key={empresa} value={empresa}>
                      {empresa}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="gen-project-select"
                  className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]"
                >
                  Proyecto CRM
                </label>
                <select
                  id="gen-project-select"
                  value={clientContext.crmProyectoId || ''}
                  onChange={(e) => handleSelectProject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)] cursor-pointer"
                >
                  <option value="">— Sin proyecto específico —</option>
                  {filteredProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} · {p.iniciativa}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        }
      />

      {generationError && (
        <div
          role="alert"
          className="no-print rounded-2xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <strong className="font-semibold">Error al generar con IA:</strong> {generationError}
        </div>
      )}

      {/* Main Content Area — Natively styled to CRM Light/Dark theme */}
      <div className={printAllActive ? 'min-w-0 print:hidden' : 'min-w-0'}>
        {subView === 'document' && (
          <DocumentCanvas
            spec={activeSpec}
            stage={activeStage}
            data={activeData}
            onIncludeKpi={handleIncludeKpiFromCatalog}
          />
        )}

        {subView === 'context' && (
          <ContextBuilderView
            spec={activeSpec}
            stage={activeStage}
            clientContext={clientContext}
            projectDriveUrl={activeProjectDriveUrl}
            hasWorkspaceToken={hasWorkspaceToken}
            onReconnectWorkspace={onReconnectWorkspace}
            onWorkspaceAuthExpired={onWorkspaceAuthExpired}
            priorStages={availableSequentialStages}
            selectedPriorIds={selectedPriorIds}
            onTogglePriorId={handleTogglePriorId}
            includeCrmHistory={includeCrmHistory}
            onToggleIncludeCrmHistory={() => setIncludeCrmHistory((prev) => !prev)}
            crmHistoryStats={crmHistoryResult.stats}
            selectedDriveFiles={selectedDriveFiles}
            onToggleDriveFile={handleToggleDriveFile}
            onClearDriveFiles={() => setSelectedDriveFiles([])}
            onChangeContext={setClientContext}
            onSyncContextToDocument={handleSyncContextToDocument}
            onImportMasterJson={handleImportMasterJson}
            onOpenCloudDriveManager={(tab) => {
              setCloudDriveModalTab(tab);
              setCloudDriveModalOpen(true);
            }}
            onNotify={(msg) => notify(msg, 'info')}
          />
        )}

        {subView === 'json' && (
          <JsonEditorView
            spec={activeSpec}
            stage={activeStage}
            currentData={activeData}
            isCustomized={isCustomized}
            cloudProjectActive={Boolean(activeCloudProjectId)}
            cloudSyncState={cloudSyncState}
            onApplyJson={handleApplyJson}
            onImportMasterJson={handleImportMasterJson}
            onExportMasterJson={handleExportMasterJson}
            onResetDeliverable={handleResetDeliverable}
            onOpenCloudDriveManager={(tab) => {
              setCloudDriveModalTab(tab);
              setCloudDriveModalOpen(true);
            }}
            onNotify={(msg) => notify(msg, 'info')}
          />
        )}

        {subView === 'methodology' && (
          <MethodologySpecView spec={activeSpec} stage={activeStage} />
        )}
      </div>

      {/* Consolidated Print-All View (rendered into print DOM only when Imprimir Todo is active) */}
      {printAllActive && (
        <div className="hidden print:block space-y-8">
          <SemanticCard
            accent="indigo"
            className="hero-card p-6 sm:p-8 print-break-inside-avoid space-y-4"
          >
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-indigo-600 dark:text-[#BFB2EA]">
              <span>DOSSIER CONSOLIDADO · FRAMEWORK OUTSIDE V2.2</span>
              {clientContext.horizon && (
                <>
                  <span aria-hidden="true" className="text-[var(--ink-muted)]">
                    ·
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400">
                    {clientContext.horizon}
                  </span>
                </>
              )}
            </div>

            <h2 className="font-extrabold text-xl sm:text-3xl leading-tight text-[var(--ink-primary)] tracking-tight">
              Compendio de Entregables: {clientContext.crmCliente || clientContext.client || 'Proyecto Outside'}
            </h2>

            <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
              Impresión continua de los {orderedCatalogItems.length} entregables del proyecto ordenados por etapa metodológica.
            </p>

            <div className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {orderedCatalogItems.map((item) => (
                <div
                  key={`toc-${item.spec.id}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-indigo-600 dark:text-[#BFB2EA] mr-1.5">
                      {item.stage.code} · {item.spec.code}
                    </span>
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {item.spec.title}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-[var(--ink-muted)] shrink-0">
                    {item.spec.version}
                  </span>
                </div>
              ))}
            </div>
          </SemanticCard>

          {orderedCatalogItems.map((item) => (
            <article key={`print-all-${item.spec.id}`} className="print-page-break">
              <DocumentCanvas
                spec={item.spec}
                stage={item.stage}
                data={item.payload}
                onIncludeKpi={handleIncludeKpiFromCatalog}
              />
            </article>
          ))}
        </div>
      )}

      {/* Save to Google Drive & CRM Modal */}
      <SaveGeneratedDeliverableModal
        open={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        spec={activeSpec}
        stage={activeStage}
        payload={activeData}
        clientContext={clientContext}
        data={data}
        isAuthenticated={isAuthenticated}
        hasWorkspaceToken={hasWorkspaceToken}
        allowedFolders={allowedFolders}
        currentUserNombre={currentUserNombre}
        onReconnectWorkspace={onReconnectWorkspace}
        onWorkspaceAuthExpired={onWorkspaceAuthExpired}
        onCreateEntregable={onCreateEntregable}
        onCreateHito={onCreateHito}
        onUpdateHito={onUpdateHito}
        onUpdateProyecto={onUpdateProyecto}
        onSaved={(saved) => {
          notify(`"${saved.titulo}" guardado en Drive & CRM.`, 'success');
          onSavedToDocuments?.(saved);
        }}
      />

      {/* Firestore Cloud & Client Drive Folder Master JSON Manager */}
      <MasterCloudDriveModal
        open={cloudDriveModalOpen}
        initialTab={cloudDriveModalTab}
        onClose={() => setCloudDriveModalOpen(false)}
        clientContext={clientContext}
        draftsByDeliverable={draftsByDeliverable}
        projectDriveUrl={activeProjectDriveUrl}
        isAuthenticated={isAuthenticated}
        hasWorkspaceToken={hasWorkspaceToken}
        isAdmin={isAdmin}
        activeCloudProjectId={activeCloudProjectId}
        activeDriveLink={activeDriveLink}
        activeMemberEmails={activeMemberEmails}
        onReconnectWorkspace={onReconnectWorkspace}
        onWorkspaceAuthExpired={onWorkspaceAuthExpired}
        onLoadCloudRecord={handleLoadCloudRecord}
        onLoadDriveMasterJson={handleLoadDriveMasterJson}
        onCloudSaved={handleCloudSaved}
        onCloudDeleted={handleCloudDeleted}
        onNotify={notify}
      />
    </div>
    </DeliverableCloudErrorBoundary>
  );
};
