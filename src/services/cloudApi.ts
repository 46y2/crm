import {
  clearWorkspaceAccessToken,
  getFirebaseIdToken,
  getWorkspaceAccessToken,
} from '../lib/firebase';
import type {
  AppData,
  AuditAction,
  AuditDateRangePreset,
  AuditEntityType,
  AuthorizedUserEntry,
  AuthorizedUserRole,
  AuthUser,
  CatalogColumn,
  Cliente,
  Comunicacion,
  Contacto,
  DriveItemFile,
  DriveItemFolder,
  DriveRootFolderConfig,
  DriveRootFolderKind,
  DriveSyncResult,
  EntityAuditDetailResponse,
  Entregable,
  GlobalAuditResponse,
  Hito,
  MovimientoTesoreria,
  NavViewId,
  Proyecto,
  RoleProfile,
  RoleScope,
  SheetOptions,
  SiwaActionProposal,
  WeatherTodayInfo,
} from '../types';

export class WorkspaceAuthRequiredError extends Error {
  constructor(message = 'Conecta permisos de Google Workspace para sincronizar.') {
    super(message);
    this.name = 'WorkspaceAuthRequiredError';
  }
}

export class ApiRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

async function apiFetch<T = Record<string, unknown>>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    requireWorkspaceToken?: boolean;
  } = {}
): Promise<T> {
  const idToken = await getFirebaseIdToken();
  if (!idToken) {
    throw new ApiRequestError('Tu sesión expiró. Inicia sesión con Google nuevamente.', 401);
  }

  const wsToken = getWorkspaceAccessToken();
  if (options.requireWorkspaceToken && !wsToken) {
    throw new WorkspaceAuthRequiredError();
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${idToken}`,
  };
  if (wsToken) {
    headers['X-Workspace-Token'] = wsToken;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const resp = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await resp.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { error: text };
  }

  if (!resp.ok) {
    const errMsg = String(json.error || json.message || `Error HTTP ${resp.status}`);
    if (
      resp.status === 429 &&
      (json.code === 'GMP_QUOTA_EXCEEDED' || json.status === 'RESOURCE_EXHAUSTED')
    ) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    if (
      (path.startsWith('/api/workspace') && (resp.status === 400 || resp.status === 401)) ||
      (resp.status === 401 && json.code === 'WORKSPACE_AUTH_REQUIRED')
    ) {
      clearWorkspaceAccessToken();
      throw new WorkspaceAuthRequiredError(errMsg);
    }
    throw new ApiRequestError(errMsg, resp.status);
  }

  return json as T;
}

/* ============================================================================
   AUTH & PROFILE
============================================================================ */
export async function fetchAuthMe(): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>('/api/auth/me');
}

export async function patchCloudUserProfile(
  nombre: string,
  fotoUrl: string,
  location?: {
    ubicacion: string;
    ubicacionLat?: number | null;
    ubicacionLng?: number | null;
  }
): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>('/api/auth/profile', {
    method: 'PATCH',
    body: {
      nombre,
      fotoUrl,
      ...(location !== undefined
        ? {
            ubicacion: location.ubicacion,
            ubicacionLat: location.ubicacionLat ?? null,
            ubicacionLng: location.ubicacionLng ?? null,
          }
        : {}),
    },
  });
}

export async function fetchTodayWeather(params: {
  lat?: number;
  lng?: number;
  ubicacion?: string;
}): Promise<WeatherTodayInfo> {
  const qs = new URLSearchParams();
  if (typeof params.lat === 'number' && Number.isFinite(params.lat)) {
    qs.set('lat', String(params.lat));
  }
  if (typeof params.lng === 'number' && Number.isFinite(params.lng)) {
    qs.set('lng', String(params.lng));
  }
  if (params.ubicacion) {
    qs.set('ubicacion', params.ubicacion);
  }

  const resp = await fetch(`/api/weather?${qs.toString()}`);
  const text = await resp.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { error: text };
  }
  if (!resp.ok) {
    if (
      resp.status === 429 &&
      (json.code === 'GMP_QUOTA_EXCEEDED' || json.status === 'RESOURCE_EXHAUSTED')
    ) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    throw new ApiRequestError(
      String(json.error || 'No se pudo obtener el clima del día.'),
      resp.status
    );
  }
  const weather = json.weather as WeatherTodayInfo | undefined;
  if (!weather) {
    throw new ApiRequestError('Respuesta de clima inválida.', 502);
  }
  return weather;
}

export async function geocodeLocationInput(input: {
  address?: string;
  lat?: number;
  lng?: number;
}): Promise<{ label: string; formattedAddress: string; lat: number; lng: number }> {
  const resp = await fetch('/api/weather/geocode', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const text = await resp.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { error: text };
  }
  if (!resp.ok) {
    if (
      resp.status === 429 &&
      (json.code === 'GMP_QUOTA_EXCEEDED' || json.status === 'RESOURCE_EXHAUSTED')
    ) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    throw new ApiRequestError(
      String(json.error || 'No se pudo validar la ubicación geográfica.'),
      resp.status
    );
  }
  const loc = json.location as
    | { label: string; formattedAddress: string; lat: number; lng: number }
    | undefined;
  if (!loc) {
    throw new ApiRequestError('No se pudo resolver la ubicación geográfica.', 404);
  }
  return loc;
}

/* ============================================================================
   CRM DATA & IMPORTER
============================================================================ */
export async function fetchCloudCrmData(): Promise<{ data: AppData; user?: AuthUser }> {
  return apiFetch<{ data: AppData; user?: AuthUser }>('/api/crm/data');
}

export async function importCloudCrmSnapshot(snapshot: Partial<AppData>): Promise<{
  message: string;
  counts: Record<string, number>;
  data: AppData;
}> {
  return apiFetch('/api/crm/import', {
    method: 'POST',
    body: { snapshot },
  });
}

export async function fetchCloudWebhookKey(): Promise<{ webhookKey: string }> {
  return apiFetch<{ webhookKey: string }>('/api/crm/webhook-key');
}

export async function rotateCloudWebhookKey(): Promise<{ webhookKey: string }> {
  return apiFetch<{ webhookKey: string }>('/api/crm/webhook-key/rotate', {
    method: 'POST',
  });
}

/* ============================================================================
   CRUD ENDPOINTS
============================================================================ */
type CrmMutationResponse<T = unknown> = {
  message: string;
  item?: T;
  data: AppData;
};

export async function createCloudProyecto(payload: Omit<Proyecto, 'id'> & { id?: string }) {
  return apiFetch<CrmMutationResponse<Proyecto>>('/api/crm/proyectos', {
    method: 'POST',
    body: payload,
  });
}

export async function updateCloudProyecto(id: string, updates: Partial<Proyecto>) {
  return apiFetch<CrmMutationResponse>(`/api/crm/proyectos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: updates,
  });
}

