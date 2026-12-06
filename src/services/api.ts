import {
  AppData,
  AuthUser,
  CatalogColumn,
  Cliente,
  Comunicacion,
  ComunicacionEstadoRevision,
  Contacto,
  DriveItemFile,
  DriveItemFolder,
  DriveRootFolderConfig,
  DriveSyncResult,
  Entregable,
  GlobalFilters,
  Hito,
  MovimientoTesoreria,
  Proyecto,
  RoadmapChannelId,
  RoadmapLaneId,
  RoadmapPreset,
  SheetOptions,
} from '../types';
import { OUTSIDE_INITIAL_DATA } from '../data/initialData';

export const DRIVE_ROOT_FOLDER_ID = '1IuifGGgeLQR44UhD0bNin6gvJj4caBku';
export const DRIVE_ROOT_FOLDER_URL =
  'https://drive.google.com/drive/folders/1IuifGGgeLQR44UhD0bNin6gvJj4caBku?usp=drive_link';
export const DRIVE_TOP_SECTIONS = ['Clientes', 'Legal', 'Biblioteca de Conocimiento'] as const;
export type DriveTopSection = (typeof DRIVE_TOP_SECTIONS)[number];

export const DEFAULT_DRIVE_ROOT_FOLDERS: DriveRootFolderConfig[] = [
  {
    id: 'clientes',
    name: 'Clientes',
    description: 'Portafolio de carpetas organizadas por cliente y proyecto asignado.',
    kind: 'clients',
    isSystem: true,
  },
  {
    id: 'legal',
    name: 'Legal',
    description: 'Contratos marco, NDAs, anexos y respaldos legales.',
    kind: 'drive_folder',
    isSystem: false,
  },
  {
    id: 'biblioteca',
    name: 'Biblioteca de Conocimiento',
    description: 'Playbooks, benchmarks, frameworks y plantillas internas.',
    kind: 'drive_folder',
    isSystem: false,
  },
];

export const STORAGE_KEYS = {
  THEME: 'outside_crm_theme_v2',
  COLLAPSED: 'outside_crm_collapsed_v1',
  SCRIPT_URL: 'outside_crm_script_url_v1',
  CACHED_DATA: 'outside_crm_cached_data_v2',
  AUTH_TOKEN: 'outside_crm_auth_token_v1',
  AUTH_USER: 'outside_crm_auth_user_v1',
  DEMO_PROFILE: 'outside_crm_demo_profile_v1',
};

export function parseNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : val;
  if (!val) return 0;
  const cleaned = String(val).replace(/[^\d.-]/g, '');
  const num = parseFloat(cleaned);
  return Number.isNaN(num) ? 0 : num;
}

export function parseCLP(val: unknown): number {
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : Math.round(val);
  if (!val) return 0;
  const digits = String(val).replace(/[^\d-]/g, '');
  const num = parseInt(digits, 10);
  return Number.isNaN(num) ? 0 : num;
}

export function formatCLP(val: unknown): string {
  const n = parseCLP(val);
  return '$' + n.toLocaleString('es-CL');
}

export function formatShortCLP(val: unknown): string {
  const n = parseCLP(val);
  if (!n) return '$0';
  if (Math.abs(n) >= 1000000) {
    const m = n / 1000000;
    const formatted = Number.isInteger(m) ? String(m) : m.toFixed(1).replace('.', ',');
    return `$${formatted}M`;
  }
  if (Math.abs(n) >= 1000) {
    return `$${Math.round(n / 1000)}k`;
  }
  return `$${n.toLocaleString('es-CL')}`;
}

export function formatDateDisplay(isoDate: string): string {
  const s = String(isoDate || '').trim();
  if (!s) return '—';
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    return `${iso[3].padStart(2, '0')}/${iso[2].padStart(2, '0')}/${iso[1]}`;
  }
  const slashYmd = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (slashYmd) {
    return `${slashYmd[3].padStart(2, '0')}/${slashYmd[2].padStart(2, '0')}/${slashYmd[1]}`;
  }
  const latam = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (latam) {
    return `${latam[1].padStart(2, '0')}/${latam[2].padStart(2, '0')}/${latam[3]}`;
  }
  return s;
}

export function pickField<T = unknown>(
  obj: Record<string, unknown>,
  keys: string[],
  fallback: T
): T {
  for (const k of keys) {
    if (obj && obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
      return obj[k] as T;
    }
  }
  return fallback;
}

export function sanitizeHttpsUrl(url: unknown): string {
  const s = String(url || '').trim();
  if (!s) return '';
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:') return parsed.href;
  } catch {
    // ignore invalid URL
  }
  return '';
}

export function extractDriveFileId(url: unknown): string {
  const safe = sanitizeHttpsUrl(url);
  if (!safe) return '';
  const pathMatch =
    safe.match(/\/folders\/([a-zA-Z0-9_-]{10,})/) ||
    safe.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/) ||
    safe.match(/\/document\/d\/([a-zA-Z0-9_-]{10,})/) ||
    safe.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,})/) ||
    safe.match(/\/presentation\/d\/([a-zA-Z0-9_-]{10,})/) ||
    safe.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (pathMatch && pathMatch[1]) return pathMatch[1];
  const qMatch = safe.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (qMatch && qMatch[1]) return qMatch[1];
  return '';
}

export function extractDriveFolderIdInput(raw: unknown): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  const fromUrl = extractDriveFileId(clean);
  if (fromUrl) return fromUrl;
  if (/^[a-zA-Z0-9_-]{10,128}$/.test(clean)) return clean;
  return '';
}

export function toDrivePreviewUrl(url: unknown): string {
  const safe = sanitizeHttpsUrl(url);
  if (!safe) return '';
  if (/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/i.test(safe)) {
    const id = safe.match(/\/document\/d\/([a-zA-Z0-9_-]+)/i)?.[1];
    if (id) return `https://docs.google.com/document/d/${id}/preview`;
  }
  if (/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/i.test(safe)) {
    const id = safe.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/i)?.[1];
    if (id) return `https://docs.google.com/spreadsheets/d/${id}/preview`;
  }
  if (/docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/i.test(safe)) {
    const id = safe.match(/\/presentation\/d\/([a-zA-Z0-9_-]+)/i)?.[1];
    if (id) return `https://docs.google.com/presentation/d/${id}/preview`;
  }
  if (/\/folders\//i.test(safe)) return '';
  const id = extractDriveFileId(safe);
  if (id) return `https://drive.google.com/file/d/${id}/preview`;
  return safe;
}

export type FileTypeKind =
  | 'pdf'
  | 'spreadsheet'
  | 'document'
  | 'presentation'
  | 'image'
  | 'video'
  | 'archive'
  | 'text';

export function inferFileTypeInfo(
  name: string,
  driveUrl?: string,
  mimeType?: string
): { kind: FileTypeKind; label: string } {
  const mime = String(mimeType || '').toLowerCase();
  const url = String(driveUrl || '').toLowerCase();
  const cleanName = String(name || '').toLowerCase().trim();

  if (mime.includes('pdf') || /\.pdf($|\?)/.test(cleanName)) {
    return { kind: 'pdf', label: 'PDF' };
  }
  if (
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime.includes('csv') ||
    url.includes('docs.google.com/spreadsheets') ||
    /\.(xlsx|xls|csv|ods)($|\?)/.test(cleanName)
  ) {
    return { kind: 'spreadsheet', label: 'Planilla' };
  }
  if (
    mime.includes('presentation') ||
    mime.includes('powerpoint') ||
    url.includes('docs.google.com/presentation') ||
    /\.(pptx|ppt|key|odp)($|\?)/.test(cleanName)
  ) {
    return { kind: 'presentation', label: 'Presentación' };
  }
  if (
    mime.includes('wordprocessingml') ||
    mime.includes('msword') ||
    mime.includes('google-apps.document') ||
    url.includes('docs.google.com/document') ||
    /\.(docx|doc|odt|rtf)($|\?)/.test(cleanName)
  ) {
    return { kind: 'document', label: 'Documento' };
  }
  if (
    mime.startsWith('image/') ||
    /\.(png|jpe?g|gif|webp|svg|bmp)($|\?)/.test(cleanName)
  ) {
    return { kind: 'image', label: 'Imagen' };
  }
  if (
    mime.startsWith('video/') ||
    /\.(mp4|mov|avi|webm|mkv)($|\?)/.test(cleanName)
  ) {
    return { kind: 'video', label: 'Video' };
  }
  if (
    mime.includes('zip') ||
    mime.includes('compressed') ||
    mime.includes('rar') ||
    /\.(zip|rar|7z|tar|gz)($|\?)/.test(cleanName)
  ) {
    return { kind: 'archive', label: 'Archivo ZIP' };
  }
  return { kind: 'text', label: 'Archivo' };
}

