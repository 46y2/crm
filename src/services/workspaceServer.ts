import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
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
import type { AuditActorContext } from '../db/audit.ts';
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

    await createComunicacionRecord(
      {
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
      },
      {
        actorEmail: actor?.email || userLow,
        actorName: actor?.nombre || userLow || 'Gmail Sync',
        source: 'gmail',
      }
    );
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

const WELCOME_MODULE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard Ejecutivo',
  proyectos: 'Portafolio de Proyectos',
  clientes: 'Clientes & Contactos',
  comunicaciones: 'Comunicaciones & Bitácora',
  entregables: 'Entregables & Google Drive',
  calendario: 'Calendario, Hitos & Roadmap',
  finanzas: 'Finanzas & Tesorería',
};

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeAppHttpUrl(rawUrl: unknown): string {
  const candidate = String(rawUrl || '').trim();
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function chunkBase64(b64: string, width = 76): string {
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += width) {
    lines.push(b64.slice(i, i + width));
  }
  return lines.join('\r\n');
}

function loadOutsideWhiteLogoBase64(): string | null {
  try {
    const publicDir = path.resolve(process.cwd(), 'public', 'assets', 'aistudio');
    const logoPath = path.resolve(publicDir, 'outside-logo-white_c11b21a9.png');
    if (!logoPath.startsWith(publicDir + path.sep)) return null;
    if (!fs.existsSync(logoPath)) return null;
    return fs.readFileSync(logoPath).toString('base64');
  } catch {
    return null;
  }
}

export interface WelcomeEmailPayload {
  to: string;
  recipientName?: string;
  roleName: string;
  roleDescription?: string;
  scope: 'all' | 'assigned';
  modules: string[];
  canUseAgent?: boolean;
  appUrl?: string;
  inviterName?: string;
  inviterEmail?: string;
  subject?: string;
  customNote?: string;
}

