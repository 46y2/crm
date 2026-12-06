import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { clientes, comunicaciones, contactos, entregables, hitos, proyectos } from '../db/schema.ts';
import {
  createComunicacionRecord,
  createEntregableRecord,
  createHitoRecord,
  getFullCrmData,
  getScopedCrmData,
  updateHitoRecord,
  type CrmAccessContext,
} from '../db/crm.ts';
import { getOrInitializeDriveRootFolders } from '../db/users.ts';
import {
  DRIVE_ROOT_FOLDER_ID,
  DRIVE_ROOT_FOLDER_URL,
  extractDriveFileId,
  inferChannel,
  inferLane,
  sanitizeHttpsUrl,
  toDrivePreviewUrl,
} from './api.ts';
import type {
  DriveItemFile,
  DriveItemFolder,
  DriveRootFolderConfig,
  DriveSyncResult,
  Hito,
} from '../types.ts';

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'yahoo.com',
  'icloud.com',
  'me.com',
]);

function extractEmailAddress(raw: string): string {
  const m = String(raw || '').match(/([a-zA-Z0-9._+-]+@[a-zA-Z0-9._-]+\.[a-zA-Z]{2,})/);
  return m ? m[1].toLowerCase() : '';
}

function extractEmailDomain(email: string): string {
  const clean = extractEmailAddress(email);
  const idx = clean.indexOf('@');
  return idx >= 0 ? clean.slice(idx + 1).toLowerCase() : '';
}

function sanitizeMailHeader(val: string): string {
  return String(val || '').replace(/[\r\n]+/g, ' ').trim();
}

function escapeDriveQuery(val: string): string {
  return String(val || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function googleFetchJson(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<Record<string, unknown>> {
  const resp = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers || {}),
    },
  });
  const text = await resp.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = { message: text };
  }
  if (!resp.ok) {
    const errObj = parsed.error as Record<string, unknown> | undefined;
    const msg =
      String(errObj?.message || parsed.message || `Error ${resp.status} de Google Workspace`);
    const err = new Error(msg) as Error & { status?: number };
    err.status = resp.status;
    throw err;
  }
  return parsed;
}

/* ============================================================================
   GMAIL: SYNC TO "A REVISAR" & SEND EMAIL
============================================================================ */
export async function syncGmailMessagesToDb(
  accessToken: string,
  userEmail: string,
  opts?: { daysBack?: number; maxThreads?: number },
  actor?: CrmAccessContext
) {
  const daysBack = Math.min(Math.max(Number(opts?.daysBack || 14), 1), 60);
  const maxResults = Math.min(Math.max(Number(opts?.maxThreads || 25), 5), 50);

  const [cliRows, conRows, proyRows, existingComRows] = await Promise.all([
    db.select().from(clientes),
    db.select().from(contactos),
    db.select().from(proyectos),
    db.select({ externalId: comunicaciones.externalId }).from(comunicaciones),
  ]);

  const existingExtIds = new Set(
    existingComRows.map((c) => String(c.externalId || '').trim()).filter(Boolean)
  );

  const labelSet = new Set<string>();
  const domainSet = new Set<string>();
  const emailToCliente = new Map<string, string>();
  const domainToCliente = new Map<string, string>();
  const labelToCliente = new Map<string, string>();

  for (const c of cliRows) {
    const lbl = String(c.etiquetaGmail || '').trim();
    if (lbl) {
      labelSet.add(lbl);
      labelToCliente.set(lbl.toLowerCase(), c.empresa);
    }
    const mail = extractEmailAddress(c.email);
    if (mail) {
      emailToCliente.set(mail, c.empresa);
      const dom = extractEmailDomain(mail);
      if (dom && !FREE_EMAIL_DOMAINS.has(dom)) {
        domainSet.add(dom);
        if (!domainToCliente.has(dom)) domainToCliente.set(dom, c.empresa);
      }
    }
  }

  for (const ct of conRows) {
    const mail = extractEmailAddress(ct.email);
    if (mail) {
      if (ct.empresa) emailToCliente.set(mail, ct.empresa);
      const dom = extractEmailDomain(mail);
      if (dom && !FREE_EMAIL_DOMAINS.has(dom)) {
        domainSet.add(dom);
        if (ct.empresa && !domainToCliente.has(dom)) domainToCliente.set(dom, ct.empresa);
      }
    }
  }

  const orClauses: string[] = [];
  labelSet.forEach((l) => orClauses.push(`label:"${l.replace(/"/g, '')}"`));
  domainSet.forEach((d) => orClauses.push(`from:${d} OR to:${d}`));

  const q =
    orClauses.length > 0
      ? `newer_than:${daysBack}d (${orClauses.slice(0, 12).join(' OR ')})`
      : `newer_than:${daysBack}d -category:promotions -category:social`;

  const listJson = await googleFetchJson(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}&q=${encodeURIComponent(q)}`,
    accessToken
  );

  const msgRefs = Array.isArray(listJson.messages)
    ? (listJson.messages as Array<{ id: string; threadId?: string }>)
    : [];

  let addedCount = 0;
  let skippedCount = 0;
  const userLow = userEmail.trim().toLowerCase();

  for (const ref of msgRefs.slice(0, maxResults)) {
    const threadId = String(ref.threadId || ref.id);
    const extId = `gmail:${threadId}:${ref.id}`;
    if (existingExtIds.has(extId)) {
      skippedCount++;
      continue;
    }

    const msgJson = await googleFetchJson(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
        ref.id
      )}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Date`,
      accessToken
    );

    const payload = (msgJson.payload as Record<string, unknown>) || {};
    const headers = Array.isArray(payload.headers)
      ? (payload.headers as Array<{ name: string; value: string }>)
      : [];
    const getHeader = (name: string) =>
      headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

    const subject = getHeader('Subject') || '(Sin asunto)';
    const fromRaw = getHeader('From');
    const toRaw = getHeader('To');
    const dateRaw = getHeader('Date');
    const internalMs = Number(msgJson.internalDate || 0);
    const parsedDate = internalMs
      ? new Date(internalMs)
      : dateRaw
      ? new Date(dateRaw)
      : new Date();
    const fechaIso = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString().slice(0, 10)
      : parsedDate.toISOString().slice(0, 10);

    const fromEmail = extractEmailAddress(fromRaw);
    const toEmail = extractEmailAddress(toRaw);
    const isSentByUser = Boolean(userLow && fromEmail === userLow);
    const counterpartyEmail = isSentByUser ? toEmail : fromEmail;
    const counterpartyDomain = extractEmailDomain(counterpartyEmail);

    let matchedCliente =
      emailToCliente.get(counterpartyEmail) ||
      (counterpartyDomain ? domainToCliente.get(counterpartyDomain) || '' : '');

    if (!matchedCliente) {
      const textSearch = `${subject} ${fromRaw} ${toRaw}`.toLowerCase();
      const byName = cliRows.find((c) => textSearch.includes(c.empresa.toLowerCase()));
      if (byName) matchedCliente = byName.empresa;
    }

    const matchedProy = matchedCliente
      ? proyRows.find((p) => p.cliente.toLowerCase() === matchedCliente.toLowerCase())
      : undefined;

    const snippet = String(msgJson.snippet || '').trim();
    const gmailUrl = `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(threadId)}`;

    await createComunicacionRecord({
      fecha: fechaIso,
      cliente: matchedCliente,
      proyecto: matchedProy ? `${matchedProy.id} · ${matchedProy.iniciativa}` : '',
      canal: 'Email',
      sentido: isSentByUser ? 'generado' : 'recibido',
      participantes: sanitizeMailHeader(isSentByUser ? toRaw : fromRaw),
      resumen: snippet ? `${subject} — ${snippet}` : subject,
      acuerdos: '',
      proximaAccion: 'Revisar correo sincronizado desde Gmail',
      responsable: matchedProy?.responsable || '',
      fechaLimite: fechaIso,
      estadoRevision: 'por_revisar',
      origenIngesta: 'gmail',
      externalId: extId,
      remitente: fromRaw || fromEmail,
      asunto: subject,
      urlOrigen: gmailUrl,
      ownerEmail: userLow,
    });
    existingExtIds.add(extId);
    addedCount++;
  }

  const data = actor ? await getScopedCrmData(actor) : await getFullCrmData();
  return {
    data,
    addedCount,
    skippedCount,
    message:
      addedCount > 0
        ? `Gmail sincronizado: ${addedCount} correo(s) nuevo(s) en "A revisar".`
        : 'Gmail al día: no hay correos nuevos para revisar.',
  };
}