export async function deleteCloudProyecto(id: string) {
  return apiFetch<CrmMutationResponse>(`/api/crm/proyectos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function createCloudCliente(payload: Omit<Cliente, 'id'> & { id?: string }) {
  return apiFetch<CrmMutationResponse<Cliente>>('/api/crm/clientes', {
    method: 'POST',
    body: payload,
  });
}

export async function updateCloudCliente(id: string, updates: Partial<Cliente>) {
  return apiFetch<CrmMutationResponse>(`/api/crm/clientes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: updates,
  });
}

export async function deleteCloudCliente(id: string) {
  return apiFetch<CrmMutationResponse>(`/api/crm/clientes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function createCloudContacto(payload: Omit<Contacto, 'id'> & { id?: string }) {
  return apiFetch<CrmMutationResponse<Contacto>>('/api/crm/contactos', {
    method: 'POST',
    body: payload,
  });
}

export async function updateCloudContacto(id: string, updates: Partial<Contacto>) {
  return apiFetch<CrmMutationResponse>(`/api/crm/contactos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: updates,
  });
}

export async function deleteCloudContacto(id: string) {
  return apiFetch<CrmMutationResponse>(`/api/crm/contactos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function createCloudComunicacion(
  payload: Omit<Comunicacion, 'id'> & { id?: string }
) {
  return apiFetch<CrmMutationResponse<Comunicacion>>('/api/crm/comunicaciones', {
    method: 'POST',
    body: payload,
  });
}

export async function updateCloudComunicacion(id: string, updates: Partial<Comunicacion>) {
  return apiFetch<CrmMutationResponse>(`/api/crm/comunicaciones/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: updates,
  });
}

export async function deleteCloudComunicacion(id: string) {
  return apiFetch<CrmMutationResponse>(`/api/crm/comunicaciones/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function createCloudEntregable(payload: Record<string, unknown>) {
  return apiFetch<CrmMutationResponse<Entregable>>('/api/crm/entregables', {
    method: 'POST',
    body: payload,
  });
}

export async function updateCloudEntregable(id: string, updates: Record<string, unknown>) {
  return apiFetch<CrmMutationResponse>(`/api/crm/entregables/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: updates,
  });
}

