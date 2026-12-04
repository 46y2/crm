import crypto from 'crypto';
import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { AuthRequest, requireAuth } from './src/middleware/auth.ts';
import {
  addAuthorizedUser,
  getOrInitializeAuthorizedUsers,
  removeAuthorizedUser,
  updateAuthorizedUserRole,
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
  getFullCrmData,
  getOrCreateWebhookKey,
  importCrmSnapshot,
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
  sendGmailMessage,
  syncCalendarBidirectional,
  syncDriveFilesToDb,
  syncGmailMessagesToDb,
  trashDriveFile,
  uploadFileToDrive,
  upsertCalendarEventForHito,
} from './src/services/workspaceServer.ts';
import { normalizeProfilePhotoUrl, sanitizeHttpsUrl } from './src/services/api.ts';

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // ============================================================================
  // AUTH & USER PROFILE
  // ============================================================================
  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    res.json({
      user: {
        email: req.dbUser?.email || req.user?.email || '',
        nombre: req.dbUser?.nombre || 'Usuario Outside',
        rol: req.dbUser?.rol || 'Consultor Outside',
        fotoUrl: req.dbUser?.fotoUrl || '',
      },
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
      const updated = await updateUserProfile(uid, nombre, fotoUrl);
      res.json({
        user: {
          email: updated?.email || req.user?.email || '',
          nombre: updated?.nombre || nombre,
          rol: updated?.rol || 'Consultor Outside',
          fotoUrl: updated?.fotoUrl ?? fotoUrl,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando perfil.' });
    }
  });

  // ============================================================================
  // CRM DATA & MIGRATION IMPORTER
  // ============================================================================
  app.get('/api/crm/data', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const data = await getFullCrmData();
      res.json({
        data,
        user: req.dbUser
          ? {
              email: req.dbUser.email,
              nombre: req.dbUser.nombre,
              rol: req.dbUser.rol,
              fotoUrl: req.dbUser.fotoUrl,
            }
          : undefined,
      });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error leyendo datos del CRM.' });
    }
  });

  app.post('/api/crm/import', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const snapshot = req.body?.snapshot || req.body;
      if (!snapshot || typeof snapshot !== 'object') {
        res.status(400).json({ error: 'Snapshot de datos inválido.' });
        return;
      }
      const result = await importCrmSnapshot(snapshot);
      const data = await getFullCrmData();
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
  app.get('/api/crm/webhook-key', requireAuth, async (_req: AuthRequest, res: Response) => {
    try {
      const webhookKey = await getOrCreateWebhookKey();
      res.json({ webhookKey });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error obteniendo webhookKey.' });
    }
  });

  app.post('/api/crm/webhook-key/rotate', requireAuth, async (_req: AuthRequest, res: Response) => {
    try {
      const webhookKey = await rotateWebhookKey();
      res.json({ webhookKey });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error rotando webhookKey.' });
    }
  });

  app.post('/api/webhooks/lead', async (req: Request, res: Response) => {
    try {
      const providedKey = String(
        req.body?.webhookKey || req.headers['x-webhook-key'] || ''
      ).trim();
      const expectedKey = await getOrCreateWebhookKey();
      if (!providedKey || !safeEqualHex(providedKey, expectedKey)) {
        res.status(401).json({ error: 'Webhook key inválida.' });
        return;
      }

      const body = req.body || {};
      const nombre = String(body.nombre || body.name || body.remitente || '').trim();
      const email = String(body.email || body.correo || '').trim();
      const empresa = String(body.empresa || body.cliente || '').trim();
      const mensaje = String(body.mensaje || body.resumen || '').trim();
      const canal = String(body.canal || 'Web').trim();
      const extRaw = String(body.externalId || '').trim();
      const externalId =
        extRaw ||
        `web:${crypto
          .createHash('sha256')
          .update(`${email}|${empresa}|${mensaje.slice(0, 120)}`)
          .digest('hex')
          .slice(0, 24)}`;

      const created = await createComunicacionRecord({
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
        asunto: String(body.asunto || `Nuevo contacto Web${empresa ? ` · ${empresa}` : ''}`),
        urlOrigen: sanitizeHttpsUrl(body.urlOrigen || ''),
      });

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
      const created = await createProyectoRecord(req.body || {});
      const data = await getFullCrmData();
      res.json({ message: `Proyecto ${created.id} creado.`, item: created, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando proyecto.' });
    }
  });

  app.patch('/api/crm/proyectos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await updateProyectoRecord(req.params.id, req.body || {});
      const data = await getFullCrmData();
      res.json({ message: `Proyecto ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando proyecto.' });
    }
  });

  app.delete('/api/crm/proyectos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await deleteProyectoRecord(req.params.id);
      const data = await getFullCrmData();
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
      const created = await createClienteRecord(req.body || {});
      const data = await getFullCrmData();
      res.json({ message: `Cliente ${created.empresa} agregado.`, item: created, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando cliente.' });
    }
  });

  app.patch('/api/crm/clientes/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await updateClienteRecord(req.params.id, req.body || {});
      const data = await getFullCrmData();
      res.json({ message: `Cliente ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando cliente.' });
    }
  });

  app.delete('/api/crm/clientes/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await deleteClienteRecord(req.params.id);
      const data = await getFullCrmData();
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
      const created = await createContactoRecord(req.body || {});
      const data = await getFullCrmData();
      res.json({ message: `Contacto ${created.nombre} agregado.`, item: created, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando contacto.' });
    }
  });

  app.patch('/api/crm/contactos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await updateContactoRecord(req.params.id, req.body || {});
      const data = await getFullCrmData();
      res.json({ message: `Contacto ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando contacto.' });
    }
  });

  app.delete('/api/crm/contactos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await deleteContactoRecord(req.params.id);
      const data = await getFullCrmData();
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
      const created = await createComunicacionRecord(req.body || {});
      const data = await getFullCrmData();
      res.json({
        message:
          created.estadoRevision === 'por_revisar'
            ? 'Comunicación ingresada a bandeja "A revisar".'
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
      await updateComunicacionRecord(req.params.id, req.body || {});
      const data = await getFullCrmData();
      res.json({ message: `Registro ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando comunicación.' });
    }
  });

  app.delete('/api/crm/comunicaciones/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await deleteComunicacionRecord(req.params.id);
      const data = await getFullCrmData();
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
      const body = req.body || {};
      const wsToken = extractWorkspaceToken(req);
      let driveUrl = sanitizeHttpsUrl(body.driveUrl || '');
      let previewUrl = '';
      let driveFileId = String(body.driveFileId || '').trim();
      let mimeType = String(body.fileMimeType || body.mimeType || '').trim();

      if (body.fileBase64 && body.fileName && wsToken) {
        const uploaded = await uploadFileToDrive(wsToken, {
          fileName: String(body.fileName),
          fileMimeType: mimeType || 'application/octet-stream',
          fileBase64: String(body.fileBase64),
          folderId: body.folderId ? String(body.folderId) : undefined,
          projectDriveUrl: body.projectDriveUrl ? String(body.projectDriveUrl) : undefined,
        });
        driveUrl = uploaded.driveUrl;
        previewUrl = uploaded.previewUrl;
        driveFileId = uploaded.driveFileId;
        mimeType = uploaded.mimeType;
      }

      const created = await createEntregableRecord({
        ...body,
        estado: body.estadoDoc || body.estado || 'Borrador',
        driveUrl,
        previewUrl,
        driveFileId: driveFileId || undefined,
        mimeType,
      });
      const data = await getFullCrmData();
      res.json({ message: `Documento "${created.titulo}" registrado.`, item: created, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando entregable.' });
    }
  });

  app.patch('/api/crm/entregables/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const body = req.body || {};
      await updateEntregableRecord(req.params.id, {
        ...body,
        estado: body.estadoDoc ?? body.estado,
      });
      const data = await getFullCrmData();
      res.json({ message: `Entregable ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando entregable.' });
    }
  });

  app.delete('/api/crm/entregables/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const deleteFromDrive = req.query.trashDrive === '1';
      const wsToken = extractWorkspaceToken(req);
      const { driveFileId } = await deleteEntregableRecord(req.params.id);
      if (deleteFromDrive && driveFileId && wsToken) {
        try {
          await trashDriveFile(wsToken, driveFileId);
        } catch {
          // ignore Drive trash permission errors if record already deleted
        }
      }
      const data = await getFullCrmData();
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
      const wsToken = extractWorkspaceToken(req);
      let created = await createHitoRecord(req.body || {});
      if (wsToken && created.syncCalendar !== 'Solo CRM') {
        try {
          const googleEventId = await upsertCalendarEventForHito(wsToken, created);
          if (googleEventId) {
            created = { ...created, googleEventId, syncCalendar: 'Sincronizado' };
          }
        } catch (err) {
          console.warn('Auto Calendar upsert skipped:', err);
        }
      }
      const data = await getFullCrmData();
      res.json({ message: `Hito "${created.titulo}" guardado.`, item: created, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando hito.' });
    }
  });

  app.patch('/api/crm/hitos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const wsToken = extractWorkspaceToken(req);
      const body = req.body || {};
      const updated = await updateHitoRecord(req.params.id, {
        ...body,
        estado: body.estadoHito ?? body.estado,
        ubicacion: body.ubicacionSala ?? body.ubicacion,
      });
      if (updated && wsToken && updated.syncCalendar !== 'Solo CRM') {
        try {
          await upsertCalendarEventForHito(wsToken, updated);
        } catch (err) {
          console.warn('Auto Calendar patch skipped:', err);
        }
      }
      const data = await getFullCrmData();
      res.json({ message: `Hito ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando hito.' });
    }
  });

  app.delete('/api/crm/hitos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const wsToken = extractWorkspaceToken(req);
      const { googleEventId } = await deleteHitoRecord(req.params.id);
      if (googleEventId && wsToken) {
        try {
          await deleteCalendarEvent(wsToken, googleEventId);
        } catch (err) {
          console.warn('Calendar delete skipped:', err);
        }
      }
      const data = await getFullCrmData();
      res.json({ message: `Hito ${req.params.id} eliminado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error eliminando hito.' });
    }
  });

  // ============================================================================
  // TESORERÍA CRUD
  // ============================================================================
  app.post('/api/crm/tesoreria', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const created = await createTesoreriaRecord(req.body || {});
      const data = await getFullCrmData();
      res.json({ message: `Movimiento ${created.id} creado en Tesorería.`, item: created, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error creando movimiento.' });
    }
  });

  app.patch('/api/crm/tesoreria/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await updateTesoreriaRecord(req.params.id, req.body || {});
      const data = await getFullCrmData();
      res.json({ message: `Movimiento ${req.params.id} actualizado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error actualizando movimiento.' });
    }
  });

  app.delete('/api/crm/tesoreria/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await deleteTesoreriaRecord(req.params.id);
      const data = await getFullCrmData();
      res.json({ message: `Movimiento ${req.params.id} eliminado.`, data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error eliminando movimiento.' });
    }
  });

  // ============================================================================
  // CATALOG VARIABLES
  // ============================================================================
  app.put('/api/crm/catalog', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const columns = Array.isArray(req.body?.columns) ? req.body.columns : [];
      const sheetOptions = req.body?.sheetOptions || {};
      await saveCatalogVariablesRecord(columns, sheetOptions);
      const data = await getFullCrmData();
      res.json({ message: 'Variables de Parámetros & Catálogo guardadas.', data });
    } catch (error: unknown) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Error guardando catálogo.' });
    }
  });

  // ============================================================================
  // AUTHORIZED USERS ACCESS CONTROL
  // ============================================================================
  app.get('/api/crm/authorized-users', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const actorEmail = req.dbUser?.email || req.user?.email || '';
      const users = await getOrInitializeAuthorizedUsers(actorEmail, req.dbUser?.nombre);
      res.json({
        users,
        isAdmin: Boolean(req.isAuthorizedAdmin),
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
      const rol = req.body?.rol === 'Admin' ? 'Admin' : 'Consultor';
      const users = await addAuthorizedUser(actorEmail, { email, nombre, rol });
      res.json({
        users,
        message: `Usuario ${email.toLowerCase()} autorizado como ${rol}.`,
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

  app.patch('/api/crm/authorized-users', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.isAuthorizedAdmin) {
        res.status(403).json({ error: 'Solo un administrador puede modificar roles.' });
        return;
      }
      const actorEmail = req.dbUser?.email || req.user?.email || '';
      const email = String(req.body?.email || '').trim();
      const rol = req.body?.rol === 'Admin' ? 'Admin' : 'Consultor';
      const users = await updateAuthorizedUserRole(actorEmail, email, rol);
      res.json({
        users,
        message: `Rol de ${email.toLowerCase()} actualizado a ${rol}.`,
      });
    } catch (error: unknown) {
      if (error instanceof UserAccessError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Error actualizando rol de usuario.',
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
      const wsToken = extractWorkspaceToken(req);
      if (!wsToken) {
        res.status(400).json({ error: 'Falta permiso de Google Workspace en esta sesión.' });
        return;
      }
      const result = await syncGmailMessagesToDb(wsToken, req.dbUser?.email || req.user?.email || '', req.body || {});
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
      await createComunicacionRecord({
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
      });
      const data = await getFullCrmData();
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
      const wsToken = extractWorkspaceToken(req);
      if (!wsToken) {
        res.status(400).json({ error: 'Falta permiso de Google Workspace en esta sesión.' });
        return;
      }
      const listing = await listDriveFolderItems(wsToken, req.body || {});
      res.json(listing);
    } catch (error: unknown) {
      const status = (error as { status?: number })?.status;
      res.status(status === 401 || status === 403 ? 401 : 500).json({
        error: error instanceof Error ? error.message : 'Error listando Google Drive.',
      });
    }
  });

  app.post('/api/workspace/drive/sync', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const wsToken = extractWorkspaceToken(req);
      if (!wsToken) {
        res.status(400).json({ error: 'Falta permiso de Google Workspace en esta sesión.' });
        return;
      }
      const result = await syncDriveFilesToDb(
        wsToken,
        req.dbUser?.nombre || 'Consultor Outside',
        req.body?.cliente ? String(req.body.cliente) : undefined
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
      const wsToken = extractWorkspaceToken(req);
      if (!wsToken) {
        res.status(400).json({ error: 'Falta permiso de Google Workspace en esta sesión.' });
        return;
      }
      const result = await syncCalendarBidirectional(wsToken);
      res.json(result);
    } catch (error: unknown) {
      const status = (error as { status?: number })?.status;
      res.status(status === 401 || status === 403 ? 401 : 500).json({
        error: error instanceof Error ? error.message : 'Error sincronizando Google Calendar.',
      });
    }
  });

  // ============================================================================
  // VITE / STATIC SERVING
  // ============================================================================
  const port = Number(process.env.PORT || 3000);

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
