import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import type { ClientContext, DeliverablePayload } from '../types/outsideDeliverable';

export const MASTER_PROJECTS_COLLECTION = 'master_projects';
export const BOOTSTRAP_ADMIN_EMAIL = 'ricardo.herrera.doren@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface CloudMasterDriveLink {
  driveFileId: string;
  driveUrl: string;
  driveFileName: string;
  driveFolderId: string;
  driveFolderName: string;
}

export interface CloudMasterProjectRecord {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  updatedByEmail: string;
  memberEmails: string[];
  clientName: string;
  crmCliente: string;
  crmProyectoId: string;
  industry: string;
  horizon: string;
  sponsor: string;
  loadedCount: number;
  driveFileId: string;
  driveUrl: string;
  driveFileName: string;
  driveFolderId: string;
  driveFolderName: string;
  clientContext: ClientContext;
  deliverables: Record<string, DeliverablePayload>;
  createdAtIso: string;
  updatedAtIso: string;
  updatedAtMs: number;
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const raw = typeof val === 'string' ? val.trim() : '';
  const finalVal = raw || fallback;
  return finalVal.slice(0, maxLen);
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 110);
  return cleaned || `project-${Date.now()}`;
}

export function buildMasterProjectDocId(ctx: Partial<ClientContext>): string {
  const base =
    ctx.crmProyectoId?.trim() ||
    ctx.crmCliente?.trim() ||
    ctx.client?.trim() ||
    ctx.id?.trim() ||
    'proyecto-outside';
  return `master-${sanitizeDocId(base.toLowerCase())}`.slice(0, 128);
}

function sanitizeForFirestore(val: unknown): unknown {
  if (val === undefined || val === null) return null;
  if (typeof val === 'string' || typeof val === 'boolean') return val;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (Array.isArray(val)) {
    return val
      .filter((item) => item !== undefined && typeof item !== 'function' && typeof item !== 'symbol')
      .map((item) => {
        if (Array.isArray(item)) {
          return { values: item.map((sub) => sanitizeForFirestore(sub)) };
        }
        return sanitizeForFirestore(item);
      });
  }
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v === undefined || typeof v === 'function' || typeof v === 'symbol') continue;
      out[k] = sanitizeForFirestore(v);
    }
    return out;
  }
  return String(val);
}

function sanitizeClientContextMap(ctx: ClientContext): Record<string, string> {
  return {
    id: clampString(ctx.id, 128, 'context'),
    crmCliente: clampString(ctx.crmCliente, 180),
    crmProyectoId: clampString(ctx.crmProyectoId, 128),
    client: clampString(ctx.client, 180, 'Cliente'),
    industry: clampString(ctx.industry, 240),
    horizon: clampString(ctx.horizon, 240),
    sponsor: clampString(ctx.sponsor, 240),
    challenge: clampString(ctx.challenge, 12000),
    environment: clampString(ctx.environment, 12000),
  };
}

function sanitizeDeliverablesMap(
  drafts: Record<string, DeliverablePayload>
): Record<string, DeliverablePayload> {
  const out: Record<string, DeliverablePayload> = {};
  const entries = Object.entries(drafts || {}).slice(0, 20);
  for (const [key, payload] of entries) {
    if (!payload || typeof payload !== 'object') continue;
    out[key] = sanitizeForFirestore(payload) as DeliverablePayload;
  }
  return out;
}

function toTimestampInfo(val: unknown): { iso: string; ms: number } {
  if (val instanceof Timestamp) {
    const d = val.toDate();
    return { iso: d.toISOString(), ms: d.getTime() };
  }
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    const d = (val as Timestamp).toDate();
    return { iso: d.toISOString(), ms: d.getTime() };
  }
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    if (Number.isFinite(ms)) return { iso: val, ms };
  }
  return { iso: '', ms: 0 };
}

function normalizeMemberEmails(
  currentEmail: string,
  requestedMembers?: string[],
  existingMembers?: string[]
): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  const push = (email: string) => {
    const clean = email.trim().toLowerCase().slice(0, 160);
    if (!clean || !clean.includes('@') || seen.has(clean)) return;
    seen.add(clean);
    ordered.push(clean);
  };
  push(currentEmail);
  (requestedMembers || []).forEach(push);
  (existingMembers || []).forEach(push);
  push(BOOTSTRAP_ADMIN_EMAIL);
  return ordered.slice(0, 25);
}