export function normalizeProfilePhotoUrl(raw: unknown): string | null {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val)) {
    return val.length <= 45000 ? val : null;
  }
  if (/^https:\/\//i.test(val) && val.length <= 2048) {
    const driveMatch =
      val.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/i) ||
      val.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/i);
    if (driveMatch && driveMatch[1]) {
      return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w256`;
    }
    return val;
  }
  return null;
}

export function generateNextId(list: Array<{ id: string }>, prefix: string): string {
  const re = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  let maxNum = 0;
  list.forEach((item) => {
    const match = String(item?.id || '').trim().match(re);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  });
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

export function parseLocalDate(dateStr: string): Date | null {
  const s = String(dateStr || '').trim();
  if (!s) return null;
  const iso = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const latam = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (latam) {
    const d = new Date(Number(latam[3]), Number(latam[2]) - 1, Number(latam[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function normalizeRespName(raw: string): string {
  return String(raw || '').replace(/\s*\([^)]*\)\s*/g, '').trim();
}

export function normalizeCatalogMatchText(raw: string): string {
  return normalizeRespName(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function extractProjectKey(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  return s.split('·')[0].trim();
}

export function getProjectFilterKey(p: Proyecto): string {
  return String(p?.id || p?.iniciativa || '').trim();
}

export function formatProjectOptionLabel(p: Proyecto): string {
  const id = String(p?.id || '').trim();
  const ini = String(p?.iniciativa || '').trim();
  if (id && ini) {
    const shortIni = ini.length > 34 ? ini.slice(0, 33).trimEnd() + '…' : ini;
    return `${id} · ${shortIni}`;
  }
  return id || ini || 'Proyecto';
}

export function getUserInitials(nameOrEmail: string): string {
  const parts = String(nameOrEmail || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return String(parts[0] || 'U').slice(0, 2).toUpperCase();
}

export const DEFAULT_CATALOG_FALLBACKS: Required<SheetOptions> = {
  lineas: [
    '01 · Loyalty & Benefits',
    '02 · Subscriptions & Retention',
    '03 · Customer & Audience Strategy',
    '04 · Monetization & Partnerships',
    '05 · Data, Analytics & Martech',
  ],
  etapas: [
    'Etapa 1: Conocer (Know / Diagnóstico)',
    'Etapa 2: Diseñar (Design / Solución)',
    'Etapa 3: Activar (Activate / Implementación)',
    'Etapa 4: Operate (Optimización)',
    'Etapa 5: Medir (Measure / Cierre)',
  ],
  estados: [
    'Lead / Descubrimiento',
    'Propuesta Enviada',
    'En Negociación',
    'En Ejecución',
    'En Revisión',
    'Cerrado',
  ],
  prioridades: ['Alta', 'Media', 'Baja'],
  responsables: ['Christian Díaz', 'Ricardo Herrera'],
  tiposEvento: [
    'Reunión Comercial',
    'Reunión Operativa',
    'Workshop',
    'Comité Ejecutivo',
    'Minuta / Acta',
    'Benchmark Report',
    'Insumo Cliente',
    'Entrega Hito',
    'Mail',
    'WhatsApp',
  ],
  canales: [
    'Web',
    'Instagram',
    'TikTok',
    'Facebook',
    'LinkedIn',
    'WhatsApp',
    'Teléfono',
    'Mail',
    'Videollamada',
    'Reunión Presencial',
  ],
  categoriasDoc: [
    'Entregable Final',
    'Benchmark Report',
    'Propuesta Comercial',
    'Modelo Financiero',
    'Minuta / Acta',
    'Insumo Cliente',
  ],
  estadosDoc: ['Aprobado', 'Enviado a Cliente', 'Revisión Interna', 'Borrador'],
  estadosHito: ['Confirmado', 'Programado', 'Por Confirmar', 'Realizado', 'Rechazado'],
  estadosCobranza: [
    'Presupuesto',
    'Aprobado x Facturar',
    'Facturado x Pagar',
    'Pagado',
    'Rechazado',
    'Anulado',
  ],
  tiposDocumento: [
    'Factura',
    'Boleta Honorarios',
    'Presupuesto',
    'Orden de Compra',
    'Nota de Crédito',
  ],
  tiposPago: ['Transferencia', 'Traspaso', 'Cheque', 'Tarjeta / Portal', 'Por definir'],
  bancos: ['Santander', 'Banco de Chile', 'BCI', 'Itaú', 'Scotiabank', 'Por definir'],
  tiposRelacion: ['Cliente Activo', 'Prospecto', 'Partner'],
  estadosCuenta: ['Activa', 'En Prospección', 'En Pausa', 'Inactiva'],
  ubicaciones: ['Google Meet', 'Presencial / Oficina Cliente', 'Oficina Outside Co.', 'Zoom', 'Teams'],
};

export const DEFAULT_CATALOG_COLUMNS: Array<{ key: keyof Required<SheetOptions>; header: string; colLetter: string }> = [
  { colLetter: 'A', key: 'lineas', header: 'Línea de Servicio' },
  { colLetter: 'B', key: 'etapas', header: 'Etapa Framework Outside' },
  { colLetter: 'C', key: 'estados', header: 'Estado Solicitud' },
  { colLetter: 'D', key: 'prioridades', header: 'Prioridad' },
  { colLetter: 'E', key: 'responsables', header: 'Responsable Outside' },
  { colLetter: 'F', key: 'tiposEvento', header: 'Tipo Reunión / Evento' },
  { colLetter: 'G', key: 'canales', header: 'Canal Comunicación' },
  { colLetter: 'H', key: 'categoriasDoc', header: 'Categoría Entregable' },
  { colLetter: 'I', key: 'estadosDoc', header: 'Estado Entregable' },
  { colLetter: 'J', key: 'estadosHito', header: 'Estado Hito / Calendario' },
  { colLetter: 'K', key: 'estadosCobranza', header: 'Estado Cobranza' },
  { colLetter: 'L', key: 'tiposDocumento', header: 'Tipo Documento' },
];

function dedupeOptionList(list: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  list.forEach((raw) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  });
  return out;
}

export function mergeSelectOptions(
  primaryList: string[] | undefined,
  fallbackList: string[],
  currentValue?: string,
  includeCurrentFallback = false
): string[] {
  // Si existe catálogo en Parámetros & Catálogo, usarlo de forma exclusiva (sin mezclar fallbacks ni duplicar)
  const cleanPrimary = dedupeOptionList(primaryList || []);
  const base = cleanPrimary.length > 0 ? cleanPrimary : dedupeOptionList(fallbackList);
  if (includeCurrentFallback && currentValue) {
    const cleanCur = currentValue.trim();
    if (cleanCur && !base.some((x) => x.toLowerCase() === cleanCur.toLowerCase())) {
      return [...base, cleanCur];
    }
  }
  return base;
}

export function buildClienteSelectOptions(
  data: AppData,
  currentValue?: string,
  includeCurrentFallback = false
): string[] {
  const fromClientes = dedupeOptionList(data.clientes.map((c) => c.empresa)).sort((a, b) =>
    a.localeCompare(b, 'es')
  );
  if (includeCurrentFallback && currentValue) {
    const cleanCur = currentValue.trim();
    if (cleanCur && !fromClientes.some((x) => x.toLowerCase() === cleanCur.toLowerCase())) {
      return [...fromClientes, cleanCur];
    }
  }
  return fromClientes;
}

export function buildProyectoSelectOptions(
  data: AppData,
  clienteFilter?: string,
  currentValue?: string,
  includeCurrentFallback = false
): Array<{ value: string; label: string; cliente: string }> {
  const cleanCli = String(clienteFilter || '').trim().toLowerCase();
  const matching = cleanCli
    ? data.proyectos.filter((p) => p.cliente.trim().toLowerCase() === cleanCli)
    : data.proyectos;

  const source = matching.length > 0 || !cleanCli ? matching : [];
  const options = source.map((p) => ({
    value: p.id,
    label: `${p.id} · ${p.iniciativa}`,
    cliente: p.cliente,
  }));

  if (includeCurrentFallback && currentValue) {
    const cleanCur = currentValue.trim();
    if (cleanCur) {
      const curKey = extractProjectKey(cleanCur).toLowerCase();
      const alreadyInList = options.some(
        (o) =>
          o.value.toLowerCase() === cleanCur.toLowerCase() ||
          o.value.toLowerCase() === curKey
      );
      if (!alreadyInList) {
        const matchedAny = data.proyectos.find(
          (p) =>
            p.id.toLowerCase() === cleanCur.toLowerCase() ||
            p.id.toLowerCase() === curKey ||
            p.iniciativa.toLowerCase() === cleanCur.toLowerCase()
        );
        if (matchedAny) {
          options.push({
            value: matchedAny.id,
            label: `${matchedAny.id} · ${matchedAny.iniciativa}`,
            cliente: matchedAny.cliente,
          });
        } else {
          options.push({
            value: cleanCur,
            label: cleanCur,
            cliente: clienteFilter || '',
          });
        }
      }
    }
  }

  return options;
}

export function buildResponsableOptions(
  data: AppData,
  currentValue?: string,
  includeCurrentFallback = false
): string[] {
  const sheetList = dedupeOptionList(data.sheetOptions?.responsables || []);
  const base = sheetList.length > 0 ? sheetList : DEFAULT_CATALOG_FALLBACKS.responsables;

  const out: string[] = [];
  const seenNormalized = new Set<string>();
  base.forEach((raw) => {
    const clean = raw.trim();
    const norm = normalizeRespName(clean).toLowerCase();
    if (!norm || seenNormalized.has(norm)) return;
    seenNormalized.add(norm);
    out.push(clean);
  });

  if (includeCurrentFallback && currentValue) {
    const cleanCur = currentValue.trim();
    const normCurrent = normalizeRespName(cleanCur).toLowerCase();
    if (normCurrent && !seenNormalized.has(normCurrent)) {
      out.push(cleanCur);
    }
  }
  return out;
}

export function matchOptionByNormalized(options: string[], value?: string): string {
  const v = String(value || '').trim();
  if (!v) return options[0] || '';
  const exact = options.find((opt) => opt === v);
  if (exact) return exact;
  const vNorm = normalizeCatalogMatchText(v);
  const matched = options.find((opt) => normalizeCatalogMatchText(opt) === vNorm);
  return matched || v;
}

const MAIL_CHANNEL_SYNONYMS = new Set(['mail', 'email', 'e-mail', 'correo', 'correo electronico', 'gmail']);

export function resolveCatalogCanal(options: string[], rawCanal?: string): string {
  const list = dedupeOptionList(options || []);
  const target = String(rawCanal || '').trim();
  const norm = normalizeCatalogMatchText(target);

  if (norm) {
    const exact = list.find((opt) => opt === target);
    if (exact) return exact;
    const direct = list.find((opt) => normalizeCatalogMatchText(opt) === norm);
    if (direct) return direct;
  }

  if (!norm || MAIL_CHANNEL_SYNONYMS.has(norm) || norm.includes('mail') || norm.includes('correo')) {
    const exactMail = list.find((opt) => MAIL_CHANNEL_SYNONYMS.has(normalizeCatalogMatchText(opt)));
    if (exactMail) return exactMail;
    const partialMail = list.find((opt) => {
      const n = normalizeCatalogMatchText(opt);
      return n.includes('mail') || n.includes('correo');
    });
    if (partialMail) return partialMail;
    return target || 'Email';
  }

  if (norm === 'web' || norm.includes('web')) {
    const webOpt = list.find((opt) => normalizeCatalogMatchText(opt) === 'web') ||
      list.find((opt) => normalizeCatalogMatchText(opt).includes('web'));
    if (webOpt) return webOpt;
    return target || 'Web';
  }

  if (norm.includes('tiktok') || norm.includes('tik tok')) {
    const tkOpt = list.find((opt) => {
      const n = normalizeCatalogMatchText(opt);
      return n.includes('tiktok') || n.includes('tik tok');
    });
    if (tkOpt) return tkOpt;
  }

  return matchOptionByNormalized(list, target);
}

export function inferLane(h: Partial<Hito>): RoadmapLaneId {
  if (h.lane) return h.lane;
  const t = `${h.tipoEvento || ''} ${h.titulo || ''}`.toLowerCase();
  if (t.includes('minuta') || t.includes('acta') || t.includes('manifiesto') || t.includes('capacidad')) return 'minuta';
  if (t.includes('benchmark')) return 'benchmark';
  if (t.includes('insumo') || t.includes('modelo')) return 'insumo';
  if (t.includes('propuesta') || t.includes('alcance') || t.includes('comité') || t.includes('workshop')) return 'propuesta';
  return 'tronco';
}

export function inferChannel(h: Partial<Hito>): RoadmapChannelId {
  if (h.channel) return h.channel;
  const t = `${h.tipoEvento || ''} ${h.ubicacion || ''} ${h.titulo || ''}`.toLowerCase();
  if (t.includes('lead') || t.includes('contacto inicial')) return 'lead';
  if (t.includes('mail') || t.includes('correo')) return 'mail';
  if (t.includes('whatsapp')) return 'whatsapp';
  if (t.includes('entrega') || t.includes('benchmark') || t.includes('manifiesto') || t.includes('capacidad') || t.includes('modelo')) return 'entregable';
  return 'reunion';
}

export const ROADMAP_LANE_OPTIONS: Array<{ id: RoadmapLaneId; label: string }> = [
  { id: 'minuta', label: 'Minuta / Acta' },
  { id: 'benchmark', label: 'Benchmark Report' },
  { id: 'tronco', label: 'Tronco Comercial' },
  { id: 'insumo', label: 'Insumo Cliente' },
  { id: 'propuesta', label: 'Propuesta & Alcance' },
];

export const ROADMAP_CHANNEL_OPTIONS: Array<{ id: RoadmapChannelId; label: string }> = [
  { id: 'lead', label: 'Lead / Contacto' },
  { id: 'mail', label: 'Mail' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'reunion', label: 'Reunión / Workshop' },
  { id: 'entregable', label: 'Propuesta / Entregable' },
];

export function resolveCatalogOptionByKeywords(
  catalogList: string[] | undefined,
  fallbackList: string[],
  keywords: string[],
  defaultIndex = 0
): string {
  const opts = mergeSelectOptions(catalogList, fallbackList);
  for (const kw of keywords) {
    const kwNorm = normalizeCatalogMatchText(kw);
    const found = opts.find((o) => normalizeCatalogMatchText(o).includes(kwNorm));
    if (found) return found;
  }
  return opts[defaultIndex] || opts[0] || fallbackList[0] || '';
}

function pickCatalogMatch(
  catalogList: string[] | undefined,
  fallbackList: string[],
  keywords: string[],
  defaultIndex = 0
): string {
  return resolveCatalogOptionByKeywords(catalogList, fallbackList, keywords, defaultIndex);
}

export function buildHitoPresetFromCliente(
  cliente: Partial<Cliente>,
  sheetOptions?: SheetOptions
): RoadmapPreset {
  const today = new Date().toISOString().slice(0, 10);
  const empresa = String(cliente.empresa || '').trim() || 'Cliente Outside Co.';
  const rel = String(cliente.tipoRelacion || '').trim();
  const tituloBase = rel ? `${rel} · ${empresa}` : `Alta Cliente · ${empresa}`;
  const notas = [
    cliente.industria ? `Industria: ${cliente.industria}` : '',
    cliente.estadoCuenta ? `Cuenta: ${cliente.estadoCuenta}` : '',
    cliente.responsable ? `Responsable: ${cliente.responsable}` : '',
    cliente.notas ? String(cliente.notas).trim() : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    sourceLabel: 'Cliente',
    titulo: tituloBase,
    cliente: empresa,
    proyecto: '',
    fecha: today,
    bloque: 'Todo el día',
    tipoEvento: pickCatalogMatch(
      sheetOptions?.tiposEvento,
      DEFAULT_CATALOG_FALLBACKS.tiposEvento,
      ['reunión comercial', 'comercial', 'lead']
    ),
    lane: 'tronco',
    channel: 'lead',
    estado: pickCatalogMatch(
      sheetOptions?.estadosHito,
      DEFAULT_CATALOG_FALLBACKS.estadosHito,
      rel.toLowerCase().includes('activo') ? ['confirmado', 'realizado'] : ['programado', 'confirmado']
    ),
    ubicacion:
      String(cliente.direccion || '').trim() ||
      mergeSelectOptions(sheetOptions?.ubicaciones, DEFAULT_CATALOG_FALLBACKS.ubicaciones)[0] ||
      'Google Meet',
    participantes: String(cliente.contacto || cliente.responsable || '').trim(),
    notas: notas || `Registro de cuenta ${empresa} en directorio CRM.`,
  };
}

export function buildHitoPresetFromProyecto(
  proyecto: Partial<Proyecto> & { id?: string },
  sheetOptions?: SheetOptions
): RoadmapPreset {
  const today = new Date().toISOString().slice(0, 10);
  const estadoProy = String(proyecto.estado || '').trim();
  const honorarios = Number(proyecto.honorarios || 0);
  const estLow = estadoProy.toLowerCase();
  const etapaLow = String(proyecto.etapa || '').toLowerCase();

  let lane: RoadmapLaneId = 'tronco';
  if (estLow.includes('propuesta') || estLow.includes('negoci') || etapaLow.includes('diseñ')) {
    lane = 'propuesta';
  } else if (etapaLow.includes('conocer')) {
    lane = 'benchmark';
  }

  let channel: RoadmapChannelId = 'reunion';
  if (estLow.includes('propuesta') || estLow.includes('cerr') || estLow.includes('revis')) {
    channel = 'entregable';
  } else if (estLow.includes('lead') || estLow.includes('descub')) {
    channel = 'lead';
  }

  const estadoHitoKeywords = estLow.includes('cerr')
    ? ['realizado', 'confirmado']
    : estLow.includes('ejecu') || estLow.includes('negoci')
    ? ['confirmado', 'programado']
    : ['programado', 'por confirmar'];

  const titulo = `${proyecto.iniciativa || 'Iniciativa'}${estadoProy ? ` · ${estadoProy}` : ''}${
    honorarios > 0 ? ` (${formatShortCLP(honorarios)})` : ''
  }`;

  const notas = [
    estadoProy ? `Estado: ${estadoProy}` : '',
    `Honorarios: ${formatCLP(honorarios)}`,
    proyecto.etapa ? `Etapa: ${proyecto.etapa}` : '',
    proyecto.linea ? `Línea: ${proyecto.linea}` : '',
    proyecto.proximoPaso ? `Próximo paso: ${proyecto.proximoPaso}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    sourceLabel: 'Proyecto',
    titulo,
    cliente: String(proyecto.cliente || '').trim(),
    proyecto: String(proyecto.id || '').trim(),
    fecha: String(proyecto.fechaEntrega || proyecto.fechaInicio || today).slice(0, 10) || today,
    bloque: 'Hito Proyecto',
    tipoEvento: pickCatalogMatch(
      sheetOptions?.tiposEvento,
      DEFAULT_CATALOG_FALLBACKS.tiposEvento,
      ['entrega hito', 'comité', 'reunión comercial']
    ),
    lane,
    channel,
    estado: pickCatalogMatch(
      sheetOptions?.estadosHito,
      DEFAULT_CATALOG_FALLBACKS.estadosHito,
      estadoHitoKeywords
    ),
    ubicacion:
      mergeSelectOptions(sheetOptions?.ubicaciones, DEFAULT_CATALOG_FALLBACKS.ubicaciones)[0] ||
      'Google Meet',
    participantes: String(proyecto.responsable || '').trim(),
    notas,
  };
}

