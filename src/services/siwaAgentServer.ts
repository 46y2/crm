import crypto from 'crypto';
import {
  Content,
  FunctionDeclaration,
  GenerateContentResponse,
  GoogleGenAI,
  Part,
  Type,
} from '@google/genai';
import {
  createClienteRecord,
  createComunicacionRecord,
  createContactoRecord,
  createHitoRecord,
  createProyectoRecord,
  createTesoreriaRecord,
  deleteClienteRecord,
  deleteComunicacionRecord,
  deleteContactoRecord,
  deleteHitoRecord,
  deleteProyectoRecord,
  deleteTesoreriaRecord,
  getScopedCrmContext,
  getScopedCrmData,
  updateClienteRecord,
  updateComunicacionRecord,
  updateContactoRecord,
  updateHitoRecord,
  updateProyectoRecord,
  updateTesoreriaRecord,
  type CrmAccessContext,
} from '../db/crm.ts';
import {
  DEFAULT_CATALOG_FALLBACKS,
  extractProjectKey,
  sanitizeHttpsUrl,
} from './api.ts';
import {
  deleteCalendarEvent,
  upsertCalendarEventForHito,
} from './workspaceServer.ts';
import type {
  AppData,
  Cliente,
  Comunicacion,
  Contacto,
  Hito,
  MovimientoTesoreria,
  NavViewId,
  Proyecto,
  SiwaActionProposal,
  SiwaActionType,
  SiwaEntityType,
  SiwaProposalField,
} from '../types.ts';

const SIWA_MODEL = 'gemini-4-hydrogen';
const PROPOSAL_TTL_MS = 15 * 60 * 1000;
const MAX_PENDING_PROPOSALS = 500;
const MAX_TOOL_TURNS = 6;

export class SiwaAgentError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = 'SiwaAgentError';
    this.status = status;
    this.code = code;
  }
}

interface PendingProposal {
  proposalId: string;
  uid: string;
  actorEmail: string;
  action: SiwaActionType;
  entityType: SiwaEntityType;
  entityLabel: string;
  targetId?: string;
  summary: string;
  payload: Record<string, unknown>;
  fields: SiwaProposalField[];
  isDestructive: boolean;
  expiresAt: number;
}

const pendingProposals = new Map<string, PendingProposal>();

