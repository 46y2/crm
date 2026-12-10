import 'dotenv/config';
import crypto from 'crypto';
import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { AuthRequest, requireAuth } from './src/middleware/auth.ts';
import type {
  AuditAction,
  AuditDateRangePreset,
  AuditEntityType,
  NavViewId,
} from './src/types.ts';
import {
  getEntityAuditHistory,
  getGlobalAuditLogs,
  type AuditActorContext,
} from './src/db/audit.ts';
import {
  addAuthorizedUser,
  deleteDriveRootFolder,
  deleteRoleProfile,
  getOrInitializeAuthorizedUsers,
  getOrInitializeDriveRootFolders,
  getOrInitializeRoleProfiles,
  isEmailAuthorized,
  removeAuthorizedUser,
  saveDriveRootFolder,
  saveRoleProfile,
  updateAuthorizedUserRole,
  updateFolderProfileAccess,
  updateUserProfile,
  UserAccessError,
} from './src/db/users.ts';
import {
  createClienteRecord,
  createComunicacionRecord,
  createContactoRecord,
  createEntregableRecord,
  createHitoRecord,
  createProyectoRecord,
  createTesoreriaRecord,
  deleteClienteRecord,
  deleteComunicacionRecord,
  deleteContactoRecord,
  deleteEntregableRecord,
  deleteHitoRecord,
  deleteProyectoRecord,
  deleteTesoreriaRecord,
  getOrCreateWebhookKey,
  getScopedCrmContext,
  getScopedCrmData,
  importCrmSnapshot,
  matchDriveRootFolderByPath,
  rotateWebhookKey,
  saveCatalogVariablesRecord,
  updateClienteRecord,
  updateComunicacionRecord,
  updateContactoRecord,
  updateEntregableRecord,
  updateHitoRecord,
  updateProyectoRecord,
  updateTesoreriaRecord,
} from './src/db/crm.ts';
import {
  deleteCalendarEvent,
  listDriveFolderItems,
  readDriveFilesForContext,
  readDriveJsonFile,
  resolveAllowedDriveAncestors,
  saveMasterJsonToDrive,
  sendGmailMessage,
  sendUserWelcomeEmail,
  syncCalendarBidirectional,
  syncDriveFilesToDb,
  syncGmailMessagesToDb,
  trashDriveFile,
  uploadFileToDrive,
  upsertCalendarEventForHito,
  verifyDriveFolderDescendant,
  type DriveContextDocument,
} from './src/services/workspaceServer.ts';
import { extractDriveFileId, normalizeProfilePhotoUrl, sanitizeHttpsUrl } from './src/services/api.ts';
import {
  fetchTodayWeatherServer,
  geocodeAddressServer,
  reverseGeocodeCoordsServer,
  WeatherServiceError,
} from './src/services/weatherServer.ts';
import {
  executeConfirmedSiwaProposal,
  runSiwaChatTurn,
  SiwaAgentError,
} from './src/services/siwaAgentServer.ts';
import {
  DeliverableGeneratorError,
  generateOutsideDeliverableWithGemini,
  type GenerateDeliverableRequestBody,
} from './src/services/deliverableGeneratorServer.ts';