export async function sendGmailMessage(
  accessToken: string,
  payload: { to: string; cc?: string; subject: string; body: string }
) {
  const to = sanitizeMailHeader(payload.to);
  const cc = sanitizeMailHeader(payload.cc || '');
  const subject = sanitizeMailHeader(payload.subject);
  if (!to || !subject) {
    throw new Error('Destinatario y asunto son obligatorios.');
  }
  const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;
  const lines = [
    `To: ${to}`,
    ...(cc ? [`Cc: ${cc}`] : []),
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    String(payload.body || ''),
  ];
  const raw = Buffer.from(lines.join('\r\n'), 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  return await googleFetchJson('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  });
}

/* ============================================================================
   GOOGLE DRIVE: LIST, UPLOAD, TRASH (CONFIRMATION GATED), AUTO-SYNC
============================================================================ */
async function resolveDriveFolderMeta(
  accessToken: string,
  folderId: string
): Promise<{ id: string; name: string; url: string } | null> {
  try {
    const json = await googleFetchJson(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        folderId
      )}?fields=id,name,webViewLink&supportsAllDrives=true`,
      accessToken
    );
    const id = String(json.id || folderId);
    return {
      id,
      name: String(json.name || 'Carpeta Drive'),
      url: sanitizeHttpsUrl(json.webViewLink) || `https://drive.google.com/drive/folders/${id}`,
    };
  } catch {
    return null;
  }
}

function normalizeDriveName(val: unknown): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function createFolderForbiddenError(message: string): Error & { status: number; code: string } {
  const err = new Error(message) as Error & { status: number; code: string };
  err.status = 403;
  err.code = 'FOLDER_FORBIDDEN';
  return err;
}

async function listDriveSubfoldersRaw(
  accessToken: string,
  parentFolderId: string
): Promise<Array<{ id: string; name: string; webViewLink?: string }>> {
  try {
    const json = await googleFetchJson(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
        `'${escapeDriveQuery(parentFolderId)}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
      )}&fields=files(id,name,webViewLink)&supportsAllDrives=true&includeItemsFromAllDrives=true&pageSize=100`,
      accessToken
    );
    return Array.isArray(json.files)
      ? (json.files as Array<{ id: string; name: string; webViewLink?: string }>)
      : [];
  } catch {
    return [];
  }
}