function prunePendingProposals() {
  const now = Date.now();
  for (const [id, entry] of pendingProposals.entries()) {
    if (entry.expiresAt <= now) {
      pendingProposals.delete(id);
    }
  }
  while (pendingProposals.size >= MAX_PENDING_PROPOSALS) {
    const oldestKey = pendingProposals.keys().next().value;
    if (!oldestKey) break;
    pendingProposals.delete(oldestKey);
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new SiwaAgentError(
      'El servicio de asistente IA aún no está configurado en el servidor.',
      503,
      'MISSING_GEMINI_KEY'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function actorHasModule(actor: CrmAccessContext, mod: NavViewId): boolean {
  return actor.isAdmin || actor.modules.includes(mod);
}

function canMutateEntity(actor: CrmAccessContext, entityType: SiwaEntityType): boolean {
  switch (entityType) {
    case 'proyecto':
      return actorHasModule(actor, 'proyectos');
    case 'cliente':
    case 'contacto':
      return actorHasModule(actor, 'clientes');
    case 'comunicacion':
      return actorHasModule(actor, 'comunicaciones');
    case 'hito':
      return actorHasModule(actor, 'calendario');
    case 'tesoreria':
      return actorHasModule(actor, 'finanzas');
    default:
      return false;
  }
}

function includesFold(haystack: unknown, needle: string): boolean {
  if (!needle) return true;
  const norm = (val: unknown) =>
    String(val || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  return norm(haystack).includes(norm(needle));
}

function clampLimit(val: unknown, fallback = 20): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.round(n), 40);
}

function formatMoney(val: unknown): string {
  const n = Number(val || 0);
  if (!Number.isFinite(n)) return '0';
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(n);
}

function formatFieldVal(val: unknown): string {
  if (val === undefined || val === null || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Sí' : 'No';
  return String(val);
}

const ENTITY_DISPLAY_NAME: Record<SiwaEntityType, string> = {
  proyecto: 'Proyecto',
  cliente: 'Cliente',
  contacto: 'Contacto',
  comunicacion: 'Comunicación',
  hito: 'Hito / Reunión',
  tesoreria: 'Movimiento de Tesorería',
};

const FIELD_LABELS: Record<string, string> = {
  cliente: 'Cliente',
  iniciativa: 'Iniciativa / Proyecto',
  linea: 'Línea de servicio',
  etapa: 'Etapa',
  estado: 'Estado',
  prioridad: 'Prioridad',
  avance: 'Avance (%)',
  honorarios: 'Honorarios',
  facturado: 'Facturado',
  pagado: 'Pagado',
  proximoPagoMonto: 'Próximo pago',
  fechaProximoPago: 'Fecha próximo pago',
  estadoCobranza: 'Estado cobranza',
  hitoFacturacion: 'Hito facturación',
  fechaInicio: 'Fecha inicio',
  fechaEntrega: 'Fecha entrega',
  responsable: 'Responsable',
  proximoPaso: 'Próximo paso',
  ultimoResumen: 'Último resumen',
  driveUrl: 'Enlace Drive',
  empresa: 'Empresa',
  industria: 'Industria',
  tipoRelacion: 'Tipo de relación',
  contacto: 'Contacto principal',
  cargo: 'Cargo',
  email: 'Correo',
  telefono: 'Teléfono',
  direccion: 'Dirección',
  mapsUrl: 'Google Maps',
  etiquetaGmail: 'Etiqueta Gmail',
  syncContactos: 'Sync Contactos',
  sponsor: 'Sponsor',
  estadoCuenta: 'Estado cuenta',
  notas: 'Notas',
  clienteId: 'ID Cliente',
  nombre: 'Nombre',
  esPrincipal: 'Contacto principal',
  fecha: 'Fecha',
  proyecto: 'Proyecto',
  canal: 'Canal',
  sentido: 'Sentido',
  participantes: 'Participantes',
  resumen: 'Resumen',
  acuerdos: 'Acuerdos',
  proximaAccion: 'Próxima acción',
  fechaLimite: 'Fecha límite',
  estadoRevision: 'Estado revisión',
  asunto: 'Asunto',
  bloque: 'Horario',
  tipoEvento: 'Tipo de evento',
  titulo: 'Título',
  ubicacion: 'Ubicación',
  syncCalendar: 'Sync Calendar',
  tipoDocumento: 'Tipo documento',
  numDocumento: 'N° documento',
  glosa: 'Glosa',
  neto: 'Monto neto',
  fechaPago: 'Fecha pago',
  montoPago: 'Monto pago',
  tipoPago: 'Tipo pago',
  bancoAbono: 'Banco abono',
};

const ALLOWED_FIELDS_BY_ENTITY: Record<SiwaEntityType, Set<string>> = {
  proyecto: new Set([
    'cliente',
    'iniciativa',
    'linea',
    'etapa',
    'estado',
    'prioridad',
    'avance',
    'honorarios',
    'facturado',
    'pagado',
    'proximoPagoMonto',
    'fechaProximoPago',
    'estadoCobranza',
    'hitoFacturacion',
    'fechaInicio',
    'fechaEntrega',
    'responsable',
    'proximoPaso',
    'ultimoResumen',
    'driveUrl',
  ]),
  cliente: new Set([
    'empresa',
    'industria',
    'tipoRelacion',
    'contacto',
    'cargo',
    'email',
    'telefono',
    'direccion',
    'mapsUrl',
    'etiquetaGmail',
    'syncContactos',
    'sponsor',
    'responsable',
    'estadoCuenta',
    'notas',
  ]),
  contacto: new Set([
    'clienteId',
    'empresa',
    'nombre',
    'cargo',
    'email',
    'telefono',
    'esPrincipal',
    'syncContactos',
    'notas',
  ]),
  comunicacion: new Set([
    'fecha',
    'cliente',
    'proyecto',
    'canal',
    'sentido',
    'participantes',
    'resumen',
    'acuerdos',
    'proximaAccion',
    'responsable',
    'fechaLimite',
    'estadoRevision',
    'asunto',
  ]),
  hito: new Set([
    'fecha',
    'bloque',
    'cliente',
    'proyecto',
    'tipoEvento',
    'titulo',
    'participantes',
    'estado',
    'notas',
    'ubicacion',
    'mapsUrl',
    'syncCalendar',
  ]),
  tesoreria: new Set([
    'fecha',
    'tipoDocumento',
    'numDocumento',
    'glosa',
    'cliente',
    'proyecto',
    'neto',
    'fechaPago',
    'montoPago',
    'estado',
    'tipoPago',
    'bancoAbono',
    'notas',
  ]),
};

const FINANCIAL_PROYECTO_FIELDS = new Set([
  'honorarios',
  'facturado',
  'pagado',
  'proximoPagoMonto',
  'fechaProximoPago',
  'estadoCobranza',
  'hitoFacturacion',
]);

const NUMERIC_FIELDS = new Set([
  'avance',
  'honorarios',
  'facturado',
  'pagado',
  'proximoPagoMonto',
  'neto',
  'montoPago',
]);

const URL_FIELDS = new Set(['driveUrl', 'mapsUrl']);

function parseJsonObjectArg(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function sanitizeEntityFields(
  entityType: SiwaEntityType,
  rawFields: Record<string, unknown>,
  actor: CrmAccessContext
): Record<string, unknown> {
  const allowed = ALLOWED_FIELDS_BY_ENTITY[entityType];
  const canFinanzas = actorHasModule(actor, 'finanzas');
  const out: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(rawFields)) {
    if (!allowed.has(key) || val === undefined) continue;
    if (entityType === 'proyecto' && !canFinanzas && FINANCIAL_PROYECTO_FIELDS.has(key)) {
      continue;
    }
    if (NUMERIC_FIELDS.has(key)) {
      const n = Number(val);
      out[key] = Number.isFinite(n) ? (key === 'avance' ? Math.max(0, Math.min(100, Math.round(n))) : n) : 0;
    } else if (key === 'esPrincipal') {
      out[key] = Boolean(val);
    } else if (URL_FIELDS.has(key)) {
      out[key] = sanitizeHttpsUrl(String(val || ''));
    } else if (key === 'sentido') {
      out[key] = val === 'generado' ? 'generado' : 'recibido';
    } else if (key === 'estadoRevision') {
      out[key] =
        val === 'por_revisar' || val === 'descartado' ? val : 'aprobado';
    } else {
      out[key] = String(val ?? '').trim();
    }
  }

  return out;
}

function buildFunctionDeclarations(actor: CrmAccessContext): FunctionDeclaration[] {
  const canFinanzas = actorHasModule(actor, 'finanzas');
  const writableEntities: SiwaEntityType[] = (
    ['proyecto', 'cliente', 'contacto', 'comunicacion', 'hito', 'tesoreria'] as SiwaEntityType[]
  ).filter((e) => canMutateEntity(actor, e));

  const declarations: FunctionDeclaration[] = [
    {
      name: 'get_crm_summary',
      description:
        'Obtiene un resumen ejecutivo del estado actual del CRM visible para el usuario: cantidad de proyectos activos, clientes, contactos, comunicaciones pendientes por revisar, próximos hitos y entregables.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          focus: {
            type: Type.STRING,
            description: 'Enfoque opcional: general, pipeline, agenda, bandeja.',
          },
        },
      },
    },
    {
      name: 'get_catalog_options',
      description:
        'Obtiene las listas oficiales de valores permitidos del catálogo del CRM (responsables, estados, etapas, prioridades, líneas de servicio, tipos de evento, canales, estados de cobranza, bancos, etc.). Úsalo antes de crear o editar registros para usar los nombres exactos.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          section: {
            type: Type.STRING,
            description: 'Sección opcional a consultar (ej. all, proyectos, clientes, calendario).',
          },
        },
      },
    },
    {
      name: 'search_proyectos',
      description:
        'Busca y lista proyectos visibles en el CRM filtrando por texto, cliente, estado o responsable.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'Texto a buscar en ID, iniciativa, cliente o resumen.' },
          cliente: { type: Type.STRING, description: 'Nombre de cliente exacto o parcial.' },
          estado: { type: Type.STRING, description: 'Estado del proyecto.' },
          responsable: { type: Type.STRING, description: 'Responsable asignado.' },
          limit: { type: Type.NUMBER, description: 'Máximo de resultados (1-40).' },
        },
      },
    },
    {
      name: 'search_clientes_contactos',
      description:
        'Busca empresas/clientes y sus contactos asociados visibles para el usuario.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'Texto a buscar en empresa, contacto, email o industria.' },
          tipoRelacion: { type: Type.STRING, description: 'Tipo de relación comercial.' },
          estadoCuenta: { type: Type.STRING, description: 'Estado de la cuenta.' },
          includeContacts: { type: Type.BOOLEAN, description: 'Incluir contactos detallados asociados.' },
          limit: { type: Type.NUMBER, description: 'Máximo de resultados (1-40).' },
        },
      },
    },
    {
      name: 'search_comunicaciones',
      description:
        'Busca en la bitácora de comunicaciones y correos/leads visibles para el usuario.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'Texto en resumen, acuerdos, asunto o participantes.' },
          cliente: { type: Type.STRING, description: 'Cliente asociado.' },
          proyecto: { type: Type.STRING, description: 'Proyecto asociado.' },
          estadoRevision: {
            type: Type.STRING,
            description: 'Filtrar por por_revisar, aprobado o descartado.',
          },
          canal: { type: Type.STRING, description: 'Canal (Email, Reunión, WhatsApp, Web, etc.).' },
          limit: { type: Type.NUMBER, description: 'Máximo de resultados (1-40).' },
        },
      },
    },
    {
      name: 'search_calendario',
      description:
        'Busca hitos, reuniones, entregables en roadmap y eventos de calendario visibles para el usuario.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'Texto en título, notas o ubicación.' },
          cliente: { type: Type.STRING, description: 'Cliente asociado.' },
          proyecto: { type: Type.STRING, description: 'Proyecto asociado.' },
          estado: { type: Type.STRING, description: 'Estado del hito.' },
          fromDate: { type: Type.STRING, description: 'Fecha mínima YYYY-MM-DD.' },
          toDate: { type: Type.STRING, description: 'Fecha máxima YYYY-MM-DD.' },
          limit: { type: Type.NUMBER, description: 'Máximo de resultados (1-40).' },
        },
      },
    },
    {
      name: 'search_entregables',
      description:
        'Busca documentos y entregables registrados en carpetas autorizadas para el perfil del usuario.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'Texto en título, categoría o notas.' },
          cliente: { type: Type.STRING, description: 'Cliente asociado.' },
          proyecto: { type: Type.STRING, description: 'Proyecto asociado.' },
          estado: { type: Type.STRING, description: 'Estado del documento.' },
          limit: { type: Type.NUMBER, description: 'Máximo de resultados (1-40).' },
        },
      },
    },
  ];

  if (canFinanzas) {
    declarations.push({
      name: 'search_tesoreria',
      description:
        'Busca movimientos financieros de Tesorería (presupuestos, facturas, pagos y cobranzas).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'Texto en glosa, número documento o notas.' },
          cliente: { type: Type.STRING, description: 'Cliente asociado.' },
          proyecto: { type: Type.STRING, description: 'Proyecto asociado.' },
          estado: { type: Type.STRING, description: 'Estado financiero.' },
          limit: { type: Type.NUMBER, description: 'Máximo de resultados (1-40).' },
        },
      },
    });
  }

  if (writableEntities.length > 0) {
    declarations.push(
      {
        name: 'propose_create_record',
        description:
          'Prepara (SIN ejecutar todavía) la creación de un nuevo registro en el CRM y genera una tarjeta de resumen para que el usuario confirme antes de guardar. Nunca inventes confirmaciones.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            entityType: {
              type: Type.STRING,
              enum: writableEntities,
              description: 'Tipo de registro a crear.',
            },
            summary: {
              type: Type.STRING,
              description: 'Resumen claro en español de la creación propuesta.',
            },
            dataJson: {
              type: Type.STRING,
              description:
                'Objeto JSON serializado con los campos del registro a crear. Ejemplos de claves: proyecto(cliente,iniciativa,linea,etapa,estado,prioridad,avance,fechaInicio,fechaEntrega,responsable,proximoPaso), cliente(empresa,industria,tipoRelacion,contacto,cargo,email,telefono,responsable,estadoCuenta), contacto(empresa,nombre,cargo,email,telefono,esPrincipal), comunicacion(fecha,cliente,proyecto,canal,sentido,participantes,resumen,acuerdos,proximaAccion,responsable,fechaLimite), hito(fecha,bloque,cliente,proyecto,tipoEvento,titulo,participantes,estado,ubicacion,notas)' +
                (canFinanzas
                  ? ', tesoreria(fecha,tipoDocumento,numDocumento,glosa,cliente,proyecto,neto,fechaPago,montoPago,estado,tipoPago,bancoAbono).'
                  : '.'),
            },
          },
          required: ['entityType', 'summary', 'dataJson'],
        },
      },
      {
        name: 'propose_update_record',
        description:
          'Prepara (SIN ejecutar todavía) la edición de un registro existente del CRM identificado por su ID exacto (obtenido previamente con herramientas de búsqueda) y genera una tarjeta comparativa antes/después para que el usuario confirme.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            entityType: {
              type: Type.STRING,
              enum: writableEntities,
              description: 'Tipo de registro a editar.',
            },
            targetId: {
              type: Type.STRING,
              description: 'ID exacto del registro existente (ej. PRJ-001, CLI-002, CON-001, COM-005, HIT-003).',
            },
            summary: {
              type: Type.STRING,
              description: 'Resumen claro en español de los cambios propuestos.',
            },
            updatesJson: {
              type: Type.STRING,
              description: 'Objeto JSON serializado únicamente con los campos a actualizar.',
            },
          },
          required: ['entityType', 'targetId', 'summary', 'updatesJson'],
        },
      },
      {
        name: 'propose_delete_record',
        description:
          'Prepara (SIN ejecutar todavía) la eliminación de un registro existente identificado por su ID exacto. Requiere siempre tarjeta de resumen y confirmación explícita del usuario.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            entityType: {
              type: Type.STRING,
              enum: writableEntities,
              description: 'Tipo de registro a eliminar.',
            },
            targetId: {
              type: Type.STRING,
              description: 'ID exacto del registro a eliminar.',
            },
            summary: {
              type: Type.STRING,
              description: 'Resumen claro en español indicando exactamente qué registro se eliminará.',
            },
            reason: {
              type: Type.STRING,
              description: 'Motivo breve de la eliminación.',
            },
          },
          required: ['entityType', 'targetId', 'summary'],
        },
      }
    );
  }

  return declarations;
}