function extractWorkspaceToken(req: Request): string {
  const token = String(req.headers['x-workspace-token'] || '').trim();
  return token;
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function actorHasModule(req: AuthRequest, mod: NavViewId): boolean {
  const actor = req.crmActor;
  if (!actor) return false;
  return actor.isAdmin || actor.modules.includes(mod);
}

function actorCanViewFinanzas(req: AuthRequest): boolean {
  return actorHasModule(req, 'finanzas');
}

function buildAuditContext(
  req: AuthRequest,
  source: AuditActorContext['source'] = 'crm'
): AuditActorContext {
  return {
    actorEmail: req.crmActor?.email || req.dbUser?.email || req.user?.email || '',
    actorName:
      req.crmActor?.nombre ||
      req.dbUser?.nombre ||
      req.user?.name ||
      req.crmActor?.email ||
      '',
    source,
  };
}

const ALLOWED_AUDIT_ENTITY_TYPES: AuditEntityType[] = [
  'proyecto',
  'cliente',
  'contacto',
  'comunicacion',
  'entregable',
  'hito',
  'tesoreria',
];

function buildAuthUserPayload(
  req: AuthRequest,
  overrides?: {
    nombre?: string;
    fotoUrl?: string;
    ubicacion?: string;
    ubicacionLat?: number | null;
    ubicacionLng?: number | null;
  }
) {
  const actor = req.crmActor;
  const allowedModules = actor?.isAdmin
    ? (['dashboard', 'proyectos', 'clientes', 'comunicaciones', 'entregables', 'calendario', 'finanzas'] as NavViewId[])
    : actor?.modules || [];
  const rawLat =
    overrides?.ubicacionLat !== undefined ? overrides.ubicacionLat : req.dbUser?.ubicacionLat;
  const rawLng =
    overrides?.ubicacionLng !== undefined ? overrides.ubicacionLng : req.dbUser?.ubicacionLng;
  return {
    email: req.dbUser?.email || req.user?.email || '',
    nombre: overrides?.nombre ?? req.dbUser?.nombre ?? 'Usuario Outside',
    rol: req.dbUser?.rol || actor?.rol || 'Consultor',
    fotoUrl: overrides?.fotoUrl ?? req.dbUser?.fotoUrl ?? '',
    ubicacion: overrides?.ubicacion ?? req.dbUser?.ubicacion ?? '',
    ...(typeof rawLat === 'number' && Number.isFinite(rawLat) ? { ubicacionLat: rawLat } : {}),
    ...(typeof rawLng === 'number' && Number.isFinite(rawLng) ? { ubicacionLng: rawLng } : {}),
    allowedModules,
    allowedFolders: actor?.allowedFolders || [],
    dataScope: actor?.scope || 'assigned',
    isAdmin: Boolean(actor?.isAdmin),
    canViewFinanzas: Boolean(actor?.isAdmin || allowedModules.includes('finanzas')),
    canViewCompanyInbox: Boolean(actor?.isAdmin || actor?.canViewCompanyInbox),
    canUseAgent: Boolean(actor?.isAdmin || actor?.canUseAgent),
  };
}

const agentRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkAgentRateLimit(uid: string): boolean {
  const now = Date.now();
  const existing = agentRateBuckets.get(uid);
  if (!existing || existing.resetAt <= now) {
    if (agentRateBuckets.size > 500) agentRateBuckets.clear();
    agentRateBuckets.set(uid, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  if (existing.count >= 40) return false;
  existing.count += 1;
  return true;
}

const weatherRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkWeatherRateLimit(req: Request): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const existing = weatherRateBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    if (weatherRateBuckets.size > 500) weatherRateBuckets.clear();
    weatherRateBuckets.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  if (existing.count >= 45) return false;
  existing.count += 1;
  return true;
}

const webhookRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkWebhookRateLimit(req: Request): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const existing = webhookRateBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    if (webhookRateBuckets.size > 500) webhookRateBuckets.clear();
    webhookRateBuckets.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  if (existing.count >= 60) return false;
  existing.count += 1;
  return true;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // ============================================================================
  // WEATHER & GEOCODING PROXY (GOOGLE MAPS PLATFORM)
  // ============================================================================
  app.get('/api/weather', async (req: Request, res: Response) => {
    try {
      if (!checkWeatherRateLimit(req)) {
        res.status(429).json({ error: 'Demasiadas consultas de clima. Intenta en unos minutos.' });
        return;
      }
      const latParam = req.query.lat !== undefined ? Number(req.query.lat) : undefined;
      const lngParam = req.query.lng !== undefined ? Number(req.query.lng) : undefined;
      const ubicacion = typeof req.query.ubicacion === 'string' ? req.query.ubicacion.trim() : '';

      const weather = await fetchTodayWeatherServer({
        lat: latParam !== undefined && Number.isFinite(latParam) ? latParam : null,
        lng: lngParam !== undefined && Number.isFinite(lngParam) ? lngParam : null,
        ubicacion,
      });
      res.json({ weather });
    } catch (error: unknown) {
      if (error instanceof WeatherServiceError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      res.status(500).json({ error: 'No se pudo obtener el clima del día.' });
    }
  });

  app.post('/api/weather/geocode', async (req: Request, res: Response) => {
    try {
      if (!checkWeatherRateLimit(req)) {
        res.status(429).json({ error: 'Demasiadas consultas de ubicación. Intenta en unos minutos.' });
        return;
      }
      const rawAddress = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
      const rawLat = req.body?.lat !== undefined ? Number(req.body.lat) : NaN;
      const rawLng = req.body?.lng !== undefined ? Number(req.body.lng) : NaN;

      if (Number.isFinite(rawLat) && Number.isFinite(rawLng)) {
        const location = await reverseGeocodeCoordsServer(rawLat, rawLng);
        res.json({ location });
        return;
      }
      if (!rawAddress) {
        res.status(400).json({ error: 'Indica una ciudad o dirección.' });
        return;
      }
      const location = await geocodeAddressServer(rawAddress);
      res.json({ location });
    } catch (error: unknown) {
      if (error instanceof WeatherServiceError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      res.status(500).json({ error: 'No se pudo validar la ubicación geográfica.' });
    }
  });

  // ============================================================================
  // AUTH & USER PROFILE
  // ============================================================================
  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    res.json({
      user: buildAuthUserPayload(req),
    });
  });

  app.patch('/api/auth/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        res.status(401).json({ error: 'Sesión inválida.' });
        return;
      }
      const nombre = String(req.body?.nombre || '').trim();
      const fotoUrl = normalizeProfilePhotoUrl(req.body?.fotoUrl ?? '');
      if (!nombre) {
        res.status(400).json({ error: 'El nombre de usuario es obligatorio.' });
        return;
      }
      if (fotoUrl === null) {
        res.status(400).json({ error: 'La foto de perfil debe ser una URL https:// válida o una imagen subida desde tu PC (máx. 45 KB).' });
        return;
      }

      let locationPatch:
        | { ubicacion: string; ubicacionLat: number | null; ubicacionLng: number | null }
        | undefined;
      if (req.body?.ubicacion !== undefined || req.body?.ubicacionLat !== undefined) {
        const rawUbicacion = String(req.body?.ubicacion ?? '').trim();
        const bodyLat = req.body?.ubicacionLat !== undefined && req.body?.ubicacionLat !== null ? Number(req.body.ubicacionLat) : NaN;
        const bodyLng = req.body?.ubicacionLng !== undefined && req.body?.ubicacionLng !== null ? Number(req.body.ubicacionLng) : NaN;

        if (!rawUbicacion && (!Number.isFinite(bodyLat) || !Number.isFinite(bodyLng))) {
          locationPatch = { ubicacion: '', ubicacionLat: null, ubicacionLng: null };
        } else if (Number.isFinite(bodyLat) && Number.isFinite(bodyLng)) {
          let label = rawUbicacion;
          if (!label) {
            const rev = await reverseGeocodeCoordsServer(bodyLat, bodyLng);
            label = rev.label;
          }
          locationPatch = {
            ubicacion: label,
            ubicacionLat: bodyLat,
            ubicacionLng: bodyLng,
          };
        } else {
          const sameAsExisting =
            rawUbicacion.toLowerCase() === String(req.dbUser?.ubicacion || '').trim().toLowerCase() &&
            typeof req.dbUser?.ubicacionLat === 'number' &&
            typeof req.dbUser?.ubicacionLng === 'number';
          if (sameAsExisting) {
            locationPatch = {
              ubicacion: req.dbUser!.ubicacion,
              ubicacionLat: req.dbUser!.ubicacionLat,
              ubicacionLng: req.dbUser!.ubicacionLng,
            };
          } else {
            const geo = await geocodeAddressServer(rawUbicacion);
            locationPatch = {
              ubicacion: geo.label || rawUbicacion,
              ubicacionLat: geo.lat,
              ubicacionLng: geo.lng,
            };
          }
        }
      }

      const updated = await updateUserProfile(uid, nombre, fotoUrl, locationPatch);
      res.json({
        user: buildAuthUserPayload(req, {
          nombre: updated?.nombre || nombre,
          fotoUrl: updated?.fotoUrl ?? fotoUrl,
          ubicacion: updated?.ubicacion ?? locationPatch?.ubicacion,
          ubicacionLat: updated?.ubicacionLat ?? locationPatch?.ubicacionLat,
          ubicacionLng: updated?.ubicacionLng ?? locationPatch?.ubicacionLng,
        }),
      });
    } catch (error: unknown) {
      if (error instanceof WeatherServiceError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando perfil.' });
    }
  });

  // ============================================================================
  // CRM DATA & MIGRATION IMPORTER (SCOPED BY USER ROLE & PRIVATE INBOX)
  // ============================================================================
  app.get('/api/crm/data', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const data = await getScopedCrmData(req.crmActor!);
      res.json({
        data,
        user: buildAuthUserPayload(req),
      });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error leyendo datos del CRM.' });
    }
  });

  app.post('/api/crm/import', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede importar datos masivos.' });
        return;
      }
      const snapshot = req.body?.snapshot || req.body;
      if (!snapshot || typeof snapshot !== 'object') {
        res.status(400).json({ error: 'Snapshot de datos inválido.' });
        return;
      }
      const result = await importCrmSnapshot(snapshot);
      const data = await getScopedCrmData(req.crmActor!);
      res.json({
        message: `Migración completada: ${result.counts.proyectos} proyectos, ${result.counts.clientes} clientes, ${result.counts.comunicaciones} comunicaciones.`,
        counts: result.counts,
        data,
      });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error migrando datos.' });
    }
  });

  // ============================================================================
  // WEBHOOK KEY & PUBLIC INBOUND WEB LEAD ENDPOINT
  // ============================================================================
  app.get('/api/crm/webhook-key', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin && !req.crmActor?.canViewCompanyInbox) {
        res.status(403).json({ error: 'No tienes permisos para ver la llave de webhook de empresa.' });
        return;
      }
      const webhookKey = await getOrCreateWebhookKey();
      res.json({ webhookKey });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error obteniendo webhookKey.' });
    }
  });

  app.post('/api/crm/webhook-key/rotate', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede regenerar la llave de webhook.' });
        return;
      }
      const webhookKey = await rotateWebhookKey();
      res.json({ webhookKey });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error rotando webhookKey.' });
    }
  });

  app.post('/api/webhooks/lead', async (req: Request, res: Response) => {
    try {
      if (!checkWebhookRateLimit(req)) {
        res.status(429).json({ error: 'Límite de solicitudes de webhook excedido. Intenta más tarde.' });
        return;
      }
      const providedKey = String(
        req.body?.webhookKey || req.headers['x-webhook-key'] || ''
      )
        .trim()
        .slice(0, 256);
      const expectedKey = await getOrCreateWebhookKey();
      if (!providedKey || !safeEqualHex(providedKey, expectedKey)) {
        res.status(401).json({ error: 'Webhook key inválida.' });
        return;
      }

      const body = req.body || {};
      const nombre = String(body.nombre || body.name || body.remitente || '').trim().slice(0, 160);
      const email = String(body.email || body.correo || '').trim().slice(0, 180);
      const empresa = String(body.empresa || body.cliente || '').trim().slice(0, 160);
      const mensaje = String(body.mensaje || body.resumen || '').trim().slice(0, 4000);
      const canal = String(body.canal || 'Web').trim().slice(0, 80) || 'Web';
      const extRaw = String(body.externalId || '').trim().slice(0, 160);
      const asunto = String(
        body.asunto || `Nuevo contacto Web${empresa ? ` · ${empresa}` : ''}`
      )
        .trim()
        .slice(0, 240);
      const externalId =
        extRaw ||
        `web:${crypto
          .createHash('sha256')
          .update(`${email}|${empresa}|${mensaje.slice(0, 120)}`)
          .digest('hex')
          .slice(0, 24)}`;

      const created = await createComunicacionRecord(
        {
          fecha: new Date().toISOString().slice(0, 10),
          cliente: empresa,
          proyecto: '',
          canal,
          sentido: 'recibido',
          participantes: [nombre, email].filter(Boolean).join(' · '),
          resumen: mensaje || 'Lead entrante vía formulario Web.',
          acuerdos: '',
          proximaAccion: 'Revisar contacto en bandeja "A revisar"',
          responsable: '',
          fechaLimite: new Date().toISOString().slice(0, 10),
          estadoRevision: 'por_revisar',
          origenIngesta: 'web',
          externalId,
          remitente: [nombre, email ? `<${email}>` : ''].filter(Boolean).join(' '),
          asunto,
          urlOrigen: sanitizeHttpsUrl(body.urlOrigen || ''),
        },
        {
          actorEmail: email || '',
          actorName: nombre || 'Formulario Web',
          source: 'webhook',
        }
      );

      res.json({ ok: true, id: created.id, externalId: created.externalId });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error procesando webhook.' });
    }
  });

  // ============================================================================
  // PROYECTOS CRUD
  // ============================================================================
  app.post('/api/crm/proyectos', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'proyectos')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Proyectos.' });
        return;
      }
      const payload = { ...(req.body || {}) };
      if (!actorCanViewFinanzas(req)) {
        payload.honorarios = 0;
        payload.facturado = 0;
        payload.pagado = 0;
        payload.proximoPagoMonto = 0;
        payload.fechaProximoPago = '';
        payload.estadoCobranza = '';
        payload.hitoFacturacion = '';
      }
      if (req.crmActor?.scope === 'assigned' && !String(payload.responsable || '').trim()) {
        payload.responsable = req.crmActor.nombre;
      }
      const created = await createProyectoRecord(payload, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      const safeItem = data.proyectos.find((p) => p.id === created.id) || created;
      res.json({ message: `Proyecto ${created.id} creado.`, item: safeItem, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando proyecto.' });
    }
  });

  app.patch('/api/crm/proyectos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'proyectos')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Proyectos.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      if (!scoped.data.proyectos.some((p) => p.id === req.params.id)) {
        res.status(403).json({ error: 'No tienes acceso para modificar este proyecto.' });
        return;
      }
      const updates = { ...(req.body || {}) };
      if (!actorCanViewFinanzas(req)) {
        delete updates.honorarios;
        delete updates.facturado;
        delete updates.pagado;
        delete updates.proximoPagoMonto;
        delete updates.fechaProximoPago;
        delete updates.estadoCobranza;
        delete updates.hitoFacturacion;
      }
      await updateProyectoRecord(req.params.id, updates, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Proyecto ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando proyecto.' });
    }
  });

  app.delete('/api/crm/proyectos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'proyectos')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Proyectos.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      if (!scoped.data.proyectos.some((p) => p.id === req.params.id)) {
        res.status(403).json({ error: 'No tienes acceso para eliminar este proyecto.' });
        return;
      }
      await deleteProyectoRecord(req.params.id, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Proyecto ${req.params.id} eliminado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error eliminando proyecto.' });
    }
  });

  // ============================================================================
  // CLIENTES CRUD
  // ============================================================================
  app.post('/api/crm/clientes', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'clientes') && !actorHasModule(req, 'comunicaciones')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Clientes.' });
        return;
      }
      const payload = { ...(req.body || {}) };
      if (req.crmActor?.scope === 'assigned' && !String(payload.responsable || '').trim()) {
        payload.responsable = req.crmActor.nombre;
      }
      const created = await createClienteRecord(payload, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Cliente ${created.empresa} agregado.`, item: created, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando cliente.' });
    }
  });

  app.patch('/api/crm/clientes/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'clientes')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Clientes.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      if (!scoped.data.clientes.some((c) => c.id === req.params.id)) {
        res.status(403).json({ error: 'No tienes acceso para modificar este cliente.' });
        return;
      }
      await updateClienteRecord(req.params.id, req.body || {}, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Cliente ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando cliente.' });
    }
  });

  app.delete('/api/crm/clientes/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'clientes')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Clientes.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      if (!scoped.data.clientes.some((c) => c.id === req.params.id)) {
        res.status(403).json({ error: 'No tienes acceso para eliminar este cliente.' });
        return;
      }
      await deleteClienteRecord(req.params.id, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Cliente ${req.params.id} eliminado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error eliminando cliente.' });
    }
  });

  // ============================================================================
  // CONTACTOS CRUD
  // ============================================================================
  app.post('/api/crm/contactos', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'clientes') && !actorHasModule(req, 'comunicaciones')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Contactos.' });
        return;
      }
      const payload = { ...(req.body || {}) };
      if (req.crmActor?.scope === 'assigned') {
        const scoped = await getScopedCrmContext(req.crmActor);
        const empLow = String(payload.empresa || '').trim().toLowerCase();
        const cid = String(payload.clienteId || '').trim();
        const allowedClient =
          (cid && scoped.visibleClientIds.has(cid)) ||
          (empLow && scoped.visibleClientNames.has(empLow));
        if (!allowedClient) {
          res.status(403).json({ error: 'Solo puedes crear contactos para clientes asignados.' });
          return;
        }
      }
      const created = await createContactoRecord(payload, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Contacto ${created.nombre} agregado.`, item: created, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando contacto.' });
    }
  });

  app.patch('/api/crm/contactos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'clientes')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Contactos.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      if (!scoped.data.contactos.some((ct) => ct.id === req.params.id)) {
        res.status(403).json({ error: 'No tienes acceso para modificar este contacto.' });
        return;
      }
      await updateContactoRecord(req.params.id, req.body || {}, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Contacto ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando contacto.' });
    }
  });

  app.delete('/api/crm/contactos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'clientes')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Contactos.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      if (!scoped.data.contactos.some((ct) => ct.id === req.params.id)) {
        res.status(403).json({ error: 'No tienes acceso para eliminar este contacto.' });
        return;
      }
      await deleteContactoRecord(req.params.id, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Contacto ${req.params.id} eliminado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error eliminando contacto.' });
    }
  });

  // ============================================================================
  // COMUNICACIONES CRUD
  // ============================================================================
  app.post('/api/crm/comunicaciones', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (
        !actorHasModule(req, 'comunicaciones') &&
        !actorHasModule(req, 'clientes') &&
        !actorHasModule(req, 'proyectos') &&
        !actorHasModule(req, 'dashboard')
      ) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Comunicaciones.' });
        return;
      }
      const payload = { ...(req.body || {}) };
      payload.ownerEmail = req.crmActor?.email || '';
      if (req.crmActor?.scope === 'assigned' && !String(payload.responsable || '').trim()) {
        payload.responsable = req.crmActor.nombre;
      }
      const created = await createComunicacionRecord(payload, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({
        message:
          created.estadoRevision === 'por_revisar'
            ? 'Comunicación ingresada a tu bandeja privada "A revisar".'
            : 'Comunicación guardada en Bitácora.',
        item: created,
        data,
      });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando comunicación.' });
    }
  });

  app.patch('/api/crm/comunicaciones/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'comunicaciones') && !actorHasModule(req, 'dashboard')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Comunicaciones.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      if (!scoped.data.comunicaciones.some((m) => m.id === req.params.id)) {
        res.status(403).json({ error: 'No tienes acceso para modificar esta comunicación.' });
        return;
      }
      const updates = { ...(req.body || {}) };
      delete updates.ownerEmail;
      await updateComunicacionRecord(req.params.id, updates, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Registro ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando comunicación.' });
    }
  });

  app.delete('/api/crm/comunicaciones/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'comunicaciones')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Comunicaciones.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      if (!scoped.data.comunicaciones.some((m) => m.id === req.params.id)) {
        res.status(403).json({ error: 'No tienes acceso para eliminar esta comunicación.' });
        return;
      }
      await deleteComunicacionRecord(req.params.id, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Registro ${req.params.id} eliminado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error eliminando comunicación.' });
    }
  });

  // ============================================================================
  // ENTREGABLES CRUD + DIRECT GOOGLE DRIVE UPLOAD/DELETE
  // ============================================================================
  app.post('/api/crm/entregables', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'entregables') && !actorHasModule(req, 'proyectos')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Entregables.' });
        return;
      }
      const body = req.body || {};
      const actor = req.crmActor!;
      const scoped = await getScopedCrmContext(actor);
      const allRootFolders = scoped.full.driveRootFolders || [];

      const requestedRootKey = String(body.rootFolderKey || '').trim();
      const matchedRootByKey = requestedRootKey
        ? allRootFolders.find((f) => f.id === requestedRootKey)
        : null;
      const matchedRootByPath = matchDriveRootFolderByPath(body.folderPath, allRootFolders);
      const targetRoot = matchedRootByKey || matchedRootByPath;

      if (!actor.isAdmin) {
        if (targetRoot) {
          if (!actor.allowedFolders.includes(targetRoot.id)) {
            res.status(403).json({
              error: `Tu perfil no tiene permisos para guardar documentos en "${targetRoot.name}".`,
            });
            return;
          }
        } else if (!actor.allowedFolders.includes('clientes')) {
          res.status(403).json({
            error: 'Tu perfil no tiene acceso a la carpeta Clientes.',
          });
          return;
        }

        if (actor.scope === 'assigned') {
          const cleanCliente = String(body.cliente || '').trim().toLowerCase();
          if (cleanCliente && !scoped.visibleClientNames.has(cleanCliente)) {
            res.status(403).json({
              error: 'Solo puedes registrar documentos para clientes asignados.',
            });
            return;
          }
        }
      }

      const wsToken = extractWorkspaceToken(req);
      let driveUrl = sanitizeHttpsUrl(body.driveUrl || '');
      let previewUrl = '';
      let driveFileId = String(body.driveFileId || '').trim();
      let mimeType = String(body.fileMimeType || body.mimeType || '').trim();
      const targetUploadFolderId = body.targetFolderId
        ? String(body.targetFolderId).trim()
        : body.folderId
        ? String(body.folderId).trim()
        : targetRoot?.driveFolderId || '';
      const effectiveUploadFolderId =
        targetUploadFolderId || extractDriveFileId(body.projectDriveUrl || '');

      if (body.fileBase64 && body.fileName && wsToken) {
        if (!actor.isAdmin) {
          if (!effectiveUploadFolderId) {
            res.status(403).json({
              error: 'Debes seleccionar una carpeta Drive autorizada para subir archivos.',
            });
            return;
          }
          const allowedRoots = allRootFolders.filter((f) => actor.allowedFolders.includes(f.id));
          const { allowedAncestorIds } = await resolveAllowedDriveAncestors(wsToken, allowedRoots, {
            scopeAll: actor.scope === 'all',
            visibleClientNames: scoped.visibleClientNames,
            visibleProjectDriveUrls: scoped.data.proyectos.map((p) => p.driveUrl).filter(Boolean),
          });
          const allowedTarget = await verifyDriveFolderDescendant(
            wsToken,
            effectiveUploadFolderId,
            allowedAncestorIds
          );
          if (!allowedTarget) {
            res.status(403).json({
              error: 'No tienes permisos para subir archivos dentro de la carpeta Drive seleccionada.',
            });
            return;
          }
        }
        const uploaded = await uploadFileToDrive(wsToken, {
          fileName: String(body.fileName),
          fileMimeType: mimeType || 'application/octet-stream',
          fileBase64: String(body.fileBase64),
          targetDriveMimeType:
            body.targetDriveMimeType === 'application/vnd.google-apps.document'
              ? 'application/vnd.google-apps.document'
              : undefined,
          folderId: effectiveUploadFolderId || undefined,
          projectDriveUrl: body.projectDriveUrl ? String(body.projectDriveUrl) : undefined,
        });
        driveUrl = uploaded.driveUrl;
        previewUrl = uploaded.previewUrl;
        driveFileId = uploaded.driveFileId;
        mimeType = uploaded.mimeType;
      }

      const defaultFolderPath = targetRoot
        ? targetRoot.kind === 'clients' && String(body.cliente || '').trim()
          ? `${targetRoot.name} / ${String(body.cliente).trim()}`
          : targetRoot.name
        : String(body.cliente || '').trim()
        ? `Clientes / ${String(body.cliente).trim()}`
        : '';

      const created = await createEntregableRecord(
        {
          ...body,
          folderPath: String(body.folderPath || '').trim() || defaultFolderPath,
          responsable:
            String(body.responsable || '').trim() ||
            (req.crmActor?.scope === 'assigned' ? req.crmActor.nombre : ''),
          estado: body.estadoDoc || body.estado || 'Borrador',
          driveUrl,
          previewUrl,
          driveFileId: driveFileId || undefined,
          mimeType,
        },
        buildAuditContext(req)
      );
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Documento "${created.titulo}" registrado.`, item: created, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando entregable.' });
    }
  });

  app.post('/api/crm/deliverables/generate', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'entregables') && !actorHasModule(req, 'proyectos')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al Generador de Documentos.' });
        return;
      }
      const uid = req.user?.uid || req.crmActor?.email || 'anon';
      if (!checkAgentRateLimit(uid)) {
        res.status(429).json({
          error: 'Has realizado muchas generaciones en poco tiempo. Espera unos minutos.',
        });
        return;
      }
      const body = (req.body || {}) as GenerateDeliverableRequestBody;
      const driveFileIds = Array.isArray(body.driveFileIds)
        ? body.driveFileIds.map((id) => String(id || '').trim()).filter(Boolean)
        : [];
      let driveDocs: DriveContextDocument[] = [];
      if (driveFileIds.length > 0) {
        const wsToken = extractWorkspaceToken(req);
        if (!wsToken) {
          res.status(401).json({
            error:
              'Conecta permisos de Google Workspace para leer los archivos de Drive seleccionados.',
            code: 'WORKSPACE_AUTH_REQUIRED',
          });
          return;
        }
        const scoped = await getScopedCrmContext(req.crmActor!);
        driveDocs = await readDriveFilesForContext(wsToken, driveFileIds, {
          actor: req.crmActor,
          allRootFolders: scoped.full.driveRootFolders || [],
          visibleClientNames: scoped.visibleClientNames,
          visibleProjectDriveUrls: scoped.data.proyectos
            .map((p) => p.driveUrl)
            .filter(Boolean),
        });
      }
      const result = await generateOutsideDeliverableWithGemini(body, driveDocs);
      res.json(result);
    } catch (error: unknown) {
      if (error instanceof DeliverableGeneratorError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      const errStatus = (error as { status?: number })?.status;
      if (errStatus === 401 || errStatus === 403) {
        res.status(401).json({
          error:
            error instanceof Error
              ? error.message
              : 'Tu sesión de Google Workspace expiró. Vuelve a conectar Drive.',
          code: 'WORKSPACE_AUTH_REQUIRED',
        });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error inesperado al generar el entregable.',
      });
    }
  });

  app.patch('/api/crm/entregables/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'entregables') && !actorHasModule(req, 'proyectos')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Entregables.' });
        return;
      }
      const actor = req.crmActor!;
      const scoped = await getScopedCrmContext(actor);
      if (!scoped.data.entregables.some((d) => d.id === req.params.id)) {
        res.status(403).json({ error: 'No tienes acceso para modificar este entregable.' });
        return;
      }
      const body = req.body || {};
      if (!actor.isAdmin && (body.folderPath !== undefined || body.rootFolderKey !== undefined)) {
        const allRootFolders = scoped.full.driveRootFolders || [];
        const reqKey = String(body.rootFolderKey || '').trim();
        const destRoot =
          (reqKey ? allRootFolders.find((f) => f.id === reqKey) : null) ||
          matchDriveRootFolderByPath(body.folderPath, allRootFolders);
        if (destRoot && !actor.allowedFolders.includes(destRoot.id)) {
          res.status(403).json({
            error: `Tu perfil no tiene permisos para mover documentos a "${destRoot.name}".`,
          });
          return;
        }
        if (!destRoot && !actor.allowedFolders.includes('clientes')) {
          res.status(403).json({ error: 'Tu perfil no tiene acceso a la carpeta Clientes.' });
          return;
        }
      }
      await updateEntregableRecord(
        req.params.id,
        {
          ...body,
          estado: body.estadoDoc ?? body.estado,
        },
        buildAuditContext(req)
      );
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Entregable ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando entregable.' });
    }
  });

  app.delete('/api/crm/entregables/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'entregables')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Entregables.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      if (!scoped.data.entregables.some((d) => d.id === req.params.id)) {
        res.status(403).json({ error: 'No tienes acceso para eliminar este entregable.' });
        return;
      }
      const deleteFromDrive = req.query.trashDrive === '1';
      const wsToken = extractWorkspaceToken(req);
      const { driveFileId } = await deleteEntregableRecord(req.params.id, buildAuditContext(req));
      if (deleteFromDrive && driveFileId && wsToken) {
        try {
          await trashDriveFile(wsToken, driveFileId);
        } catch {
          // ignore Drive trash permission errors if record already deleted
        }
      }
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Entregable ${req.params.id} eliminado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error eliminando entregable.' });
    }
  });

  // ============================================================================
  // CALENDARIO / HITOS CRUD + DIRECT GOOGLE CALENDAR SYNC
  // ============================================================================
  app.post('/api/crm/hitos', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (
        !actorHasModule(req, 'calendario') &&
        !actorHasModule(req, 'dashboard') &&
        !actorHasModule(req, 'proyectos') &&
        !actorHasModule(req, 'comunicaciones') &&
        !actorHasModule(req, 'clientes')
      ) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso para crear hitos.' });
        return;
      }
      const wsToken = extractWorkspaceToken(req);
      const payload = { ...(req.body || {}) };
      if (req.crmActor?.scope === 'assigned' && !String(payload.participantes || '').trim()) {
        payload.participantes = req.crmActor.nombre;
      }
      const auditCtx = buildAuditContext(req);
      let created = await createHitoRecord(payload, auditCtx);
      if (wsToken && created.syncCalendar !== 'Solo CRM') {
        try {
          const googleEventId = await upsertCalendarEventForHito(wsToken, created, auditCtx);
          if (googleEventId) {
            created = { ...created, googleEventId, syncCalendar: 'Sincronizado' };
          }
        } catch (err) {
          console.warn('Auto Calendar upsert skipped:', err);
        }
      }
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Hito "${created.titulo}" guardado.`, item: created, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando hito.' });
    }
  });

  app.patch('/api/crm/hitos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'calendario') && !actorHasModule(req, 'dashboard')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Calendario.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      if (!scoped.data.calendario.some((h) => h.id === req.params.id)) {
        res.status(403).json({ error: 'No tienes acceso para modificar este hito.' });
        return;
      }
      const wsToken = extractWorkspaceToken(req);
      const body = req.body || {};
      const auditCtx = buildAuditContext(req);
      const updated = await updateHitoRecord(
        req.params.id,
        {
          ...body,
          estado: body.estadoHito ?? body.estado,
          ubicacion: body.ubicacionSala ?? body.ubicacion,
        },
        auditCtx
      );
      if (updated && wsToken && updated.syncCalendar !== 'Solo CRM') {
        try {
          await upsertCalendarEventForHito(wsToken, updated, auditCtx);
        } catch (err) {
          console.warn('Auto Calendar patch skipped:', err);
        }
      }
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Hito ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando hito.' });
    }
  });

  app.delete('/api/crm/hitos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'calendario')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Calendario.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      if (!scoped.data.calendario.some((h) => h.id === req.params.id)) {
        res.status(403).json({ error: 'No tienes acceso para eliminar este hito.' });
        return;
      }
      const wsToken = extractWorkspaceToken(req);
      const { googleEventId } = await deleteHitoRecord(req.params.id, buildAuditContext(req));
      if (googleEventId && wsToken) {
        try {
          await deleteCalendarEvent(wsToken, googleEventId);
        } catch (err) {
          console.warn('Calendar delete skipped:', err);
        }
      }
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Hito ${req.params.id} eliminado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error eliminando hito.' });
    }
  });

  // ============================================================================
  // TESORERÍA CRUD (FINANZAS MODULE REQUIRED)
  // ============================================================================
  app.post('/api/crm/tesoreria', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorCanViewFinanzas(req)) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Finanzas & Pagos.' });
        return;
      }
      const created = await createTesoreriaRecord(req.body || {}, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Movimiento ${created.id} creado en Tesorería.`, item: created, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando movimiento.' });
    }
  });

  app.patch('/api/crm/tesoreria/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorCanViewFinanzas(req)) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Finanzas & Pagos.' });
        return;
      }
      await updateTesoreriaRecord(req.params.id, req.body || {}, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Movimiento ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando movimiento.' });
    }
  });

  app.delete('/api/crm/tesoreria/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorCanViewFinanzas(req)) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Finanzas & Pagos.' });
        return;
      }
      await deleteTesoreriaRecord(req.params.id, buildAuditContext(req));
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Movimiento ${req.params.id} eliminado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error eliminando movimiento.' });
    }
  });

  // ============================================================================
  // AUDIT TRAIL (GLOBAL & PER-ENTITY)
  // ============================================================================
  app.get('/api/crm/audit', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const actor = req.crmActor;
      if (!actor) {
        res.status(401).json({ error: 'Sesión inválida.' });
        return;
      }
      const rangeRaw = String(req.query.range || '1m');
      const range: AuditDateRangePreset =
        rangeRaw === '1w' || rangeRaw === '12m' ? rangeRaw : '1m';
      const actionRaw = String(req.query.action || 'all');
      const action: 'all' | AuditAction =
        actionRaw === 'create' || actionRaw === 'update' || actionRaw === 'delete'
          ? actionRaw
          : 'all';
      const entityRaw = String(req.query.entityType || 'all');
      const entityType: 'all' | AuditEntityType =
        entityRaw !== 'all' && ALLOWED_AUDIT_ENTITY_TYPES.includes(entityRaw as AuditEntityType)
          ? (entityRaw as AuditEntityType)
          : 'all';
      const search = String(req.query.search || '').slice(0, 120);

      const result = await getGlobalAuditLogs({
        actor,
        range,
        action,
        entityType,
        search,
      });
      res.json(result);
    } catch (error: unknown) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error cargando registro de auditoría.',
      });
    }
  });

  app.get('/api/crm/audit/:entityType/:entityId', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const actor = req.crmActor;
      if (!actor) {
        res.status(401).json({ error: 'Sesión inválida.' });
        return;
      }
      const entityType = String(req.params.entityType || '') as AuditEntityType;
      const entityId = String(req.params.entityId || '').trim();
      if (!ALLOWED_AUDIT_ENTITY_TYPES.includes(entityType) || !entityId) {
        res.status(400).json({ error: 'Tipo o identificador de elemento inválido.' });
        return;
      }

      if (entityType === 'tesoreria' && !actorCanViewFinanzas(req)) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Finanzas & Pagos.' });
        return;
      }

      if (!actor.isAdmin) {
        const scoped = await getScopedCrmContext(actor);
        const visibleList =
          entityType === 'proyecto'
            ? scoped.data.proyectos
            : entityType === 'cliente'
            ? scoped.data.clientes
            : entityType === 'contacto'
            ? scoped.data.contactos
            : entityType === 'comunicacion'
            ? scoped.data.comunicaciones
            : entityType === 'entregable'
            ? scoped.data.entregables
            : entityType === 'hito'
            ? scoped.data.calendario
            : scoped.data.tesoreria;
        if (!visibleList.some((row) => row.id === entityId)) {
          res.status(403).json({ error: 'No tienes acceso para consultar la auditoría de este elemento.' });
          return;
        }
      }

      const history = await getEntityAuditHistory(entityType, entityId);
      res.json(history);
    } catch (error: unknown) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error consultando auditoría del elemento.',
      });
    }
  });

  // ============================================================================
  // CATALOG VARIABLES
  // ============================================================================
  app.put('/api/crm/catalog', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede modificar Variables & Catálogo.' });
        return;
      }
      const columns = Array.isArray(req.body?.columns) ? req.body.columns : [];
      const sheetOptions = req.body?.sheetOptions || {};
      await saveCatalogVariablesRecord(columns, sheetOptions);
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: 'Variables de Parámetros & Catálogo guardadas.', data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error guardando catálogo.' });
    }
  });

  // ============================================================================
  // ROLE PROFILES & MODULE PERMISSIONS
  // ============================================================================
  app.get('/api/crm/role-profiles', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const profiles = await getOrInitializeRoleProfiles();
      res.json({
        profiles,
        isAdmin: Boolean(req.isAuthorizedAdmin),
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error cargando perfiles.',
      });
    }
  });

  app.post('/api/crm/role-profiles', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede crear perfiles.' });
        return;
      }
      const profiles = await saveRoleProfile({
        name: String(req.body?.name || ''),
        description: String(req.body?.description || ''),
        scope: req.body?.scope === 'all' ? 'all' : 'assigned',
        canViewCompanyInbox: Boolean(req.body?.canViewCompanyInbox),
        canUseAgent: Boolean(req.body?.canUseAgent),
        modules: Array.isArray(req.body?.modules) ? req.body.modules : [],
        allowedFolders: Array.isArray(req.body?.allowedFolders) ? req.body.allowedFolders : undefined,
      });
      res.json({
        profiles,
        message: 'Perfil creado y permisos guardados.',
      });
    } catch (error: unknown) {
      if (error instanceof UserAccessError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error creando perfil.',
      });
    }
  });

  app.put('/api/crm/role-profiles/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede editar permisos de perfiles.' });
        return;
      }
      const id = decodeURIComponent(req.params.id || '').trim();
      const profiles = await saveRoleProfile({
        id,
        name: String(req.body?.name || id),
        description: req.body?.description !== undefined ? String(req.body.description) : undefined,
        scope: req.body?.scope === 'all' ? 'all' : 'assigned',
        canViewCompanyInbox:
          typeof req.body?.canViewCompanyInbox === 'boolean'
            ? req.body.canViewCompanyInbox
            : undefined,
        canUseAgent:
          typeof req.body?.canUseAgent === 'boolean'
            ? req.body.canUseAgent
            : undefined,
        modules: Array.isArray(req.body?.modules) ? req.body.modules : [],
        allowedFolders: Array.isArray(req.body?.allowedFolders) ? req.body.allowedFolders : undefined,
      });
      res.json({
        profiles,
        message: `Permisos del perfil "${id}" actualizados.`,
      });
    } catch (error: unknown) {
      if (error instanceof UserAccessError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error actualizando perfil.',
      });
    }
  });

  app.delete('/api/crm/role-profiles/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede eliminar perfiles.' });
        return;
      }
      const id = decodeURIComponent(req.params.id || '').trim();
      const profiles = await deleteRoleProfile(id);
      res.json({
        profiles,
        message: `Perfil "${id}" eliminado.`,
      });
    } catch (error: unknown) {
      if (error instanceof UserAccessError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error eliminando perfil.',
      });
    }
  });

  // ============================================================================
  // DRIVE ROOT FOLDERS & FOLDER ACCESS PERMISSIONS
  // ============================================================================
  app.get('/api/crm/drive-folders', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const folders = await getOrInitializeDriveRootFolders();
      if (req.isAuthorizedAdmin) {
        const profiles = await getOrInitializeRoleProfiles(folders);
        res.json({ folders, profiles, isAdmin: true });
        return;
      }
      const allowedSet = new Set(req.crmActor?.allowedFolders || []);
      res.json({
        folders: folders.filter((f) => allowedSet.has(f.id)),
        isAdmin: false,
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error cargando carpetas raíz.',
      });
    }
  });

  app.post('/api/crm/drive-folders', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede crear carpetas raíz.' });
        return;
      }
      const { folders, profiles } = await saveDriveRootFolder({
        name: String(req.body?.name || ''),
        description: String(req.body?.description || ''),
        kind: req.body?.kind === 'clients' ? 'clients' : 'drive_folder',
        driveUrlOrId: String(req.body?.driveUrlOrId || req.body?.driveUrl || ''),
        grantToProfiles: Array.isArray(req.body?.grantToProfiles) ? req.body.grantToProfiles : undefined,
      });
      const data = await getScopedCrmData(req.crmActor!);
      res.json({
        folders,
        profiles,
        data,
        message: `Carpeta raíz "${req.body?.name}" configurada.`,
      });
    } catch (error: unknown) {
      if (error instanceof UserAccessError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error creando carpeta raíz.',
      });
    }
  });

  app.put('/api/crm/drive-folders/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede editar carpetas raíz.' });
        return;
      }
      const id = decodeURIComponent(req.params.id || '').trim();
      const { folders, profiles } = await saveDriveRootFolder({
        id,
        name: String(req.body?.name || id),
        description: req.body?.description !== undefined ? String(req.body.description) : undefined,
        driveUrlOrId:
          req.body?.driveUrlOrId !== undefined
            ? String(req.body.driveUrlOrId || '')
            : req.body?.driveUrl !== undefined
            ? String(req.body.driveUrl || '')
            : undefined,
        grantToProfiles: Array.isArray(req.body?.grantToProfiles) ? req.body.grantToProfiles : undefined,
      });
      const data = await getScopedCrmData(req.crmActor!);
      res.json({
        folders,
        profiles,
        data,
        message: 'Carpeta raíz actualizada.',
      });
    } catch (error: unknown) {
      if (error instanceof UserAccessError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error actualizando carpeta raíz.',
      });
    }
  });

  app.put('/api/crm/drive-folders/:id/access', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede modificar accesos de carpetas.' });
        return;
      }
      const id = decodeURIComponent(req.params.id || '').trim();
      const allowedProfileIds = Array.isArray(req.body?.allowedProfileIds)
        ? req.body.allowedProfileIds.map((x: unknown) => String(x || ''))
        : [];
      const { folders, profiles } = await updateFolderProfileAccess(id, allowedProfileIds);
      const data = await getScopedCrmData(req.crmActor!);
      res.json({
        folders,
        profiles,
        data,
        message: 'Permisos de carpeta actualizados.',
      });
    } catch (error: unknown) {
      if (error instanceof UserAccessError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error actualizando permisos de carpeta.',
      });
    }
  });

  app.delete('/api/crm/drive-folders/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede eliminar carpetas raíz.' });
        return;
      }
      const id = decodeURIComponent(req.params.id || '').trim();
      const { folders, profiles } = await deleteDriveRootFolder(id);
      const data = await getScopedCrmData(req.crmActor!);
      res.json({
        folders,
        profiles,
        data,
        message: 'Carpeta raíz eliminada.',
      });
    } catch (error: unknown) {
      if (error instanceof UserAccessError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error eliminando carpeta raíz.',
      });
    }
  });

  // ============================================================================
  // AUTHORIZED USERS ACCESS CONTROL
  // ============================================================================
  app.get('/api/crm/authorized-users', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const actorEmail = (req.dbUser?.email || req.user?.email || '').trim().toLowerCase();
      const [users, profiles] = await Promise.all([
        getOrInitializeAuthorizedUsers(actorEmail, req.dbUser?.nombre),
        getOrInitializeRoleProfiles(),
      ]);
      const isAdmin = Boolean(req.isAuthorizedAdmin);
      const visibleUsers = isAdmin
        ? users
        : users.filter((u) => u.email.trim().toLowerCase() === actorEmail);
      res.json({
        users: visibleUsers,
        profiles,
        isAdmin,
        currentEmail: actorEmail,
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error leyendo usuarios autorizados.',
      });
    }
  });

  app.post('/api/crm/authorized-users', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede autorizar nuevos usuarios.' });
        return;
      }
      const actorEmail = req.dbUser?.email || req.user?.email || '';
      const email = String(req.body?.email || '').trim();
      const nombre = String(req.body?.nombre || '').trim();
      const rol = String(req.body?.rol || 'Consultor').trim();
      const users = await addAuthorizedUser(actorEmail, { email, nombre, rol });
      res.json({
        users,
        message: `Usuario ${email.toLowerCase()} autorizado con perfil ${rol}.`,
      });
    } catch (error: unknown) {
      if (error instanceof UserAccessError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error autorizando usuario.',
      });
    }
  });

  app.post('/api/crm/authorized-users/welcome-email', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede enviar correos de bienvenida.' });
        return;
      }
      const wsToken = extractWorkspaceToken(req);
      if (!wsToken) {
        res.status(400).json({ error: 'Falta permiso de Gmail en esta sesión. Conecta Google Workspace primero.' });
        return;
      }
      const actorEmail = req.dbUser?.email || req.user?.email || '';
      const targetEmail = String(req.body?.email || '').trim().toLowerCase();
      if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
        res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
        return;
      }

      const [users, profiles] = await Promise.all([
        getOrInitializeAuthorizedUsers(actorEmail, req.dbUser?.nombre),
        getOrInitializeRoleProfiles(),
      ]);
      const authorizedEntry = isEmailAuthorized(targetEmail, users);
      if (!authorizedEntry) {
        res.status(404).json({ error: `El correo ${targetEmail} no está en la lista de usuarios autorizados.` });
        return;
      }

      const profile =
        profiles.find((p) => p.id === authorizedEntry.rol) ||
        profiles.find((p) => p.name.toLowerCase() === authorizedEntry.rol.toLowerCase()) ||
        profiles[0];

      const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
      const fallbackHost = req.get('host') ? `${req.protocol}://${req.get('host')}` : '';
      const appUrl = String(req.body?.appUrl || rawOrigin || fallbackHost || '').trim();

      await sendUserWelcomeEmail(wsToken, {
        to: authorizedEntry.email,
        recipientName: String(req.body?.nombre || authorizedEntry.nombre || '').trim(),
        roleName: profile?.name || authorizedEntry.rol,
        roleDescription: profile?.description || '',
        scope: profile?.scope === 'all' ? 'all' : 'assigned',
        modules: profile?.modules || ['dashboard', 'proyectos', 'clientes', 'comunicaciones', 'entregables', 'calendario'],
        canUseAgent: Boolean(profile?.canUseAgent || profile?.isAdmin),
        appUrl,
        inviterName: req.dbUser?.nombre || req.user?.name || 'Equipo Outside Co.',
        inviterEmail: actorEmail,
        subject: typeof req.body?.subject === 'string' ? req.body.subject : undefined,
        customNote: typeof req.body?.customNote === 'string' ? req.body.customNote : undefined,
      });

      res.json({
        message: `Correo de bienvenida enviado vía Gmail a ${authorizedEntry.email}.`,
      });
    } catch (error: unknown) {
      const status = (error as { status?: number })?.status;
      res.status(status === 401 || status === 403 ? 401 : 500).json({
        error: error instanceof Error ? error.message : 'Error enviando correo de bienvenida vía Gmail.',
      });
    }
  });

  app.patch('/api/crm/authorized-users', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede modificar roles.' });
        return;
      }
      const actorEmail = req.dbUser?.email || req.user?.email || '';
      const email = String(req.body?.email || '').trim();
      const rol = String(req.body?.rol || 'Consultor').trim();
      const users = await updateAuthorizedUserRole(actorEmail, email, rol);
      res.json({
        users,
        message: `Perfil de ${email.toLowerCase()} actualizado a ${rol}.`,
      });
    } catch (error: unknown) {
      if (error instanceof UserAccessError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error actualizando perfil de usuario.',
      });
    }
  });

  app.delete('/api/crm/authorized-users/:email', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede revocar accesos.' });
        return;
      }
      const actorEmail = req.dbUser?.email || req.user?.email || '';
      const targetEmail = decodeURIComponent(req.params.email || '').trim();
      const users = await removeAuthorizedUser(actorEmail, targetEmail);
      res.json({
        users,
        message: `Acceso revocado para ${targetEmail.toLowerCase()}.`,
      });
    } catch (error: unknown) {
      if (error instanceof UserAccessError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error revocando usuario.',
      });
    }
  });

  // ============================================================================
  // GOOGLE WORKSPACE DIRECT OAUTH ROUTES (GMAIL, DRIVE, CALENDAR)
  // ============================================================================
  app.post('/api/workspace/gmail/sync', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'comunicaciones')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Comunicaciones.' });
        return;
      }
      const wsToken = extractWorkspaceToken(req);
      if (!wsToken) {
        res.status(400).json({ error: 'Falta permiso de Google Workspace en esta sesión.' });
        return;
      }
      const result = await syncGmailMessagesToDb(
        wsToken,
        req.dbUser?.email || req.user?.email || '',
        req.body || {},
        req.crmActor
      );
      res.json(result);
    } catch (error: unknown) {
      const status = (error as { status?: number })?.status;
      res.status(status === 401 || status === 403 ? 401 : 500).json({
        error: error instanceof Error ? error.message : 'Error sincronizando Gmail.',
      });
    }
  });

  app.post('/api/workspace/gmail/send', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (
        !actorHasModule(req, 'comunicaciones') &&
        !actorHasModule(req, 'clientes') &&
        !actorHasModule(req, 'proyectos') &&
        !actorHasModule(req, 'dashboard')
      ) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso para enviar correos.' });
        return;
      }
      const wsToken = extractWorkspaceToken(req);
      if (!wsToken) {
        res.status(400).json({ error: 'Falta permiso de Google Workspace en esta sesión.' });
        return;
      }
      await sendGmailMessage(wsToken, {
        to: String(req.body?.to || ''),
        cc: String(req.body?.cc || ''),
        subject: String(req.body?.subject || ''),
        body: String(req.body?.body || ''),
      });
      await createComunicacionRecord(
        {
          fecha: new Date().toISOString().slice(0, 10),
          cliente: String(req.body?.cliente || ''),
          proyecto: String(req.body?.proyecto || ''),
          canal: 'Email',
          sentido: 'generado',
          participantes: String(req.body?.to || ''),
          resumen: `[Enviado vía Gmail] ${String(req.body?.subject || '')} — ${String(req.body?.body || '').slice(0, 140)}`,
          acuerdos: 'Correo enviado directamente desde CRM Outside Co.',
          proximaAccion: String(req.body?.proximaAccion || ''),
          responsable: req.dbUser?.nombre || '',
          fechaLimite: new Date().toISOString().slice(0, 10),
          estadoRevision: 'aprobado',
          origenIngesta: 'gmail',
          ownerEmail: req.crmActor?.email || '',
        },
        buildAuditContext(req, 'gmail')
      );
      const data = await getScopedCrmData(req.crmActor!);
      res.json({ message: `Correo enviado vía Gmail a ${req.body?.to} y registrado en Bitácora.`, data });
    } catch (error: unknown) {
      const status = (error as { status?: number })?.status;
      res.status(status === 401 || status === 403 ? 401 : 500).json({
        error: error instanceof Error ? error.message : 'Error enviando correo vía Gmail.',
      });
    }
  });

  app.post('/api/workspace/drive/list', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'entregables') && !actorHasModule(req, 'proyectos')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Entregables & Drive.' });
        return;
      }
      const wsToken = extractWorkspaceToken(req);
      if (!wsToken) {
        res.status(400).json({ error: 'Falta permiso de Google Workspace en esta sesión.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      const listing = await listDriveFolderItems(wsToken, {
        ...(req.body || {}),
        actor: req.crmActor,
        allRootFolders: scoped.full.driveRootFolders || [],
        visibleClientNames: scoped.visibleClientNames,
        visibleProjectDriveUrls: scoped.data.proyectos.map((p) => p.driveUrl).filter(Boolean),
      });
      res.json(listing);
    } catch (error: unknown) {
      const errObj = error as { status?: number; code?: string };
      if (errObj?.code === 'FOLDER_FORBIDDEN') {
        res.status(403).json({
          error: error instanceof Error ? error.message : 'No tienes acceso a esta carpeta.',
        });
        return;
      }
      res.status(errObj?.status === 401 || errObj?.status === 403 ? 401 : 500).json({
        error: error instanceof Error ? error.message : 'Error listando Google Drive.',
      });
    }
  });

  app.post('/api/workspace/drive/read-json', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'entregables') && !actorHasModule(req, 'proyectos')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Entregables & Drive.' });
        return;
      }
      const wsToken = extractWorkspaceToken(req);
      if (!wsToken) {
        res.status(401).json({
          error: 'Tu sesión de Google Workspace expiró. Vuelve a conectar Drive.',
          code: 'WORKSPACE_AUTH_REQUIRED',
        });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      const result = await readDriveJsonFile(wsToken, String(req.body?.fileId || ''), {
        actor: req.crmActor,
        allRootFolders: scoped.full.driveRootFolders || [],
        visibleClientNames: scoped.visibleClientNames,
        visibleProjectDriveUrls: scoped.data.proyectos.map((p) => p.driveUrl).filter(Boolean),
      });
      res.json(result);
    } catch (error: unknown) {
      const errObj = error as { status?: number; code?: string };
      if (errObj?.code === 'FOLDER_FORBIDDEN') {
        res.status(403).json({
          error: error instanceof Error ? error.message : 'No tienes permisos sobre este archivo.',
        });
        return;
      }
      if (errObj?.status === 401 || errObj?.status === 403) {
        res.status(401).json({
          error: error instanceof Error ? error.message : 'Tu sesión de Google Workspace expiró.',
          code: 'WORKSPACE_AUTH_REQUIRED',
        });
        return;
      }
      res.status(errObj?.status || 500).json({
        error: error instanceof Error ? error.message : 'No se pudo leer el JSON Maestro desde Google Drive.',
      });
    }
  });

  app.post('/api/workspace/drive/save-master-json', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'entregables') && !actorHasModule(req, 'proyectos')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Entregables & Drive.' });
        return;
      }
      const wsToken = extractWorkspaceToken(req);
      if (!wsToken) {
        res.status(401).json({
          error: 'Tu sesión de Google Workspace expiró. Vuelve a conectar Drive.',
          code: 'WORKSPACE_AUTH_REQUIRED',
        });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      const body = req.body || {};
      const result = await saveMasterJsonToDrive(wsToken, {
        clientName: String(body.clientName || ''),
        fileName: typeof body.fileName === 'string' ? body.fileName : undefined,
        folderId: typeof body.folderId === 'string' ? body.folderId : undefined,
        projectDriveUrl: typeof body.projectDriveUrl === 'string' ? body.projectDriveUrl : undefined,
        existingFileId: typeof body.existingFileId === 'string' ? body.existingFileId : undefined,
        confirmOverwrite: body.confirmOverwrite === true,
        masterJson: body.masterJson,
        actor: req.crmActor,
        allRootFolders: scoped.full.driveRootFolders || [],
        visibleClientNames: scoped.visibleClientNames,
        visibleProjectDriveUrls: scoped.data.proyectos.map((p) => p.driveUrl).filter(Boolean),
      });
      res.json(result);
    } catch (error: unknown) {
      const errObj = error as { status?: number; code?: string };
      if (errObj?.code === 'FOLDER_FORBIDDEN') {
        res.status(403).json({
          error: error instanceof Error ? error.message : 'No tienes permisos para guardar en esta carpeta.',
        });
        return;
      }
      if (errObj?.status === 401 || errObj?.status === 403) {
        res.status(401).json({
          error: error instanceof Error ? error.message : 'Tu sesión de Google Workspace expiró.',
          code: 'WORKSPACE_AUTH_REQUIRED',
        });
        return;
      }
      res.status(errObj?.status || 500).json({
        error: error instanceof Error ? error.message : 'Error guardando JSON Maestro en Google Drive.',
      });
    }
  });

  app.post('/api/workspace/drive/sync', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'entregables') && !actorHasModule(req, 'proyectos')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Entregables & Drive.' });
        return;
      }
      const wsToken = extractWorkspaceToken(req);
      if (!wsToken) {
        res.status(400).json({ error: 'Falta permiso de Google Workspace en esta sesión.' });
        return;
      }
      const scoped = await getScopedCrmContext(req.crmActor!);
      const clienteFilter = req.body?.cliente ? String(req.body.cliente).trim() : '';
      if (
        clienteFilter &&
        req.crmActor &&
        !req.crmActor.isAdmin &&
        req.crmActor.scope === 'assigned' &&
        !scoped.visibleClientNames.has(clienteFilter.toLowerCase())
      ) {
        res.status(403).json({ error: 'No tienes acceso para sincronizar carpetas de este cliente.' });
        return;
      }
      const result = await syncDriveFilesToDb(
        wsToken,
        req.dbUser?.nombre || 'Consultor Outside',
        clienteFilter || undefined,
        req.crmActor,
        {
          allRootFolders: scoped.full.driveRootFolders || [],
          visibleClientNames: scoped.visibleClientNames,
          visibleProjectIds: scoped.visibleProjectIds,
        }
      );
      res.json(result);
    } catch (error: unknown) {
      const status = (error as { status?: number })?.status;
      res.status(status === 401 || status === 403 ? 401 : 500).json({
        error: error instanceof Error ? error.message : 'Error sincronizando Google Drive.',
      });
    }
  });

  app.post('/api/workspace/calendar/sync', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!actorHasModule(req, 'calendario') && !actorHasModule(req, 'dashboard')) {
        res.status(403).json({ error: 'Tu perfil no tiene acceso al módulo de Calendario & Hitos.' });
        return;
      }
      const wsToken = extractWorkspaceToken(req);
      if (!wsToken) {
        res.status(400).json({ error: 'Falta permiso de Google Workspace en esta sesión.' });
        return;
      }
      const result = await syncCalendarBidirectional(wsToken, req.crmActor);
      res.json(result);
    } catch (error: unknown) {
      const status = (error as { status?: number })?.status;
      res.status(status === 401 || status === 403 ? 401 : 500).json({
        error: error instanceof Error ? error.message : 'Error sincronizando Google Calendar.',
      });
    }
  });

  // ============================================================================
  // SIWA AI AGENT (GEMINI SERVER-SIDE WITH RBAC & EXPLICIT CONFIRMATIONS)
  // ============================================================================
  app.post('/api/agent/chat', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const actor = req.crmActor;
      const uid = req.user?.uid;
      if (!actor || !uid) {
        res.status(401).json({ error: 'Sesión inválida.' });
        return;
      }
      if (!actor.isAdmin && !actor.canUseAgent) {
        res.status(403).json({
          error: 'Tu perfil no tiene habilitado el acceso al asistente IA (Siwa).',
        });
        return;
      }
      if (!checkAgentRateLimit(uid)) {
        res.status(429).json({
          error: 'Has enviado muchas consultas a Siwa en poco tiempo. Espera unos minutos.',
        });
        return;
      }

      const message = String(req.body?.message || '');
      const history = Array.isArray(req.body?.history) ? req.body.history : [];
      const activeView = typeof req.body?.activeView === 'string' ? (req.body.activeView as NavViewId) : undefined;

      const result = await runSiwaChatTurn({
        uid,
        actor,
        message,
        history,
        activeView,
      });
      res.json(result);
    } catch (error: unknown) {
      if (error instanceof SiwaAgentError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'No se pudo procesar tu consulta con Siwa.',
      });
    }
  });

  app.post('/api/agent/confirm', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const actor = req.crmActor;
      const uid = req.user?.uid;
      if (!actor || !uid) {
        res.status(401).json({ error: 'Sesión inválida.' });
        return;
      }
      if (!actor.isAdmin && !actor.canUseAgent) {
        res.status(403).json({
          error: 'Tu perfil no tiene habilitado el acceso al asistente IA (Siwa).',
        });
        return;
      }

      const proposalId = String(req.body?.proposalId || '').trim();
      const action = req.body?.action === 'cancel' ? 'cancel' : 'confirm';
      if (!proposalId) {
        res.status(400).json({ error: 'Falta el identificador de la propuesta a confirmar.' });
        return;
      }

      const result = await executeConfirmedSiwaProposal({
        proposalId,
        action,
        uid,
        actor,
        workspaceToken: extractWorkspaceToken(req),
      });
      res.json(result);
    } catch (error: unknown) {
      if (error instanceof SiwaAgentError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'No se pudo ejecutar la acción confirmada.',
      });
    }
  });

  // ============================================================================
  // VITE / STATIC SERVING
  // ============================================================================
  const port = Number(process.env.PORT || 3000);

  app.use('/downloads', express.static(path.resolve(process.cwd(), 'public/downloads')));

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