export async function verifyDriveFolderDescendant(
  accessToken: string,
  targetFolderId: string,
  allowedAncestorIds: Set<string>
): Promise<boolean> {
  const cleanTarget = String(targetFolderId || '').trim();
  if (!cleanTarget || cleanTarget === 'root') return false;
  if (allowedAncestorIds.has(cleanTarget)) return true;
  if (allowedAncestorIds.size === 0) return false;

  const queue: Array<{ id: string; depth: number }> = [{ id: cleanTarget, depth: 0 }];
  const visited = new Set<string>([cleanTarget]);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.depth >= 6) continue;
    try {
      const meta = await googleFetchJson(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
          curr.id
        )}?fields=id,parents&supportsAllDrives=true`,
        accessToken
      );
      const parents = Array.isArray(meta.parents)
        ? (meta.parents as unknown[]).map((p) => String(p || '').trim()).filter(Boolean)
        : [];
      for (const pid of parents) {
        if (allowedAncestorIds.has(pid)) return true;
        if (!visited.has(pid)) {
          visited.add(pid);
          queue.push({ id: pid, depth: curr.depth + 1 });
        }
      }
    } catch {
      return false;
    }
  }
  return false;
}

export async function resolveAllowedDriveAncestors(
  accessToken: string,
  allowedFolders: DriveRootFolderConfig[],
  opts?: {
    scopeAll?: boolean;
    visibleClientNames?: Set<string>;
    visibleProjectDriveUrls?: string[];
  }
): Promise<{
  allowedAncestorIds: Set<string>;
  clientesDriveFolderId: string | null;
  resolvedRootFolderIds: Map<string, { id: string; name: string; url: string }>;
}> {
  const allowedAncestorIds = new Set<string>();
  const resolvedRootFolderIds = new Map<string, { id: string; name: string; url: string }>();
  let clientesDriveFolderId: string | null = null;

  const rootChildren = await listDriveSubfoldersRaw(accessToken, DRIVE_ROOT_FOLDER_ID);

  for (const rf of allowedFolders) {
    let driveId = String(rf.driveFolderId || '').trim();
    let driveUrl =
      sanitizeHttpsUrl(rf.driveUrl) ||
      (driveId ? `https://drive.google.com/drive/folders/${driveId}` : '');

    if (!driveId) {
      const matched = rootChildren.find(
        (c) => normalizeDriveName(c.name) === normalizeDriveName(rf.name)
      );
      if (matched) {
        driveId = matched.id;
        driveUrl =
          sanitizeHttpsUrl(matched.webViewLink) ||
          `https://drive.google.com/drive/folders/${matched.id}`;
      }
    }

    if (driveId) {
      resolvedRootFolderIds.set(rf.id, {
        id: driveId,
        name: rf.name,
        url: driveUrl || `https://drive.google.com/drive/folders/${driveId}`,
      });
      if (rf.kind === 'clients') {
        clientesDriveFolderId = driveId;
        if (opts?.scopeAll !== false) {
          allowedAncestorIds.add(driveId);
        }
      } else {
        allowedAncestorIds.add(driveId);
      }
    }
  }

  const hasClientesAccess = allowedFolders.some((f) => f.kind === 'clients' || f.id === 'clientes');
  if (hasClientesAccess) {
    if (opts?.scopeAll === false && clientesDriveFolderId) {
      const clientSubfolders = await listDriveSubfoldersRaw(accessToken, clientesDriveFolderId);
      const visibleSet = opts.visibleClientNames || new Set<string>();
      for (const sf of clientSubfolders) {
        if (visibleSet.has(normalizeDriveName(sf.name))) {
          allowedAncestorIds.add(sf.id);
        }
      }
    }
    for (const url of opts?.visibleProjectDriveUrls || []) {
      const pid = extractDriveFileId(url);
      if (pid && String(url).includes('/folders/')) {
        allowedAncestorIds.add(pid);
      }
    }
  }

  return {
    allowedAncestorIds,
    clientesDriveFolderId,
    resolvedRootFolderIds,
  };
}

