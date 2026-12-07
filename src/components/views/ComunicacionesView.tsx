import React, { useEffect, useMemo, useState } from 'react';
import {
  Envelope as Mail,
  Whatsapp as MessageCircle,
  CameraVideo as Video,
  People as Users,
  Telephone as Phone,
  Globe,
  Instagram,
  Tiktok,
  Facebook,
  Linkedin,
  Stars as Sparkles,
  Plus,
  Eye,
  Pencil,
  Trash as Trash2,
  ArrowRepeat as Loader2,
  CalendarPlus,
  Inbox,
  CheckCircle,
  XCircle,
  BoxArrowUpRight,
  Diagram3,
  Clipboard,
  Check,
  ArrowCounterclockwise,
} from 'react-bootstrap-icons';
import { AppData, Comunicacion, GlobalFilters, Hito, RoadmapLaneId, RoadmapPreset } from '../../types';
import {
  buildClienteSelectOptions,
  buildHitoPresetFromComunicacion,
  buildProyectoSelectOptions,
  buildResponsableOptions,
  DEFAULT_CATALOG_FALLBACKS,
  extractProjectKey,
  formatDateDisplay,
  isApprovedComunicacion,
  isDiscardedComunicacion,
  isPendingReviewComunicacion,
  matchOptionByNormalized,
  matchesCommonFilters,
  mergeSelectOptions,
  normalizeCatalogMatchText,
  resolveCatalogCanal,
  ROADMAP_LANE_OPTIONS,
  sanitizeHttpsUrl,
} from '../../services/api';
import {
  fetchCloudWebhookKey,
  rotateCloudWebhookKey,
} from '../../services/cloudApi';
import { AccentTone, ConfirmDeleteModal, IconActionBtn, ModalShell, ModuleHeaderCard, SemanticCard } from '../ui/CardPrimitives';
import { ModalAuditMenuButton } from '../ui/AuditPopover';

interface ComunicacionesViewProps {
  data: AppData;
  filters: GlobalFilters;
  isLiveConnected: boolean;
  hasWorkspaceToken: boolean;
  isSyncing: boolean;
  isAdmin?: boolean;
  canViewCompanyInbox?: boolean;
  externalEditCom?: Comunicacion | null;
  onClearExternalEdit?: () => void;
  onReconnectWorkspace: () => Promise<void>;
  onCreateComunicacion: (payload: Omit<Comunicacion, 'id'>) => Promise<void>;
  onUpdateComunicacion: (id: string, updates: Partial<Comunicacion>) => Promise<void>;
  onApproveComunicacion: (
    id: string,
    updates: Partial<Comunicacion>,
    newProspecto?: { empresa: string; contacto?: string; email?: string }
  ) => Promise<void>;
  onDiscardComunicacion: (id: string) => Promise<void>;
  onRestoreComunicacion: (id: string) => Promise<void>;
  onSyncGmailInbox: () => Promise<void>;
  onDeleteComunicacion: (id: string) => Promise<void>;
  onCreateHito: (payload: Omit<Hito, 'id'>) => Promise<void>;
  onSendToRoadmap: (preset: RoadmapPreset) => void;
  onOpenConfig: () => void;
}

type ComunicacionesTab = 'bitacora' | 'revisar' | 'descartados';
type TriageOriginFilter = 'all' | 'gmail' | 'web';

interface TriageDraft {
  cliente: string;
  newEmpresa: string;
  proyecto: string;
  responsable: string;
  proximaAccion: string;
}

const NEW_PROSPECT_SENTINEL = '__NEW_PROSPECT__';

const MAIL_FILTER_SYNONYMS = new Set(['mail', 'email', 'e-mail', 'correo', 'correo electronico', 'gmail']);

function canalMatchesFilter(itemCanal: string, filterCanal: string): boolean {
  if (!filterCanal) return true;
  const a = normalizeCatalogMatchText(itemCanal);
  const b = normalizeCatalogMatchText(filterCanal);
  if (!b) return true;
  if (!a) return false;
  if (MAIL_FILTER_SYNONYMS.has(b) || b.includes('mail') || b.includes('correo')) {
    return MAIL_FILTER_SYNONYMS.has(a) || a.includes('mail') || a.includes('correo');
  }
  if (b === 'tiktok' || b === 'tik tok') {
    return a === 'tiktok' || a === 'tik tok' || a.includes('tiktok') || a.includes('tik tok');
  }
  if (b === 'web') {
    return a === 'web' || a.includes('formulario web') || a.includes('sitio web');
  }
  return a === b || a.includes(b);
}

function getCanalMeta(canal: string, resumen: string) {
  const low = canal.toLowerCase();
  if (low.includes('instagram')) {
    return { icon: Instagram, accent: 'indigo' as AccentTone, color: 'text-indigo-600 dark:text-[#BFB2EA]' };
  }
  if (low.includes('tiktok') || low.includes('tik tok')) {
    return { icon: Tiktok, accent: 'indigo' as AccentTone, color: 'text-indigo-600 dark:text-[#BFB2EA]' };
  }
  if (low.includes('facebook')) {
    return { icon: Facebook, accent: 'indigo' as AccentTone, color: 'text-indigo-600 dark:text-[#BFB2EA]' };
  }
  if (low.includes('linkedin')) {
    return { icon: Linkedin, accent: 'indigo' as AccentTone, color: 'text-indigo-600 dark:text-[#BFB2EA]' };
  }
  if (low.includes('web')) {
    return { icon: Globe, accent: 'indigo' as AccentTone, color: 'text-indigo-600 dark:text-[#BFB2EA]' };
  }
  if (low.includes('whatsapp')) {
    return { icon: MessageCircle, accent: 'sky' as AccentTone, color: 'text-sky-600 dark:text-sky-400' };
  }
  if (low.includes('video')) {
    return { icon: Video, accent: 'sky' as AccentTone, color: 'text-sky-600 dark:text-sky-400' };
  }
  if (low.includes('reuni') || low.includes('workshop')) {
    return { icon: Users, accent: 'sky' as AccentTone, color: 'text-sky-600 dark:text-sky-400' };
  }
  if (low.includes('tel')) {
    return { icon: Phone, accent: 'sky' as AccentTone, color: 'text-sky-600 dark:text-sky-400' };
  }
  if (low.includes('radar')) {
    return { icon: Sparkles, accent: 'amber' as AccentTone, color: 'text-amber-600 dark:text-amber-400' };
  }
  if (resumen.startsWith('[Enviado]')) {
    return { icon: Mail, accent: 'sky' as AccentTone, color: 'text-sky-600 dark:text-sky-400' };
  }
  return { icon: Mail, accent: 'sky' as AccentTone, color: 'text-sky-600 dark:text-sky-400' };
}