export function buildHitoPresetFromComunicacion(
  com: Partial<Comunicacion>,
  sheetOptions?: SheetOptions
): RoadmapPreset {
  const today = new Date().toISOString().slice(0, 10);
  const canal = String(com.canal || 'Comunicación').trim();
  const canalLow = canal.toLowerCase();

  let channel: RoadmapChannelId = 'reunion';
  if (canalLow.includes('mail') || canalLow.includes('correo')) channel = 'mail';
  else if (canalLow.includes('whatsapp')) channel = 'whatsapp';
  else if (canalLow.includes('reuni') || canalLow.includes('video') || canalLow.includes('tel')) channel = 'reunion';
  else channel = 'lead';

  const lane: RoadmapLaneId =
    com.acuerdos || canalLow.includes('reuni') || canalLow.includes('video') ? 'minuta' : 'tronco';

  const coreText = String(com.proximaAccion || com.resumen || 'Seguimiento').trim();
  const shortText = coreText.length > 52 ? coreText.slice(0, 51).trimEnd() + '…' : coreText;
  const titulo = `${canal}: ${shortText}`;

  const tipoKeywords = canalLow.includes('mail')
    ? ['mail', 'reunión comercial']
    : canalLow.includes('whatsapp')
    ? ['whatsapp', 'reunión comercial']
    : canalLow.includes('workshop')
    ? ['workshop', 'reunión']
    : ['reunión comercial', 'minuta'];

  const hasFuturePlan = Boolean(com.fechaLimite && com.proximaAccion);

  const notas = [
    com.resumen ? String(com.resumen).trim() : '',
    com.acuerdos ? `Acuerdos: ${com.acuerdos}` : '',
    com.proximaAccion ? `Próxima acción: ${com.proximaAccion}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    sourceLabel: 'Comunicación',
    titulo,
    cliente: String(com.cliente || '').trim(),
    proyecto: String(com.proyecto || '').trim(),
    fecha: String(com.fechaLimite || com.fecha || today).slice(0, 10) || today,
    bloque: 'Bitácora',
    tipoEvento: pickCatalogMatch(
      sheetOptions?.tiposEvento,
      DEFAULT_CATALOG_FALLBACKS.tiposEvento,
      tipoKeywords
    ),
    lane,
    channel,
    estado: pickCatalogMatch(
      sheetOptions?.estadosHito,
      DEFAULT_CATALOG_FALLBACKS.estadosHito,
      hasFuturePlan ? ['programado', 'confirmado'] : ['realizado', 'confirmado']
    ),
    ubicacion: canal || 'Google Meet',
    participantes: String(com.participantes || com.responsable || '').trim(),
    notas,
  };
}

export function buildHitoPresetFromMovimiento(
  mov: Partial<MovimientoTesoreria>,
  sheetOptions?: SheetOptions
): RoadmapPreset {
  const today = new Date().toISOString().slice(0, 10);
  const estadoCob = String(mov.estado || 'Presupuesto').trim();
  const estLow = estadoCob.toLowerCase();
  const docPrefix = [mov.tipoDocumento || 'Documento', mov.numDocumento ? `#${mov.numDocumento}` : '']
    .filter(Boolean)
    .join(' ');
  const neto = Number(mov.neto || 0);
  const titulo = `${docPrefix}: ${mov.glosa || estadoCob}${neto > 0 ? ` (${formatShortCLP(neto)})` : ''}`;

  const estadoKeywords = estLow.includes('pagado')
    ? ['realizado', 'confirmado']
    : estLow.includes('rechaz') || estLow.includes('anul')
    ? ['rechazado']
    : estLow.includes('presup')
    ? ['por confirmar', 'programado']
    : ['confirmado', 'programado'];

  const lane: RoadmapLaneId =
    estLow.includes('presup') || estLow.includes('aprob') ? 'propuesta' : 'tronco';

  const attachmentUrl = sanitizeHttpsUrl(mov.attachment?.url || '');

  const notas = [
    `Estado cobranza: ${estadoCob}`,
    `Monto Neto: ${formatCLP(neto)}`,
    mov.montoPago ? `Monto Mov.: ${formatCLP(mov.montoPago)}` : '',
    mov.bancoAbono ? `Banco: ${mov.bancoAbono}` : '',
    mov.notas ? String(mov.notas).trim() : '',
    attachmentUrl ? `Respaldo: ${attachmentUrl}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    sourceLabel: 'Tesorería',
    titulo,
    cliente: String(mov.cliente || '').trim(),
    proyecto: String(mov.proyecto || '').trim(),
    fecha: String(mov.fechaPago || mov.fecha || today).slice(0, 10) || today,
    bloque: 'Tesorería',
    tipoEvento: pickCatalogMatch(
      sheetOptions?.tiposEvento,
      DEFAULT_CATALOG_FALLBACKS.tiposEvento,
      ['entrega hito', 'comité', 'reunión comercial']
    ),
    lane,
    channel: 'entregable',
    estado: pickCatalogMatch(
      sheetOptions?.estadosHito,
      DEFAULT_CATALOG_FALLBACKS.estadosHito,
      estadoKeywords
    ),
    ubicacion: mov.bancoAbono ? `Banco ${mov.bancoAbono}` : 'Tesorería Outside Co.',
    participantes: '',
    notas,
    mapsUrl: attachmentUrl,
  };
}

export function buildHitoPresetFromEntregable(
  doc: Partial<Entregable>,
  sheetOptions?: SheetOptions
): RoadmapPreset {
  const today = new Date().toISOString().slice(0, 10);
  const categoria = String(doc.categoria || '').trim();
  const estadoDoc = String(doc.estado || '').trim();
  const catLow = categoria.toLowerCase();
  const titleLow = String(doc.titulo || '').toLowerCase();
  const estLow = estadoDoc.toLowerCase();

  let lane: RoadmapLaneId = 'tronco';
  if (catLow.includes('benchmark') || titleLow.includes('benchmark')) {
    lane = 'benchmark';
  } else if (catLow.includes('minuta') || catLow.includes('acta') || titleLow.includes('minuta')) {
    lane = 'minuta';
  } else if (catLow.includes('insumo') || titleLow.includes('insumo')) {
    lane = 'insumo';
  } else if (
    catLow.includes('propuesta') ||
    catLow.includes('presupuesto') ||
    catLow.includes('cotiz') ||
    catLow.includes('contrato') ||
    catLow.includes('convenio') ||
    catLow.includes('legal') ||
    catLow.includes('acuerdo') ||
    catLow.includes('alcance') ||
    titleLow.includes('contrato') ||
    titleLow.includes('convenio') ||
    titleLow.includes('presupuesto') ||
    titleLow.includes('propuesta')
  ) {
    lane = 'propuesta';
  }

  const estadoHitoKeywords =
    estLow.includes('aprob') || estLow.includes('final') || estLow.includes('firm') || estLow.includes('enviad')
      ? ['realizado', 'confirmado']
      : estLow.includes('revis') || estLow.includes('borrador') || estLow.includes('pend')
      ? ['por confirmar', 'programado']
      : ['programado', 'confirmado'];

  const safeDriveUrl = sanitizeHttpsUrl(doc.driveUrl || '');
  const versionStr = String(doc.version || '').trim();
  const baseTitle = String(doc.titulo || 'Documento').trim();
  const titulo = versionStr && !baseTitle.includes(versionStr) ? `${baseTitle} (${versionStr})` : baseTitle;

  const notas = [
    categoria ? `Categoría: ${categoria}` : '',
    estadoDoc ? `Estado doc: ${estadoDoc}` : '',
    versionStr ? `Versión: ${versionStr}` : '',
    doc.notas ? String(doc.notas).trim() : '',
    safeDriveUrl ? `Documento Drive: ${safeDriveUrl}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    sourceLabel: 'Documento / Entregable',
    titulo,
    cliente: String(doc.cliente || '').trim(),
    proyecto: String(doc.proyecto || '').trim(),
    fecha: String(doc.fecha || today).slice(0, 10) || today,
    bloque: categoria || 'Documento',
    tipoEvento: pickCatalogMatch(
      sheetOptions?.tiposEvento,
      DEFAULT_CATALOG_FALLBACKS.tiposEvento,
      ['entrega hito', 'propuesta', 'reunión comercial']
    ),
    lane,
    channel: 'entregable',
    estado: pickCatalogMatch(
      sheetOptions?.estadosHito,
      DEFAULT_CATALOG_FALLBACKS.estadosHito,
      estadoHitoKeywords
    ),
    ubicacion: safeDriveUrl ? 'Google Drive' : 'Repositorio Outside Co.',
    participantes: String(doc.responsable || '').trim(),
    notas,
    mapsUrl: safeDriveUrl,
  };
}

export function extractHttpsUrlFromText(text: unknown): string {
  const raw = String(text || '');
  const match = raw.match(/https:\/\/[^\s<>"')\]]+/i);
  return match ? sanitizeHttpsUrl(match[0]) : '';
}

export function deriveProjectTemperature(
  estado: string,
  prioridad: string,
  explicitTemp?: string
): 'hot' | 'warm' | 'cold' {
  const estLow = String(estado || '').toLowerCase();
  const prioLow = String(prioridad || '').toLowerCase();
  const tempLow = String(explicitTemp || '').trim().toLowerCase();

  if (estLow.includes('cerr') || estLow.includes('ganad')) {
    return 'hot';
  }
  if (prioLow.includes('baja') || prioLow === 'low') {
    return 'cold';
  }
  if (tempLow === 'hot' || tempLow === 'warm' || tempLow === 'cold') {
    return tempLow as 'hot' | 'warm' | 'cold';
  }
  if (estLow.includes('ejecu') || estLow.includes('negoci')) {
    return 'hot';
  }
  if (estLow.includes('propuesta') || estLow.includes('revis')) {
    return 'warm';
  }
  return 'cold';
}

export function normalizeLivePayload(raw: Record<string, unknown>): AppData {
  const rawProy = Array.isArray(raw.proyectos) ? raw.proyectos : [];
  const rawCli = Array.isArray(raw.clientes) ? raw.clientes : [];
  const rawCon = Array.isArray(raw.contactos) ? raw.contactos : [];
  const rawCom = Array.isArray(raw.comunicaciones) ? raw.comunicaciones : [];
  const rawEnt = Array.isArray(raw.entregables) ? raw.entregables : [];
  const rawCal = Array.isArray(raw.calendario) ? raw.calendario : [];
  const rawTes = Array.isArray(raw.tesoreria) ? raw.tesoreria : [];

  const proyectos: Proyecto[] = rawProy.map((item, idx) => {
    const p = item as Record<string, unknown>;
    const honorariosVal = parseCLP(pickField(p, ['Presupuesto / Honorarios', 'Honorarios', 'honorarios'], 0));
    const avRaw = parseNumber(pickField(p, ['% Avance', 'Avance', 'avance'], 0));
    const avanceNum = avRaw > 0 && avRaw <= 1 ? Math.round(avRaw * 100) : Math.round(avRaw);
    const estadoRaw = String(pickField(p, ['Estado Solicitud', 'Estado', 'estado'], 'Lead / Descubrimiento')).trim();
    const prioridadRaw = String(pickField(p, ['Prioridad', 'prioridad'], 'Media')).trim();
    const facturadoVal = parseCLP(pickField(p, ['Monto Facturado', 'Facturado', 'facturado'], 0));
    const pagadoVal = parseCLP(pickField(p, ['Monto Pagado', 'Pagado', 'pagado'], 0));
    const proxMontoVal = parseCLP(pickField(p, ['Próximo Pago Estimado', 'Proximo Pago Estimado', 'proximoPagoMonto'], 0));
    const proxFechaRaw = String(pickField(p, ['Fecha Próximo Pago', 'Fecha Proximo Pago', 'fechaProximoPago'], '')).slice(0, 10);
    const defaultCobranza =
      facturadoVal > pagadoVal
        ? 'Facturado x Pagar'
        : honorariosVal > 0 && pagadoVal >= honorariosVal
        ? 'Pagado'
        : 'Por Facturar';

    const tempRaw = String(pickField(p, ['Temperatura', 'temperatura'], '')).trim().toLowerCase();
    const temp = deriveProjectTemperature(estadoRaw, prioridadRaw, tempRaw);

    return {
      id: String(pickField(p, ['ID Proyecto', 'id'], `PRJ-${idx + 1}`)).trim(),
      cliente: String(pickField(p, ['Cliente', 'cliente'], 'Cliente Outside')).trim(),
      iniciativa: String(pickField(p, ['Nombre Iniciativa', 'Iniciativa', 'iniciativa'], 'Iniciativa sin título')).trim(),
      linea: String(pickField(p, ['Línea de Servicio', 'Linea', 'linea'], '01 · Loyalty & Benefits')).trim(),
      etapa: String(pickField(p, ['Etapa Framework Outside', 'Etapa', 'etapa'], 'Etapa 1: Conocer (Know / Diagnóstico)')).trim(),
      estado: estadoRaw,
      prioridad: prioridadRaw,
      avance: avanceNum,
      honorarios: honorariosVal,
      facturado: facturadoVal,
      pagado: pagadoVal,
      proximoPagoMonto: proxMontoVal,
      fechaProximoPago: proxFechaRaw || String(pickField(p, ['Fecha Entrega Comprometida', 'fechaEntrega'], '')).slice(0, 10),
      estadoCobranza: String(pickField(p, ['Estado Cobranza', 'estadoCobranza'], defaultCobranza)).trim(),
      hitoFacturacion: String(pickField(p, ['Hito Facturación / Glosa', 'hitoFacturacion'], '')).trim(),
      fechaInicio: String(pickField(p, ['Fecha Inicio', 'fechaInicio'], '')).slice(0, 10),
      fechaEntrega: String(pickField(p, ['Fecha Entrega Comprometida', 'fechaEntrega'], '')).slice(0, 10),
      responsable: normalizeRespName(String(pickField(p, ['Responsable', 'responsable'], 'Christian Díaz'))),
      proximoPaso: String(pickField(p, ['Próximo Paso', 'proximoPaso'], '')).trim(),
      ultimoResumen: String(pickField(p, ['Último Resumen Correo (IA)', 'ultimoResumen'], '')).trim(),
      driveUrl: sanitizeHttpsUrl(pickField(p, ['Carpeta Drive Proyecto', 'driveUrl'], '')),
      temperatura: temp,
    };
  });

  const clientes: Cliente[] = rawCli.map((item, idx) => {
    const c = item as Record<string, unknown>;
    return {
      id: String(pickField(c, ['ID Cliente', 'id'], `CLI-${idx + 1}`)).trim(),
      empresa: String(pickField(c, ['Empresa', 'empresa'], 'Empresa')).trim(),
      industria: String(pickField(c, ['Industria', 'industria'], '')).trim(),
      tipoRelacion: String(pickField(c, ['Tipo Relación', 'tipoRelacion'], 'Cliente Activo')).trim(),
      contacto: String(pickField(c, ['Contacto Principal', 'contacto'], '')).trim(),
      cargo: String(pickField(c, ['Cargo', 'cargo'], '')).trim(),
      email: String(pickField(c, ['Email', 'email'], '')).trim(),
      telefono: String(pickField(c, ['Teléfono', 'telefono'], '')).trim(),
      direccion: String(pickField(c, ['Dirección Casa Matriz / Ubicación', 'direccion'], '')).trim(),
      mapsUrl: sanitizeHttpsUrl(pickField(c, ['Enlace Google Maps', 'mapsUrl'], '')),
      etiquetaGmail: String(pickField(c, ['Etiqueta Gmail', 'etiquetaGmail'], '')).trim(),
      syncContactos: String(pickField(c, ['Sincronización Contactos', 'syncContactos'], 'Pendiente')).trim(),
      sponsor: String(pickField(c, ['Sponsor Ejecutivo', 'sponsor'], '')).trim(),
      responsable: normalizeRespName(String(pickField(c, ['Responsable Outside', 'responsable'], ''))),
      estadoCuenta: String(pickField(c, ['Estado Cuenta', 'estadoCuenta'], 'Activa')).trim(),
      notas: String(pickField(c, ['Notas', 'notas'], '')).trim(),
    };
  });

  let contactos: Contacto[] = rawCon.map((item, idx) => {
    const ct = item as Record<string, unknown>;
    const empresaVal = String(pickField(ct, ['Empresa', 'Cliente', 'empresa'], '')).trim();
    const matchedCli = clientes.find(
      (c) => c.empresa.toLowerCase() === empresaVal.toLowerCase()
    );
    const principalRaw = pickField(ct, ['Principal', 'esPrincipal'], '');
    const esPrincipal =
      typeof principalRaw === 'boolean'
        ? principalRaw
        : ['true', 'sí', 'si', '1', 'yes'].includes(String(principalRaw).trim().toLowerCase());
    return {
      id: String(pickField(ct, ['ID Contacto', 'id'], `CON-${String(idx + 1).padStart(3, '0')}`)).trim(),
      clienteId: String(pickField(ct, ['ID Cliente', 'clienteId'], matchedCli?.id || '')).trim(),
      empresa: empresaVal || matchedCli?.empresa || '',
      nombre: String(pickField(ct, ['Nombre', 'Contacto', 'nombre'], '')).trim(),
      cargo: String(pickField(ct, ['Cargo', 'cargo'], '')).trim(),
      email: String(pickField(ct, ['Email', 'email'], '')).trim(),
      telefono: String(pickField(ct, ['Teléfono', 'Telefono', 'telefono'], '')).trim(),
      esPrincipal,
      syncContactos: String(pickField(ct, ['Sincronización Contactos', 'syncContactos'], 'Pendiente')).trim(),
      notas: String(pickField(ct, ['Notas', 'notas'], '')).trim(),
    };
  });

  // Fallback para planillas antiguas que aún no tienen hoja Contactos: proyectar desde Clientes
  if (contactos.length === 0 && clientes.length > 0) {
    contactos = clientes
      .filter((c) => c.contacto || c.email || c.telefono)
      .map((c, idx) => ({
        id: `CON-${String(idx + 1).padStart(3, '0')}`,
        clienteId: c.id,
        empresa: c.empresa,
        nombre: c.contacto || c.empresa,
        cargo: c.cargo || 'Contacto Principal',
        email: c.email,
        telefono: c.telefono,
        esPrincipal: true,
        syncContactos: c.syncContactos || 'Pendiente',
        notas: '',
      }));
  }

  const comunicaciones: Comunicacion[] = rawCom.map((item, idx) => {
    const m = item as Record<string, unknown>;
    const canalVal = String(pickField(m, ['Canal', 'canal'], 'Mail')).trim();
    const resumenVal = String(pickField(m, ['Resumen Ejecutivo', 'resumen'], '')).trim();
    const rawSentido = String(pickField(m, ['Sentido', 'sentido', 'Dirección', 'Origen'], '')).trim().toLowerCase();
    const canalLow = canalVal.toLowerCase();
    const resLow = resumenVal.toLowerCase();
    let sentido: 'generado' | 'recibido' = 'generado';
    if (rawSentido.includes('recib') || rawSentido.includes('in')) {
      sentido = 'recibido';
    } else if (rawSentido.includes('gener') || rawSentido.includes('envi') || rawSentido.includes('out')) {
      sentido = 'generado';
    } else if (
      canalLow.includes('web') ||
      canalLow.includes('instagram') ||
      canalLow.includes('tiktok') ||
      canalLow.includes('tik tok') ||
      canalLow.includes('facebook') ||
      resLow.includes('recib') ||
      resLow.includes('consulta') ||
      resLow.includes('entrante') ||
      resLow.includes('formulario') ||
      resLow.includes('dm')
    ) {
      sentido = 'recibido';
    }
    const rawRev = String(
      pickField(m, ['Estado Revisión', 'Estado Revision', 'estadoRevision'], 'aprobado')
    )
      .trim()
      .toLowerCase();
    const estadoRevision: ComunicacionEstadoRevision =
      rawRev === 'por_revisar' || rawRev === 'por revisar' || rawRev === 'pendiente'
        ? 'por_revisar'
        : rawRev === 'descartado'
        ? 'descartado'
        : 'aprobado';
    const origenIngesta = String(
      pickField(m, ['Origen Ingesta', 'origenIngesta'], 'manual')
    ).trim();
    const externalId = String(
      pickField(m, ['ID Externo', 'externalId'], '')
    ).trim();
    const remitente = String(
      pickField(m, ['Remitente / Email', 'Remitente', 'remitente'], '')
    ).trim();
    const asunto = String(
      pickField(m, ['Asunto', 'asunto'], '')
    ).trim();
    const urlOrigen = sanitizeHttpsUrl(
      pickField(m, ['Enlace Origen', 'urlOrigen'], '')
    );

    return {
      id: String(pickField(m, ['ID Com', 'id'], `COM-${idx + 1}`)).trim(),
      fecha: String(pickField(m, ['Fecha', 'fecha'], '')).slice(0, 10),
      cliente: String(pickField(m, ['Cliente', 'cliente'], '')).trim(),
      proyecto: String(pickField(m, ['Proyecto', 'proyecto'], '')).trim(),
      canal: canalVal,
      sentido,
      participantes: String(pickField(m, ['Participantes', 'participantes'], '')).trim(),
      resumen: resumenVal,
      acuerdos: String(pickField(m, ['Acuerdos / Compromisos', 'acuerdos'], '')).trim(),
      proximaAccion: String(pickField(m, ['Próxima Acción', 'proximaAccion'], '')).trim(),
      responsable: normalizeRespName(String(pickField(m, ['Responsable Seguimiento', 'responsable'], ''))),
      fechaLimite: String(pickField(m, ['Fecha Límite', 'fechaLimite'], '')).slice(0, 10),
      estadoRevision,
      origenIngesta: origenIngesta || 'manual',
      externalId: externalId || undefined,
      remitente: remitente || undefined,
      asunto: asunto || undefined,
      urlOrigen: urlOrigen || undefined,
    };
  });

  const entregables: Entregable[] = rawEnt.map((item, idx) => {
    const d = item as Record<string, unknown>;
    const url = sanitizeHttpsUrl(pickField(d, ['Enlace / Ubicación Drive', 'driveUrl'], ''));
    const mimeType = String(pickField(d, ['Mime Type', 'mimeType'], '')).trim() || undefined;
    const folderPath = String(pickField(d, ['Ruta Carpeta', 'folderPath'], '')).trim() || undefined;
    return {
      id: String(pickField(d, ['ID Doc', 'id'], `DOC-${idx + 1}`)).trim(),
      cliente: String(pickField(d, ['Cliente', 'cliente'], '')).trim(),
      proyecto: String(pickField(d, ['Proyecto', 'proyecto'], '')).trim(),
      categoria: String(pickField(d, ['Categoría', 'categoria'], 'Entregable Final')).trim(),
      titulo: String(pickField(d, ['Nombre Documento', 'titulo'], 'Documento')).trim(),
      version: String(pickField(d, ['Versión', 'version'], 'v1.0')).trim(),
      estado: String(pickField(d, ['Estado', 'estado'], 'Borrador')).trim(),
      fecha: String(pickField(d, ['Fecha', 'fecha'], '')).slice(0, 10),
      driveUrl: url,
      previewUrl: toDrivePreviewUrl(url),
      responsable: normalizeRespName(String(pickField(d, ['Responsable', 'responsable'], ''))),
      notas: String(pickField(d, ['Notas de Respaldo', 'notas'], '')).trim(),
      mimeType,
      driveFileId: extractDriveFileId(url) || undefined,
      folderPath,
    };
  });

  const calendario: Hito[] = rawCal.map((item, idx) => {
    const ev = item as Record<string, unknown>;
    const base: Hito = {
      id: String(pickField(ev, ['ID Evento Calendar', 'id'], `HIT-${idx + 1}`)).trim(),
      fecha: String(pickField(ev, ['Fecha', 'fecha'], '')).slice(0, 10),
      bloque: String(pickField(ev, ['Hora / Bloque', 'bloque'], '')).trim(),
      cliente: String(pickField(ev, ['Cliente', 'cliente'], '')).trim(),
      proyecto: String(pickField(ev, ['Proyecto', 'proyecto'], '')).trim(),
      tipoEvento: String(
        pickField(
          ev,
          ['Tipo Evento', 'Tipo de Evento', 'Tipo Reunión', 'Tipo de Reunión', 'Tipo Reunion', 'Tipo de Reunion', 'tipoEvento'],
          'Reunión Comercial'
        )
      ).trim(),
      titulo: String(pickField(ev, ['Título / Objetivo', 'titulo'], 'Hito')).trim(),
      participantes: String(pickField(ev, ['Participantes Clave', 'participantes'], '')).trim(),
      estado: String(pickField(ev, ['Estado', 'estado'], 'Programado')).trim(),
      notas: String(pickField(ev, ['Link Reunión / Notas', 'notas'], '')).trim(),
      ubicacion: String(pickField(ev, ['Ubicación / Sala', 'ubicacion'], 'Google Meet')).trim(),
      mapsUrl: sanitizeHttpsUrl(pickField(ev, ['Ruta Google Maps', 'mapsUrl'], '')),
      syncCalendar: String(pickField(ev, ['Estado Sync Calendar', 'syncCalendar'], 'Programado')).trim(),
    };
    const rawLane = String(pickField(ev, ['Carril Roadmap', 'lane'], '')).trim() as RoadmapLaneId;
    const rawChannel = String(pickField(ev, ['Canal Roadmap', 'channel'], '')).trim() as RoadmapChannelId;
    base.lane = rawLane || inferLane(base);
    base.channel = rawChannel || inferChannel(base);
    return base;
  });

  let tesoreria: MovimientoTesoreria[] = rawTes.map((item, idx) => {
    const t = item as Record<string, unknown>;
    const attName = String(pickField(t, ['Respaldo Nombre', 'attachmentName'], '')).trim();
    const attCat = String(pickField(t, ['Respaldo Categoría', 'attachmentCategory'], 'Copia de Factura')).trim();
    const attUrl = sanitizeHttpsUrl(pickField(t, ['Respaldo URL', 'attachmentUrl'], ''));
    return {
      id: String(pickField(t, ['ID Tesorería', 'ID', 'id'], `TES-${idx + 1}`)).trim(),
      fecha: String(pickField(t, ['Fecha Documento', 'fecha'], '')).slice(0, 10),
      tipoDocumento: String(pickField(t, ['Tipo Documento', 'tipoDocumento'], 'Factura')).trim(),
      numDocumento: String(pickField(t, ['N° Documento', 'numDocumento'], '')).trim(),
      glosa: String(pickField(t, ['Glosa', 'glosa'], '')).trim(),
      cliente: String(pickField(t, ['Cliente', 'cliente'], '')).trim(),
      proyecto: String(pickField(t, ['Proyecto', 'proyecto'], '')).trim(),
      neto: parseCLP(pickField(t, ['Monto Doc. (Neto)', 'neto'], 0)),
      fechaPago: String(pickField(t, ['Fecha Pago', 'fechaPago'], '')).slice(0, 10),
      montoPago: parseCLP(pickField(t, ['Monto Movimiento', 'montoPago'], 0)),
      estado: String(pickField(t, ['Estado Cobranza', 'estado'], 'Presupuesto')).trim(),
      tipoPago: String(pickField(t, ['Tipo de Pago', 'tipoPago'], 'Transferencia')).trim(),
      bancoAbono: String(pickField(t, ['Banco Abono', 'bancoAbono'], 'Por definir')).trim(),
      notas: String(pickField(t, ['Notas', 'notas'], '')).trim(),
      attachment: attName ? { name: attName, category: attCat, url: attUrl, isImage: false } : null,
    };
  });

  // Si la planilla aún no tiene hoja Tesorería, proyectamos movimientos base desde proyectos
  if (tesoreria.length === 0 && proyectos.length > 0) {
    tesoreria = proyectos.map((p, idx) => ({
      id: `TES-PRJ-${idx + 1}`,
      fecha: p.fechaInicio || p.fechaProximoPago || '2026-12-01',
      tipoDocumento: p.facturado > 0 ? 'Factura' : 'Presupuesto',
      numDocumento: p.id,
      glosa: p.hitoFacturacion || p.iniciativa,
      cliente: p.cliente,
      proyecto: p.iniciativa,
      neto: p.honorarios,
      fechaPago: p.fechaProximoPago || '',
      montoPago: p.pagado || p.proximoPagoMonto || 0,
      estado:
        p.pagado >= p.honorarios && p.honorarios > 0
          ? 'Pagado'
          : p.facturado > p.pagado
          ? 'Facturado x Pagar'
          : p.estado.toLowerCase().includes('ejec')
          ? 'Aprobado x Facturar'
          : 'Presupuesto',
      tipoPago: 'Transferencia',
      bancoAbono: 'Santander',
      notas: p.proximoPaso || '',
      attachment: null,
    }));
  }

  const rawSheetOpts =
    raw.sheetOptions && typeof raw.sheetOptions === 'object'
      ? (raw.sheetOptions as Record<string, unknown>)
      : null;
  const toStrArr = (val: unknown): string[] | undefined =>
    Array.isArray(val)
      ? val.map((x) => String(x || '').trim()).filter(Boolean)
      : undefined;
  const sheetOptions: SheetOptions | undefined = rawSheetOpts
    ? {
        responsables: toStrArr(rawSheetOpts.responsables),
        estados: toStrArr(rawSheetOpts.estados),
        etapas: toStrArr(rawSheetOpts.etapas),
        prioridades: toStrArr(rawSheetOpts.prioridades),
        lineas: toStrArr(rawSheetOpts.lineas),
        tiposEvento: toStrArr(rawSheetOpts.tiposEvento),
        canales: toStrArr(rawSheetOpts.canales),
        categoriasDoc: toStrArr(rawSheetOpts.categoriasDoc),
        estadosDoc: toStrArr(rawSheetOpts.estadosDoc),
        estadosHito: toStrArr(rawSheetOpts.estadosHito),
        estadosCobranza: toStrArr(rawSheetOpts.estadosCobranza),
        tiposDocumento: toStrArr(rawSheetOpts.tiposDocumento),
        tiposPago: toStrArr(rawSheetOpts.tiposPago),
        bancos: toStrArr(rawSheetOpts.bancos),
        tiposRelacion: toStrArr(rawSheetOpts.tiposRelacion),
        estadosCuenta: toStrArr(rawSheetOpts.estadosCuenta),
        ubicaciones: toStrArr(rawSheetOpts.ubicaciones),
      }
    : undefined;

  const catalogColumns: CatalogColumn[] | undefined = Array.isArray(raw.catalogColumns)
    ? raw.catalogColumns
        .filter((col): col is Record<string, unknown> => Boolean(col && typeof col === 'object'))
        .map((col, idx) => ({
          colIndex: typeof col.colIndex === 'number' ? col.colIndex : idx,
          colLetter: String(col.colLetter || String.fromCharCode(65 + idx)).trim(),
          header: String(col.header || `Columna ${idx + 1}`).trim(),
          key: col.key ? String(col.key).trim() : undefined,
          values: dedupeOptionList(Array.isArray(col.values) ? col.values.map((v) => String(v || '')) : []),
        }))
    : undefined;

  return {
    proyectos,
    clientes,
    contactos,
    comunicaciones,
    entregables,
    calendario,
    tesoreria,
    sheetOptions,
    catalogColumns,
  };
}

export function loadSavedAuth(): { token: string; user: AuthUser | null; persistent: boolean } {
  const tryRead = (store: Storage, persistent: boolean) => {
    try {
      const token = store.getItem(STORAGE_KEYS.AUTH_TOKEN) || '';
      const rawUser = store.getItem(STORAGE_KEYS.AUTH_USER);
      const user = rawUser ? (JSON.parse(rawUser) as AuthUser) : null;
      if (token && user && user.email) {
        return { token, user, persistent };
      }
    } catch {
      // ignore storage errors
    }
    return null;
  };
  return tryRead(localStorage, true) || tryRead(sessionStorage, false) || { token: '', user: null, persistent: true };
}

export function loadInitialData(scriptUrl: string, token: string): AppData {
  if (!scriptUrl || token) {
    try {
      const cached = localStorage.getItem(STORAGE_KEYS.CACHED_DATA);
      if (cached) {
        const parsed = JSON.parse(cached) as Partial<AppData>;
        if (parsed && Array.isArray(parsed.proyectos) && parsed.proyectos.length > 0) {
          const cachedClientes = parsed.clientes || OUTSIDE_INITIAL_DATA.clientes;
          const fallbackContactos: Contacto[] =
            Array.isArray(parsed.contactos) && parsed.contactos.length > 0
              ? parsed.contactos
              : cachedClientes
                  .filter((c) => c.contacto || c.email || c.telefono)
                  .map((c, idx) => ({
                    id: `CON-${String(idx + 1).padStart(3, '0')}`,
                    clienteId: c.id,
                    empresa: c.empresa,
                    nombre: c.contacto || c.empresa,
                    cargo: c.cargo || 'Contacto Principal',
                    email: c.email,
                    telefono: c.telefono,
                    esPrincipal: true,
                    syncContactos: c.syncContactos || 'Pendiente',
                    notas: '',
                  }));
          return {
            proyectos: parsed.proyectos,
            clientes: cachedClientes,
            contactos: fallbackContactos.length > 0 ? fallbackContactos : OUTSIDE_INITIAL_DATA.contactos,
            comunicaciones: parsed.comunicaciones || OUTSIDE_INITIAL_DATA.comunicaciones,
            entregables: parsed.entregables || OUTSIDE_INITIAL_DATA.entregables,
            calendario: parsed.calendario || OUTSIDE_INITIAL_DATA.calendario,
            tesoreria: parsed.tesoreria || OUTSIDE_INITIAL_DATA.tesoreria,
            sheetOptions: parsed.sheetOptions,
            catalogColumns: parsed.catalogColumns,
          };
        }
      }
    } catch {
      // fallback
    }
  }
  return JSON.parse(JSON.stringify(OUTSIDE_INITIAL_DATA)) as AppData;
}

export function loadDemoProfile(): AuthUser {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEMO_PROFILE);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AuthUser>;
      if (parsed && typeof parsed === 'object') {
        return {
          email: parsed.email || 'demo@outsidecompany.cl',
          nombre: parsed.nombre || 'Christian Díaz',
          rol: parsed.rol || 'Modo Demo',
          fotoUrl: parsed.fotoUrl || '',
          ubicacion: typeof parsed.ubicacion === 'string' ? parsed.ubicacion : '',
          ...(typeof parsed.ubicacionLat === 'number' && Number.isFinite(parsed.ubicacionLat)
            ? { ubicacionLat: parsed.ubicacionLat }
            : {}),
          ...(typeof parsed.ubicacionLng === 'number' && Number.isFinite(parsed.ubicacionLng)
            ? { ubicacionLng: parsed.ubicacionLng }
            : {}),
        };
      }
    }
  } catch {
    // ignore
  }
  return {
    email: 'demo@outsidecompany.cl',
    nombre: 'Christian Díaz',
    rol: 'Modo Demo',
    fotoUrl: '',
    ubicacion: '',
  };
}