export async function sendUserWelcomeEmail(
  accessToken: string,
  payload: WelcomeEmailPayload
) {
  const to = sanitizeMailHeader(payload.to).toLowerCase();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    throw new Error('Correo electrónico de destinatario inválido.');
  }

  const recipientName = sanitizeMailHeader(payload.recipientName || '') || to.split('@')[0];
  const roleName = sanitizeMailHeader(payload.roleName || 'Consultor') || 'Consultor';
  const roleDescription = String(payload.roleDescription || '').trim();
  const inviterName = sanitizeMailHeader(payload.inviterName || 'Equipo Outside Co.');
  const inviterEmail = sanitizeMailHeader(payload.inviterEmail || '');
  const appUrl = sanitizeAppHttpUrl(payload.appUrl);
  const customNote = String(payload.customNote || '').trim().slice(0, 1200);
  const subject =
    sanitizeMailHeader(payload.subject || '') ||
    'Bienvenido/a al CRM Outside Co. — Instrucciones de acceso y primeros pasos';

  const moduleLabels = (payload.modules || [])
    .map((m) => WELCOME_MODULE_LABELS[String(m)] || String(m))
    .filter(Boolean);
  if (payload.canUseAgent) {
    moduleLabels.push('Siwa · Asistente IA');
  }

  const scopeLabel =
    payload.scope === 'all'
      ? 'Cartera completa (todos los clientes y proyectos)'
      : 'Cartera asignada (clientes y proyectos en los que participas)';

  const logoBase64 = loadOutsideWhiteLogoBase64();

  const plainLines = [
    `Hola ${recipientName},`,
    '',
    `${inviterName}${inviterEmail ? ` (${inviterEmail})` : ''} te ha invitado y autorizado el acceso al CRM de Outside Co.`,
    ...(customNote ? ['', `Mensaje de bienvenida: ${customNote}`] : []),
    '',
    'DETALLE DE TU CUENTA',
    `- Correo autorizado: ${to}`,
    `- Perfil asignado: ${roleName}${roleDescription ? ` (${roleDescription})` : ''}`,
    `- Alcance: ${scopeLabel}`,
    `- Módulos habilitados: ${moduleLabels.join(', ') || 'Estándar'}`,
    '',
    'INSTRUCCIONES DE ACCESO',
    ...(appUrl ? [`1. Ingresa al CRM desde este enlace: ${appUrl}`] : ['1. Ingresa al enlace oficial del CRM Outside Co.']),
    `2. Haz clic en "Continuar con Google" e inicia sesión exactamente con tu correo autorizado (${to}).`,
    '3. En la pantalla de permisos de Google Workspace, acepta el acceso a Gmail, Google Drive y Google Calendar para sincronizar tus correos, entregables y agenda.',
    '',
    'PASO A PASO PARA COMENZAR A USAR EL CRM',
    '1. Configura tu perfil: Haz clic en tu avatar (arriba a la derecha) -> "Editar nombre de usuario" para validar tu nombre como responsable.',
    '2. Explora el Dashboard y Proyectos: Revisa tus indicadores iniciales y navega entre la vista Tabla o Kanban por etapa del Framework Outside.',
    '3. Gestiona Clientes y Contactos: Consulta empresas, ejecutivos y envía correos o WhatsApp registrando automáticamente la interacción.',
    '4. Bitácora, Drive y Calendario: Aprueba correos desde "A revisar" hacia la Bitácora, abre carpetas compartidas en Entregables & Drive y coordina hitos en el Roadmap.',
    payload.canUseAgent
      ? '5. Apóyate en Siwa (Asistente IA): Haz clic en el avatar circular de Siwa arriba a la derecha para consultar resúmenes, buscar registros o proponer cambios con confirmación previa.'
      : '5. Mantén todo sincronizado: Usa los botones de sincronización en Comunicaciones, Entregables y Calendario cuando necesites refrescar datos de Google Workspace.',
    '',
    'Equipo Outside Co. · Non-linear thinkers',
  ];

  const moduleBadgesHtml = moduleLabels
    .map(
      (label) =>
        `<span style="display:inline-block;margin:3px 6px 3px 0;padding:5px 10px;border-radius:8px;background-color:#EEF2FF;border:1px solid #C7D2FE;color:#3730A3;font-size:12px;font-weight:600;">${escapeHtml(label)}</span>`
    )
    .join('');

  const step5Title = payload.canUseAgent
    ? 'Apóyate en Siwa, tu asistente IA del CRM'
    : 'Sincroniza tus herramientas de Google Workspace';
  const step5Desc = payload.canUseAgent
    ? 'Haz clic en el avatar circular de Siwa en la barra superior para pedir resúmenes ejecutivos, buscar clientes/hitos o crear y editar registros siempre con resumen y confirmación previa.'
    : 'Dentro de Comunicaciones, Entregables & Drive y Calendario puedes sincronizar directamente tus correos, archivos y reuniones cuando lo necesites.';

  const htmlBody = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F4F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F4F4F5;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="620" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;width:100%;background-color:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #E4E4E7;box-shadow:0 8px 28px rgba(9,9,11,0.06);">
          <!-- Header Outside Co. -->
          <tr>
            <td style="background-color:#000000;padding:28px 32px;text-align:center;">
              ${
                logoBase64
                  ? `<img src="cid:outside-logo" alt="Outside Co. — Non-linear thinkers" width="180" style="display:inline-block;max-width:180px;height:auto;border:0;outline:none;" />`
                  : `<div style="color:#FFFFFF;font-size:22px;font-weight:800;letter-spacing:0.06em;">OUTSIDE CO.</div><div style="color:#A1A1AA;font-size:12px;margin-top:4px;">Non-linear thinkers</div>`
              }
              <div style="margin-top:14px;display:inline-block;padding:4px 12px;border-radius:999px;background-color:#18181B;border:1px solid #27272A;color:#C7D2FE;font-size:11px;font-weight:600;letter-spacing:0.04em;">
                INVITACIÓN AL CRM OUTSIDE CO.
              </div>
            </td>
          </tr>

          <!-- Greeting & Intro -->
          <tr>
            <td style="padding:30px 32px 16px 32px;">
              <h1 style="margin:0 0 10px 0;font-size:22px;line-height:1.3;font-weight:700;color:#09090B;">
                ¡Bienvenido/a al equipo, ${escapeHtml(recipientName)}!
              </h1>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#3F3F46;">
                <strong>${escapeHtml(inviterName)}</strong>${inviterEmail ? ` (<span style="color:#4F46E5;">${escapeHtml(inviterEmail)}</span>)` : ''} te ha invitado y habilitado el acceso al espacio de trabajo del <strong>CRM Outside Co.</strong>
              </p>
              ${
                customNote
                  ? `<div style="margin-top:16px;padding:14px 16px;border-radius:12px;background-color:#F8FAFC;border-left:4px solid #4F46E5;color:#1E293B;font-size:13px;line-height:1.55;">
                      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#4F46E5;margin-bottom:4px;">Nota de bienvenida</div>
                      ${escapeHtml(customNote).replace(/\n/g, '<br />')}
                    </div>`
                  : ''
              }
            </td>
          </tr>

          <!-- Account & Profile Details -->
          <tr>
            <td style="padding:8px 32px 20px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAFAFA;border:1px solid #E4E4E7;border-radius:14px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#71717A;margin-bottom:10px;">
                      Detalle de tu cuenta y permisos
                    </div>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size:13px;line-height:1.5;">
                      <tr>
                        <td style="padding:4px 0;color:#71717A;width:135px;vertical-align:top;">Correo autorizado:</td>
                        <td style="padding:4px 0;color:#09090B;font-weight:600;">${escapeHtml(to)}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;color:#71717A;vertical-align:top;">Perfil asignado:</td>
                        <td style="padding:4px 0;color:#09090B;font-weight:700;">
                          ${escapeHtml(roleName)}${roleDescription ? ` <span style="font-weight:400;color:#52525B;">— ${escapeHtml(roleDescription)}</span>` : ''}
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;color:#71717A;vertical-align:top;">Alcance:</td>
                        <td style="padding:4px 0;color:#27272A;">${escapeHtml(scopeLabel)}</td>
                      </tr>
                    </table>
                    <div style="margin-top:12px;padding-top:12px;border-top:1px solid #E4E4E7;">
                      <div style="font-size:11px;font-weight:600;color:#71717A;margin-bottom:6px;">Módulos habilitados para tu perfil:</div>
                      <div>${moduleBadgesHtml}</div>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- CTA Button -->
          ${
            appUrl
              ? `<tr>
                  <td style="padding:4px 32px 24px 32px;text-align:center;">
                    <a href="${escapeHtml(appUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 28px;border-radius:12px;background-color:#4F46E5;color:#FFFFFF;font-size:14px;font-weight:700;text-decoration:none;">
                      Ingresar al CRM Outside Co. &rarr;
                    </a>
                    <div style="margin-top:10px;font-size:11px;color:#71717A;word-break:break-all;">
                      Enlace directo: <a href="${escapeHtml(appUrl)}" target="_blank" rel="noopener noreferrer" style="color:#4F46E5;text-decoration:underline;">${escapeHtml(appUrl)}</a>
                    </div>
                  </td>
                </tr>`
              : ''
          }

          <!-- Access Instructions -->
          <tr>
            <td style="padding:0 32px 22px 32px;">
              <div style="font-size:15px;font-weight:700;color:#09090B;margin-bottom:10px;padding-bottom:6px;border-bottom:2px solid #EEF2FF;">
                Instrucciones de acceso
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size:13px;line-height:1.55;color:#3F3F46;">
                <tr>
                  <td style="padding:5px 0;width:26px;vertical-align:top;font-weight:700;color:#4F46E5;">1.</td>
                  <td style="padding:5px 0;">Abre el enlace del CRM${appUrl ? ` (<a href="${escapeHtml(appUrl)}" style="color:#4F46E5;text-decoration:underline;">ingresar aquí</a>)` : ''} desde tu navegador habitual.</td>
                </tr>
                <tr>
                  <td style="padding:5px 0;width:26px;vertical-align:top;font-weight:700;color:#4F46E5;">2.</td>
                  <td style="padding:5px 0;">Haz clic en <strong>&ldquo;Continuar con Google&rdquo;</strong> y selecciona exactamente tu cuenta autorizada: <strong>${escapeHtml(to)}</strong>.</td>
                </tr>
                <tr>
                  <td style="padding:5px 0;width:26px;vertical-align:top;font-weight:700;color:#4F46E5;">3.</td>
                  <td style="padding:5px 0;">Acepta los permisos de <strong>Google Workspace (Gmail, Google Drive y Google Calendar)</strong> para habilitar el envío de correos, visualización de carpetas y sincronización de hitos.</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Step by step guide -->
          <tr>
            <td style="padding:0 32px 28px 32px;">
              <div style="font-size:15px;font-weight:700;color:#09090B;margin-bottom:12px;padding-bottom:6px;border-bottom:2px solid #ECFDF5;">
                Paso a paso para comenzar a usar el CRM
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size:13px;line-height:1.55;color:#3F3F46;">
                <tr>
                  <td style="padding:7px 0;vertical-align:top;">
                    <strong style="color:#09090B;">Paso 1 &middot; Valida tu perfil de responsable</strong><br />
                    Haz clic en tu avatar en la esquina superior derecha &rarr; <em>Editar nombre de usuario</em> para confirmar el nombre con el que aparecerás asignado en proyectos, hitos y bitácoras.
                  </td>
                </tr>
                <tr>
                  <td style="padding:7px 0;vertical-align:top;">
                    <strong style="color:#09090B;">Paso 2 &middot; Revisa el Dashboard y el Portafolio de Proyectos</strong><br />
                    Consulta los indicadores clave en el <strong>Dashboard</strong> y organiza tus iniciativas en <strong>Proyectos</strong> alternando entre la vista <em>Tabla</em> y el tablero <em>Kanban</em> (Conocer, Diseñar, Activar y Medir).
                  </td>
                </tr>
                <tr>
                  <td style="padding:7px 0;vertical-align:top;">
                    <strong style="color:#09090B;">Paso 3 &middot; Trabaja con Clientes y Contactos</strong><br />
                    En <strong>Clientes &amp; Contactos</strong> encontrarás las empresas y ejecutivos disponibles según tu alcance, con accesos directos para escribir por Gmail o WhatsApp dejando respaldo en el historial.
                  </td>
                </tr>
                <tr>
                  <td style="padding:7px 0;vertical-align:top;">
                    <strong style="color:#09090B;">Paso 4 &middot; Gestiona Comunicaciones, Drive y Calendario</strong><br />
                    Aprueba correos entrantes en tu bandeja privada <em>&ldquo;A revisar&rdquo;</em> dentro de <strong>Comunicaciones</strong>, explora carpetas autorizadas en <strong>Entregables &amp; Drive</strong> y revisa próximas reuniones en <strong>Calendario &amp; Hitos</strong>.
                  </td>
                </tr>
                <tr>
                  <td style="padding:7px 0;vertical-align:top;">
                    <strong style="color:#09090B;">Paso 5 &middot; ${escapeHtml(step5Title)}</strong><br />
                    ${escapeHtml(step5Desc)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#FAFAFA;border-top:1px solid #E4E4E7;padding:18px 32px;text-align:center;font-size:11px;line-height:1.5;color:#71717A;">
              Enviado por <strong>${escapeHtml(inviterName)}</strong> desde <strong>CRM Outside Co.</strong><br />
              Si tienes dudas con tu acceso o permisos, responde directamente a este correo.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;
  const relatedBoundary = `outside_rel_${crypto.randomBytes(10).toString('hex')}`;
  const altBoundary = `outside_alt_${crypto.randomBytes(10).toString('hex')}`;

  const mimeParts: string[] = [
    `To: ${to}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/related; boundary="${relatedBoundary}"`,
    '',
    `--${relatedBoundary}`,
    `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
    '',
    `--${altBoundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    chunkBase64(Buffer.from(plainLines.join('\r\n'), 'utf8').toString('base64')),
    '',
    `--${altBoundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    chunkBase64(Buffer.from(htmlBody, 'utf8').toString('base64')),
    '',
    `--${altBoundary}--`,
  ];

  if (logoBase64) {
    mimeParts.push(
      '',
      `--${relatedBoundary}`,
      'Content-Type: image/png; name="outside-logo.png"',
      'Content-Transfer-Encoding: base64',
      'Content-Disposition: inline; filename="outside-logo.png"',
      'Content-ID: <outside-logo>',
      '',
      chunkBase64(logoBase64)
    );
  }

  mimeParts.push('', `--${relatedBoundary}--`, '');

  const raw = Buffer.from(mimeParts.join('\r\n'), 'utf8')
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
    targetDriveMimeType?: string;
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
  const targetDriveMime = String(opts.targetDriveMimeType || '').replace(/[\r\n]/g, '').trim();
  const metadataPayload: Record<string, unknown> = {
    name: cleanName,
    parents: [parentId],
  };
  if (targetDriveMime) {
    metadataPayload.mimeType = targetDriveMime;
  }
  const metadataPart = JSON.stringify(metadataPayload);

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

export interface DriveContextDocument {
  id: string;
  name: string;
  mimeType: string;
  textContent?: string;
  inlineBase64?: string;
  inlineMimeType?: string;
  note?: string;
}

function stripHtmlForContext(rawHtml: string): string {
  return String(rawHtml || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<\/(p|div|li|tr|h1|h2|h3|h4|h5|section|article|header|footer|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function readDriveFilesForContext(
  accessToken: string,
  fileIds: string[],
  opts?: {
    actor?: CrmAccessContext;
    allRootFolders?: DriveRootFolderConfig[];
    visibleClientNames?: Set<string>;
    visibleProjectDriveUrls?: string[];
  }
): Promise<DriveContextDocument[]> {
  const cleanIds = Array.from(
    new Set((fileIds || []).map((id) => String(id || '').trim()).filter(Boolean))
  ).slice(0, 5);
  if (cleanIds.length === 0) return [];

  const allRootFolders =
    opts?.allRootFolders && opts.allRootFolders.length
      ? opts.allRootFolders
      : await getOrInitializeDriveRootFolders();
  const actorAllowedSet = opts?.actor?.allowedFolders?.length
    ? new Set(opts.actor.allowedFolders.map((f) => normalizeDriveName(f)))
    : null;
  const allowedRootFolders =
    actorAllowedSet && opts?.actor && !opts.actor.isAdmin
      ? allRootFolders.filter(
          (rf) =>
            actorAllowedSet.has(normalizeDriveName(rf.id)) ||
            actorAllowedSet.has(normalizeDriveName(rf.name))
        )
      : allRootFolders;

  const scopeAll = !opts?.actor || opts.actor.isAdmin || opts.actor.scope !== 'assigned';
  const { allowedAncestorIds } = await resolveAllowedDriveAncestors(
    accessToken,
    allowedRootFolders,
    {
      scopeAll,
      visibleClientNames: opts?.visibleClientNames,
      visibleProjectDriveUrls: opts?.visibleProjectDriveUrls,
    }
  );

  const results: DriveContextDocument[] = [];
  let pdfCount = 0;

  for (const fileId of cleanIds) {
    try {
      const meta = await googleFetchJson(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
          fileId
        )}?fields=id,name,mimeType,size,parents,trashed&supportsAllDrives=true`,
        accessToken
      );
      if (meta.trashed) continue;

      const allowed = await verifyDriveFolderDescendant(accessToken, fileId, allowedAncestorIds);
      if (!allowed) {
        results.push({
          id: fileId,
          name: String(meta.name || fileId),
          mimeType: String(meta.mimeType || 'application/octet-stream'),
          note: 'Omitido: no tienes permisos sobre la carpeta de este archivo.',
        });
        continue;
      }

      const name = String(meta.name || 'Archivo Drive');
      const mimeType = String(meta.mimeType || 'application/octet-stream');
      const lowerName = name.toLowerCase();
      const sizeBytes = Number(meta.size || 0);

      if (mimeType === 'application/vnd.google-apps.folder') continue;

      // Google Workspace native files (Docs / Slides / Sheets)
      if (
        mimeType === 'application/vnd.google-apps.document' ||
        mimeType === 'application/vnd.google-apps.presentation' ||
        mimeType === 'application/vnd.google-apps.spreadsheet'
      ) {
        const exportMime =
          mimeType === 'application/vnd.google-apps.spreadsheet' ? 'text/csv' : 'text/plain';
        const resp = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
            fileId
          )}/export?mimeType=${encodeURIComponent(exportMime)}`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!resp.ok) {
          results.push({ id: fileId, name, mimeType, note: 'No se pudo exportar este documento de Google.' });
          continue;
        }
        const text = (await resp.text()).trim().slice(0, 14000);
        results.push({ id: fileId, name, mimeType, textContent: text });
        continue;
      }

      // PDF documents (sent natively to Gemini inlineData, max 2 PDFs & <= 6 MB each)
      if (mimeType === 'application/pdf' || lowerName.endsWith('.pdf')) {
        if (pdfCount >= 2) {
          results.push({
            id: fileId,
            name,
            mimeType,
            note: 'Omitido: máximo 2 PDFs binarios por generación.',
          });
          continue;
        }
        if (sizeBytes > 6 * 1024 * 1024) {
          results.push({
            id: fileId,
            name,
            mimeType,
            note: 'Omitido: el PDF supera los 6 MB permitidos para lectura directa.',
          });
          continue;
        }
        const resp = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
            fileId
          )}?alt=media&supportsAllDrives=true`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!resp.ok) {
          results.push({ id: fileId, name, mimeType, note: 'No se pudo descargar el PDF.' });
          continue;
        }
        const buf = Buffer.from(await resp.arrayBuffer());
        if (buf.length > 6 * 1024 * 1024) {
          results.push({ id: fileId, name, mimeType, note: 'PDF supera 6 MB.' });
          continue;
        }
        pdfCount += 1;
        results.push({
          id: fileId,
          name,
          mimeType: 'application/pdf',
          inlineBase64: buf.toString('base64'),
          inlineMimeType: 'application/pdf',
        });
        continue;
      }

      // HTML / Text / JSON / CSV / Markdown
      const isTextLike =
        mimeType.startsWith('text/') ||
        mimeType === 'application/json' ||
        /\.(txt|md|json|csv|html|htm)$/i.test(lowerName);

      if (isTextLike) {
        if (sizeBytes > 2 * 1024 * 1024) {
          results.push({ id: fileId, name, mimeType, note: 'Archivo de texto supera 2 MB.' });
          continue;
        }
        const resp = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
            fileId
          )}?alt=media&supportsAllDrives=true`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!resp.ok) {
          results.push({ id: fileId, name, mimeType, note: 'No se pudo leer el contenido del archivo.' });
          continue;
        }
        const rawText = await resp.text();
        const cleaned =
          mimeType === 'text/html' || /\.html?$/i.test(lowerName)
            ? stripHtmlForContext(rawText)
            : rawText.trim();
        results.push({
          id: fileId,
          name,
          mimeType,
          textContent: cleaned.slice(0, 14000),
        });
        continue;
      }

      results.push({
        id: fileId,
        name,
        mimeType,
        note: 'Formato no soportado para lectura textual automática (usa Google Docs, Sheets, Slides, PDF, HTML, JSON, TXT o CSV).',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error leyendo archivo de Drive.';
      results.push({
        id: fileId,
        name: fileId,
        mimeType: 'application/octet-stream',
        note: msg,
      });
    }
  }

  return results;
}

export async function readDriveJsonFile(
  accessToken: string,
  fileId: string,
  opts?: {
    actor?: CrmAccessContext;
    allRootFolders?: DriveRootFolderConfig[];
    visibleClientNames?: Set<string>;
    visibleProjectDriveUrls?: string[];
  }
): Promise<{
  driveFileId: string;
  fileName: string;
  driveUrl: string;
  folderId: string;
  folderName: string;
  modifiedTime: string;
  json: Record<string, unknown>;
}> {
  const cleanFileId = String(fileId || '').trim();
  if (!cleanFileId) {
    const err = new Error('Falta el identificador del archivo en Google Drive.') as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const allRootFolders =
    opts?.allRootFolders && opts.allRootFolders.length
      ? opts.allRootFolders
      : await getOrInitializeDriveRootFolders();
  const isAdmin = !opts?.actor || opts.actor.isAdmin;

  if (!isAdmin) {
    const actorAllowedSet = new Set((opts?.actor?.allowedFolders || []).map((f) => normalizeDriveName(f)));
    const allowedRootFolders = allRootFolders.filter(
      (rf) => actorAllowedSet.has(normalizeDriveName(rf.id)) || actorAllowedSet.has(normalizeDriveName(rf.name))
    );
    const scopeAll = opts?.actor?.scope !== 'assigned';
    const { allowedAncestorIds } = await resolveAllowedDriveAncestors(accessToken, allowedRootFolders, {
      scopeAll,
      visibleClientNames: opts?.visibleClientNames,
      visibleProjectDriveUrls: opts?.visibleProjectDriveUrls,
    });
    const allowed = await verifyDriveFolderDescendant(accessToken, cleanFileId, allowedAncestorIds);
    if (!allowed) {
      throw createFolderForbiddenError('No tienes permisos para leer archivos de esta carpeta de Google Drive.');
    }
  }

  const meta = await googleFetchJson(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      cleanFileId
    )}?fields=id,name,mimeType,size,parents,webViewLink,modifiedTime,trashed&supportsAllDrives=true`,
    accessToken
  );

  if (meta.trashed) {
    const err = new Error('El archivo seleccionado fue movido a la papelera en Google Drive.') as Error & {
      status?: number;
    };
    err.status = 404;
    throw err;
  }
  const mimeType = String(meta.mimeType || '');
  if (mimeType === 'application/vnd.google-apps.folder') {
    const err = new Error('El elemento seleccionado es una carpeta, no un archivo JSON.') as Error & { status?: number };
    err.status = 400;
    throw err;
  }
  const sizeBytes = Number(meta.size || 0);
  if (sizeBytes > 5 * 1024 * 1024) {
    const err = new Error('El archivo JSON supera el límite de 5 MB.') as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const resp = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      cleanFileId
    )}?alt=media&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!resp.ok) {
    const err = new Error('No se pudo descargar el contenido del archivo JSON desde Google Drive.') as Error & {
      status?: number;
    };
    err.status = resp.status;
    throw err;
  }

  const rawText = await resp.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const err = new Error('El archivo seleccionado no contiene JSON válido.') as Error & { status?: number };
    err.status = 400;
    throw err;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const err = new Error('El archivo JSON raíz debe ser un objeto válido.') as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const parents = Array.isArray(meta.parents) ? meta.parents.map(String) : [];
  const parentFolderId = parents[0] || '';
  const parentMeta = parentFolderId ? await resolveDriveFolderMeta(accessToken, parentFolderId) : null;
  const driveUrl =
    sanitizeHttpsUrl(meta.webViewLink) || `https://drive.google.com/file/d/${cleanFileId}/view`;

  return {
    driveFileId: cleanFileId,
    fileName: String(meta.name || 'master.json'),
    driveUrl,
    folderId: parentFolderId,
    folderName: parentMeta?.name || '',
    modifiedTime: String(meta.modifiedTime || ''),
    json: parsed as Record<string, unknown>,
  };
}