function getOriginLabel(origen?: string, canal?: string): string {
  const low = String(origen || '').trim().toLowerCase();
  if (low === 'gmail') return 'Gmail Auto';
  if (low === 'web') return 'Formulario Web';
  if (low === 'whatsapp') return 'WhatsApp';
  if (low === 'instagram') return 'Instagram';
  if (low === 'linkedin') return 'LinkedIn';
  if (canal && canal.toLowerCase() === 'web') return 'Formulario Web';
  if (canal && (canal.toLowerCase().includes('mail') || canal.toLowerCase().includes('correo'))) {
    return 'Gmail Auto';
  }
  return 'Captura CRM';
}

function extractEmailFromText(raw: string): string {
  const m = String(raw || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return m ? m[0].toLowerCase() : '';
}

function extractNameFromText(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const beforeAngle = s.split('<')[0].split('·')[0].trim();
  return beforeAngle || s;
}

function suggestCompanyFromSender(raw: string): string {
  const s = String(raw || '').trim();
  if (s.includes('·')) {
    const parts = s.split('·').map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) return parts[parts.length - 1];
  }
  const email = extractEmailFromText(s);
  if (email && email.includes('@')) {
    const dom = email.split('@')[1].split('.')[0];
    if (dom && !['gmail', 'hotmail', 'outlook', 'yahoo', 'icloud'].includes(dom)) {
      return dom.charAt(0).toUpperCase() + dom.slice(1);
    }
  }
  return '';
}