function mapDocToRecord(id: string, raw: Record<string, unknown>): CloudMasterProjectRecord {
  const ctxRaw = (raw.clientContext && typeof raw.clientContext === 'object'
    ? raw.clientContext
    : {}) as Record<string, unknown>;
  const delivRaw = (raw.deliverables && typeof raw.deliverables === 'object'
    ? raw.deliverables
    : {}) as Record<string, DeliverablePayload>;

  const created = toTimestampInfo(raw.createdAt);
  const updated = toTimestampInfo(raw.updatedAt);

  return {
    id,
    ownerUid: String(raw.ownerUid || ''),
    ownerEmail: String(raw.ownerEmail || ''),
    updatedByEmail: String(raw.updatedByEmail || ''),
    memberEmails: Array.isArray(raw.memberEmails)
      ? raw.memberEmails.filter((e): e is string => typeof e === 'string')
      : [],
    clientName: String(raw.clientName || ctxRaw.client || 'Proyecto Outside'),
    crmCliente: String(raw.crmCliente || ctxRaw.crmCliente || ''),
    crmProyectoId: String(raw.crmProyectoId || ctxRaw.crmProyectoId || ''),
    industry: String(raw.industry || ctxRaw.industry || ''),
    horizon: String(raw.horizon || ctxRaw.horizon || ''),
    sponsor: String(raw.sponsor || ctxRaw.sponsor || ''),
    loadedCount:
      typeof raw.loadedCount === 'number'
        ? raw.loadedCount
        : Object.keys(delivRaw).length,
    driveFileId: String(raw.driveFileId || ''),
    driveUrl: String(raw.driveUrl || ''),
    driveFileName: String(raw.driveFileName || ''),
    driveFolderId: String(raw.driveFolderId || ''),
    driveFolderName: String(raw.driveFolderName || ''),
    clientContext: {
      id: String(ctxRaw.id || id),
      crmCliente: String(ctxRaw.crmCliente || raw.crmCliente || ''),
      crmProyectoId: String(ctxRaw.crmProyectoId || raw.crmProyectoId || ''),
      client: String(ctxRaw.client || raw.clientName || ''),
      industry: String(ctxRaw.industry || raw.industry || ''),
      horizon: String(ctxRaw.horizon || raw.horizon || ''),
      sponsor: String(ctxRaw.sponsor || raw.sponsor || ''),
      challenge: String(ctxRaw.challenge || ''),
      environment: String(ctxRaw.environment || ''),
    },
    deliverables: delivRaw,
    createdAtIso: created.iso,
    updatedAtIso: updated.iso,
    updatedAtMs: updated.ms,
  };
}

function getVerifiedCurrentUser(): { uid: string; email: string } {
  const user = auth.currentUser;
  if (!user || !user.email || !user.emailVerified) {
    throw new Error(
      'Inicia sesión con tu cuenta verificada de Google para guardar o abrir proyectos en Firestore.'
    );
  }
  return { uid: user.uid, email: user.email };
}

export async function listCloudMasterProjects(
  isAdminHint = false
): Promise<CloudMasterProjectRecord[]> {
  const user = auth.currentUser;
  if (!user || !user.email || !user.emailVerified) return [];

  const isAdmin =
    Boolean(isAdminHint) || user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  try {
    const colRef = collection(db, MASTER_PROJECTS_COLLECTION);
    const q = isAdmin
      ? query(colRef, orderBy('updatedAt', 'desc'), limit(50))
      : query(colRef, where('memberEmails', 'array-contains', user.email), limit(50));

    const snap = await getDocs(q);
    const records = snap.docs.map((d) =>
      mapDocToRecord(d.id, d.data() as Record<string, unknown>)
    );
    records.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, MASTER_PROJECTS_COLLECTION);
  }
}