export function itemMatchesProyectoKey(item: { proyecto?: string }, proyectoKey: string, proyectos: Proyecto[]): boolean {
  const target = String(proyectoKey || '').trim().toLowerCase();
  if (!target) return true;
  const itemKey = extractProjectKey(item?.proyecto || '').toLowerCase();
  if (itemKey && itemKey === target) return true;
  if (String(item?.proyecto || '').toLowerCase().includes(target)) return true;
  const p = proyectos.find((x) => getProjectFilterKey(x).toLowerCase() === target);
  if (p && String(item?.proyecto || '').toLowerCase().includes(p.iniciativa.toLowerCase())) return true;
  return false;
}

export function matchesCommonFilters(
  item: Record<string, unknown>,
  filters: GlobalFilters,
  proyectos: Proyecto[],
  searchableText = ''
): boolean {
  if (filters.search && !searchableText.toLowerCase().includes(filters.search.toLowerCase())) {
    return false;
  }

  const itemCliente = String(item.cliente || item.empresa || '').trim().toLowerCase();
  if (filters.cliente && itemCliente !== filters.cliente.trim().toLowerCase()) {
    return false;
  }

  const isProyecto = Object.prototype.hasOwnProperty.call(item, 'iniciativa');
  const isCliente = Object.prototype.hasOwnProperty.call(item, 'empresa') && !isProyecto;
  const linkedProyecto =
    !isProyecto && !isCliente && item.proyecto
      ? proyectos.find((p) => {
          const pk = getProjectFilterKey(p).toLowerCase();
          const ek = extractProjectKey(String(item.proyecto || '')).toLowerCase();
          return pk === ek || p.iniciativa.toLowerCase() === String(item.proyecto || '').trim().toLowerCase();
        }) || null
      : null;

  if (filters.proyecto) {
    const projTarget = filters.proyecto.trim().toLowerCase();
    if (isProyecto) {
      if (getProjectFilterKey(item as unknown as Proyecto).toLowerCase() !== projTarget) return false;
    } else if (isCliente) {
      const selProj = proyectos.find((p) => getProjectFilterKey(p).toLowerCase() === projTarget);
      if (!selProj || itemCliente !== selProj.cliente.trim().toLowerCase()) return false;
    } else {
      if (!itemMatchesProyectoKey(item as { proyecto?: string }, projTarget, proyectos)) return false;
    }
  }

  if (filters.servicio) {
    const servTarget = filters.servicio.trim().toLowerCase();
    if (isProyecto) {
      if (String(item.linea || '').trim().toLowerCase() !== servTarget) return false;
    } else if (isCliente) {
      const hasServ = proyectos.some(
        (p) => p.cliente.trim().toLowerCase() === itemCliente && p.linea.trim().toLowerCase() === servTarget
      );
      if (!hasServ) return false;
    } else if (linkedProyecto) {
      if (linkedProyecto.linea.trim().toLowerCase() !== servTarget) return false;
    }
  }

  if (filters.estado) {
    const estTarget = filters.estado.trim().toLowerCase();
    if (isProyecto) {
      if (String(item.estado || '').trim().toLowerCase() !== estTarget) return false;
    } else if (isCliente) {
      const hasMatch = proyectos.some(
        (p) =>
          p.cliente.trim().toLowerCase() === itemCliente &&
          (!filters.proyecto || getProjectFilterKey(p).toLowerCase() === filters.proyecto.trim().toLowerCase()) &&
          p.estado.trim().toLowerCase() === estTarget
      );
      if (!hasMatch) return false;
    } else {
      const ownEst = String(item.estado || '').trim().toLowerCase();
      const projEst = linkedProyecto ? String(linkedProyecto.estado || '').trim().toLowerCase() : '';
      if (ownEst !== estTarget && projEst !== estTarget) return false;
    }
  }

  if (filters.responsable) {
    const respTarget = normalizeRespName(filters.responsable).toLowerCase();
    if (item.responsable) {
      if (!normalizeRespName(String(item.responsable)).toLowerCase().includes(respTarget)) return false;
    } else {
      const partMatch = String(item.participantes || '').toLowerCase().includes(respTarget);
      const projRespMatch = linkedProyecto
        ? normalizeRespName(linkedProyecto.responsable).toLowerCase().includes(respTarget)
        : false;
      if (!partMatch && !projRespMatch) return false;
    }
  }

  return true;
}