export const ComunicacionesView: React.FC<ComunicacionesViewProps> = ({
  data,
  filters,
  isLiveConnected,
  hasWorkspaceToken,
  isSyncing,
  isAdmin = true,
  canViewCompanyInbox = true,
  externalEditCom,
  onClearExternalEdit,
  onReconnectWorkspace,
  onCreateComunicacion,
  onUpdateComunicacion,
  onApproveComunicacion,
  onDiscardComunicacion,
  onRestoreComunicacion,
  onSyncGmailInbox,
  onDeleteComunicacion,
  onCreateHito,
  onSendToRoadmap,
  onOpenConfig,
}) => {
  const canManageWebhook = !isLiveConnected || isAdmin || canViewCompanyInbox;
  const [activeTab, setActiveTab] = useState<ComunicacionesTab>('bitacora');
  const [triageOriginFilter, setTriageOriginFilter] = useState<TriageOriginFilter>('all');
  const [triageDrafts, setTriageDrafts] = useState<Record<string, TriageDraft>>({});
  const [triageBusyId, setTriageBusyId] = useState<string | null>(null);
  const [flowModalOpen, setFlowModalOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'payload' | 'snippet' | 'key' | null>(null);
  const [webhookKey, setWebhookKey] = useState('');
  const [loadingWebhook, setLoadingWebhook] = useState(false);
  const [rotatingWebhook, setRotatingWebhook] = useState(false);
  const [simulatingSource, setSimulatingSource] = useState<'gmail' | 'web' | null>(null);

  const [canalFilter, setCanalFilter] = useState('');
  const [detailCom, setDetailCom] = useState<Comunicacion | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Comunicacion | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sendToRoadmap, setSendToRoadmap] = useState(false);
  const [hitoFecha, setHitoFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [hitoLane, setHitoLane] = useState<RoadmapLaneId>('tronco');

  const [formState, setFormState] = useState({
    fecha: new Date().toISOString().slice(0, 10),
    canal: 'Mail',
    sentido: 'generado' as 'generado' | 'recibido',
    cliente: '',
    proyecto: '',
    participantes: '',
    resumen: '',
    acuerdos: '',
    proximaAccion: '',
    responsable: 'Christian Díaz',
    fechaLimite: '',
  });

  useEffect(() => {
    if (externalEditCom) {
      openEdit(externalEditCom);
      onClearExternalEdit?.();
    }
  }, [externalEditCom]);

  const createCanalOptions = useMemo(
    () => mergeSelectOptions(data.sheetOptions?.canales, DEFAULT_CATALOG_FALLBACKS.canales),
    [data.sheetOptions?.canales]
  );

  const formCanalOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.canales,
        DEFAULT_CATALOG_FALLBACKS.canales,
        formState.canal,
        Boolean(editingId)
      ),
    [data.sheetOptions?.canales, formState.canal, editingId]
  );

  const filterCanalTabs = useMemo(() => ['', ...createCanalOptions], [createCanalOptions]);

  const formClienteOptions = useMemo(
    () => buildClienteSelectOptions(data, formState.cliente, Boolean(editingId)),
    [data, formState.cliente, editingId]
  );

  const allClienteOptions = useMemo(() => buildClienteSelectOptions(data), [data]);
  const allRespOptions = useMemo(() => buildResponsableOptions(data), [data]);

  const formProyectoOptions = useMemo(
    () => buildProyectoSelectOptions(data, formState.cliente, formState.proyecto, Boolean(editingId)),
    [data, formState.cliente, formState.proyecto, editingId]
  );

  // Active CRM feed (only approved, newest first)
  const baseList = useMemo(
    () =>
      data.comunicaciones
        .filter(
          (m) =>
            isApprovedComunicacion(m) &&
            matchesCommonFilters(
              m as unknown as Record<string, unknown>,
              filters,
              data.proyectos,
              `${m.id} ${m.cliente} ${m.proyecto} ${m.canal} ${m.resumen} ${m.acuerdos} ${m.proximaAccion}`
            )
        )
        .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || b.id.localeCompare(a.id)),
    [data.comunicaciones, data.proyectos, filters]
  );

  const filteredList = useMemo(() => {
    if (!canalFilter) return baseList;
    return baseList.filter((m) => canalMatchesFilter(m.canal, canalFilter));
  }, [baseList, canalFilter]);

  // Pending review queue ("A revisar")
  const pendingList = useMemo(() => {
    const items = data.comunicaciones.filter((m) => {
      if (!isPendingReviewComunicacion(m)) return false;
      if (filters.search) {
        const hay = `${m.id} ${m.cliente} ${m.proyecto} ${m.canal} ${m.asunto || ''} ${m.remitente || ''} ${m.participantes} ${m.resumen}`.toLowerCase();
        if (!hay.includes(filters.search.toLowerCase())) return false;
      }
      if (filters.cliente && m.cliente && m.cliente.toLowerCase() !== filters.cliente.toLowerCase()) {
        return false;
      }
      return true;
    });
    return items.sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [data.comunicaciones, filters.search, filters.cliente]);

  const filteredPendingList = useMemo(() => {
    if (triageOriginFilter === 'all') return pendingList;
    return pendingList.filter((m) => {
      const origin = String(m.origenIngesta || '').toLowerCase();
      const canalLow = String(m.canal || '').toLowerCase();
      if (triageOriginFilter === 'gmail') return origin === 'gmail' || canalLow.includes('mail');
      return origin === 'web' || canalLow.includes('web');
    });
  }, [pendingList, triageOriginFilter]);

  const discardedList = useMemo(
    () =>
      data.comunicaciones
        .filter((m) => isDiscardedComunicacion(m))
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
    [data.comunicaciones]
  );

  const getDraft = (m: Comunicacion): TriageDraft => {
    const existing = triageDrafts[m.id];
    if (existing) return existing;
    const matchedClient = m.cliente
      ? matchOptionByNormalized(allClienteOptions, m.cliente)
      : '';
    const clientValid = allClienteOptions.some(
      (c) => c.toLowerCase() === matchedClient.toLowerCase()
    );
    const defaultResp =
      m.responsable
        ? matchOptionByNormalized(allRespOptions, m.responsable)
        : allRespOptions[0] || 'Christian Díaz';
    const rawProyKey = extractProjectKey(m.proyecto || '').toLowerCase();
    const matchedProy = rawProyKey
      ? data.proyectos.find(
          (p) =>
            p.id.toLowerCase() === rawProyKey ||
            p.iniciativa.toLowerCase() === (m.proyecto || '').trim().toLowerCase()
        )
      : null;

    const suggestedEmpresa = !clientValid
      ? m.cliente || suggestCompanyFromSender(m.remitente || m.participantes)
      : '';

    return {
      cliente: clientValid ? matchedClient : suggestedEmpresa ? NEW_PROSPECT_SENTINEL : '',
      newEmpresa: suggestedEmpresa,
      proyecto: matchedProy ? matchedProy.id : '',
      responsable: defaultResp,
      proximaAccion: m.proximaAccion || '',
    };
  };

  const patchDraft = (id: string, m: Comunicacion, patch: Partial<TriageDraft>) => {
    setTriageDrafts((prev) => ({
      ...prev,
      [id]: { ...getDraft(m), ...patch },
    }));
  };

  const openCreate = () => {
    const defaultCanal = resolveCatalogCanal(createCanalOptions, 'mail');
    const defaultResp = buildResponsableOptions(data)[0] || 'Christian Díaz';
    const matchedProy = filters.proyecto
      ? data.proyectos.find(
          (p) =>
            p.id.toLowerCase() === filters.proyecto.toLowerCase() ||
            p.iniciativa.toLowerCase() === filters.proyecto.toLowerCase()
        )
      : null;
    setEditingId(null);
    setFormState({
      fecha: new Date().toISOString().slice(0, 10),
      canal: defaultCanal,
      sentido: 'generado',
      cliente: filters.cliente || matchedProy?.cliente || '',
      proyecto: matchedProy ? matchedProy.id : filters.proyecto || '',
      participantes: '',
      resumen: '',
      acuerdos: '',
      proximaAccion: '',
      responsable: defaultResp,
      fechaLimite: '',
    });
    setSendToRoadmap(false);
    setHitoFecha(new Date().toISOString().slice(0, 10));
    setHitoLane('tronco');
    setFormOpen(true);
  };

  const openEdit = (m: Comunicacion) => {
    setEditingId(m.id);
    const baseCanalOpts = mergeSelectOptions(
      data.sheetOptions?.canales,
      DEFAULT_CATALOG_FALLBACKS.canales
    );
    const resolvedCanal = resolveCatalogCanal(baseCanalOpts, m.canal || 'mail');
    const canalOpts = mergeSelectOptions(
      data.sheetOptions?.canales,
      DEFAULT_CATALOG_FALLBACKS.canales,
      resolvedCanal,
      true
    );
    const respOpts = buildResponsableOptions(data, m.responsable, true);
    const rawProyKey = extractProjectKey(m.proyecto || '').toLowerCase();
    const matchedProy = rawProyKey
      ? data.proyectos.find(
          (p) =>
            p.id.toLowerCase() === rawProyKey ||
            p.iniciativa.toLowerCase() === (m.proyecto || '').trim().toLowerCase()
        )
      : null;
    setFormState({
      fecha: m.fecha || new Date().toISOString().slice(0, 10),
      canal: resolveCatalogCanal(canalOpts, resolvedCanal),
      sentido: m.sentido || 'generado',
      cliente: m.cliente || '',
      proyecto: matchedProy ? matchedProy.id : m.proyecto || '',
      participantes: m.participantes || '',
      resumen: m.resumen || '',
      acuerdos: m.acuerdos || '',
      proximaAccion: m.proximaAccion || '',
      responsable: matchOptionByNormalized(respOpts, m.responsable || 'Christian Díaz'),
      fechaLimite: m.fechaLimite || '',
    });
    setSendToRoadmap(false);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await onUpdateComunicacion(editingId, formState);
      } else {
        await onCreateComunicacion({
          ...formState,
          estadoRevision: 'aprobado',
          origenIngesta: 'manual',
        });
        if (sendToRoadmap) {
          const preset = buildHitoPresetFromComunicacion(formState, data.sheetOptions);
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
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleApproveItem = async (m: Comunicacion) => {
    const draft = getDraft(m);
    const isNewProspect = draft.cliente === NEW_PROSPECT_SENTINEL;
    const finalCliente = isNewProspect ? draft.newEmpresa.trim() : draft.cliente.trim();
    if (!finalCliente) return;

    setTriageBusyId(m.id);
    try {
      const senderRaw = m.remitente || m.participantes;
      const normalizedCanal = resolveCatalogCanal(createCanalOptions, m.canal || 'mail');
      const normalizedResp = matchOptionByNormalized(
        allRespOptions,
        draft.responsable || m.responsable || allRespOptions[0]
      );
      await onApproveComunicacion(
        m.id,
        {
          cliente: finalCliente,
          proyecto: draft.proyecto,
          canal: normalizedCanal,
          responsable: allRespOptions.includes(normalizedResp) ? normalizedResp : allRespOptions[0] || normalizedResp,
          proximaAccion: draft.proximaAccion,
        },
        isNewProspect
          ? {
              empresa: finalCliente,
              contacto: extractNameFromText(senderRaw),
              email: extractEmailFromText(senderRaw),
            }
          : undefined
      );
      setTriageDrafts((prev) => {
        const copy = { ...prev };
        delete copy[m.id];
        return copy;
      });
    } finally {
      setTriageBusyId(null);
    }
  };

  const handleDiscardItem = async (m: Comunicacion) => {
    setTriageBusyId(m.id);
    try {
      await onDiscardComunicacion(m.id);
    } finally {
      setTriageBusyId(null);
    }
  };

  const handleSimulateIntake = async (source: 'gmail' | 'web') => {
    setSimulatingSource(source);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const stamp = Date.now().toString(36);
      const defaultResp = allRespOptions[0] || 'Christian Díaz';
      if (source === 'web') {
        await onCreateComunicacion({
          fecha: today,
          cliente: '',
          proyecto: '',
          canal: resolveCatalogCanal(createCanalOptions, 'web'),
          sentido: 'recibido',
          participantes: 'Camila Navarro <cnavarro@retailnorte.cl> · Retail Norte',
          asunto: 'Formulario Web · Evaluación Fidelización 2027',
          resumen:
            'Consulta enviada desde formulario web outside.cl/contacto: Queremos estructurar un programa de beneficios B2C con app y alianzas.',
          acuerdos: '',
          proximaAccion: 'Calificar lead y agendar reunión',
          responsable: defaultResp,
          fechaLimite: today,
          estadoRevision: 'por_revisar',
          origenIngesta: 'web',
          externalId: `web:sim-${stamp}`,
          remitente: 'Camila Navarro <cnavarro@retailnorte.cl>',
          urlOrigen: 'https://outside.cl/contacto',
        });
      } else {
        const sampleClient =
          data.clientes.find((c) => c.empresa.toLowerCase().includes('nuevo pudahuel')) ||
          data.clientes[0];
        const sampleEmpresa = sampleClient?.empresa || '';
        const sampleProy = sampleEmpresa
          ? data.proyectos.find((p) => p.cliente.toLowerCase() === sampleEmpresa.toLowerCase())?.id || ''
          : '';
        const sampleContact = sampleClient?.contacto || 'Manuel Rojas';
        const sampleEmail = sampleClient?.email || 'contacto@empresa.cl';

        await onCreateComunicacion({
          fecha: today,
          cliente: sampleEmpresa,
          proyecto: sampleProy,
          canal: resolveCatalogCanal(createCanalOptions, 'mail'),
          sentido: 'recibido',
          participantes: `${sampleContact} <${sampleEmail}>`,
          asunto: 'Re: Cronograma validación y próximos pasos',
          resumen: `Correo detectado automáticamente por etiqueta ${
            sampleClient?.etiquetaGmail || 'Outside/Cliente'
          }: Confirmamos disponibilidad del equipo para avanzar esta semana.`,
          acuerdos: '',
          proximaAccion: 'Confirmar bloque en Calendario',
          responsable: defaultResp,
          fechaLimite: today,
          estadoRevision: 'por_revisar',
          origenIngesta: 'gmail',
          externalId: `gmail:sim-${stamp}`,
          remitente: `${sampleContact} <${sampleEmail}>`,
          urlOrigen: 'https://mail.google.com/mail/u/0/#inbox',
        });
      }
      setActiveTab('revisar');
      setFlowModalOpen(false);
    } finally {
      setSimulatingSource(null);
    }
  };

  useEffect(() => {
    if (!flowModalOpen || !isLiveConnected || !canManageWebhook) return;
    let active = true;
    setLoadingWebhook(true);
    void fetchCloudWebhookKey()
      .then((res) => {
        if (active) setWebhookKey(res.webhookKey || '');
      })
      .catch(() => {
        // ignore fetch errors if user signed out mid-open
      })
      .finally(() => {
        if (active) setLoadingWebhook(false);
      });
    return () => {
      active = false;
    };
  }, [flowModalOpen, isLiveConnected, canManageWebhook]);

  const handleRotateWebhookKey = async () => {
    if (!isLiveConnected || !canManageWebhook || rotatingWebhook) return;
    setRotatingWebhook(true);
    try {
      const res = await rotateCloudWebhookKey();
      setWebhookKey(res.webhookKey || '');
    } finally {
      setRotatingWebhook(false);
    }
  };

  const webhookTargetUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/webhooks/lead`
      : '/api/webhooks/lead';
  const displayWebhookKey = webhookKey || 'TU_WEBHOOK_KEY';
  const webWebhookPayloadExample = JSON.stringify(
    {
      webhookKey: displayWebhookKey,
      nombre: 'Javiera Lagos',
      empresa: 'Retail Andes',
      email: 'jlagos@retailandes.cl',
      telefono: '+56 9 8234 1122',
      asunto: 'Diagnóstico Programa de Lealtad',
      mensaje: 'Buscamos rediseñar el club de beneficios omnicanal para 2027.',
      urlOrigen: 'https://outside.cl/contacto',
    },
    null,
    2
  );

  const webFetchSnippet = `await fetch('${webhookTargetUrl}', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    webhookKey: process.env.OUTSIDE_WEBHOOK_KEY,
    nombre,
    empresa,
    email,
    telefono,
    asunto,
    mensaje,
    urlOrigen: window.location.href
  })
});`;

  const handleCopyText = (key: 'payload' | 'snippet' | 'key', text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      {/* Top Tabs & Intake Toolbar */}
      <ModuleHeaderCard
        accent="indigo"
        title={
          activeTab === 'bitacora'
            ? `Bitácora de Comunicaciones (${canalFilter ? `${filteredList.length}/${baseList.length}` : baseList.length})`
            : activeTab === 'revisar'
            ? `Bandeja de Entrada · A revisar (${pendingList.length})`
            : `Comunicaciones Descartadas (${discardedList.length})`
        }
        subtitle={
          activeTab === 'bitacora'
            ? 'Historial activo del CRM que alimenta Activity, Engagement y Follow Up'
            : activeTab === 'revisar'
            ? 'Bandeja privada: tus correos de Gmail y leads Web esperan validación antes de pasar a bitácora'
            : 'Registros descartados que conservan su ID externo para evitar reingreso automático'
        }
        actions={
          <>
            <div className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setActiveTab('bitacora')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  activeTab === 'bitacora'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Bitácora CRM ({baseList.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('revisar')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  activeTab === 'revisar'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Inbox className="w-3.5 h-3.5 shrink-0" />
                <span>A revisar ({pendingList.length})</span>
              </button>
              {discardedList.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('descartados')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                    activeTab === 'descartados'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  Descartados ({discardedList.length})
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onSyncGmailInbox}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--ink-primary)] disabled:opacity-60 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Loader2 className={`w-3.5 h-3.5 text-sky-600 dark:text-sky-400 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar Gmail'}</span>
            </button>

            <button
              type="button"
              onClick={() => setFlowModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--ink-primary)] transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Diagram3 className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
              <span>Flujo Gmail &amp; Web</span>
            </button>

            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Bitácora</span>
            </button>
          </>
        }
        subToolbar={
          activeTab === 'bitacora' ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {filterCanalTabs.map((c) => {
                  const count = c
                    ? baseList.filter((x) => canalMatchesFilter(x.canal, c)).length
                    : baseList.length;
                  const active = canalFilter === c;
                  return (
                    <button
                      key={c || 'all'}
                      type="button"
                      onClick={() => setCanalFilter((prev) => (c && prev === c ? '' : c))}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition border cursor-pointer whitespace-nowrap tabular-nums ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                          : 'bg-[var(--bg-well)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {c || 'Todos los canales'} ({count})
                    </button>
                  );
                })}
              </div>
              {canalFilter && (
                <div className="flex items-center gap-2 text-[11px] text-[var(--ink-secondary)] shrink-0">
                  <span>
                    <strong className="text-[var(--ink-primary)] tabular-nums">{filteredList.length}</strong> de{' '}
                    <span className="tabular-nums">{baseList.length}</span> ·{' '}
                    <strong className="text-indigo-600 dark:text-[#BFB2EA]">{canalFilter}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setCanalFilter('')}
                    className="font-semibold text-indigo-600 dark:text-[#BFB2EA] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Ver todos
                  </button>
                </div>
              )}
            </div>
          ) : activeTab === 'revisar' ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    ['all', 'Todos', pendingList.length],
                    [
                      'gmail',
                      'Gmail',
                      pendingList.filter(
                        (m) =>
                          String(m.origenIngesta || '').toLowerCase() === 'gmail' ||
                          m.canal.toLowerCase().includes('mail')
                      ).length,
                    ],
                    [
                      'web',
                      'Formulario Web',
                      pendingList.filter(
                        (m) =>
                          String(m.origenIngesta || '').toLowerCase() === 'web' ||
                          m.canal.toLowerCase().includes('web')
                      ).length,
                    ],
                  ] as const
                ).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTriageOriginFilter(key)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition border cursor-pointer whitespace-nowrap tabular-nums ${
                      triageOriginFilter === key
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                        : 'bg-[var(--bg-well)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {label} ({count})
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[var(--ink-secondary)]">
                Mostrando <strong className="text-[var(--ink-primary)] tabular-nums">{filteredPendingList.length}</strong> pendiente{filteredPendingList.length === 1 ? '' : 's'}
              </span>
            </div>
          ) : undefined
        }
      />

      {/* TAB 1: BITÁCORA CRM (APPROVED) */}
      {activeTab === 'bitacora' && (
        <div className="space-y-3">
          {filteredList.length === 0 ? (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)] p-10 text-center space-y-3">
              <p className="text-xs text-[var(--ink-muted)]">
                No hay registros activos en bitácora para los filtros seleccionados.
              </p>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Registrar primera comunicación</span>
              </button>
            </div>
          ) : (
            filteredList.map((m) => {
              const meta = getCanalMeta(m.canal, m.resumen);
              const Icon = meta.icon;
              const safeOrigin = sanitizeHttpsUrl(m.urlOrigen);
              return (
                <SemanticCard
                  key={m.id}
                  accent={meta.accent}
                  hoverable
                  onClick={() => setDetailCom(m)}
                  className="p-4 sm:p-5 space-y-2.5 text-xs cursor-pointer"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono font-bold text-indigo-600 dark:text-[#BFB2EA] tabular-nums">
                        <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
                        {m.id}
                      </span>
                      <span className="text-[var(--ink-muted)]" aria-hidden="true">·</span>
                      <span className="font-semibold text-[var(--ink-primary)]">{m.canal}</span>
                      <span className="text-[var(--ink-muted)]" aria-hidden="true">·</span>
                      <span
                        className={`text-[11px] font-bold ${
                          m.sentido === 'recibido'
                            ? 'text-indigo-600 dark:text-[#BFB2EA]'
                            : 'text-sky-600 dark:text-sky-400'
                        }`}
                      >
                        {m.sentido === 'recibido' ? 'Recibido' : 'Generado'}
                      </span>
                      <span className="text-[var(--ink-muted)]" aria-hidden="true">·</span>
                      <span className="font-bold text-[var(--ink-primary)]">{m.cliente || 'Sin cliente'}</span>
                      {m.proyecto && <span className="text-[var(--ink-muted)]">· {m.proyecto}</span>}
                    </div>

                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {formatDateDisplay(m.fecha)}
                      </span>
                      {safeOrigin && (
                        <a
                          href={safeOrigin}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Abrir hilo u origen"
                          className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-indigo-600 dark:hover:text-[#BFB2EA] hover:bg-[var(--bg-well)] transition"
                        >
                          <BoxArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <IconActionBtn icon={Eye} tone="sky" title="Ver detalle" onClick={() => setDetailCom(m)} />
                      <IconActionBtn icon={Pencil} title="Editar registro" onClick={() => openEdit(m)} />
                      <IconActionBtn
                        icon={Trash2}
                        tone="rose"
                        title="Eliminar registro"
                        onClick={() => setDeleteTarget(m)}
                      />
                    </div>
                  </div>

                  {m.asunto && (
                    <div className="font-semibold text-[var(--ink-primary)]">{m.asunto}</div>
                  )}

                  <p className="text-[var(--ink-primary)] leading-relaxed">{m.resumen}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)]">
                    <span>
                      Participantes: <strong className="text-[var(--ink-primary)]">{m.participantes || '—'}</strong>
                    </span>
                    {m.proximaAccion && (
                      <span>
                        Próxima acción:{' '}
                        <strong className="text-emerald-700 dark:text-emerald-400">{m.proximaAccion}</strong>
                      </span>
                    )}
                  </div>
                </SemanticCard>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: BANDEJA "A REVISAR" */}
      {activeTab === 'revisar' && (
        <div className="space-y-3">
          {filteredPendingList.length === 0 ? (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)] p-10 text-center space-y-3">
              <div className="mx-auto w-10 h-10 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] flex items-center justify-center text-indigo-600 dark:text-[#BFB2EA]">
                <Inbox className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[var(--ink-primary)]">Bandeja "A revisar" al día</p>
                <p className="text-xs text-[var(--ink-secondary)] max-w-md mx-auto">
                  No hay correos ni mensajes web pendientes de validación. Sincroniza Gmail o conecta el formulario web para recibir nuevos registros aquí.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onSyncGmailInbox}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <Loader2 className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>Sincronizar Gmail</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlowModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
                >
                  <Diagram3 className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
                  <span>Ver flujo Gmail &amp; Web</span>
                </button>
              </div>
            </div>
          ) : (
            filteredPendingList.map((m) => {
              const meta = getCanalMeta(m.canal, m.resumen);
              const Icon = meta.icon;
              const draft = getDraft(m);
              const projectOpts = buildProyectoSelectOptions(
                data,
                draft.cliente === NEW_PROSPECT_SENTINEL ? '' : draft.cliente,
                draft.proyecto,
                false
              );
              const safeOrigin = sanitizeHttpsUrl(m.urlOrigen);
              const isBusy = triageBusyId === m.id;
              const canApprove =
                draft.cliente === NEW_PROSPECT_SENTINEL
                  ? draft.newEmpresa.trim().length > 0
                  : draft.cliente.trim().length > 0;

              return (
                <SemanticCard key={m.id} accent={meta.accent} className="p-4 sm:p-5 space-y-3.5 text-xs">
                  {/* Top Metadata Line (Zero-Pill clean text with typographic separators) */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono font-bold text-indigo-600 dark:text-[#BFB2EA] tabular-nums">
                        <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
                        {m.id}
                      </span>
                      <span className="text-[var(--ink-muted)]" aria-hidden="true">·</span>
                      <span className="font-semibold text-[var(--ink-primary)]">{getOriginLabel(m.origenIngesta, m.canal)}</span>
                      <span className="text-[var(--ink-muted)]" aria-hidden="true">·</span>
                      <span
                        className={`font-bold ${
                          m.sentido === 'recibido'
                            ? 'text-indigo-600 dark:text-[#BFB2EA]'
                            : 'text-sky-600 dark:text-sky-400'
                        }`}
                      >
                        {m.sentido === 'recibido' ? 'Entrante' : 'Saliente'}
                      </span>
                      <span className="text-[var(--ink-muted)]" aria-hidden="true">·</span>
                      <span className="text-amber-600 dark:text-amber-400 font-semibold">Pendiente de revisión</span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {formatDateDisplay(m.fecha)}
                      </span>
                      {safeOrigin && (
                        <a
                          href={safeOrigin}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-[#BFB2EA] hover:underline whitespace-nowrap"
                        >
                          <span>Abrir origen</span>
                          <BoxArrowUpRight className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Sender & Content */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                        {m.asunto || `${m.canal} · ${m.remitente || m.participantes || 'Sin asunto'}`}
                      </h3>
                      <span className="text-[11px] text-[var(--ink-secondary)] font-medium">
                        De: <strong className="text-[var(--ink-primary)]">{m.remitente || m.participantes || '—'}</strong>
                      </span>
                    </div>
                    <p className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] leading-relaxed">
                      {m.resumen}
                    </p>
                  </div>

                  {/* Quick Association Controls before Approve */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                        Cliente asignado
                      </label>
                      <select
                        value={draft.cliente}
                        onChange={(e) => {
                          const val = e.target.value;
                          patchDraft(m.id, m, {
                            cliente: val,
                            proyecto: '',
                            newEmpresa:
                              val === NEW_PROSPECT_SENTINEL && !draft.newEmpresa
                                ? suggestCompanyFromSender(m.remitente || m.participantes)
                                : draft.newEmpresa,
                          });
                        }}
                        className="w-full px-2.5 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] text-xs"
                      >
                        <option value="">Selecciona cliente o prospecto...</option>
                        <option value={NEW_PROSPECT_SENTINEL}>+ Crear Prospecto nuevo...</option>
                        {allClienteOptions.map((empresa) => (
                          <option key={empresa} value={empresa}>
                            {empresa}
                          </option>
                        ))}
                      </select>
                      {draft.cliente === NEW_PROSPECT_SENTINEL && (
                        <input
                          type="text"
                          value={draft.newEmpresa}
                          onChange={(e) => patchDraft(m.id, m, { newEmpresa: e.target.value })}
                          placeholder="Nombre empresa / prospecto..."
                          className="mt-1.5 w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-indigo-500/40 text-[var(--ink-primary)] text-xs"
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                        Proyecto (opcional)
                      </label>
                      <select
                        value={draft.proyecto}
                        onChange={(e) => patchDraft(m.id, m, { proyecto: e.target.value })}
                        disabled={draft.cliente === NEW_PROSPECT_SENTINEL}
                        className="w-full px-2.5 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] text-xs disabled:opacity-60"
                      >
                        <option value="">— Sin proyecto específico —</option>
                        {projectOpts.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                        Responsable
                      </label>
                      <select
                        value={draft.responsable}
                        onChange={(e) => patchDraft(m.id, m, { responsable: e.target.value })}
                        className="w-full px-2.5 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] text-xs"
                      >
                        {allRespOptions.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                        Próxima acción
                      </label>
                      <input
                        type="text"
                        value={draft.proximaAccion}
                        onChange={(e) => patchDraft(m.id, m, { proximaAccion: e.target.value })}
                        placeholder="Ej. Responder cotización"
                        className="w-full px-2.5 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] text-xs"
                      />
                    </div>
                  </div>

                  {/* Triage Action Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--border-subtle)]">
                    <span className="text-[11px] text-[var(--ink-muted)] font-mono truncate max-w-full sm:max-w-[45%]">
                      {m.externalId ? `ID externo: ${m.externalId}` : 'Ingreso pendiente de clasificación'}
                    </span>

                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDiscardItem(m)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold transition cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Descartar</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canApprove || isBusy}
                        onClick={() => handleApproveItem(m)}
                        title={
                          canApprove
                            ? 'Confirmar y mover al historial activo del CRM'
                            : 'Selecciona un cliente o escribe el nombre del prospecto'
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold transition cursor-pointer whitespace-nowrap"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle className="w-3.5 h-3.5" />
                        )}
                        <span>Agregar a CRM</span>
                      </button>
                    </div>
                  </div>
                </SemanticCard>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: DESCARTADOS */}
      {activeTab === 'descartados' && (
        <div className="space-y-2.5">
          {discardedList.length === 0 ? (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--ink-muted)]">
              No hay comunicaciones descartadas.
            </div>
          ) : (
            discardedList.map((m) => (
              <SemanticCard key={m.id} accent="neutral" className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-secondary)]">
                    <span className="font-mono font-bold text-[var(--ink-muted)] tabular-nums">{m.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getOriginLabel(m.origenIngesta, m.canal)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatDateDisplay(m.fecha)}</span>
                    {m.remitente && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[var(--ink-primary)] truncate">{m.remitente}</span>
                      </>
                    )}
                  </div>
                  <p className="text-[var(--ink-secondary)] truncate">{m.asunto || m.resumen}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRestoreComunicacion(m.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] font-semibold text-[var(--ink-primary)] cursor-pointer whitespace-nowrap"
                  >
                    <ArrowCounterclockwise className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
                    <span>Devolver a Revisar</span>
                  </button>
                  <IconActionBtn
                    icon={Trash2}
                    tone="rose"
                    title="Eliminar definitivamente"
                    onClick={() => setDeleteTarget(m)}
                  />
                </div>
              </SemanticCard>
            ))
          )}
        </div>
      )}

      {/* GMAIL & WEB INTAKE FLOW MODAL */}
      <ModalShell
        open={flowModalOpen}
        onClose={() => setFlowModalOpen(false)}
        title="Flujo de Entrada Gmail & Formulario Web"
        subtitle="Sincronización automática con Google Workspace & Webhook Web"
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4 text-xs">
          {/* Pipeline Summary Steps */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-1.5">
              <div className="text-[11px] font-bold text-indigo-600 dark:text-[#BFB2EA]">
                01. Captura en Origen
              </div>
              <p className="text-[var(--ink-secondary)] leading-relaxed">
                <strong className="text-[var(--ink-primary)]">Gmail:</strong> lee hilos automáticamente por{' '}
                <span className="font-mono">Etiqueta Gmail</span> de cada cliente o dominio corporativo (<span className="font-mono">@empresa.cl</span>), filtrando <span className="font-mono">no-reply</span> y boletines.
              </p>
              <p className="text-[var(--ink-secondary)] leading-relaxed">
                <strong className="text-[var(--ink-primary)]">Web:</strong> el formulario envía un <span className="font-mono">POST</span> con <span className="font-mono">webhookKey</span>.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-1.5">
              <div className="text-[11px] font-bold text-indigo-600 dark:text-[#BFB2EA]">
                02. Idempotencia &amp; Cruce
              </div>
              <p className="text-[var(--ink-secondary)] leading-relaxed">
                Cada entrada guarda un <span className="font-mono">ID Externo</span> único (<span className="font-mono">gmail:...</span> o <span className="font-mono">web:...</span>) y cruza automáticamente por correo/dominio contra tus fichas de Clientes y Contactos.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-1.5">
              <div className="text-[11px] font-bold text-indigo-600 dark:text-[#BFB2EA]">
                03. Bandeja &quot;A revisar&quot;
              </div>
              <p className="text-[var(--ink-secondary)] leading-relaxed">
                Todo entra como <span className="font-mono">por_revisar</span> sin ensuciar tus métricas. Al hacer clic en <strong className="text-[var(--ink-primary)]">Agregar a CRM</strong> pasa a Bitácora; al <strong className="text-[var(--ink-primary)]">Descartar</strong> no vuelve a entrar.
              </p>
            </div>
          </div>

          {/* Gmail Section */}
          <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span className="font-bold text-[var(--ink-primary)]">
                  Conector Gmail Directo (Sincronización automática en vivo)
                </span>
              </div>
              <div className="flex items-center gap-2">
                {isLiveConnected && !hasWorkspaceToken && (
                  <button
                    type="button"
                    onClick={() => void onReconnectWorkspace()}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-[11px] font-bold text-amber-800 dark:text-amber-200 cursor-pointer whitespace-nowrap"
                  >
                    Conectar Gmail
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSimulateIntake('gmail')}
                  disabled={simulatingSource !== null}
                  className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--ink-primary)] cursor-pointer whitespace-nowrap"
                >
                  {simulatingSource === 'gmail' ? 'Creando...' : 'Simular correo en "A revisar"'}
                </button>
              </div>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-[var(--ink-secondary)] leading-relaxed">
              <li>
                Al ingresar con Google y autorizar Google Workspace, el CRM sincroniza tus hilos automáticamente cada pocos minutos y al abrir la sesión.
              </li>
              <li>
                En cada Cliente, verifica su <span className="font-mono">Etiqueta Gmail</span> (ej. <span className="font-mono">Outside/CD-UC</span>) o su dominio de correo corporativo.
              </li>
              <li>
                También puedes forzar una lectura inmediata desde el botón <strong className="text-[var(--ink-primary)]">Sincronizar Gmail</strong>.
              </li>
            </ol>
          </div>

          {/* Web Webhook Section */}
          {canManageWebhook ? (
          <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-indigo-600 dark:text-[#BFB2EA]" />
                <span className="font-bold text-[var(--ink-primary)]">
                  Webhook Formulario Web (POST → Bandeja &quot;A revisar&quot;)
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleSimulateIntake('web')}
                disabled={simulatingSource !== null}
                className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--ink-primary)] cursor-pointer whitespace-nowrap"
              >
                {simulatingSource === 'web' ? 'Creando...' : 'Simular lead Web en "A revisar"'}
              </button>
            </div>

            {isLiveConnected && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] block">
                    Tu webhookKey activa
                  </span>
                  <span className="font-mono text-[11px] text-[var(--ink-primary)] break-all">
                    {loadingWebhook ? 'Cargando...' : webhookKey || 'No disponible'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={!webhookKey}
                    onClick={() => handleCopyText('key', webhookKey)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {copiedKey === 'key' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span>Copiada</span>
                      </>
                    ) : (
                      <>
                        <Clipboard className="w-3 h-3 text-indigo-500" />
                        <span>Copiar clave</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={rotatingWebhook}
                    onClick={() => void handleRotateWebhookKey()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <ArrowCounterclockwise className={`w-3 h-3 ${rotatingWebhook ? 'animate-spin' : ''}`} />
                    <span>{rotatingWebhook ? 'Rotando...' : 'Rotar clave'}</span>
                  </button>
                </div>
              </div>
            )}

            <p className="text-[var(--ink-secondary)] leading-relaxed">
              Configura tu formulario web (o Make/n8n) para enviar este JSON por <span className="font-mono">POST</span> a{' '}
              <span className="font-mono break-all">{webhookTargetUrl}</span>:
            </p>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">Payload JSON esperado</span>
                <button
                  type="button"
                  onClick={() => handleCopyText('payload', webWebhookPayloadExample)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-semibold cursor-pointer"
                >
                  {copiedKey === 'payload' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Clipboard className="w-3 h-3 text-indigo-500" />
                      <span>Copiar JSON</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono text-[11px] text-[var(--ink-primary)] overflow-x-auto leading-relaxed">
                {webWebhookPayloadExample}
              </pre>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">Ejemplo fetch desde formulario web</span>
                <button
                  type="button"
                  onClick={() => handleCopyText('snippet', webFetchSnippet)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-semibold cursor-pointer"
                >
                  {copiedKey === 'snippet' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Clipboard className="w-3 h-3 text-indigo-500" />
                      <span>Copiar snippet</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono text-[11px] text-[var(--ink-primary)] overflow-x-auto leading-relaxed">
                {webFetchSnippet}
              </pre>
            </div>
          </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)]">
              La clave y configuración del Webhook Web de empresa son administradas únicamente por perfiles habilitados o Admin.
            </div>
          )}

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="text-[11px] text-[var(--ink-muted)]">
              {isLiveConnected
                ? hasWorkspaceToken
                  ? 'Google Workspace conectado en vivo.'
                  : 'Sesión activa · Conecta Google Workspace para sincronizar Gmail.'
                : 'Modo Demo activo · Ingresa con Google para activar el conector real.'}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFlowModalOpen(false);
                  onOpenConfig();
                }}
                className="px-3.5 py-2 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] font-semibold text-[var(--ink-primary)] cursor-pointer"
              >
                Configurar Workspace
              </button>
              <button
                type="button"
                onClick={() => setFlowModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      </ModalShell>

      {/* DETAIL MODAL (WITH EDIT BUTTON) */}
      <ModalShell
        open={Boolean(detailCom)}
        onClose={() => setDetailCom(null)}
        title={detailCom ? `${detailCom.cliente || 'Sin cliente'} · ${detailCom.canal}` : ''}
        subtitle={detailCom ? `${detailCom.id} · ${formatDateDisplay(detailCom.fecha)}` : ''}
        maxWidthClass="max-w-xl"
        headerActions={
          detailCom ? (
            <ModalAuditMenuButton entityType="comunicacion" entityId={detailCom.id} />
          ) : undefined
        }
      >
        {detailCom && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
              <div>
                <span className="text-[var(--ink-muted)] block">Proyecto</span>
                <span className="font-bold text-[var(--ink-primary)]">{detailCom.proyecto || '—'}</span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Responsable</span>
                <span className="font-bold text-[var(--ink-primary)]">{detailCom.responsable || '—'}</span>
              </div>
              <div className="col-span-2">
                <span className="text-[var(--ink-muted)] block">Participantes / Remitente</span>
                <span className="font-medium text-[var(--ink-primary)]">
                  {detailCom.remitente || detailCom.participantes || '—'}
                </span>
              </div>
              {detailCom.asunto && (
                <div className="col-span-2">
                  <span className="text-[var(--ink-muted)] block">Asunto</span>
                  <span className="font-semibold text-[var(--ink-primary)]">{detailCom.asunto}</span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">Resumen Ejecutivo</span>
              <p className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] leading-relaxed">
                {detailCom.resumen}
              </p>
            </div>

            {detailCom.acuerdos && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">Acuerdos / Compromisos</span>
                <p className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] leading-relaxed">
                  {detailCom.acuerdos}
                </p>
              </div>
            )}

            {detailCom.proximaAccion && (
              <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 block">
                    Próxima Acción
                  </span>
                  <span className="font-semibold text-[var(--ink-primary)]">{detailCom.proximaAccion}</span>
                </div>
                {detailCom.fechaLimite && (
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatDateDisplay(detailCom.fechaLimite)}
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setDeleteTarget(detailCom)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar</span>
              </button>
              <div className="flex flex-wrap items-center gap-2">
                {sanitizeHttpsUrl(detailCom.urlOrigen) && (
                  <a
                    href={sanitizeHttpsUrl(detailCom.urlOrigen)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-semibold"
                  >
                    <BoxArrowUpRight className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
                    <span>Abrir origen</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onSendToRoadmap(buildHitoPresetFromComunicacion(detailCom, data.sheetOptions))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-well)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-indigo-600 dark:text-[#BFB2EA] font-semibold cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Enviar a Cronograma</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailCom;
                    setDetailCom(null);
                    openEdit(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailCom(null)}
                  className="px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      {/* CREATE / EDIT COMUNICACION MODAL */}
      <ModalShell
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? `Editar Bitácora · ${editingId}` : 'Registrar Nueva Comunicación'}
        subtitle="Bitácora Multicanal Outside Co."
        maxWidthClass="max-w-xl"
        headerActions={
          editingId ? (
            <ModalAuditMenuButton entityType="comunicacion" entityId={editingId} />
          ) : undefined
        }
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Fecha</label>
              <input
                type="date"
                required
                value={formState.fecha}
                onChange={(e) => setFormState((s) => ({ ...s, fecha: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Canal</label>
              <select
                value={formState.canal}
                onChange={(e) => setFormState((s) => ({ ...s, canal: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {formCanalOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Sentido</label>
              <select
                value={formState.sentido}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, sentido: e.target.value as 'generado' | 'recibido' }))
                }
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                <option value="generado">Generado (Saliente)</option>
                <option value="recibido">Recibido (Entrante)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Cliente</label>
              <select
                required
                value={formState.cliente}
                onChange={(e) => {
                  const nextCli = e.target.value;
                  setFormState((s) => {
                    const belongs = data.proyectos.some(
                      (p) =>
                        p.id === s.proyecto &&
                        p.cliente.trim().toLowerCase() === nextCli.trim().toLowerCase()
                    );
                    return { ...s, cliente: nextCli, proyecto: belongs ? s.proyecto : '' };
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Participantes</label>
              <input
                type="text"
                value={formState.participantes}
                onChange={(e) => setFormState((s) => ({ ...s, participantes: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Responsable Seguimiento</label>
              <select
                value={matchOptionByNormalized(
                  buildResponsableOptions(data, formState.responsable, Boolean(editingId)),
                  formState.responsable
                )}
                onChange={(e) => setFormState((s) => ({ ...s, responsable: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {buildResponsableOptions(data, formState.responsable, Boolean(editingId)).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Resumen Ejecutivo</label>
            <textarea
              rows={3}
              required
              value={formState.resumen}
              onChange={(e) => setFormState((s) => ({ ...s, resumen: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Acuerdos / Compromisos</label>
              <input
                type="text"
                value={formState.acuerdos}
                onChange={(e) => setFormState((s) => ({ ...s, acuerdos: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Próxima Acción</label>
              <input
                type="text"
                value={formState.proximaAccion}
                onChange={(e) => setFormState((s) => ({ ...s, proximaAccion: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          {!editingId && (
            <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-2.5">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={sendToRoadmap}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSendToRoadmap(checked);
                    if (checked) {
                      const preset = buildHitoPresetFromComunicacion(formState, data.sheetOptions);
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

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5 flex-wrap">
              {editingId && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const found = data.comunicaciones.find((c) => c.id === editingId) || null;
                      if (found) setDeleteTarget(found);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToRoadmap(buildHitoPresetFromComunicacion(formState, data.sheetOptions))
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
                onClick={() => setFormOpen(false)}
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
                <span>{saving ? (editingId ? 'Actualizando...' : 'Guardando...') : editingId ? 'Guardar Cambios' : 'Registrar'}</span>
              </button>
            </div>
          </div>
        </form>
      </ModalShell>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        itemLabel={deleteTarget ? `${deleteTarget.id} · ${deleteTarget.cliente || deleteTarget.asunto || 'Registro'}` : ''}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await onDeleteComunicacion(deleteTarget.id);
          if (detailCom?.id === deleteTarget.id) setDetailCom(null);
          if (editingId === deleteTarget.id) setFormOpen(false);
        }}
      />
    </div>
  );
};