export async function listDriveFolderItems(
  accessToken: string,
  opts: {
    query?: string;
    folderId?: string;
    rootFolderKey?: string;
    section?: string;
    cliente?: string;
    projectDriveUrl?: string;
    ignoreProjectFolder?: boolean;
    limit?: number;
    actor?: CrmAccessContext;
    allRootFolders?: DriveRootFolderConfig[];
    visibleClientNames?: Set<string>;
    visibleProjectDriveUrls?: string[];
  }
) {
  const warnings: string[] = [];
  const allRootFolders =
    opts.allRootFolders && opts.allRootFolders.length > 0
      ? opts.allRootFolders
      : await getOrInitializeDriveRootFolders();
  const isAdmin = !opts.actor || opts.actor.isAdmin;
  const scopeAll = isAdmin || opts.actor?.scope === 'all';
  const allowedRootFolders = isAdmin
    ? allRootFolders
    : allRootFolders.filter((f) => opts.actor!.allowedFolders.includes(f.id));

  const requestedRootKey = String(opts.rootFolderKey || opts.section || '').trim();
  let requestedRootConfig: DriveRootFolderConfig | undefined;
  if (requestedRootKey) {
    requestedRootConfig = allRootFolders.find(
      (f) => f.id === requestedRootKey || normalizeDriveName(f.name) === normalizeDriveName(requestedRootKey)
    );
    if (!requestedRootConfig) {
      throw createFolderForbiddenError(`La carpeta "${requestedRootKey}" no está configurada.`);
    }
    if (!isAdmin && !opts.actor!.allowedFolders.includes(requestedRootConfig.id)) {
      throw createFolderForbiddenError(`Tu perfil no tiene permiso para acceder a "${requestedRootConfig.name}".`);
    }
  }

  const rootMeta = await resolveDriveFolderMeta(accessToken, DRIVE_ROOT_FOLDER_ID);
  const {
    allowedAncestorIds,
    clientesDriveFolderId,
    resolvedRootFolderIds,
  } = await resolveAllowedDriveAncestors(accessToken, allowedRootFolders, {
    scopeAll,
    visibleClientNames: opts.visibleClientNames,
    visibleProjectDriveUrls: opts.visibleProjectDriveUrls,
  });

  let targetFolderId = String(opts.folderId || '').trim();
  if (!targetFolderId && requestedRootConfig) {
    const resolved = resolvedRootFolderIds.get(requestedRootConfig.id);
    if (resolved) targetFolderId = resolved.id;
  }
  if (!targetFolderId && !opts.ignoreProjectFolder && opts.projectDriveUrl) {
    const pId = extractDriveFileId(opts.projectDriveUrl);
    if (pId) {
      const pMeta = await resolveDriveFolderMeta(accessToken, pId);
      if (pMeta) targetFolderId = pMeta.id;
    }
  }
  if (!targetFolderId) {
    targetFolderId = DRIVE_ROOT_FOLDER_ID;
  }

  if (targetFolderId === 'root') {
    throw createFolderForbiddenError(
      'Por seguridad, la exploración directa de "Mi Unidad" está deshabilitada.'
    );
  }

  // Enforce non-admin access checks before hitting Google Drive contents
  const isListingCrmRoot = targetFolderId === DRIVE_ROOT_FOLDER_ID;
  const isListingClientesRoot = Boolean(clientesDriveFolderId && targetFolderId === clientesDriveFolderId);

  if (!isAdmin && !isListingCrmRoot && !isListingClientesRoot) {
    const allowed = await verifyDriveFolderDescendant(accessToken, targetFolderId, allowedAncestorIds);
    if (!allowed) {
      throw createFolderForbiddenError(
        'No tienes permisos en tu perfil para explorar esta carpeta de Google Drive.'
      );
    }
  }

  if (isListingClientesRoot && !isAdmin && !opts.actor!.allowedFolders.includes('clientes')) {
    throw createFolderForbiddenError('Tu perfil no tiene acceso a la carpeta Clientes.');
  }

  if (isListingCrmRoot && !rootMeta) {
    warnings.push(
      'La carpeta raíz compartida de Outside Co. no es accesible desde tu cuenta de Google. Puedes vincular enlaces directos por carpeta en Variables & Catálogo.'
    );
    const configuredSubfolders: DriveItemFolder[] = [];
    for (const rf of allowedRootFolders) {
      const resMeta = resolvedRootFolderIds.get(rf.id);
      if (resMeta) {
        configuredSubfolders.push({ id: resMeta.id, name: rf.name, url: resMeta.url });
      }
    }
    return {
      folderId: DRIVE_ROOT_FOLDER_ID,
      folderName: 'Drive Outside Co.',
      folderUrl: DRIVE_ROOT_FOLDER_URL,
      rootFolderId: DRIVE_ROOT_FOLDER_ID,
      folders: configuredSubfolders,
      files: [],
      warnings,
    };
  }

  const targetMeta =
    (await resolveDriveFolderMeta(accessToken, targetFolderId)) || {
      id: targetFolderId,
      name: requestedRootConfig?.name || 'Repositorio Outside Co.',
      url:
        targetFolderId === DRIVE_ROOT_FOLDER_ID
          ? DRIVE_ROOT_FOLDER_URL
          : `https://drive.google.com/drive/folders/${targetFolderId}`,
    };

  // Optional subfolder jump by cliente when starting at Clientes root
  if (!opts.folderId && opts.cliente && isListingClientesRoot) {
    if (!scopeAll && opts.visibleClientNames && !opts.visibleClientNames.has(normalizeDriveName(opts.cliente))) {
      throw createFolderForbiddenError('No tienes acceso a la carpeta de este cliente.');
    }
    const subFolders = await listDriveSubfoldersRaw(accessToken, targetFolderId);
    const wanted = normalizeDriveName(opts.cliente);
    const matched = subFolders.find((f) => normalizeDriveName(f.name) === wanted || normalizeDriveName(f.name).includes(wanted));
    if (matched) {
      targetFolderId = matched.id;
      targetMeta.id = matched.id;
      targetMeta.name = matched.name;
      targetMeta.url =
        sanitizeHttpsUrl(matched.webViewLink) || `https://drive.google.com/drive/folders/${matched.id}`;
    }
  }

  const finalIsCrmRoot = targetFolderId === DRIVE_ROOT_FOLDER_ID;
  const finalIsClientesRoot = Boolean(clientesDriveFolderId && targetFolderId === clientesDriveFolderId);

  const pageSize = Math.min(Math.max(Number(opts.limit || 80), 10), 200);
  const searchQuery = String(opts.query || '').trim();
  const qParts = [`'${escapeDriveQuery(targetFolderId)}' in parents`, 'trashed = false'];
  if (searchQuery) {
    qParts.push(`name contains '${escapeDriveQuery(searchQuery)}'`);
  }

  const listJson = await googleFetchJson(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      qParts.join(' and ')
    )}&orderBy=folder,modifiedTime desc&pageSize=${pageSize}&fields=files(id,name,mimeType,webViewLink,size,modifiedTime,capabilities/canEdit)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    accessToken
  );

  const items = Array.isArray(listJson.files) ? (listJson.files as Array<Record<string, unknown>>) : [];
  const folders: DriveItemFolder[] = [];
  const files: DriveItemFile[] = [];

  for (const item of items) {
    const id = String(item.id || '');
    const name = String(item.name || 'Sin nombre');
    const mimeType = String(item.mimeType || 'application/octet-stream');
    const url =
      sanitizeHttpsUrl(item.webViewLink) ||
      (mimeType === 'application/vnd.google-apps.folder'
        ? `https://drive.google.com/drive/folders/${id}`
        : `https://drive.google.com/file/d/${id}/view`);

    if (mimeType === 'application/vnd.google-apps.folder') {
      if (finalIsCrmRoot) {
        const matchedCfg = allowedRootFolders.find(
          (rf) => rf.driveFolderId === id || normalizeDriveName(rf.name) === normalizeDriveName(name)
        );
        if (!matchedCfg) continue;
        folders.push({ id, name: matchedCfg.name, url });
        continue;
      }
      if (finalIsClientesRoot && !scopeAll && opts.visibleClientNames) {
        if (!opts.visibleClientNames.has(normalizeDriveName(name))) continue;
      }
      folders.push({ id, name, url });
    } else {
      // Never expose loose files outside folders (neither at root Outside Co. nor at Clientes root)
      if (finalIsCrmRoot || finalIsClientesRoot) continue;
      const caps = (item.capabilities as Record<string, unknown>) || {};
      files.push({
        id,
        name,
        mimeType,
        url,
        previewUrl: toDrivePreviewUrl(url),
        size: Number(item.size || 0),
        updatedAt: String(item.modifiedTime || '').slice(0, 10),
        canEdit: Boolean(caps.canEdit ?? true),
        folderPath: targetMeta.name,
      });
    }
  }

  // Also include configured custom root folders linked via external Drive URL when listing CRM root
  if (finalIsCrmRoot && !searchQuery) {
    const presentIds = new Set(folders.map((f) => f.id));
    for (const rf of allowedRootFolders) {
      const resolved = resolvedRootFolderIds.get(rf.id);
      if (resolved && !presentIds.has(resolved.id)) {
        folders.push({ id: resolved.id, name: rf.name, url: resolved.url });
      }
    }
  }

  return {
    folderId: targetMeta.id,
    folderName: targetMeta.name,
    folderUrl: targetMeta.url,
    rootFolderId: DRIVE_ROOT_FOLDER_ID,
    folders,
    files,
    warnings,
  };
}