function buildSystemInstruction(actor: CrmAccessContext, activeView?: NavViewId): string {
  const canFinanzas = actorHasModule(actor, 'finanzas');
  const todayIso = new Date().toISOString().slice(0, 10);
  const scopeLabel = actor.isAdmin || actor.scope === 'all' ? 'Toda la cartera' : 'Solo registros asignados';

  return [
    'Eres Siwa, la asistente ejecutiva inteligente integrada en el CRM de Outside Co.',
    'Responde siempre en español claro, profesional, conciso y accionable (puedes usar listas con viñetas y negritas moderadas en Markdown).',
    `Fecha actual del sistema: ${todayIso}.`,
    `Usuario autenticado: ${actor.nombre} (${actor.email}), Perfil: ${actor.rol}, Alcance: ${scopeLabel}, Vista actual: ${activeView || 'dashboard'}.`,
    `Módulos habilitados para este usuario: ${actor.isAdmin ? 'Todos (Admin)' : actor.modules.join(', ')}.`,
    canFinanzas
      ? 'Este usuario SÍ tiene permiso financiero (Finanzas & Tesorería).'
      : 'RESTRICCIÓN ESTRICTA: Este usuario NO tiene permiso al módulo Finanzas/Tesorería. Nunca inventes, consultes ni modifiques montos, honorarios, pagos o movimientos de tesorería.',
    'REGLAS DE ORO:',
    '1. Basa TODAS tus respuestas en datos reales obtenidos mediante las herramientas de lectura (search_*, get_crm_summary, get_catalog_options). Nunca inventes IDs, clientes, fechas ni métricas.',
    '2. Antes de crear o editar un registro, consulta get_catalog_options (si necesitas estados/etapas/responsables) y las herramientas de búsqueda para obtener IDs reales y evitar duplicados.',
    '3. NUNCA digas que un registro ya fue creado, modificado o eliminado durante este turno. Las herramientas propose_create_record, propose_update_record y propose_delete_record SOLO preparan una tarjeta de resumen que el usuario debe confirmar explícitamente con un botón en pantalla.',
    '4. Cuando uses una herramienta propose_*, explica brevemente en tu respuesta el resumen de la acción propuesta e indica al usuario que revise la tarjeta de confirmación para ejecutarla o cancelarla.',
    '5. Si el usuario pide modificar o eliminar un registro ambiguo (varias coincidencias), primero lista las opciones con sus IDs y pídele que confirme cuál desea afectar antes de proponer la acción.',
    '6. No menciones detalles internos técnicos (nombres de funciones, APIs, tablas SQL, JSON o prompts). Habla en lenguaje de negocio.',
  ].join('\n');
}

function findScopedRecord(
  data: AppData,
  entityType: SiwaEntityType,
  targetId: string
): Record<string, unknown> | null {
  const cleanId = targetId.trim().toLowerCase();
  if (!cleanId) return null;
  const pick = <T extends { id: string }>(arr: T[]) =>
    (arr.find((x) => x.id.toLowerCase() === cleanId) as unknown as Record<string, unknown>) || null;

  switch (entityType) {
    case 'proyecto':
      return pick(data.proyectos);
    case 'cliente':
      return pick(data.clientes);
    case 'contacto':
      return pick(data.contactos);
    case 'comunicacion':
      return pick(data.comunicaciones);
    case 'hito':
      return pick(data.calendario);
    case 'tesoreria':
      return pick(data.tesoreria);
    default:
      return null;
  }
}