export async function parseAppsScriptJsonResponse(resp: Response): Promise<Record<string, unknown>> {
  if (!resp.ok) {
    throw new Error(`Error HTTP ${resp.status}${resp.statusText ? ` (${resp.statusText})` : ''} al contactar Apps Script.`);
  }
  const text = await resp.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('La respuesta de Apps Script no es JSON válido (revisa permisos o URL /exec).');
  }
}

export async function callAppsScript(
  scriptUrl: string,
  action: string,
  token: string,
  data?: unknown
): Promise<Record<string, unknown>> {
  const resp = await fetch(scriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, token, data }),
  });
  return parseAppsScriptJsonResponse(resp);
}

export async function fetchDriveListing(
  scriptUrl: string,
  token: string,
  opts: {
    query?: string;
    folderId?: string;
    section?: string;
    cliente?: string;
    projectDriveUrl?: string;
    ignoreProjectFolder?: boolean;
    limit?: number;
  }
): Promise<{
  folderId: string;
  folderName: string;
  folderUrl: string;
  rootFolderId: string;
  folders: DriveItemFolder[];
  files: DriveItemFile[];
  warnings: string[];
}> {
  const json = await callAppsScript(scriptUrl, 'listDriveFiles', token, {
    query: opts.query || '',
    folderId: opts.folderId || '',
    section: opts.section || '',
    cliente: opts.cliente || '',
    projectDriveUrl: opts.projectDriveUrl || '',
    ignoreProjectFolder: Boolean(opts.ignoreProjectFolder),
    limit: opts.limit || 80,
  });
  if (json.status === 'error') {
    const err = new Error(String(json.message || 'No se pudo listar Google Drive.')) as Error & { code?: string };
    err.code = String(json.code || '');
    throw err;
  }
  const files = ((json.files as DriveItemFile[]) || []).map((f) => ({
    ...f,
    url: sanitizeHttpsUrl(f.url) || f.url,
    previewUrl: toDrivePreviewUrl(f.url),
  }));
  return {
    folderId: String(json.folderId || DRIVE_ROOT_FOLDER_ID),
    folderName: String(json.folderName || 'Repositorio Outside Co.'),
    folderUrl: sanitizeHttpsUrl(json.folderUrl) || DRIVE_ROOT_FOLDER_URL,
    rootFolderId: String(json.rootFolderId || DRIVE_ROOT_FOLDER_ID),
    folders: (json.folders as DriveItemFolder[]) || [],
    files,
    warnings: Array.isArray(json.warnings) ? json.warnings.map((w) => String(w || '')).filter(Boolean) : [],
  };
}