export async function uploadFileToDrive(
  accessToken: string,
  opts: {
    fileName: string;
    fileMimeType: string;
    fileBase64: string;
    folderId?: string;
    projectDriveUrl?: string;
  }
) {
  let parentId = String(opts.folderId || '').trim();
  if (!parentId && opts.projectDriveUrl) {
    parentId = extractDriveFileId(opts.projectDriveUrl);
  }
  if (!parentId) {
    const rootOk = await resolveDriveFolderMeta(accessToken, DRIVE_ROOT_FOLDER_ID);
    parentId = rootOk ? DRIVE_ROOT_FOLDER_ID : 'root';
  }

  const boundary = `outside_crm_${crypto.randomBytes(12).toString('hex')}`;
  const cleanName = String(opts.fileName || 'archivo_crm').replace(/[\r\n"]/g, '_');
  const mimeType = String(opts.fileMimeType || 'application/octet-stream').replace(/[\r\n]/g, '');
  const metadataPart = JSON.stringify({
    name: cleanName,
    parents: [parentId],
  });

  const fileBuffer = Buffer.from(opts.fileBase64, 'base64');
  const headerPart = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    'utf8'
  );
  const footerPart = Buffer.from(`\r\n--${boundary}--`, 'utf8');
  const body = Buffer.concat([headerPart, fileBuffer, footerPart]);

  const resp = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,webViewLink,size,modifiedTime',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  const json = (await resp.json()) as Record<string, unknown>;
  if (!resp.ok) {
    const errObj = json.error as Record<string, unknown> | undefined;
    throw new Error(String(errObj?.message || 'Error al subir archivo a Google Drive.'));
  }

  const id = String(json.id || '');
  const driveUrl = sanitizeHttpsUrl(json.webViewLink) || `https://drive.google.com/file/d/${id}/view`;
  return {
    driveFileId: id,
    driveUrl,
    previewUrl: toDrivePreviewUrl(driveUrl),
    mimeType: String(json.mimeType || mimeType),
  };
}

export async function trashDriveFile(accessToken: string, fileId: string) {
  await googleFetchJson(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    accessToken,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true }),
    }
  );
}

function inferDocCategory(name: string, folderPath: string): string {
  const s = `${name} ${folderPath}`.toLowerCase();
  if (s.includes('contrat') || s.includes('convenio') || s.includes('nda') || s.includes('legal')) {
    return 'Contrato / Legal';
  }
  if (s.includes('propuesta') || s.includes('cotiz') || s.includes('presup')) {
    return 'Propuesta Comercial';
  }
  if (s.includes('benchmark')) return 'Benchmark';
  if (s.includes('minuta') || s.includes('acta')) return 'Minuta';
  if (s.includes('diagnos')) return 'Diagnóstico';
  return 'Entregable';
}