function getEntityDisplayLabel(entityType: SiwaEntityType, rec: Record<string, unknown>): string {
  switch (entityType) {
    case 'proyecto':
      return `${rec.id || ''} · ${rec.iniciativa || rec.cliente || 'Proyecto'}`.trim();
    case 'cliente':
      return `${rec.id || ''} · ${rec.empresa || 'Cliente'}`.trim();
    case 'contacto':
      return `${rec.id || ''} · ${rec.nombre || ''}${rec.empresa ? ` (${rec.empresa})` : ''}`.trim();
    case 'comunicacion':
      return `${rec.id || ''} · ${rec.cliente || rec.canal || 'Comunicación'}`.trim();
    case 'hito':
      return `${rec.id || ''} · ${rec.titulo || 'Hito'}`.trim();
    case 'tesoreria':
      return `${rec.id || ''} · ${rec.glosa || rec.cliente || 'Movimiento'}`.trim();
    default:
      return String(rec.id || ENTITY_DISPLAY_NAME[entityType]);
  }
}

function toProposalFields(
  entityType: SiwaEntityType,
  payload: Record<string, unknown>,
  existing?: Record<string, unknown> | null
): SiwaProposalField[] {
  const fields: SiwaProposalField[] = [];
  for (const [key, val] of Object.entries(payload)) {
    const label = FIELD_LABELS[key] || key;
    const isMoney =
      key === 'honorarios' ||
      key === 'facturado' ||
      key === 'pagado' ||
      key === 'proximoPagoMonto' ||
      key === 'neto' ||
      key === 'montoPago';
    const fmt = (v: unknown) => (isMoney && v !== undefined && v !== null && v !== '' ? formatMoney(v) : formatFieldVal(v));
    if (existing) {
      const prev = existing[key];
      if (formatFieldVal(prev) === formatFieldVal(val)) continue;
      fields.push({
        label,
        before: fmt(prev),
        value: fmt(val),
      });
    } else {
      fields.push({
        label,
        value: fmt(val),
      });
    }
  }
  if (fields.length === 0 && existing) {
    fields.push({
      label: ENTITY_DISPLAY_NAME[entityType],
      value: getEntityDisplayLabel(entityType, existing),
    });
  }
  return fields.slice(0, 12);
}