export async function getCloudMasterProject(
  projectId: string
): Promise<CloudMasterProjectRecord | null> {
  getVerifiedCurrentUser();
  const safeId = sanitizeDocId(projectId);
  const path = `${MASTER_PROJECTS_COLLECTION}/${safeId}`;
  try {
    const snap = await getDoc(doc(db, MASTER_PROJECTS_COLLECTION, safeId));
    if (!snap.exists()) return null;
    return mapDocToRecord(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudMasterProject(params: {
  projectId?: string;
  clientContext: ClientContext;
  deliverables: Record<string, DeliverablePayload>;
  memberEmails?: string[];
  driveLink?: Partial<CloudMasterDriveLink>;
  isAdminHint?: boolean;
}): Promise<CloudMasterProjectRecord> {
  const { uid, email } = getVerifiedCurrentUser();
  const docId = params.projectId
    ? sanitizeDocId(params.projectId)
    : buildMasterProjectDocId(params.clientContext);
  const docPath = `${MASTER_PROJECTS_COLLECTION}/${docId}`;
  const docRef = doc(db, MASTER_PROJECTS_COLLECTION, docId);

  const sanitizedContext = sanitizeClientContextMap(params.clientContext);
  const sanitizedDeliverables = sanitizeDeliverablesMap(params.deliverables);
  const loadedCount = Math.min(20, Math.max(0, Object.keys(sanitizedDeliverables).length));

  const approxBytes = new TextEncoder().encode(
    JSON.stringify({ clientContext: sanitizedContext, deliverables: sanitizedDeliverables })
  ).length;
  if (approxBytes > 920_000) {
    throw new Error(
      'El tamaño del JSON Maestro excede el límite por documento de Firestore (~900 KB). Guarda una copia completa directamente en Google Drive.'
    );
  }

  let existingSnap;
  try {
    existingSnap = await getDoc(docRef);
  } catch (error) {
    // If document doesn't exist yet and rules disallow get on non-existent doc, try reading carefully
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.GET, docPath);
    }
    existingSnap = null;
  }

  const isUpdate = Boolean(existingSnap && existingSnap.exists());
  const existingData = isUpdate
    ? (existingSnap!.data() as Record<string, unknown>)
    : null;

  const isAdmin =
    Boolean(params.isAdminHint) || email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
  const isOwner = !isUpdate || existingData?.ownerUid === uid;

  const existingMembers = Array.isArray(existingData?.memberEmails)
    ? (existingData!.memberEmails as string[])
    : [];

  const finalMemberEmails =
    isUpdate && !isAdmin && !isOwner
      ? existingMembers
      : normalizeMemberEmails(email, params.memberEmails, existingMembers);

  const payload = {
    id: docId,
    ownerUid: isUpdate ? String(existingData!.ownerUid || uid) : uid,
    ownerEmail: isUpdate ? String(existingData!.ownerEmail || email) : email,
    updatedByEmail: email,
    memberEmails: finalMemberEmails,
    clientName: clampString(
      params.clientContext.client || params.clientContext.crmCliente,
      180,
      'Proyecto Outside'
    ),
    crmCliente: clampString(params.clientContext.crmCliente, 180),
    crmProyectoId: clampString(params.clientContext.crmProyectoId, 128),
    industry: clampString(params.clientContext.industry, 240),
    horizon: clampString(params.clientContext.horizon, 240),
    sponsor: clampString(params.clientContext.sponsor, 240),
    loadedCount,
    driveFileId: clampString(
      params.driveLink?.driveFileId ?? existingData?.driveFileId,
      128
    ),
    driveUrl: clampString(params.driveLink?.driveUrl ?? existingData?.driveUrl, 500),
    driveFileName: clampString(
      params.driveLink?.driveFileName ?? existingData?.driveFileName,
      200
    ),
    driveFolderId: clampString(
      params.driveLink?.driveFolderId ?? existingData?.driveFolderId,
      128
    ),
    driveFolderName: clampString(
      params.driveLink?.driveFolderName ?? existingData?.driveFolderName,
      180
    ),
    clientContext: sanitizedContext,
    deliverables: sanitizedDeliverables,
    createdAt: isUpdate ? existingData!.createdAt : serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload);
    const refreshed = await getDoc(docRef);
    if (refreshed.exists()) {
      return mapDocToRecord(refreshed.id, refreshed.data() as Record<string, unknown>);
    }
    return mapDocToRecord(docId, {
      ...payload,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      isUpdate ? OperationType.UPDATE : OperationType.CREATE,
      docPath
    );
  }
}

export async function deleteCloudMasterProject(projectId: string): Promise<void> {
  getVerifiedCurrentUser();
  const safeId = sanitizeDocId(projectId);
  const path = `${MASTER_PROJECTS_COLLECTION}/${safeId}`;
  try {
    await deleteDoc(doc(db, MASTER_PROJECTS_COLLECTION, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