export async function syncDriveFilesToDb(
  accessToken: string,
  userNombre: string,
  clienteFilter?: string,
  actor?: CrmAccessContext,
  scopedContext?: {
    allRootFolders: DriveRootFolderConfig[];
    visibleClientNames: Set<string>;
    visibleProjectIds: Set<string>;
  }
) {
  const warnings: string[] = [];
  const [proyRows, cliRows, existingEntRows, loadedFolders] = await Promise.all([
    db.select().from(proyectos),
    db.select().from(clientes),
    db.select({ driveFileId: entregables.driveFileId, driveUrl: entregables.driveUrl }).from(entregables),
    scopedContext?.allRootFolders
      ? Promise.resolve(scopedContext.allRootFolders)
      : getOrInitializeDriveRootFolders(),
  ]);

  const isAdmin = !actor || actor.isAdmin;
  const scopeAll = isAdmin || actor?.scope === 'all';
  const allowedRootFolders = isAdmin
    ? loadedFolders
    : loadedFolders.filter((f) => actor!.allowedFolders.includes(f.id));

  const seenFileIds = new Set<string>();
  for (const e of existingEntRows) {
    if (e.driveFileId) seenFileIds.add(e.driveFileId);
    const extracted = extractDriveFileId(e.driveUrl);
    if (extracted) seenFileIds.add(extracted);
  }

  const scanQueue: Array<{
    folderId: string;
    folderPath: string;
    rootKind: 'clients' | 'drive_folder';
    clienteHint: string;
    proyectoHint: string;
    depth: number;
  }> = [];
  const visitedFolders = new Set<string>();

  const rootMeta = await resolveDriveFolderMeta(accessToken, DRIVE_ROOT_FOLDER_ID);
  const rootChildren = rootMeta ? await listDriveSubfoldersRaw(accessToken, DRIVE_ROOT_FOLDER_ID) : [];
  if (!rootMeta && allowedRootFolders.every((rf) => !rf.driveFolderId)) {
    warnings.push(
      'No se pudo acceder a la carpeta raíz predeterminada de Drive; escaneando carpetas vinculadas a proyectos permitidos.'
    );
  }

  for (const rf of allowedRootFolders) {
    const resolvedId =
      rf.driveFolderId ||
      rootChildren.find((c) => normalizeDriveName(c.name) === normalizeDriveName(rf.name))?.id ||
      '';
    if (!resolvedId) continue;

    if (rf.kind === 'clients') {
      const clientSubfolders = await listDriveSubfoldersRaw(accessToken, resolvedId);
      for (const sub of clientSubfolders) {
        const matchedCli =
          cliRows.find((c) => normalizeDriveName(c.empresa) === normalizeDriveName(sub.name))?.empresa ||
          sub.name;
        if (clienteFilter && normalizeDriveName(matchedCli) !== normalizeDriveName(clienteFilter)) {
          continue;
        }
        if (
          !scopeAll &&
          scopedContext?.visibleClientNames &&
          !scopedContext.visibleClientNames.has(normalizeDriveName(matchedCli))
        ) {
          continue;
        }
        scanQueue.push({
          folderId: sub.id,
          folderPath: `${rf.name} / ${matchedCli}`,
          rootKind: 'clients',
          clienteHint: matchedCli,
          proyectoHint: '',
          depth: 1,
        });
      }
    } else if (!clienteFilter) {
      scanQueue.push({
        folderId: resolvedId,
        folderPath: rf.name,
        rootKind: 'drive_folder',
        clienteHint: '',
        proyectoHint: '',
        depth: 0,
      });
    }
  }

  const hasClientesAccess = allowedRootFolders.some((f) => f.kind === 'clients' || f.id === 'clientes');
  if (hasClientesAccess) {
    const clientesFolderName =
      allowedRootFolders.find((f) => f.kind === 'clients' || f.id === 'clientes')?.name || 'Clientes';
    for (const p of proyRows) {
      if (clienteFilter && normalizeDriveName(p.cliente) !== normalizeDriveName(clienteFilter)) continue;
      if (!scopeAll && scopedContext) {
        const canAccessProy =
          scopedContext.visibleProjectIds.has(p.id.trim().toLowerCase()) ||
          scopedContext.visibleClientNames.has(normalizeDriveName(p.cliente));
        if (!canAccessProy) continue;
      }
      const fId = extractDriveFileId(p.driveUrl);
      if (fId && p.driveUrl.includes('/folders/')) {
        scanQueue.push({
          folderId: fId,
          folderPath: `${clientesFolderName} / ${p.cliente} / ${p.iniciativa}`,
          rootKind: 'clients',
          clienteHint: p.cliente,
          proyectoHint: `${p.id} · ${p.iniciativa}`,
          depth: 1,
        });
      }
    }
  }

  let addedCount = 0;
  let existingCount = 0;
  let foldersScanned = 0;

  while (scanQueue.length > 0 && foldersScanned < 40) {
    const curr = scanQueue.shift()!;
    if (visitedFolders.has(curr.folderId)) continue;
    visitedFolders.add(curr.folderId);
    foldersScanned++;

    let items: Array<Record<string, unknown>> = [];
    try {
      const listJson = await googleFetchJson(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          `'${escapeDriveQuery(curr.folderId)}' in parents and trashed = false`
        )}&pageSize=100&fields=files(id,name,mimeType,webViewLink,modifiedTime)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
        accessToken
      );
      items = Array.isArray(listJson.files) ? (listJson.files as Array<Record<string, unknown>>) : [];
    } catch {
      continue;
    }

    for (const item of items) {
      const id = String(item.id || '');
      const name = String(item.name || '');
      const mimeType = String(item.mimeType || '');
      if (!id || !name) continue;

      if (mimeType === 'application/vnd.google-apps.folder') {
        if (curr.depth < 3) {
          scanQueue.push({
            folderId: id,
            folderPath: `${curr.folderPath} / ${name}`,
            rootKind: curr.rootKind,
            clienteHint: curr.clienteHint,
            proyectoHint: curr.proyectoHint,
            depth: curr.depth + 1,
          });
        }
        continue;
      }

      if (seenFileIds.has(id)) {
        existingCount++;
        continue;
      }

      const inferredCliente =
        curr.rootKind === 'drive_folder'
          ? ''
          : curr.clienteHint ||
            cliRows.find((c) => `${name} ${curr.folderPath}`.toLowerCase().includes(c.empresa.toLowerCase()))?.empresa ||
            '';
      if (clienteFilter && normalizeDriveName(inferredCliente) !== normalizeDriveName(clienteFilter)) {
        continue;
      }

      const inferredProyecto =
        curr.rootKind === 'drive_folder'
          ? ''
          : curr.proyectoHint ||
            (() => {
              if (!inferredCliente) return '';
              const p = proyRows.find((x) => normalizeDriveName(x.cliente) === normalizeDriveName(inferredCliente));
              return p ? `${p.id} · ${p.iniciativa}` : '';
            })();

      const url = sanitizeHttpsUrl(item.webViewLink) || `https://drive.google.com/file/d/${id}/view`;
      await createEntregableRecord({
        cliente: inferredCliente,
        proyecto: inferredProyecto,
        categoria: inferDocCategory(name, curr.folderPath),
        titulo: name,
        version: 'v1.0',
        estado: 'Vigente',
        fecha: String(item.modifiedTime || '').slice(0, 10) || new Date().toISOString().slice(0, 10),
        driveUrl: url,
        previewUrl: toDrivePreviewUrl(url),
        responsable: userNombre,
        notas: `Sincronizado automáticamente desde Google Drive (${curr.folderPath}).`,
        mimeType,
        driveFileId: id,
        folderPath: curr.folderPath,
      });
      seenFileIds.add(id);
      addedCount++;
    }
  }

  const data = actor ? await getScopedCrmData(actor) : await getFullCrmData();
  const syncSummary: DriveSyncResult = {
    addedCount,
    existingCount,
    foldersScanned,
    warnings,
  };
  return {
    data,
    syncSummary,
    message:
      addedCount > 0
        ? `Google Drive sincronizado: ${addedCount} archivo(s) incorporado(s) desde ${foldersScanned} carpeta(s).`
        : `Google Drive al día (${existingCount} archivo(s) verificados en ${foldersScanned} carpeta(s)).`,
  };
}