export async function runSiwaChatTurn(params: {
  uid: string;
  actor: CrmAccessContext;
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  activeView?: NavViewId;
}): Promise<{
  reply: string;
  proposals: SiwaActionProposal[];
}> {
  const cleanMessage = String(params.message || '').trim();
  if (!cleanMessage) {
    throw new SiwaAgentError('Escribe una consulta o instrucción para Siwa.', 400);
  }
  if (cleanMessage.length > 4000) {
    throw new SiwaAgentError('El mensaje es demasiado largo (máx. 4000 caracteres).', 400);
  }

  const ai = getGeminiClient();
  const { actor, uid } = params;
  const canFinanzas = actorHasModule(actor, 'finanzas');
  const declarations = buildFunctionDeclarations(actor);
  const systemInstruction = buildSystemInstruction(actor, params.activeView);

  const historyEntries = Array.isArray(params.history) ? params.history.slice(-12) : [];
  const contents: Content[] = historyEntries
    .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.text === 'string' && h.text.trim())
    .map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.text.trim().slice(0, 3000) }],
    }));

  contents.push({
    role: 'user',
    parts: [{ text: cleanMessage }],
  });

  const stagedProposals: SiwaActionProposal[] = [];

  const handleFunctionCall = async (
    fnName: string,
    args: Record<string, unknown>
  ): Promise<Record<string, unknown>> => {
    const scoped = await getScopedCrmContext(actor);
    const data = scoped.data;

    switch (fnName) {
      case 'get_crm_summary': {
        const today = new Date().toISOString().slice(0, 10);
        const upcomingHitos = data.calendario
          .filter((h) => h.fecha >= today && h.estado !== 'Completado' && h.estado !== 'Cancelado')
          .slice(0, 5)
          .map((h) => ({ id: h.id, fecha: h.fecha, bloque: h.bloque, titulo: h.titulo, cliente: h.cliente, estado: h.estado }));
        const porRevisar = data.comunicaciones.filter((m) => m.estadoRevision === 'por_revisar').length;
        const proyectosPorEstado: Record<string, number> = {};
        for (const p of data.proyectos) {
          proyectosPorEstado[p.estado] = (proyectosPorEstado[p.estado] || 0) + 1;
        }
        const summary: Record<string, unknown> = {
          proyectosTotal: data.proyectos.length,
          proyectosPorEstado,
          clientesTotal: data.clientes.length,
          contactosTotal: data.contactos.length,
          comunicacionesTotal: data.comunicaciones.length,
          comunicacionesPorRevisar: porRevisar,
          entregablesTotal: data.entregables.length,
          hitosTotal: data.calendario.length,
          proximosHitos: upcomingHitos,
        };
        if (canFinanzas) {
          const totalHonorarios = data.proyectos.reduce((acc, p) => acc + Number(p.honorarios || 0), 0);
          const totalPagado = data.proyectos.reduce((acc, p) => acc + Number(p.pagado || 0), 0);
          const tesoreriaPendiente = data.tesoreria
            .filter((t) => t.estado === 'Facturado x Pagar' || t.estado === 'Aprobado x Facturar')
            .reduce((acc, t) => acc + Number(t.neto || 0), 0);
          summary.finanzas = {
            movimientosTesoreria: data.tesoreria.length,
            totalHonorariosProyectos: totalHonorarios,
            totalPagadoProyectos: totalPagado,
            saldoPendienteTesoreria: tesoreriaPendiente,
          };
        }
        return summary;
      }

      case 'get_catalog_options': {
        const opts = data.sheetOptions || DEFAULT_CATALOG_FALLBACKS;
        const safeOpts: Record<string, unknown> = {
          responsables: opts.responsables || [],
          estadosProyecto: opts.estados || [],
          etapasProyecto: opts.etapas || [],
          prioridades: opts.prioridades || [],
          lineasServicio: opts.lineas || [],
          tiposEvento: opts.tiposEvento || [],
          canales: opts.canales || [],
          estadosHito: opts.estadosHito || [],
          tiposRelacionCliente: opts.tiposRelacion || [],
          estadosCuentaCliente: opts.estadosCuenta || [],
          ubicaciones: opts.ubicaciones || [],
        };
        if (canFinanzas) {
          safeOpts.estadosCobranza = opts.estadosCobranza || [];
          safeOpts.tiposDocumento = opts.tiposDocumento || [];
          safeOpts.tiposPago = opts.tiposPago || [];
          safeOpts.bancos = opts.bancos || [];
        }
        return safeOpts;
      }

      case 'search_proyectos': {
        const q = String(args.query || '').trim();
        const cli = String(args.cliente || '').trim();
        const est = String(args.estado || '').trim();
        const resp = String(args.responsable || '').trim();
        const limit = clampLimit(args.limit, 20);
        const matches = data.proyectos
          .filter(
            (p) =>
              (!q ||
                includesFold(p.id, q) ||
                includesFold(p.iniciativa, q) ||
                includesFold(p.cliente, q) ||
                includesFold(p.proximoPaso, q) ||
                includesFold(p.ultimoResumen, q)) &&
              includesFold(p.cliente, cli) &&
              includesFold(p.estado, est) &&
              includesFold(p.responsable, resp)
          )
          .slice(0, limit)
          .map((p) => {
            const base: Record<string, unknown> = {
              id: p.id,
              cliente: p.cliente,
              iniciativa: p.iniciativa,
              linea: p.linea,
              etapa: p.etapa,
              estado: p.estado,
              prioridad: p.prioridad,
              avance: p.avance,
              fechaInicio: p.fechaInicio,
              fechaEntrega: p.fechaEntrega,
              responsable: p.responsable,
              proximoPaso: p.proximoPaso,
              ultimoResumen: p.ultimoResumen,
            };
            if (canFinanzas) {
              base.honorarios = p.honorarios;
              base.facturado = p.facturado;
              base.pagado = p.pagado;
              base.estadoCobranza = p.estadoCobranza;
              base.proximoPagoMonto = p.proximoPagoMonto;
              base.fechaProximoPago = p.fechaProximoPago;
            }
            return base;
          });
        return { total: matches.length, proyectos: matches };
      }

      case 'search_clientes_contactos': {
        const q = String(args.query || '').trim();
        const tipo = String(args.tipoRelacion || '').trim();
        const est = String(args.estadoCuenta || '').trim();
        const includeContacts = args.includeContacts !== false;
        const limit = clampLimit(args.limit, 20);
        const matches = data.clientes
          .filter(
            (c) =>
              (!q ||
                includesFold(c.id, q) ||
                includesFold(c.empresa, q) ||
                includesFold(c.contacto, q) ||
                includesFold(c.email, q) ||
                includesFold(c.industria, q)) &&
              includesFold(c.tipoRelacion, tipo) &&
              includesFold(c.estadoCuenta, est)
          )
          .slice(0, limit)
          .map((c) => ({
            id: c.id,
            empresa: c.empresa,
            industria: c.industria,
            tipoRelacion: c.tipoRelacion,
            contacto: c.contacto,
            cargo: c.cargo,
            email: c.email,
            telefono: c.telefono,
            responsable: c.responsable,
            sponsor: c.sponsor,
            estadoCuenta: c.estadoCuenta,
            notas: c.notas,
          }));

        const contacts = includeContacts
          ? data.contactos
              .filter(
                (ct) =>
                  !q ||
                  includesFold(ct.id, q) ||
                  includesFold(ct.nombre, q) ||
                  includesFold(ct.empresa, q) ||
                  includesFold(ct.email, q)
              )
              .slice(0, limit)
              .map((ct) => ({
                id: ct.id,
                clienteId: ct.clienteId,
                empresa: ct.empresa,
                nombre: ct.nombre,
                cargo: ct.cargo,
                email: ct.email,
                telefono: ct.telefono,
                esPrincipal: ct.esPrincipal,
              }))
          : [];
        return { clientes: matches, contactos: contacts };
      }

      case 'search_comunicaciones': {
        const q = String(args.query || '').trim();
        const cli = String(args.cliente || '').trim();
        const proy = String(args.proyecto || '').trim();
        const rev = String(args.estadoRevision || '').trim();
        const canal = String(args.canal || '').trim();
        const limit = clampLimit(args.limit, 20);
        const matches = data.comunicaciones
          .filter(
            (m) =>
              (!q ||
                includesFold(m.id, q) ||
                includesFold(m.resumen, q) ||
                includesFold(m.acuerdos, q) ||
                includesFold(m.asunto, q) ||
                includesFold(m.participantes, q)) &&
              includesFold(m.cliente, cli) &&
              includesFold(m.proyecto, proy) &&
              (!rev || m.estadoRevision === rev) &&
              includesFold(m.canal, canal)
          )
          .slice(0, limit)
          .map((m) => ({
            id: m.id,
            fecha: m.fecha,
            cliente: m.cliente,
            proyecto: m.proyecto,
            canal: m.canal,
            sentido: m.sentido,
            participantes: m.participantes,
            resumen: m.resumen,
            acuerdos: m.acuerdos,
            proximaAccion: m.proximaAccion,
            responsable: m.responsable,
            fechaLimite: m.fechaLimite,
            estadoRevision: m.estadoRevision,
          }));
        return { total: matches.length, comunicaciones: matches };
      }

      case 'search_calendario': {
        const q = String(args.query || '').trim();
        const cli = String(args.cliente || '').trim();
        const proy = String(args.proyecto || '').trim();
        const est = String(args.estado || '').trim();
        const fromDate = String(args.fromDate || '').trim();
        const toDate = String(args.toDate || '').trim();
        const limit = clampLimit(args.limit, 25);
        const matches = data.calendario
          .filter(
            (h) =>
              (!q ||
                includesFold(h.id, q) ||
                includesFold(h.titulo, q) ||
                includesFold(h.notas, q) ||
                includesFold(h.ubicacion, q)) &&
              includesFold(h.cliente, cli) &&
              includesFold(h.proyecto, proy) &&
              includesFold(h.estado, est) &&
              (!fromDate || h.fecha >= fromDate) &&
              (!toDate || h.fecha <= toDate)
          )
          .slice(0, limit)
          .map((h) => ({
            id: h.id,
            fecha: h.fecha,
            bloque: h.bloque,
            cliente: h.cliente,
            proyecto: h.proyecto,
            tipoEvento: h.tipoEvento,
            titulo: h.titulo,
            participantes: h.participantes,
            estado: h.estado,
            ubicacion: h.ubicacion,
            notas: h.notas,
          }));
        return { total: matches.length, hitos: matches };
      }

      case 'search_entregables': {
        const q = String(args.query || '').trim();
        const cli = String(args.cliente || '').trim();
        const proy = String(args.proyecto || '').trim();
        const est = String(args.estado || '').trim();
        const limit = clampLimit(args.limit, 20);
        const matches = data.entregables
          .filter(
            (d) =>
              (!q ||
                includesFold(d.id, q) ||
                includesFold(d.titulo, q) ||
                includesFold(d.categoria, q) ||
                includesFold(d.notas, q)) &&
              includesFold(d.cliente, cli) &&
              includesFold(d.proyecto, proy) &&
              includesFold(d.estado, est)
          )
          .slice(0, limit)
          .map((d) => ({
            id: d.id,
            cliente: d.cliente,
            proyecto: d.proyecto,
            categoria: d.categoria,
            titulo: d.titulo,
            version: d.version,
            estado: d.estado,
            fecha: d.fecha,
            responsable: d.responsable,
            folderPath: d.folderPath,
          }));
        return { total: matches.length, entregables: matches };
      }

      case 'search_tesoreria': {
        if (!canFinanzas) {
          return { ok: false, error: 'Tu perfil no tiene acceso al módulo de Finanzas & Tesorería.' };
        }
        const q = String(args.query || '').trim();
        const cli = String(args.cliente || '').trim();
        const proy = String(args.proyecto || '').trim();
        const est = String(args.estado || '').trim();
        const limit = clampLimit(args.limit, 25);
        const matches = data.tesoreria
          .filter(
            (t) =>
              (!q ||
                includesFold(t.id, q) ||
                includesFold(t.glosa, q) ||
                includesFold(t.numDocumento, q) ||
                includesFold(t.notas, q)) &&
              includesFold(t.cliente, cli) &&
              includesFold(t.proyecto, proy) &&
              includesFold(t.estado, est)
          )
          .slice(0, limit)
          .map((t) => ({
            id: t.id,
            fecha: t.fecha,
            tipoDocumento: t.tipoDocumento,
            numDocumento: t.numDocumento,
            glosa: t.glosa,
            cliente: t.cliente,
            proyecto: t.proyecto,
            neto: t.neto,
            fechaPago: t.fechaPago,
            montoPago: t.montoPago,
            estado: t.estado,
            tipoPago: t.tipoPago,
            bancoAbono: t.bancoAbono,
          }));
        return { total: matches.length, movimientos: matches };
      }

      case 'propose_create_record': {
        const entityType = String(args.entityType || '').trim() as SiwaEntityType;
        const summary = String(args.summary || '').trim();
        const parsedObj = parseJsonObjectArg(args.dataJson);
        if (!ALLOWED_FIELDS_BY_ENTITY[entityType]) {
          return { ok: false, error: 'Tipo de registro inválido.' };
        }
        if (!canMutateEntity(actor, entityType)) {
          return {
            ok: false,
            error: `Tu perfil no tiene permisos para crear registros de ${ENTITY_DISPLAY_NAME[entityType]}.`,
          };
        }
        if (!parsedObj) {
          return { ok: false, error: 'Formato de datos inválido para crear el registro.' };
        }
        const cleanPayload = sanitizeEntityFields(entityType, parsedObj, actor);

        if (entityType === 'proyecto') {
          if (!String(cleanPayload.cliente || '').trim() || !String(cleanPayload.iniciativa || '').trim()) {
            return { ok: false, error: 'Para crear un proyecto se requiere cliente e iniciativa.' };
          }
          if (actor.scope === 'assigned' && !String(cleanPayload.responsable || '').trim()) {
            cleanPayload.responsable = actor.nombre;
          }
        } else if (entityType === 'cliente') {
          if (!String(cleanPayload.empresa || '').trim()) {
            return { ok: false, error: 'Para crear un cliente se requiere el nombre de la empresa.' };
          }
          if (actor.scope === 'assigned' && !String(cleanPayload.responsable || '').trim()) {
            cleanPayload.responsable = actor.nombre;
          }
        } else if (entityType === 'contacto') {
          if (!String(cleanPayload.nombre || '').trim() || !String(cleanPayload.empresa || '').trim()) {
            return { ok: false, error: 'Para crear un contacto se requiere nombre y empresa.' };
          }
          if (!actor.isAdmin && actor.scope === 'assigned') {
            const empLow = String(cleanPayload.empresa || '').trim().toLowerCase();
            const cid = String(cleanPayload.clienteId || '').trim();
            if (!(cid && scoped.visibleClientIds.has(cid)) && !scoped.visibleClientNames.has(empLow)) {
              return { ok: false, error: 'Solo puedes crear contactos para clientes asignados a tu perfil.' };
            }
          }
        } else if (entityType === 'comunicacion') {
          if (!String(cleanPayload.resumen || '').trim()) {
            return { ok: false, error: 'Para registrar una comunicación se requiere el resumen.' };
          }
          if (actor.scope === 'assigned' && !String(cleanPayload.responsable || '').trim()) {
            cleanPayload.responsable = actor.nombre;
          }
        } else if (entityType === 'hito') {
          if (!String(cleanPayload.titulo || '').trim()) {
            return { ok: false, error: 'Para crear un hito se requiere el título.' };
          }
          if (!String(cleanPayload.fecha || '').trim()) {
            cleanPayload.fecha = new Date().toISOString().slice(0, 10);
          }
          if (actor.scope === 'assigned' && !String(cleanPayload.participantes || '').trim()) {
            cleanPayload.participantes = actor.nombre;
          }
        } else if (entityType === 'tesoreria') {
          if (!String(cleanPayload.glosa || '').trim() && !String(cleanPayload.cliente || '').trim()) {
            return { ok: false, error: 'Para crear un movimiento de tesorería se requiere glosa o cliente.' };
          }
        }

        const entityLabel =
          String(
            cleanPayload.iniciativa ||
              cleanPayload.empresa ||
              cleanPayload.nombre ||
              cleanPayload.titulo ||
              cleanPayload.glosa ||
              cleanPayload.cliente ||
              ENTITY_DISPLAY_NAME[entityType]
          ).trim();

        prunePendingProposals();
        const proposalId = crypto.randomUUID();
        const fields = toProposalFields(entityType, cleanPayload, null);
        const proposal: PendingProposal = {
          proposalId,
          uid,
          actorEmail: actor.email,
          action: 'create',
          entityType,
          entityLabel,
          summary: summary || `Crear ${ENTITY_DISPLAY_NAME[entityType]}: ${entityLabel}`,
          payload: cleanPayload,
          fields,
          isDestructive: false,
          expiresAt: Date.now() + PROPOSAL_TTL_MS,
        };
        pendingProposals.set(proposalId, proposal);
        stagedProposals.push({
          proposalId,
          action: 'create',
          entityType,
          entityLabel,
          summary: proposal.summary,
          fields,
          isDestructive: false,
          status: 'pending',
        });

        return {
          ok: true,
          status: 'pending_confirmation',
          proposalId,
          message:
            'Propuesta de creación registrada y enviada a la tarjeta de confirmación. Aún NO se ha guardado en la base de datos.',
        };
      }

      case 'propose_update_record': {
        const entityType = String(args.entityType || '').trim() as SiwaEntityType;
        const targetId = String(args.targetId || '').trim();
        const summary = String(args.summary || '').trim();
        const parsedUpdates = parseJsonObjectArg(args.updatesJson);
        if (!ALLOWED_FIELDS_BY_ENTITY[entityType]) {
          return { ok: false, error: 'Tipo de registro inválido.' };
        }
        if (!canMutateEntity(actor, entityType)) {
          return {
            ok: false,
            error: `Tu perfil no tiene permisos para editar ${ENTITY_DISPLAY_NAME[entityType]}.`,
          };
        }
        if (!targetId) {
          return { ok: false, error: 'Debes indicar el ID exacto del registro a editar.' };
        }
        const existing = findScopedRecord(data, entityType, targetId);
        if (!existing) {
          return {
            ok: false,
            error: `No se encontró el registro ${targetId} dentro de tus permisos actuales.`,
          };
        }
        if (!parsedUpdates) {
          return { ok: false, error: 'Formato inválido de campos a actualizar.' };
        }
        const cleanUpdates = sanitizeEntityFields(entityType, parsedUpdates, actor);
        const fields = toProposalFields(entityType, cleanUpdates, existing);
        if (Object.keys(cleanUpdates).length === 0 || fields.length === 0) {
          return { ok: false, error: 'No se detectaron cambios válidos para aplicar.' };
        }

        const exactId = String(existing.id);
        const entityLabel = getEntityDisplayLabel(entityType, existing);
        prunePendingProposals();
        const proposalId = crypto.randomUUID();
        const proposal: PendingProposal = {
          proposalId,
          uid,
          actorEmail: actor.email,
          action: 'update',
          entityType,
          entityLabel,
          targetId: exactId,
          summary: summary || `Actualizar ${entityLabel}`,
          payload: cleanUpdates,
          fields,
          isDestructive: false,
          expiresAt: Date.now() + PROPOSAL_TTL_MS,
        };
        pendingProposals.set(proposalId, proposal);
        stagedProposals.push({
          proposalId,
          action: 'update',
          entityType,
          entityLabel,
          targetId: exactId,
          summary: proposal.summary,
          fields,
          isDestructive: false,
          status: 'pending',
        });

        return {
          ok: true,
          status: 'pending_confirmation',
          proposalId,
          message:
            'Propuesta de actualización registrada y enviada a la tarjeta de confirmación. Aún NO se ha aplicado en la base de datos.',
        };
      }

      case 'propose_delete_record': {
        const entityType = String(args.entityType || '').trim() as SiwaEntityType;
        const targetId = String(args.targetId || '').trim();
        const summary = String(args.summary || '').trim();
        const reason = String(args.reason || '').trim();
        if (!ALLOWED_FIELDS_BY_ENTITY[entityType]) {
          return { ok: false, error: 'Tipo de registro inválido.' };
        }
        if (!canMutateEntity(actor, entityType)) {
          return {
            ok: false,
            error: `Tu perfil no tiene permisos para eliminar ${ENTITY_DISPLAY_NAME[entityType]}.`,
          };
        }
        if (!targetId) {
          return { ok: false, error: 'Debes indicar el ID exacto del registro a eliminar.' };
        }
        const existing = findScopedRecord(data, entityType, targetId);
        if (!existing) {
          return {
            ok: false,
            error: `No se encontró el registro ${targetId} dentro de tus permisos actuales.`,
          };
        }

        const exactId = String(existing.id);
        const entityLabel = getEntityDisplayLabel(entityType, existing);
        const fields: SiwaProposalField[] = [
          { label: 'ID del registro', value: exactId },
          { label: ENTITY_DISPLAY_NAME[entityType], value: entityLabel },
        ];
        if (existing.cliente) fields.push({ label: 'Cliente', value: String(existing.cliente) });
        if (existing.empresa) fields.push({ label: 'Empresa', value: String(existing.empresa) });
        if (existing.fecha) fields.push({ label: 'Fecha', value: String(existing.fecha) });
        if (reason) fields.push({ label: 'Motivo', value: reason });

        prunePendingProposals();
        const proposalId = crypto.randomUUID();
        const proposal: PendingProposal = {
          proposalId,
          uid,
          actorEmail: actor.email,
          action: 'delete',
          entityType,
          entityLabel,
          targetId: exactId,
          summary: summary || `Eliminar ${entityLabel}`,
          payload: reason ? { reason } : {},
          fields,
          isDestructive: true,
          expiresAt: Date.now() + PROPOSAL_TTL_MS,
        };
        pendingProposals.set(proposalId, proposal);
        stagedProposals.push({
          proposalId,
          action: 'delete',
          entityType,
          entityLabel,
          targetId: exactId,
          summary: proposal.summary,
          fields,
          isDestructive: true,
          status: 'pending',
        });

        return {
          ok: true,
          status: 'pending_confirmation',
          proposalId,
          message:
            'Propuesta de eliminación registrada y enviada a la tarjeta de confirmación. El registro NO ha sido eliminado todavía.',
        };
      }

      default:
        return { ok: false, error: `Herramienta desconocida: ${fnName}` };
    }
  };

  let finalReply = '';

  try {
    for (let step = 0; step < MAX_TOOL_TURNS; step++) {
      const response: GenerateContentResponse = await ai.models.generateContent({
        model: SIWA_MODEL,
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: declarations }],
        },
      });

      const candidateContent = response.candidates?.[0]?.content;
      const functionCalls = response.functionCalls;

      if (!functionCalls || functionCalls.length === 0) {
        finalReply = (response.text || '').trim();
        break;
      }

      if (candidateContent) {
        contents.push(candidateContent);
      }

      const responseParts: Part[] = [];
      for (const call of functionCalls) {
        const result = await handleFunctionCall(
          call.name || '',
          ((call.args || {}) as Record<string, unknown>) || {}
        );
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name || 'unknown',
            response: result,
          },
        });
      }

      contents.push({
        role: 'user',
        parts: responseParts,
      });
    }

    if (!finalReply) {
      if (stagedProposals.length > 0) {
        finalReply =
          'He preparado el resumen de la acción solicitada. Revísalo en la tarjeta de confirmación antes de ejecutarla.';
      } else {
        const finalResp = await ai.models.generateContent({
          model: SIWA_MODEL,
          contents,
          config: { systemInstruction },
        });
        finalReply =
          (finalResp.text || '').trim() ||
          'No pude completar una respuesta en este intento. Por favor reformula tu consulta.';
      }
    }

    return {
      reply: finalReply,
      proposals: stagedProposals,
    };
  } catch (err: unknown) {
    if (err instanceof SiwaAgentError) throw err;
    const msg = err instanceof Error ? err.message : String(err || '');
    const status = (err as { status?: number })?.status;
    console.error('Siwa Gemini error:', err);
    if (status === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      throw new SiwaAgentError(
        'Siwa alcanzó temporalmente el límite de consultas. Intenta nuevamente en unos segundos.',
        429,
        'RATE_LIMIT'
      );
    }
    if (status === 401 || status === 403 || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
      throw new SiwaAgentError(
        'La credencial del modelo de IA no es válida o no tiene permisos activos.',
        502,
        'GEMINI_AUTH_ERROR'
      );
    }
    throw new SiwaAgentError(
      'Ocurrió un error al consultar a Siwa. Intenta nuevamente.',
      502,
      'GEMINI_ERROR'
    );
  }
}