export async function syncDriveEntregables(
  scriptUrl: string,
  token: string,
  opts?: { cliente?: string }
): Promise<{
  data: AppData;
  syncSummary: DriveSyncResult;
  message: string;
}> {
  const json = await callAppsScript(scriptUrl, 'syncDriveEntregables', token, {
    rootFolderId: DRIVE_ROOT_FOLDER_ID,
    cliente: opts?.cliente || '',
  });
  if (json.status === 'error') {
    const err = new Error(String(json.message || 'No se pudo sincronizar Google Drive.')) as Error & {
      code?: string;
    };
    err.code = String(json.code || '');
    throw err;
  }
  const rawPayload = (json.data as Record<string, unknown>) || json;
  const data = normalizeLivePayload(rawPayload);
  const rawSummary = (json.syncSummary as Record<string, unknown>) || {};
  const syncSummary: DriveSyncResult = {
    addedCount: Number(rawSummary.addedCount || 0),
    existingCount: Number(rawSummary.existingCount || 0),
    foldersScanned: Number(rawSummary.foldersScanned || 0),
    warnings: Array.isArray(rawSummary.warnings)
      ? rawSummary.warnings.map((w) => String(w || '')).filter(Boolean)
      : [],
  };
  return {
    data,
    syncSummary,
    message: String(json.message || 'Sincronización con Google Drive completada.'),
  };
}