/* ============================================================================
   GOOGLE CALENDAR: UPSERT EVENT, DELETE EVENT, BIDIRECTIONAL AUTO-SYNC
============================================================================ */
function buildCalendarDateTimes(fecha: string, bloque: string) {
  const baseDate = /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : new Date().toISOString().slice(0, 10);
  const match = String(bloque || '').match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
  if (!match) {
    return {
      start: { dateTime: `${baseDate}T10:00:00`, timeZone: 'America/Santiago' },
      end: { dateTime: `${baseDate}T11:00:00`, timeZone: 'America/Santiago' },
    };
  }
  const sh = match[1].padStart(2, '0');
  const sm = match[2];
  const eh = match[3].padStart(2, '0');
  const em = match[4];
  return {
    start: { dateTime: `${baseDate}T${sh}:${sm}:00`, timeZone: 'America/Santiago' },
    end: { dateTime: `${baseDate}T${eh}:${em}:00`, timeZone: 'America/Santiago' },
  };
}

export async function upsertCalendarEventForHito(accessToken: string, hito: Hito): Promise<string> {
  const times = buildCalendarDateTimes(hito.fecha, hito.bloque);
  const attendees = String(hito.participantes || '')
    .split(/[,;\n]+/)
    .map((s) => extractEmailAddress(s))
    .filter(Boolean)
    .map((email) => ({ email }));

  const descriptionParts = [
    hito.cliente ? `Cliente: ${hito.cliente}` : '',
    hito.proyecto ? `Proyecto: ${hito.proyecto}` : '',
    hito.tipoEvento ? `Tipo: ${hito.tipoEvento}` : '',
    hito.mapsUrl ? `Enlace: ${hito.mapsUrl}` : '',
    hito.notas ? `\nNotas:\n${hito.notas}` : '',
  ].filter(Boolean);

  const eventBody: Record<string, unknown> = {
    summary: hito.cliente ? `[${hito.cliente}] ${hito.titulo}` : hito.titulo,
    location: hito.ubicacion || '',
    description: descriptionParts.join('\n'),
    start: times.start,
    end: times.end,
  };
  if (attendees.length > 0) {
    eventBody.attendees = attendees;
  }

  let eventId = String(hito.googleEventId || '').trim();
  if (eventId) {
    try {
      const updated = await googleFetchJson(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
        accessToken,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(eventBody),
        }
      );
      eventId = String(updated.id || eventId);
    } catch {
      eventId = '';
    }
  }

  if (!eventId) {
    const created = await googleFetchJson(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventBody),
      }
    );
    eventId = String(created.id || '');
  }

  if (eventId) {
    await updateHitoRecord(hito.id, {
      googleEventId: eventId,
      syncCalendar: 'Sincronizado',
    });
  }
  return eventId;
}