export async function deleteCloudEntregable(id: string, trashDrive = false) {
  const qs = trashDrive ? '?trashDrive=1' : '';
  return apiFetch<CrmMutationResponse>(`/api/crm/entregables/${encodeURIComponent(id)}${qs}`, {
    method: 'DELETE',
  });
}

export async function createCloudHito(payload: Omit<Hito, 'id'> & { id?: string }) {
  return apiFetch<CrmMutationResponse<Hito>>('/api/crm/hitos', {
    method: 'POST',
    body: payload,
  });
}

export async function updateCloudHito(id: string, updates: Partial<Hito>) {
  return apiFetch<CrmMutationResponse>(`/api/crm/hitos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: updates,
  });
}

export async function deleteCloudHito(id: string) {
  return apiFetch<CrmMutationResponse>(`/api/crm/hitos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function createCloudTesoreria(
  payload: Omit<MovimientoTesoreria, 'id'> & { id?: string }
) {
  return apiFetch<CrmMutationResponse<MovimientoTesoreria>>('/api/crm/tesoreria', {
    method: 'POST',
    body: payload,
  });
}

export async function updateCloudTesoreria(
  id: string,
  updates: Partial<MovimientoTesoreria>
) {
  return apiFetch<CrmMutationResponse>(`/api/crm/tesoreria/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: updates,
  });
}

export async function deleteCloudTesoreria(id: string) {
  return apiFetch<CrmMutationResponse>(`/api/crm/tesoreria/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function saveCloudCatalog(
  columns: CatalogColumn[],
  sheetOptions: SheetOptions
) {
  return apiFetch<CrmMutationResponse>('/api/crm/catalog', {
    method: 'PUT',
    body: { columns, sheetOptions },
  });
}

/* ============================================================================
   AUTHORIZED USERS ACCESS CONTROL
============================================================================ */
export async function fetchAuthorizedUsers(): Promise<{
  users: AuthorizedUserEntry[];
  profiles?: RoleProfile[];
  isAdmin: boolean;
  currentEmail: string;
}> {
  return apiFetch('/api/crm/authorized-users');
}

export async function addCloudAuthorizedUser(payload: {
  email: string;
  nombre?: string;
  rol: AuthorizedUserRole;
}): Promise<{ users: AuthorizedUserEntry[]; message: string }> {
  return apiFetch('/api/crm/authorized-users', {
    method: 'POST',
    body: payload,
  });
}

export async function sendCloudUserWelcomeEmail(payload: {
  email: string;
  nombre?: string;
  subject?: string;
  customNote?: string;
  appUrl?: string;
}): Promise<{ message: string }> {
  return apiFetch('/api/crm/authorized-users/welcome-email', {
    method: 'POST',
    body: payload,
    requireWorkspaceToken: true,
  });
}

export async function updateCloudAuthorizedUserRole(
  email: string,
  rol: AuthorizedUserRole
): Promise<{ users: AuthorizedUserEntry[]; message: string }> {
  return apiFetch('/api/crm/authorized-users', {
    method: 'PATCH',
    body: { email, rol },
  });
}

export async function deleteCloudAuthorizedUser(
  email: string
): Promise<{ users: AuthorizedUserEntry[]; message: string }> {
  return apiFetch(`/api/crm/authorized-users/${encodeURIComponent(email)}`, {
    method: 'DELETE',
  });
}

/* ============================================================================
   ROLE PROFILES & MODULE PERMISSIONS
============================================================================ */
export async function fetchRoleProfiles(): Promise<{
  profiles: RoleProfile[];
  isAdmin: boolean;
}> {
  return apiFetch('/api/crm/role-profiles');
}

export async function createCloudRoleProfile(payload: {
  name: string;
  description?: string;
  scope: RoleScope;
  canViewCompanyInbox: boolean;
  canUseAgent?: boolean;
  modules: NavViewId[];
  allowedFolders?: string[];
}): Promise<{ profile: RoleProfile; profiles: RoleProfile[]; message: string }> {
  return apiFetch('/api/crm/role-profiles', {
    method: 'POST',
    body: payload,
  });
}

export async function updateCloudRoleProfile(
  id: string,
  payload: {
    name?: string;
    description?: string;
    scope?: RoleScope;
    canViewCompanyInbox?: boolean;
    canUseAgent?: boolean;
    modules?: NavViewId[];
    allowedFolders?: string[];
  }
): Promise<{ profile: RoleProfile; profiles: RoleProfile[]; message: string }> {
  return apiFetch(`/api/crm/role-profiles/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function deleteCloudRoleProfile(
  id: string
): Promise<{ profiles: RoleProfile[]; message: string }> {
  return apiFetch(`/api/crm/role-profiles/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

/* ============================================================================
   DRIVE ROOT FOLDERS & FOLDER PERMISSIONS
============================================================================ */
export async function fetchDriveRootFolders(): Promise<{
  folders: DriveRootFolderConfig[];
  profiles?: RoleProfile[];
  isAdmin: boolean;
}> {
  return apiFetch('/api/crm/drive-folders');
}

export async function createCloudDriveRootFolder(payload: {
  name: string;
  description?: string;
  kind?: DriveRootFolderKind;
  driveUrlOrId?: string;
  grantToProfiles?: string[];
}): Promise<{
  folders: DriveRootFolderConfig[];
  profiles: RoleProfile[];
  data: AppData;
  message: string;
}> {
  return apiFetch('/api/crm/drive-folders', {
    method: 'POST',
    body: payload,
  });
}

export async function updateCloudDriveRootFolder(
  id: string,
  payload: {
    name?: string;
    description?: string;
    driveUrlOrId?: string;
    grantToProfiles?: string[];
  }
): Promise<{
  folders: DriveRootFolderConfig[];
  profiles: RoleProfile[];
  data: AppData;
  message: string;
}> {
  return apiFetch(`/api/crm/drive-folders/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function updateCloudFolderAccess(
  id: string,
  allowedProfileIds: string[]
): Promise<{
  folders: DriveRootFolderConfig[];
  profiles: RoleProfile[];
  data: AppData;
  message: string;
}> {
  return apiFetch(`/api/crm/drive-folders/${encodeURIComponent(id)}/access`, {
    method: 'PUT',
    body: { allowedProfileIds },
  });
}

export async function deleteCloudDriveRootFolder(id: string): Promise<{
  folders: DriveRootFolderConfig[];
  profiles: RoleProfile[];
  data: AppData;
  message: string;
}> {
  return apiFetch(`/api/crm/drive-folders/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

/* ============================================================================
   GOOGLE WORKSPACE DIRECT OAUTH SYNC & ACTIONS
============================================================================ */
export async function syncWorkspaceGmail(opts?: { daysBack?: number; maxThreads?: number }): Promise<{
  data: AppData;
  addedCount: number;
  skippedCount: number;
  message: string;
}> {
  return apiFetch('/api/workspace/gmail/sync', {
    method: 'POST',
    body: opts || {},
    requireWorkspaceToken: true,
  });
}

export async function sendWorkspaceGmail(payload: {
  cliente: string;
  proyecto: string;
  to: string;
  cc?: string;
  subject: string;
  body: string;
  proximaAccion?: string;
}): Promise<{ message: string; data: AppData }> {
  return apiFetch('/api/workspace/gmail/send', {
    method: 'POST',
    body: payload,
    requireWorkspaceToken: true,
  });
}

export async function listWorkspaceDrive(opts: {
  query?: string;
  folderId?: string;
  rootFolderKey?: string;
  section?: string;
  cliente?: string;
  projectDriveUrl?: string;
  ignoreProjectFolder?: boolean;
  limit?: number;
}): Promise<{
  folderId: string;
  folderName: string;
  folderUrl: string;
  rootFolderId: string;
  folders: DriveItemFolder[];
  files: DriveItemFile[];
  warnings: string[];
}> {
  return apiFetch('/api/workspace/drive/list', {
    method: 'POST',
    body: opts,
    requireWorkspaceToken: true,
  });
}

export async function readDriveMasterJson(fileId: string): Promise<{
  driveFileId: string;
  fileName: string;
  driveUrl: string;
  folderId: string;
  folderName: string;
  modifiedTime: string;
  json: Record<string, unknown>;
}> {
  return apiFetch('/api/workspace/drive/read-json', {
    method: 'POST',
    body: { fileId },
    requireWorkspaceToken: true,
  });
}

export async function saveDriveMasterJson(payload: {
  clientName: string;
  fileName?: string;
  folderId?: string;
  projectDriveUrl?: string;
  existingFileId?: string;
  confirmOverwrite?: boolean;
  masterJson: Record<string, unknown>;
}): Promise<{
  driveFileId: string;
  driveUrl: string;
  fileName: string;
  folderId: string;
  folderName: string;
  overwritten: boolean;
}> {
  return apiFetch('/api/workspace/drive/save-master-json', {
    method: 'POST',
    body: payload,
    requireWorkspaceToken: true,
  });
}

export async function syncWorkspaceDrive(cliente?: string): Promise<{
  data: AppData;
  syncSummary: DriveSyncResult;
  message: string;
}> {
  return apiFetch('/api/workspace/drive/sync', {
    method: 'POST',
    body: { cliente: cliente || '' },
    requireWorkspaceToken: true,
  });
}

export async function syncWorkspaceCalendar(): Promise<{
  data: AppData;
  pushedCount: number;
  pulledCount: number;
  updatedCount: number;
  message: string;
}> {
  return apiFetch('/api/workspace/calendar/sync', {
    method: 'POST',
    body: {},
    requireWorkspaceToken: true,
  });
}

/* ============================================================================
   SIWA AI AGENT (GEMINI SERVER-SIDE WITH EXPLICIT USER CONFIRMATIONS)
============================================================================ */
export async function sendSiwaChatMessage(payload: {
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  activeView?: NavViewId;
}): Promise<{
  reply: string;
  proposals: SiwaActionProposal[];
}> {
  return apiFetch('/api/agent/chat', {
    method: 'POST',
    body: payload,
  });
}

export async function confirmSiwaProposal(payload: {
  proposalId: string;
  action: 'confirm' | 'cancel';
}): Promise<{
  ok: boolean;
  cancelled?: boolean;
  message: string;
  data?: AppData;
}> {
  return apiFetch('/api/agent/confirm', {
    method: 'POST',
    body: payload,
  });
}

/* ============================================================================
   AUDIT LOGS (PER-ENTITY & GLOBAL CONFIGURATION LOG)
============================================================================ */
export async function fetchEntityAuditHistory(
  entityType: AuditEntityType,
  entityId: string
): Promise<EntityAuditDetailResponse> {
  return apiFetch<EntityAuditDetailResponse>(
    `/api/crm/audit/${encodeURIComponent(entityType)}/${encodeURIComponent(entityId)}`
  );
}

export async function fetchGlobalAuditLogs(params: {
  range?: AuditDateRangePreset;
  action?: 'all' | AuditAction;
  entityType?: 'all' | AuditEntityType;
  search?: string;
} = {}): Promise<GlobalAuditResponse> {
  const qs = new URLSearchParams();
  if (params.range) qs.set('range', params.range);
  if (params.action && params.action !== 'all') qs.set('action', params.action);
  if (params.entityType && params.entityType !== 'all') qs.set('entityType', params.entityType);
  if (params.search && params.search.trim()) qs.set('search', params.search.trim());
  const qStr = qs.toString();
  return apiFetch<GlobalAuditResponse>(`/api/crm/audit${qStr ? `?${qStr}` : ''}`);
}

/* ============================================================================
   OUTSIDE DELIVERABLE AI GENERATOR
============================================================================ */
export interface GenerateDeliverableContextPayload {
  priorDeliverables?: Array<{
    id: string;
    code: string;
    stageCode: string;
    title: string;
    summary: string;
  }>;
  crmHistory?: {
    projectSummary?: string;
    milestonesSummary?: string;
    communicationsSummary?: string;
    savedEntregablesSummary?: string;
  };
  driveFileIds?: string[];
}

export async function generateCloudDeliverable(
  body: {
    spec: {
      id: string;
      title: string;
      version: string;
      purpose: string;
      questionAnswered: string;
      guidingPrinciple: string;
      redFlags: string[];
      defaultPayload: Record<string, unknown>;
    };
    stage: {
      code: string;
      name: string;
    };
    clientContext: {
      client: string;
      industry: string;
      horizon: string;
      sponsor: string;
      challenge: string;
      environment: string;
    };
  } & GenerateDeliverableContextPayload
): Promise<{
  payload: Record<string, unknown>;
  contextUsed?: {
    priorDeliverablesCount: number;
    driveFilesRead: string[];
    driveFilesSkipped: Array<{ name: string; reason: string }>;
  };
}> {
  return apiFetch('/api/crm/deliverables/generate', {
    method: 'POST',
    body,
  });
}