export function isApprovedComunicacion(c: Comunicacion): boolean {
  return !c.estadoRevision || c.estadoRevision === 'aprobado';
}

export function isPendingReviewComunicacion(c: Comunicacion): boolean {
  return c.estadoRevision === 'por_revisar';
}

export function isDiscardedComunicacion(c: Comunicacion): boolean {
  return c.estadoRevision === 'descartado';
}

export async function syncGmailInbox(
  scriptUrl: string,
  token: string,
  opts?: { daysBack?: number; maxThreads?: number }
): Promise<{
  data: AppData;
  addedCount: number;
  skippedCount: number;
  message: string;
}> {
  const json = await callAppsScript(scriptUrl, 'syncGmailInbox', token, {
    daysBack: opts?.daysBack ?? 14,
    maxThreads: opts?.maxThreads ?? 25,
  });
  if (json.status === 'error') {
    const err = new Error(String(json.message || 'No se pudo sincronizar Gmail.')) as Error & {
      code?: string;
    };
    err.code = String(json.code || '');
    throw err;
  }
  const rawPayload = (json.data as Record<string, unknown>) || json;
  const data = normalizeLivePayload(rawPayload);
  return {
    data,
    addedCount: Number(json.addedCount || 0),
    skippedCount: Number(json.skippedCount || 0),
    message: String(json.message || 'Sincronización con Gmail completada.'),
  };
}

