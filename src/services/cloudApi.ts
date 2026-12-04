import {
  clearWorkspaceAccessToken,
  getFirebaseIdToken,
  getWorkspaceAccessToken,
} from '../lib/firebase';
import type {
  AppData,
  AuthorizedUserEntry,
  AuthorizedUserRole,
  AuthUser,
  CatalogColumn,
  Cliente,
  Comunicacion,
  Contacto,
  DriveItemFile,
  DriveItemFolder,
  DriveSyncResult,
  Entregable,
  Hito,
  MovimientoTesoreria,
  Proyecto,
  SheetOptions,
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
    if (path.startsWith('/api/workspace') && (resp.status === 400 || resp.status === 401)) {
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
  fotoUrl: string
): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>('/api/auth/profile', {
    method: 'PATCH',
    body: { nombre, fotoUrl },
  });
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