export async function saveMasterJsonToDrive(
  accessToken: string,
  opts: {
    clientName: string;
    fileName?: string;
    folderId?: string;
    projectDriveUrl?: string;
    existingFileId?: string;
    confirmOverwrite?: boolean;
    masterJson: Record<string, unknown>;
    actor?: CrmAccessContext;
    allRootFolders?: DriveRootFolderConfig[];
    visibleClientNames?: Set<string>;
    visibleProjectDriveUrls?: string[];
  }
): Promise<{
  driveFileId: string;
  driveUrl: string;
  fileName: string;
  folderId: string;
  folderName: string;
  overwritten: boolean;
}> {
  if (!opts.masterJson || typeof opts.masterJson !== 'object' || Array.isArray(opts.masterJson)) {
    const err = new Error('El JSON Maestro debe ser un objeto válido.') as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const rawSlug = String(opts.clientName || 'proyecto-outside')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  const rawName = String(opts.fileName || `${rawSlug || 'outside'}-master.json`)
    .replace(/[\r\n"/\\]/g, '_')
    .trim();
  const cleanName = rawName.toLowerCase().endsWith('.json') ? rawName : `${rawName}.json`;
  const formattedJson = JSON.stringify(opts.masterJson, null, 2);

  const allRootFolders =
    opts.allRootFolders && opts.allRootFolders.length
      ? opts.allRootFolders
      : await getOrInitializeDriveRootFolders();
  const isAdmin = !opts.actor || opts.actor.isAdmin;
  const actorAllowedSet = new Set((opts.actor?.allowedFolders || []).map((f) => normalizeDriveName(f)));
  const allowedRootFolders = isAdmin
    ? allRootFolders
    : allRootFolders.filter(
        (rf) => actorAllowedSet.has(normalizeDriveName(rf.id)) || actorAllowedSet.has(normalizeDriveName(rf.name))
      );
  const scopeAll = isAdmin || opts.actor?.scope !== 'assigned';
  const { allowedAncestorIds, clientesDriveFolderId } = await resolveAllowedDriveAncestors(
    accessToken,
    allowedRootFolders,
    {
      scopeAll,
      visibleClientNames: opts.visibleClientNames,
      visibleProjectDriveUrls: opts.visibleProjectDriveUrls,
    }
  );

  if (!isAdmin && opts.actor?.scope === 'assigned') {
    const cleanClient = normalizeDriveName(opts.clientName || '');
    if (cleanClient && opts.visibleClientNames && !opts.visibleClientNames.has(cleanClient)) {
      throw createFolderForbiddenError('Solo puedes guardar archivos Drive para clientes asignados.');
    }
  }

  const existingId = String(opts.existingFileId || '').trim();
  if (existingId) {
    if (opts.confirmOverwrite !== true) {
      const err = new Error(
        'Debes confirmar explícitamente antes de sobrescribir el archivo existente en Google Drive.'
      ) as Error & { status?: number };
      err.status = 400;
      throw err;
    }
    if (!isAdmin) {
      const allowed = await verifyDriveFolderDescendant(accessToken, existingId, allowedAncestorIds);
      if (!allowed) {
        throw createFolderForbiddenError('No tienes permisos para actualizar este archivo en Google Drive.');
      }
    }

    const boundary = `outside_crm_${crypto.randomBytes(12).toString('hex')}`;
    const metadataPart = JSON.stringify({ name: cleanName });
    const fileBuffer = Buffer.from(formattedJson, 'utf8');
    const headerPart = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n`,
      'utf8'
    );
    const footerPart = Buffer.from(`\r\n--${boundary}--`, 'utf8');
    const body = Buffer.concat([headerPart, fileBuffer, footerPart]);

    const resp = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
        existingId
      )}?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,webViewLink,parents,modifiedTime`,
      {
        method: 'PATCH',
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
      const err = new Error(
        String(errObj?.message || 'Error al actualizar el JSON Maestro en Google Drive.')
      ) as Error & { status?: number };
      err.status = resp.status;
      throw err;
    }

    const parents = Array.isArray(json.parents) ? json.parents.map(String) : [];
    const parentFolderId = parents[0] || String(opts.folderId || '').trim();
    const parentMeta = parentFolderId ? await resolveDriveFolderMeta(accessToken, parentFolderId) : null;
    const driveUrl =
      sanitizeHttpsUrl(json.webViewLink) || `https://drive.google.com/file/d/${existingId}/view`;

    return {
      driveFileId: existingId,
      driveUrl,
      fileName: String(json.name || cleanName),
      folderId: parentFolderId,
      folderName: parentMeta?.name || '',
      overwritten: true,
    };
  }

  let targetFolderId = String(opts.folderId || '').trim();
  if (!targetFolderId && opts.projectDriveUrl) {
    const pId = extractDriveFileId(opts.projectDriveUrl);
    if (pId && String(opts.projectDriveUrl).includes('/folders/')) {
      targetFolderId = pId;
    }
  }
  if (!targetFolderId && clientesDriveFolderId) {
    const wantedClient = normalizeDriveName(opts.clientName || '');
    if (wantedClient) {
      const subfolders = await listDriveSubfoldersRaw(accessToken, clientesDriveFolderId);
      const matched = subfolders.find(
        (f) =>
          normalizeDriveName(f.name) === wantedClient ||
          normalizeDriveName(f.name).includes(wantedClient) ||
          wantedClient.includes(normalizeDriveName(f.name))
      );
      if (matched) targetFolderId = matched.id;
    }
    if (!targetFolderId) {
      targetFolderId = clientesDriveFolderId;
    }
  }
  if (!targetFolderId) {
    targetFolderId = DRIVE_ROOT_FOLDER_ID;
  }

  if (!isAdmin) {
    if (!targetFolderId || targetFolderId === 'root') {
      throw createFolderForbiddenError('Debes seleccionar una carpeta autorizada en Google Drive.');
    }
    const allowedTarget = await verifyDriveFolderDescendant(accessToken, targetFolderId, allowedAncestorIds);
    if (!allowedTarget) {
      throw createFolderForbiddenError('No tienes permisos para guardar archivos en esta carpeta de Google Drive.');
    }
  }

  const uploaded = await uploadFileToDrive(accessToken, {
    fileName: cleanName,
    fileMimeType: 'application/json',
    fileBase64: Buffer.from(formattedJson, 'utf8').toString('base64'),
    folderId: targetFolderId,
    projectDriveUrl: opts.projectDriveUrl,
  });
  const folderMeta = await resolveDriveFolderMeta(accessToken, targetFolderId);

  return {
    driveFileId: uploaded.driveFileId,
    driveUrl: uploaded.driveUrl,
    fileName: cleanName,
    folderId: targetFolderId,
    folderName: folderMeta?.name || '',
    overwritten: false,
  };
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
      await createEntregableRecord(
        {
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
        },
        {
          actorEmail: actor?.email || '',
          actorName: actor?.nombre || userNombre || 'Google Drive',
          source: 'drive',
        }
      );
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

export async function upsertCalendarEventForHito(
  accessToken: string,
  hito: Hito,
  audit?: AuditActorContext
): Promise<string> {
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
    await updateHitoRecord(
      hito.id,
      {
        googleEventId: eventId,
        syncCalendar: 'Sincronizado',
      },
      audit || { source: 'calendar', actorName: 'Google Calendar' }
    );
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

  const calAudit: AuditActorContext = {
    actorEmail: actor?.email || '',
    actorName: actor?.nombre || 'Google Calendar',
    source: 'calendar',
  };

  // 1. Push local CRM hitos that haven't synced yet (recent/upcoming window)
  const cutoffPast = new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10);
  for (const h of hitoRows) {
    if (!h.googleEventId && h.fecha >= cutoffPast && h.estado !== 'Rechazado') {
      try {
        await upsertCalendarEventForHito(
          accessToken,
          {
            ...h,
            lane: h.lane as Hito['lane'],
            channel: h.channel as Hito['channel'],
            googleEventId: h.googleEventId || undefined,
          },
          calAudit
        );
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
        await updateHitoRecord(
          existing.id,
          {
            fecha,
            bloque,
            ubicacion: location || existing.ubicacion,
            syncCalendar: 'Sincronizado',
          },
          calAudit
        );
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
    await createHitoRecord(
      {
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
      },
      calAudit
    );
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
