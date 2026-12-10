export type NavViewId =
  | 'dashboard'
  | 'proyectos'
  | 'clientes'
  | 'comunicaciones'
  | 'entregables'
  | 'calendario'
  | 'finanzas';

export type ThemeMode = 'dark' | 'light';

export type RoadmapLaneId = 'minuta' | 'benchmark' | 'tronco' | 'insumo' | 'propuesta';
export type RoadmapChannelId = 'lead' | 'mail' | 'whatsapp' | 'reunion' | 'entregable';

export interface Proyecto {
  id: string;
  cliente: string;
  iniciativa: string;
  linea: string;
  etapa: string;
  estado: string;
  prioridad: string;
  avance: number;
  honorarios: number;
  facturado: number;
  pagado: number;
  proximoPagoMonto: number;
  fechaProximoPago: string;
  estadoCobranza: string;
  hitoFacturacion: string;
  fechaInicio: string;
  fechaEntrega: string;
  responsable: string;
  proximoPaso: string;
  ultimoResumen: string;
  driveUrl: string;
  temperatura?: 'hot' | 'warm' | 'cold';
}

export interface Cliente {
  id: string;
  empresa: string;
  industria: string;
  tipoRelacion: string;
  contacto: string;
  cargo: string;
  email: string;
  telefono: string;
  direccion: string;
  mapsUrl?: string;
  etiquetaGmail: string;
  syncContactos: string;
  sponsor: string;
  responsable: string;
  estadoCuenta: string;
  notas: string;
}

export interface Contacto {
  id: string;
  clienteId?: string;
  empresa: string;
  nombre: string;
  cargo: string;
  email: string;
  telefono: string;
  esPrincipal?: boolean;
  syncContactos?: string;
  notas?: string;
}

export type ComunicacionEstadoRevision = 'por_revisar' | 'aprobado' | 'descartado';
export type ComunicacionOrigenIngesta = 'manual' | 'gmail' | 'web' | string;

export interface Comunicacion {
  id: string;
  fecha: string;
  cliente: string;
  proyecto: string;
  canal: string;
  sentido?: 'generado' | 'recibido';
  participantes: string;
  resumen: string;
  acuerdos: string;
  proximaAccion: string;
  responsable: string;
  fechaLimite: string;
  estadoRevision?: ComunicacionEstadoRevision;
  origenIngesta?: ComunicacionOrigenIngesta;
  externalId?: string;
  remitente?: string;
  asunto?: string;
  urlOrigen?: string;
  ownerEmail?: string;
}

export interface Entregable {
  id: string;
  cliente: string;
  proyecto: string;
  categoria: string;
  titulo: string;
  version: string;
  estado: string;
  fecha: string;
  driveUrl: string;
  previewUrl: string;
  localPreviewUrl?: string;
  responsable: string;
  notas: string;
  mimeType?: string;
  driveFileId?: string;
  folderPath?: string;
}

export interface Hito {
  id: string;
  fecha: string;
  bloque: string;
  cliente: string;
  proyecto: string;
  tipoEvento: string;
  titulo: string;
  participantes: string;
  estado: string;
  notas: string;
  ubicacion: string;
  mapsUrl: string;
  syncCalendar: string;
  googleEventId?: string;
  lane?: RoadmapLaneId;
  channel?: RoadmapChannelId;
  cluster?: boolean;
  clusterCount?: number;
}

export interface TreasuryAttachment {
  name: string;
  category: string;
  url: string;
  isImage: boolean;
  sizeKB?: number;
}

export interface MovimientoTesoreria {
  id: string;
  fecha: string;
  tipoDocumento: string;
  numDocumento: string;
  glosa: string;
  cliente: string;
  proyecto: string;
  neto: number;
  fechaPago: string;
  montoPago: number;
  estado:
    | 'Presupuesto'
    | 'Aprobado x Facturar'
    | 'Facturado x Pagar'
    | 'Pagado'
    | 'Rechazado'
    | 'Anulado'
    | string;
  tipoPago: string;
  bancoAbono: string;
  notas: string;
  attachment: TreasuryAttachment | null;
}

export interface CatalogColumn {
  colIndex: number;
  colLetter: string;
  header: string;
  key?: string;
  values: string[];
}

export interface SheetOptions {
  responsables?: string[];
  estados?: string[];
  etapas?: string[];
  prioridades?: string[];
  lineas?: string[];
  tiposEvento?: string[];
  canales?: string[];
  categoriasDoc?: string[];
  estadosDoc?: string[];
  estadosHito?: string[];
  estadosCobranza?: string[];
  tiposDocumento?: string[];
  tiposPago?: string[];
  bancos?: string[];
  tiposRelacion?: string[];
  estadosCuenta?: string[];
  ubicaciones?: string[];
}

export type DriveRootFolderKind = 'clients' | 'drive_folder';

export interface DriveRootFolderConfig {
  id: string;
  name: string;
  description?: string;
  kind: DriveRootFolderKind;
  driveFolderId?: string;
  driveUrl?: string;
  isSystem?: boolean;
}

export interface AppData {
  proyectos: Proyecto[];
  clientes: Cliente[];
  contactos: Contacto[];
  comunicaciones: Comunicacion[];
  entregables: Entregable[];
  calendario: Hito[];
  tesoreria: MovimientoTesoreria[];
  sheetOptions?: SheetOptions;
  catalogColumns?: CatalogColumn[];
  driveRootFolders?: DriveRootFolderConfig[];
}