export async function deleteCalendarEvent(accessToken: string, googleEventId: string) {
  if (!googleEventId) return;
  const resp = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(googleEventId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!resp.ok && resp.status !== 404 && resp.status !== 410) {
    throw new Error(`Error ${resp.status} al eliminar evento de Google Calendar.`);
  }
}

export async function syncCalendarBidirectional(
  accessToken: string,
  actor?: CrmAccessContext
) {
  const [hitoRows, cliRows, proyRows] = await Promise.all([
    db.select().from(hitos),
    db.select().from(clientes),
    db.select().from(proyectos),
  ]);

  let pushedCount = 0;
  let pulledCount = 0;

  // 1. Push local CRM hitos that haven't synced yet (recent/upcoming window)
  const cutoffPast = new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10);
  for (const h of hitoRows) {
    if (!h.googleEventId && h.fecha >= cutoffPast && h.estado !== 'Rechazado') {
      try {
        await upsertCalendarEventForHito(accessToken, {
          ...h,
          lane: h.lane as Hito['lane'],
          channel: h.channel as Hito['channel'],
          googleEventId: h.googleEventId || undefined,
        });
        pushedCount++;
      } catch {
        // continue other items
      }
    }
  }

  // 2. Pull Google Calendar events (-30d to +90d) matching CRM clients or existing googleEventId
  const timeMin = new Date(Date.now() - 30 * 86400000).toISOString();
  const timeMax = new Date(Date.now() + 90 * 86400000).toISOString();
  const calJson = await googleFetchJson(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(
      timeMin
    )}&timeMax=${encodeURIComponent(timeMax)}&maxResults=100`,
    accessToken
  );

  const events = Array.isArray(calJson.items) ? (calJson.items as Array<Record<string, unknown>>) : [];
  const byEventId = new Map(hitoRows.filter((h) => h.googleEventId).map((h) => [h.googleEventId, h]));

  for (const ev of events) {
    const evId = String(ev.id || '');
    if (!evId || ev.status === 'cancelled') continue;
    const summary = String(ev.summary || '').trim();
    if (!summary) continue;

    const startObj = (ev.start as Record<string, unknown>) || {};
    const endObj = (ev.end as Record<string, unknown>) || {};
    const startDt = String(startObj.dateTime || startObj.date || '');
    const endDt = String(endObj.dateTime || endObj.date || '');
    const fecha = startDt.slice(0, 10);
    if (!fecha) continue;

    const startTime = startDt.length >= 16 ? startDt.slice(11, 16) : '09:00';
    const endTime = endDt.length >= 16 ? endDt.slice(11, 16) : '10:00';
    const bloque = `${startTime} - ${endTime}`;
    const location = String(ev.location || ev.hangoutLink || '');
    const description = String(ev.description || '');
    const attendeesList = Array.isArray(ev.attendees)
      ? (ev.attendees as Array<{ email?: string; displayName?: string }>)
          .map((a) => a.displayName || a.email || '')
          .filter(Boolean)
          .join(', ')
      : '';

    const existing = byEventId.get(evId);
    if (existing) {
      if (existing.fecha !== fecha || existing.bloque !== bloque || existing.ubicacion !== location) {
        await updateHitoRecord(existing.id, {
          fecha,
          bloque,
          ubicacion: location || existing.ubicacion,
          syncCalendar: 'Sincronizado',
        });
        pulledCount++;
      }
      continue;
    }

    const haystack = `${summary} ${description} ${attendeesList}`.toLowerCase();
    const matchedClient = cliRows.find(
      (c) =>
        haystack.includes(c.empresa.toLowerCase()) ||
        (c.email && haystack.includes(c.email.toLowerCase()))
    );
    if (!matchedClient) continue;

    const matchedProy = proyRows.find((p) => p.cliente.toLowerCase() === matchedClient.empresa.toLowerCase());
    await createHitoRecord({
      fecha,
      bloque,
      cliente: matchedClient.empresa,
      proyecto: matchedProy ? `${matchedProy.id} · ${matchedProy.iniciativa}` : '',
      tipoEvento: 'Reunión Comercial',
      titulo: summary,
      participantes: attendeesList,
      estado: 'Confirmado',
      notas: description.slice(0, 1200),
      ubicacion: location || 'Google Meet',
      mapsUrl: sanitizeHttpsUrl(String(ev.htmlLink || ev.hangoutLink || '')),
      syncCalendar: 'Sincronizado',
      googleEventId: evId,
      lane: inferLane({ titulo: summary, tipoEvento: 'Reunión' }),
      channel: inferChannel({ titulo: summary, tipoEvento: 'Reunión' }),
    });
    pulledCount++;
  }

  const data = actor ? await getScopedCrmData(actor) : await getFullCrmData();
  return {
    data,
    pushedCount,
    pulledCount,
    message:
      pushedCount > 0 || pulledCount > 0
        ? `Google Calendar sincronizado (${pushedCount} enviados, ${pulledCount} actualizados/importados).`
        : 'Google Calendar al día.',
  };
}