export async function executeConfirmedSiwaProposal(params: {
  proposalId: string;
  action: 'confirm' | 'cancel';
  uid: string;
  actor: CrmAccessContext;
  workspaceToken?: string;
}): Promise<{
  ok: boolean;
  cancelled?: boolean;
  message: string;
  data?: AppData;
}> {
  prunePendingProposals();
  const proposal = pendingProposals.get(params.proposalId);
  if (!proposal) {
    throw new SiwaAgentError(
      'Esta solicitud expiró o ya fue procesada. Pídele a Siwa que la genere nuevamente.',
      404,
      'PROPOSAL_NOT_FOUND'
    );
  }

  if (proposal.uid !== params.uid) {
    throw new SiwaAgentError(
      'No tienes permiso para confirmar una acción solicitada por otro usuario.',
      403,
      'PROPOSAL_FORBIDDEN'
    );
  }

  if (params.action === 'cancel') {
    pendingProposals.delete(params.proposalId);
    return {
      ok: true,
      cancelled: true,
      message: `Acción cancelada: ${proposal.summary}`,
    };
  }

  if (!canMutateEntity(params.actor, proposal.entityType)) {
    pendingProposals.delete(params.proposalId);
    throw new SiwaAgentError(
      `Tu perfil ya no tiene permisos sobre ${ENTITY_DISPLAY_NAME[proposal.entityType]}.`,
      403
    );
  }

  // Re-verify scoped record existence and ownership before executing
  const scoped = await getScopedCrmContext(params.actor);
  if (proposal.action === 'update' || proposal.action === 'delete') {
    if (!proposal.targetId || !findScopedRecord(scoped.data, proposal.entityType, proposal.targetId)) {
      pendingProposals.delete(params.proposalId);
      throw new SiwaAgentError(
        'El registro ya no existe o quedó fuera de tu alcance de acceso.',
        403
      );
    }
  }

  // Consume one-time proposal token before mutating DB to prevent duplicate execution
  pendingProposals.delete(params.proposalId);

  const canFinanzas = actorHasModule(params.actor, 'finanzas');
  let resultMessage = '';

  if (proposal.action === 'create') {
    const cleanPayload = sanitizeEntityFields(proposal.entityType, proposal.payload, params.actor);
    const siwaAudit = {
      actorEmail: params.actor.email,
      actorName: `${params.actor.nombre || params.actor.email} (via Siwa)`,
      source: 'siwa' as const,
    };

    switch (proposal.entityType) {
      case 'proyecto': {
        if (!canFinanzas) {
          cleanPayload.honorarios = 0;
          cleanPayload.facturado = 0;
          cleanPayload.pagado = 0;
          cleanPayload.proximoPagoMonto = 0;
          cleanPayload.fechaProximoPago = '';
          cleanPayload.estadoCobranza = '';
          cleanPayload.hitoFacturacion = '';
        }
        if (params.actor.scope === 'assigned' && !String(cleanPayload.responsable || '').trim()) {
          cleanPayload.responsable = params.actor.nombre;
        }
        const created = await createProyectoRecord(
          cleanPayload as Partial<Proyecto> & { cliente: string; iniciativa: string },
          siwaAudit
        );
        resultMessage = `Siwa creó el proyecto ${created.id} (${created.iniciativa}).`;
        break;
      }

      case 'cliente': {
        if (params.actor.scope === 'assigned' && !String(cleanPayload.responsable || '').trim()) {
          cleanPayload.responsable = params.actor.nombre;
        }
        const created = await createClienteRecord(
          cleanPayload as Partial<Cliente> & { empresa: string },
          siwaAudit
        );
        resultMessage = `Siwa creó el cliente ${created.id} (${created.empresa}).`;
        break;
      }

      case 'contacto': {
        if (!params.actor.isAdmin && params.actor.scope === 'assigned') {
          const empLow = String(cleanPayload.empresa || '').trim().toLowerCase();
          const cid = String(cleanPayload.clienteId || '').trim();
          if (!(cid && scoped.visibleClientIds.has(cid)) && !scoped.visibleClientNames.has(empLow)) {
            throw new SiwaAgentError('Solo puedes crear contactos para clientes asignados.', 403);
          }
        }
        const created = await createContactoRecord(
          cleanPayload as Partial<Contacto> & { nombre: string; empresa: string },
          siwaAudit
        );
        resultMessage = `Siwa creó el contacto ${created.id} (${created.nombre}).`;
        break;
      }

      case 'comunicacion': {
        cleanPayload.ownerEmail = params.actor.email;
        if (params.actor.scope === 'assigned' && !String(cleanPayload.responsable || '').trim()) {
          cleanPayload.responsable = params.actor.nombre;
        }
        const created = await createComunicacionRecord(cleanPayload as Partial<Comunicacion>, siwaAudit);
        resultMessage = `Siwa registró la comunicación ${created.id}.`;
        break;
      }

      case 'hito': {
        if (params.actor.scope === 'assigned' && !String(cleanPayload.participantes || '').trim()) {
          cleanPayload.participantes = params.actor.nombre;
        }
        let created = await createHitoRecord(cleanPayload as Partial<Hito>, siwaAudit);
        if (params.workspaceToken && created.syncCalendar !== 'Solo CRM') {
          try {
            const googleEventId = await upsertCalendarEventForHito(params.workspaceToken, created, siwaAudit);
            if (googleEventId) {
              created = { ...created, googleEventId, syncCalendar: 'Sincronizado' };
            }
          } catch (err) {
            console.warn('Siwa Calendar upsert skipped:', err);
          }
        }
        resultMessage = `Siwa creó el hito ${created.id} (${created.titulo}).`;
        break;
      }

      case 'tesoreria': {
        const created = await createTesoreriaRecord(cleanPayload as Partial<MovimientoTesoreria>, siwaAudit);
        resultMessage = `Siwa creó el movimiento ${created.id} en Tesorería.`;
        break;
      }
    }
  } else if (proposal.action === 'update') {
    const targetId = proposal.targetId!;
    const cleanUpdates = sanitizeEntityFields(proposal.entityType, proposal.payload, params.actor);
    const siwaAudit = {
      actorEmail: params.actor.email,
      actorName: `${params.actor.nombre || params.actor.email} (via Siwa)`,
      source: 'siwa' as const,
    };

    switch (proposal.entityType) {
      case 'proyecto':
        await updateProyectoRecord(targetId, cleanUpdates as Partial<Proyecto>, siwaAudit);
        resultMessage = `Siwa actualizó el proyecto ${targetId}.`;
        break;
      case 'cliente':
        await updateClienteRecord(targetId, cleanUpdates as Partial<Cliente>, siwaAudit);
        resultMessage = `Siwa actualizó el cliente ${targetId}.`;
        break;
      case 'contacto':
        await updateContactoRecord(targetId, cleanUpdates as Partial<Contacto>, siwaAudit);
        resultMessage = `Siwa actualizó el contacto ${targetId}.`;
        break;
      case 'comunicacion':
        await updateComunicacionRecord(targetId, cleanUpdates as Partial<Comunicacion>, siwaAudit);
        resultMessage = `Siwa actualizó la comunicación ${targetId}.`;
        break;
      case 'hito': {
        const updated = await updateHitoRecord(targetId, cleanUpdates as Partial<Hito>, siwaAudit);
        if (updated && params.workspaceToken && updated.syncCalendar !== 'Solo CRM') {
          try {
            await upsertCalendarEventForHito(params.workspaceToken, updated, siwaAudit);
          } catch (err) {
            console.warn('Siwa Calendar patch skipped:', err);
          }
        }
        resultMessage = `Siwa actualizó el hito ${targetId}.`;
        break;
      }
      case 'tesoreria':
        await updateTesoreriaRecord(targetId, cleanUpdates as Partial<MovimientoTesoreria>, siwaAudit);
        resultMessage = `Siwa actualizó el movimiento ${targetId}.`;
        break;
    }
  } else if (proposal.action === 'delete') {
    const targetId = proposal.targetId!;
    const siwaAudit = {
      actorEmail: params.actor.email,
      actorName: `${params.actor.nombre || params.actor.email} (via Siwa)`,
      source: 'siwa' as const,
    };

    switch (proposal.entityType) {
      case 'proyecto':
        await deleteProyectoRecord(targetId, siwaAudit);
        resultMessage = `Siwa eliminó el proyecto ${targetId}.`;
        break;
      case 'cliente':
        await deleteClienteRecord(targetId, siwaAudit);
        resultMessage = `Siwa eliminó el cliente ${targetId}.`;
        break;
      case 'contacto':
        await deleteContactoRecord(targetId, siwaAudit);
        resultMessage = `Siwa eliminó el contacto ${targetId}.`;
        break;
      case 'comunicacion':
        await deleteComunicacionRecord(targetId, siwaAudit);
        resultMessage = `Siwa eliminó la comunicación ${targetId}.`;
        break;
      case 'hito': {
        const { googleEventId } = await deleteHitoRecord(targetId, siwaAudit);
        if (googleEventId && params.workspaceToken) {
          try {
            await deleteCalendarEvent(params.workspaceToken, googleEventId);
          } catch (err) {
            console.warn('Siwa Calendar delete skipped:', err);
          }
        }
        resultMessage = `Siwa eliminó el hito ${targetId}.`;
        break;
      }
      case 'tesoreria':
        await deleteTesoreriaRecord(targetId, siwaAudit);
        resultMessage = `Siwa eliminó el movimiento ${targetId}.`;
        break;
    }
  }

  // Keep lint happy if extractProjectKey imported for future scoping; verify no unused imports!
  void extractProjectKey;

  const data = await getScopedCrmData(params.actor);
  return {
    ok: true,
    message: resultMessage,
    data,
  };
}