export type RoleScope = 'all' | 'assigned';

export interface RoleProfile {
  id: string;
  name: string;
  description?: string;
  isSystem?: boolean;
  isAdmin?: boolean;
  scope: RoleScope;
  canViewCompanyInbox: boolean;
  canUseAgent?: boolean;
  modules: NavViewId[];
  allowedFolders?: string[];
}

export interface AuthUser {
  email: string;
  nombre: string;
  rol: string;
  fotoUrl?: string;
  ubicacion?: string;
  ubicacionLat?: number;
  ubicacionLng?: number;
  exp?: number;
  allowedModules?: NavViewId[];
  allowedFolders?: string[];
  dataScope?: RoleScope;
  isAdmin?: boolean;
  canViewFinanzas?: boolean;
  canViewCompanyInbox?: boolean;
  canUseAgent?: boolean;
}

export interface WeatherForecastDay {
  dateIso: string;
  dayLabel: string;
  conditionType: string;
  description: string;
  maxTempC: number;
  minTempC: number;
  precipitationChancePct?: number;
  humidityPct?: number;
  windSpeedKmh?: number;
  windDirectionCardinal?: string;
}

export interface WeatherTodayInfo {
  locationLabel: string;
  lat: number;
  lng: number;
  conditionType: string;
  description: string;
  maxTempC: number;
  minTempC: number;
  currentTempC?: number;
  feelsLikeC?: number;
  humidityPct?: number;
  precipitationChancePct?: number;
  windSpeedKmh?: number;
  windDirectionCardinal?: string;
  uvIndex?: number;
  isDaytime?: boolean;
  iconBaseUri?: string;
  forecastDays?: WeatherForecastDay[];
  updatedAt: string;
}

export type AuthorizedUserRole = string;

export interface AuthorizedUserEntry {
  email: string;
  nombre?: string;
  rol: AuthorizedUserRole;
  addedBy?: string;
  addedAt: string;
}

export interface GlobalFilters {
  cliente: string;
  proyecto: string;
  servicio: string;
  estado: string;
  responsable: string;
  search: string;
}

export interface DriveItemFolder {
  id: string;
  name: string;
  url?: string;
  itemCount?: number;
}

export interface DriveItemFile {
  id: string;
  name: string;
  mimeType: string;
  url: string;
  size: number;
  updatedAt: string;
  previewUrl?: string;
  canEdit?: boolean;
  accessRole?: string;
  folderPath?: string;
}

export interface DriveSyncResult {
  addedCount: number;
  existingCount: number;
  foldersScanned: number;
  warnings: string[];
}

export interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'warning' | 'info' | 'error';
  onUndo?: () => void;
}

export interface RoadmapPreset {
  sourceLabel: string;
  titulo: string;
  cliente: string;
  proyecto: string;
  fecha: string;
  bloque: string;
  tipoEvento: string;
  lane: RoadmapLaneId;
  channel: RoadmapChannelId;
  estado: string;
  ubicacion: string;
  participantes: string;
  notas: string;
  mapsUrl?: string;
}

export type SiwaEntityType =
  | 'proyecto'
  | 'cliente'
  | 'contacto'
  | 'comunicacion'
  | 'hito'
  | 'tesoreria';

export type SiwaActionType = 'create' | 'update' | 'delete';

export interface SiwaProposalField {
  label: string;
  before?: string;
  value: string;
}

export interface SiwaActionProposal {
  proposalId: string;
  action: SiwaActionType;
  entityType: SiwaEntityType;
  entityLabel: string;
  targetId?: string;
  summary: string;
  fields: SiwaProposalField[];
  isDestructive: boolean;
  status?: 'pending' | 'confirmed' | 'cancelled' | 'expired';
  resultMessage?: string;
}

export interface SiwaChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  proposals?: SiwaActionProposal[];
  error?: string;
}

export type AuditEntityType =
  | 'proyecto'
  | 'cliente'
  | 'contacto'
  | 'comunicacion'
  | 'entregable'
  | 'hito'
  | 'tesoreria';

export type AuditAction = 'create' | 'update' | 'delete';

export type AuditDateRangePreset = '1w' | '1m' | '12m';

export interface AuditFieldChangeItem {
  field: string;
  label?: string;
  before?: string;
  after?: string;
}

export interface AuditLogEntry {
  id: number;
  entityType: AuditEntityType;
  entityId: string;
  entityLabel: string;
  action: AuditAction;
  actorEmail: string;
  actorName: string;
  summary: string;
  changes?: AuditFieldChangeItem[] | null;
  source: string;
  createdAt: string;
}

export interface EntityAuditDetailResponse {
  entityType: AuditEntityType;
  entityId: string;
  entityLabel: string;
  created: {
    actorName: string;
    actorEmail: string;
    createdAt: string | null;
    source: string;
    inferred: boolean;
  };
  modifications: AuditLogEntry[];
  events: AuditLogEntry[];
}

export interface GlobalAuditResponse {
  range: AuditDateRangePreset;
  since: string;
  total: number;
  counts: {
    create: number;
    update: number;
    delete: number;
  };
  logs: AuditLogEntry[];
}


