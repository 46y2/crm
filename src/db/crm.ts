import crypto from 'crypto';
import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  appSettings,
  catalogConfig,
  clientes,
  comunicaciones,
  contactos,
  entregables,
  hitos,
  proyectos,
  tesoreria,
} from './schema.ts';
import type {
  AppData,
  CatalogColumn,
  Cliente,
  Comunicacion,
  Contacto,
  DriveRootFolderConfig,
  Entregable,
  Hito,
  MovimientoTesoreria,
  NavViewId,
  Proyecto,
  RoleScope,
  SheetOptions,
} from '../types.ts';
import { getOrInitializeDriveRootFolders } from './users.ts';
import {
  buildAuditEntityLabel,
  computeAuditFieldChanges,
  recordAuditEvent,
  type AuditActorContext,
} from './audit.ts';
import {
  DEFAULT_CATALOG_COLUMNS,
  DEFAULT_CATALOG_FALLBACKS,
  deriveProjectTemperature,
  extractProjectKey,
  inferChannel,
  inferLane,
  normalizeRespName,
  sanitizeHttpsUrl,
  toDrivePreviewUrl,
} from '../services/api.ts';

function generateSequentialId(existingIds: string[], prefix: string): string {
  let maxNum = 0;
  const re = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  for (const id of existingIds) {
    const m = String(id || '').trim().match(re);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

function buildDefaultCatalogColumns(opts: SheetOptions): CatalogColumn[] {
  return DEFAULT_CATALOG_COLUMNS.map((def, idx) => ({
    colIndex: idx + 1,
    colLetter: def.colLetter,
    header: def.header,
    key: def.key,
    values: opts[def.key] || DEFAULT_CATALOG_FALLBACKS[def.key] || [],
  }));
}

export async function getFullCrmData(): Promise<AppData> {
  try {
    const [
      proyRows,
      cliRows,
      conRows,
      comRows,
      entRows,
      hitoRows,
      tesRows,
      catRows,
      driveRootFolders,
    ] = await Promise.all([
      db.select().from(proyectos).orderBy(desc(proyectos.createdAt)),
      db.select().from(clientes).orderBy(desc(clientes.createdAt)),
      db.select().from(contactos).orderBy(desc(contactos.createdAt)),
      db.select().from(comunicaciones).orderBy(desc(comunicaciones.createdAt)),
      db.select().from(entregables).orderBy(desc(entregables.createdAt)),
      db.select().from(hitos).orderBy(hitos.fecha),
      db.select().from(tesoreria).orderBy(desc(tesoreria.createdAt)),
      db.select().from(catalogConfig).where(eq(catalogConfig.key, 'main_catalog')).limit(1),
      getOrInitializeDriveRootFolders(),
    ]);

    const cat = catRows[0];

    return {
      proyectos: proyRows.map((p) => ({
        id: p.id,
        cliente: p.cliente,
        iniciativa: p.iniciativa,
        linea: p.linea,
        etapa: p.etapa,
        estado: p.estado,
        prioridad: p.prioridad,
        avance: p.avance,
        honorarios: p.honorarios,
        facturado: p.facturado,
        pagado: p.pagado,
        proximoPagoMonto: p.proximoPagoMonto,
        fechaProximoPago: p.fechaProximoPago,
        estadoCobranza: p.estadoCobranza,
        hitoFacturacion: p.hitoFacturacion,
        fechaInicio: p.fechaInicio,
        fechaEntrega: p.fechaEntrega,
        responsable: p.responsable,
        proximoPaso: p.proximoPaso,
        ultimoResumen: p.ultimoResumen,
        driveUrl: p.driveUrl,
        temperatura: deriveProjectTemperature(p.estado, p.prioridad, p.temperatura),
      })),
      clientes: cliRows.map((c) => ({
        id: c.id,
        empresa: c.empresa,
        industria: c.industria,
        tipoRelacion: c.tipoRelacion,
        contacto: c.contacto,
        cargo: c.cargo,
        email: c.email,
        telefono: c.telefono,
        direccion: c.direccion,
        mapsUrl: c.mapsUrl || '',
        etiquetaGmail: c.etiquetaGmail,
        syncContactos: c.syncContactos,
        sponsor: c.sponsor,
        responsable: c.responsable,
        estadoCuenta: c.estadoCuenta,
        notas: c.notas,
      })),
      contactos: conRows.map((ct) => ({
        id: ct.id,
        clienteId: ct.clienteId || undefined,
        empresa: ct.empresa,
        nombre: ct.nombre,
        cargo: ct.cargo,
        email: ct.email,
        telefono: ct.telefono,
        esPrincipal: ct.esPrincipal,
        syncContactos: ct.syncContactos,
        notas: ct.notas,
      })),
      comunicaciones: comRows.map((m) => ({
        id: m.id,
        fecha: m.fecha,
        cliente: m.cliente,
        proyecto: m.proyecto,
        canal: m.canal,
        sentido: m.sentido === 'generado' ? 'generado' : 'recibido',
        participantes: m.participantes,
        resumen: m.resumen,
        acuerdos: m.acuerdos,
        proximaAccion: m.proximaAccion,
        responsable: m.responsable,
        fechaLimite: m.fechaLimite,
        estadoRevision:
          m.estadoRevision === 'por_revisar' || m.estadoRevision === 'descartado'
            ? m.estadoRevision
            : 'aprobado',
        origenIngesta: m.origenIngesta || 'manual',
        externalId: m.externalId || undefined,
        remitente: m.remitente || undefined,
        asunto: m.asunto || undefined,
        urlOrigen: m.urlOrigen || undefined,
        ownerEmail: m.ownerEmail || undefined,
      })),
      entregables: entRows.map((d) => ({
        id: d.id,
        cliente: d.cliente,
        proyecto: d.proyecto,
        categoria: d.categoria,
        titulo: d.titulo,
        version: d.version,
        estado: d.estado,
        fecha: d.fecha,
        driveUrl: d.driveUrl,
        previewUrl: d.previewUrl || toDrivePreviewUrl(d.driveUrl),
        responsable: d.responsable,
        notas: d.notas,
        mimeType: d.mimeType || undefined,
        driveFileId: d.driveFileId || undefined,
        folderPath: d.folderPath || undefined,
      })),
      calendario: hitoRows.map((h) => ({
        id: h.id,
        fecha: h.fecha,
        bloque: h.bloque,
        cliente: h.cliente,
        proyecto: h.proyecto,
        tipoEvento: h.tipoEvento,
        titulo: h.titulo,
        participantes: h.participantes,
        estado: h.estado,
        notas: h.notas,
        ubicacion: h.ubicacion,
        mapsUrl: h.mapsUrl,
        syncCalendar: h.syncCalendar,
        googleEventId: h.googleEventId || undefined,
        lane: (h.lane as Hito['lane']) || inferLane({ titulo: h.titulo, tipoEvento: h.tipoEvento }),
        channel: (h.channel as Hito['channel']) || inferChannel({ titulo: h.titulo, tipoEvento: h.tipoEvento }),
      })),
      tesoreria: tesRows.map((t) => ({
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
        notas: t.notas,
        attachment: t.attachment || null,
      })),
      catalogColumns: cat?.columns?.length
        ? cat.columns
        : buildDefaultCatalogColumns(cat?.sheetOptions || DEFAULT_CATALOG_FALLBACKS),
      sheetOptions: cat?.sheetOptions || DEFAULT_CATALOG_FALLBACKS,
      driveRootFolders,
    };
  } catch (error) {
    console.error('getFullCrmData failed:', error);
    throw new Error('No se pudieron cargar los datos del CRM.', { cause: error });
  }
}

export async function createProyectoRecord(
  input: Partial<Proyecto> & { cliente: string; iniciativa: string },
  audit?: AuditActorContext
): Promise<Proyecto> {
  try {
    const existing = await db.select({ id: proyectos.id }).from(proyectos);
    const id = input.id?.trim() || generateSequentialId(existing.map((r) => r.id), 'PRJ');
    const estado = input.estado || 'Lead / Descubrimiento';
    const prioridad = input.prioridad || 'Media';
    const temp = deriveProjectTemperature(estado, prioridad, input.temperatura);
    const row = {
      id,
      cliente: input.cliente.trim(),
      iniciativa: input.iniciativa.trim(),
      linea: input.linea || '01 · Loyalty & Benefits',
      etapa: input.etapa || 'Etapa 1: Conocer (Know / Diagnóstico)',
      estado,
      prioridad,
      avance: Number(input.avance || 0),
      honorarios: Number(input.honorarios || 0),
      facturado: Number(input.facturado || 0),
      pagado: Number(input.pagado || 0),
      proximoPagoMonto: Number(input.proximoPagoMonto || 0),
      fechaProximoPago: input.fechaProximoPago || input.fechaEntrega || '',
      estadoCobranza: input.estadoCobranza || 'Por Facturar',
      hitoFacturacion: input.hitoFacturacion || '',
      fechaInicio: input.fechaInicio || new Date().toISOString().slice(0, 10),
      fechaEntrega: input.fechaEntrega || '',
      responsable: input.responsable || '',
      proximoPaso: input.proximoPaso || '',
      ultimoResumen: input.ultimoResumen || '',
      driveUrl: sanitizeHttpsUrl(input.driveUrl || ''),
      temperatura: temp,
    };
    await db.insert(proyectos).values(row).onConflictDoUpdate({ target: proyectos.id, set: row });
    await recordAuditEvent({
      entityType: 'proyecto',
      entityId: row.id,
      entityLabel: buildAuditEntityLabel('proyecto', row),
      action: 'create',
      audit,
    });
    return { ...row, temperatura: temp };
  } catch (error) {
    console.error('createProyectoRecord failed:', error);
    throw new Error('Error al crear proyecto.', { cause: error });
  }
}

export async function updateProyectoRecord(
  id: string,
  updates: Partial<Proyecto>,
  audit?: AuditActorContext
): Promise<void> {
  try {
    const [current] = await db.select().from(proyectos).where(eq(proyectos.id, id)).limit(1);
    if (!current) throw new Error('Proyecto no encontrado.');
    const nextEstado = updates.estado !== undefined ? updates.estado : current.estado;
    const nextPrioridad = updates.prioridad !== undefined ? updates.prioridad : current.prioridad;
    const temp = deriveProjectTemperature(nextEstado, nextPrioridad, updates.temperatura);

    const setObj: Record<string, unknown> = { temperatura: temp };
    if (updates.cliente !== undefined) setObj.cliente = updates.cliente;
    if (updates.iniciativa !== undefined) setObj.iniciativa = updates.iniciativa;
    if (updates.linea !== undefined) setObj.linea = updates.linea;
    if (updates.etapa !== undefined) setObj.etapa = updates.etapa;
    if (updates.estado !== undefined) setObj.estado = updates.estado;
    if (updates.prioridad !== undefined) setObj.prioridad = updates.prioridad;
    if (updates.avance !== undefined) setObj.avance = Number(updates.avance || 0);
    if (updates.honorarios !== undefined) setObj.honorarios = Number(updates.honorarios || 0);
    if (updates.facturado !== undefined) setObj.facturado = Number(updates.facturado || 0);
    if (updates.pagado !== undefined) setObj.pagado = Number(updates.pagado || 0);
    if (updates.proximoPagoMonto !== undefined) setObj.proximoPagoMonto = Number(updates.proximoPagoMonto || 0);
    if (updates.fechaProximoPago !== undefined) setObj.fechaProximoPago = updates.fechaProximoPago;
    if (updates.estadoCobranza !== undefined) setObj.estadoCobranza = updates.estadoCobranza;
    if (updates.hitoFacturacion !== undefined) setObj.hitoFacturacion = updates.hitoFacturacion;
    if (updates.fechaInicio !== undefined) setObj.fechaInicio = updates.fechaInicio;
    if (updates.fechaEntrega !== undefined) setObj.fechaEntrega = updates.fechaEntrega;
    if (updates.responsable !== undefined) setObj.responsable = updates.responsable;
    if (updates.proximoPaso !== undefined) setObj.proximoPaso = updates.proximoPaso;
    if (updates.ultimoResumen !== undefined) setObj.ultimoResumen = updates.ultimoResumen;
    if (updates.driveUrl !== undefined) setObj.driveUrl = sanitizeHttpsUrl(updates.driveUrl);

    await db.update(proyectos).set(setObj).where(eq(proyectos.id, id));
    const afterObj = { ...current, ...setObj };
    const changes = computeAuditFieldChanges('proyecto', current, afterObj, Object.keys(setObj));
    if (changes.length > 0) {
      await recordAuditEvent({
        entityType: 'proyecto',
        entityId: id,
        entityLabel: buildAuditEntityLabel('proyecto', afterObj),
        action: 'update',
        audit,
        summary: `Modificó: ${changes.map((c) => c.label || c.field).slice(0, 4).join(', ')}${changes.length > 4 ? ` (+${changes.length - 4})` : ''}`,
        changes,
      });
    }
  } catch (error) {
    console.error('updateProyectoRecord failed:', error);
    throw new Error('Error al actualizar proyecto.', { cause: error });
  }
}

export async function deleteProyectoRecord(id: string, audit?: AuditActorContext): Promise<void> {
  try {
    const [existing] = await db.select().from(proyectos).where(eq(proyectos.id, id)).limit(1);
    await db.delete(proyectos).where(eq(proyectos.id, id));
    if (existing) {
      await recordAuditEvent({
        entityType: 'proyecto',
        entityId: id,
        entityLabel: buildAuditEntityLabel('proyecto', existing),
        action: 'delete',
        audit,
      });
    }
  } catch (error) {
    console.error('deleteProyectoRecord failed:', error);
    throw new Error('Error al eliminar proyecto.', { cause: error });
  }
}

export async function createClienteRecord(
  input: Partial<Cliente> & { empresa: string },
  audit?: AuditActorContext
): Promise<Cliente> {
  try {
    const existing = await db.select({ id: clientes.id }).from(clientes);
    const id = input.id?.trim() || generateSequentialId(existing.map((r) => r.id), 'CLI');
    const row = {
      id,
      empresa: input.empresa.trim(),
      industria: input.industria || '',
      tipoRelacion: input.tipoRelacion || 'Cliente Activo',
      contacto: input.contacto || '',
      cargo: input.cargo || '',
      email: input.email || '',
      telefono: input.telefono || '',
      direccion: input.direccion || '',
      mapsUrl: sanitizeHttpsUrl(input.mapsUrl || ''),
      etiquetaGmail: input.etiquetaGmail || '',
      syncContactos: input.syncContactos || 'Pendiente',
      sponsor: input.sponsor || '',
      responsable: input.responsable || '',
      estadoCuenta: input.estadoCuenta || 'Activa',
      notas: input.notas || '',
    };
    await db.insert(clientes).values(row).onConflictDoUpdate({ target: clientes.id, set: row });
    await recordAuditEvent({
      entityType: 'cliente',
      entityId: row.id,
      entityLabel: buildAuditEntityLabel('cliente', row),
      action: 'create',
      audit,
    });
    return row;
  } catch (error) {
    console.error('createClienteRecord failed:', error);
    throw new Error('Error al crear cliente.', { cause: error });
  }
}

export async function updateClienteRecord(
  id: string,
  updates: Partial<Cliente>,
  audit?: AuditActorContext
): Promise<void> {
  try {
    const [prev] = await db.select().from(clientes).where(eq(clientes.id, id)).limit(1);
    if (!prev) throw new Error('Cliente no encontrado.');
    const setObj: Record<string, unknown> = {};
    if (updates.empresa !== undefined) setObj.empresa = updates.empresa;
    if (updates.industria !== undefined) setObj.industria = updates.industria;
    if (updates.tipoRelacion !== undefined) setObj.tipoRelacion = updates.tipoRelacion;
    if (updates.contacto !== undefined) setObj.contacto = updates.contacto;
    if (updates.cargo !== undefined) setObj.cargo = updates.cargo;
    if (updates.email !== undefined) setObj.email = updates.email;
    if (updates.telefono !== undefined) setObj.telefono = updates.telefono;
    if (updates.direccion !== undefined) setObj.direccion = updates.direccion;
    if (updates.mapsUrl !== undefined) setObj.mapsUrl = sanitizeHttpsUrl(updates.mapsUrl);
    if (updates.etiquetaGmail !== undefined) setObj.etiquetaGmail = updates.etiquetaGmail;
    if (updates.syncContactos !== undefined) setObj.syncContactos = updates.syncContactos;
    if (updates.sponsor !== undefined) setObj.sponsor = updates.sponsor;
    if (updates.responsable !== undefined) setObj.responsable = updates.responsable;
    if (updates.estadoCuenta !== undefined) setObj.estadoCuenta = updates.estadoCuenta;
    if (updates.notas !== undefined) setObj.notas = updates.notas;

    await db.transaction(async (tx) => {
      if (Object.keys(setObj).length > 0) {
        await tx.update(clientes).set(setObj).where(eq(clientes.id, id));
      }
      if (updates.empresa && updates.empresa !== prev.empresa) {
        await tx
          .update(contactos)
          .set({ empresa: updates.empresa, clienteId: id })
          .where(eq(contactos.clienteId, id));
      }
    });

    const afterObj = { ...prev, ...setObj };
    const changes = computeAuditFieldChanges('cliente', prev, afterObj, Object.keys(setObj));
    if (changes.length > 0) {
      await recordAuditEvent({
        entityType: 'cliente',
        entityId: id,
        entityLabel: buildAuditEntityLabel('cliente', afterObj),
        action: 'update',
        audit,
        summary: `Modificó: ${changes.map((c) => c.label || c.field).slice(0, 4).join(', ')}${changes.length > 4 ? ` (+${changes.length - 4})` : ''}`,
        changes,
      });
    }
  } catch (error) {
    console.error('updateClienteRecord failed:', error);
    throw new Error('Error al actualizar cliente.', { cause: error });
  }
}

export async function deleteClienteRecord(id: string, audit?: AuditActorContext): Promise<void> {
  try {
    const [existing] = await db.select().from(clientes).where(eq(clientes.id, id)).limit(1);
    await db.delete(clientes).where(eq(clientes.id, id));
    if (existing) {
      await recordAuditEvent({
        entityType: 'cliente',
        entityId: id,
        entityLabel: buildAuditEntityLabel('cliente', existing),
        action: 'delete',
        audit,
      });
    }
  } catch (error) {
    console.error('deleteClienteRecord failed:', error);
    throw new Error('Error al eliminar cliente.', { cause: error });
  }
}

export async function createContactoRecord(
  input: Partial<Contacto> & { nombre: string; empresa: string },
  audit?: AuditActorContext
): Promise<Contacto> {
  try {
    const existing = await db.select({ id: contactos.id }).from(contactos);
    const id = input.id?.trim() || generateSequentialId(existing.map((r) => r.id), 'CON');
    let resolvedClienteId = input.clienteId || null;
    if (!resolvedClienteId && input.empresa) {
      const cliList = await db.select().from(clientes);
      const match = cliList.find((c) => c.empresa.trim().toLowerCase() === input.empresa.trim().toLowerCase());
      if (match) resolvedClienteId = match.id;
    }

    const row = {
      id,
      clienteId: resolvedClienteId,
      empresa: input.empresa.trim(),
      nombre: input.nombre.trim(),
      cargo: input.cargo || '',
      email: input.email || '',
      telefono: input.telefono || '',
      esPrincipal: Boolean(input.esPrincipal),
      syncContactos: input.syncContactos || 'Pendiente',
      notas: input.notas || '',
    };

    await db.transaction(async (tx) => {
      if (row.esPrincipal && resolvedClienteId) {
        await tx
          .update(contactos)
          .set({ esPrincipal: false })
          .where(eq(contactos.clienteId, resolvedClienteId));
        await tx
          .update(clientes)
          .set({
            contacto: row.nombre,
            cargo: row.cargo,
            email: row.email,
            telefono: row.telefono,
            syncContactos: row.syncContactos,
          })
          .where(eq(clientes.id, resolvedClienteId));
      }
      await tx.insert(contactos).values(row).onConflictDoUpdate({ target: contactos.id, set: row });
    });
    await recordAuditEvent({
      entityType: 'contacto',
      entityId: row.id,
      entityLabel: buildAuditEntityLabel('contacto', row),
      action: 'create',
      audit,
    });
    return { ...row, clienteId: resolvedClienteId || undefined };
  } catch (error) {
    console.error('createContactoRecord failed:', error);
    throw new Error('Error al crear contacto.', { cause: error });
  }
}

export async function updateContactoRecord(
  id: string,
  updates: Partial<Contacto>,
  audit?: AuditActorContext
): Promise<void> {
  try {
    const [current] = await db.select().from(contactos).where(eq(contactos.id, id)).limit(1);
    if (!current) throw new Error('Contacto no encontrado.');
    const merged = { ...current, ...updates };
    const setObj: Record<string, unknown> = {};
    if (updates.clienteId !== undefined) setObj.clienteId = updates.clienteId || null;
    if (updates.empresa !== undefined) setObj.empresa = updates.empresa;
    if (updates.nombre !== undefined) setObj.nombre = updates.nombre;
    if (updates.cargo !== undefined) setObj.cargo = updates.cargo;
    if (updates.email !== undefined) setObj.email = updates.email;
    if (updates.telefono !== undefined) setObj.telefono = updates.telefono;
    if (updates.esPrincipal !== undefined) setObj.esPrincipal = Boolean(updates.esPrincipal);
    if (updates.syncContactos !== undefined) setObj.syncContactos = updates.syncContactos;
    if (updates.notas !== undefined) setObj.notas = updates.notas;

    await db.transaction(async (tx) => {
      if (merged.esPrincipal && merged.clienteId) {
        await tx
          .update(contactos)
          .set({ esPrincipal: false })
          .where(eq(contactos.clienteId, merged.clienteId));
        await tx
          .update(clientes)
          .set({
            contacto: merged.nombre,
            cargo: merged.cargo,
            email: merged.email,
            telefono: merged.telefono,
            syncContactos: merged.syncContactos,
          })
          .where(eq(clientes.id, merged.clienteId));
      }
      if (Object.keys(setObj).length > 0) {
        await tx.update(contactos).set(setObj).where(eq(contactos.id, id));
      }
    });

    const afterObj = { ...current, ...setObj };
    const changes = computeAuditFieldChanges('contacto', current, afterObj, Object.keys(setObj));
    if (changes.length > 0) {
      await recordAuditEvent({
        entityType: 'contacto',
        entityId: id,
        entityLabel: buildAuditEntityLabel('contacto', afterObj),
        action: 'update',
        audit,
        summary: `Modificó: ${changes.map((c) => c.label || c.field).slice(0, 4).join(', ')}${changes.length > 4 ? ` (+${changes.length - 4})` : ''}`,
        changes,
      });
    }
  } catch (error) {
    console.error('updateContactoRecord failed:', error);
    throw new Error('Error al actualizar contacto.', { cause: error });
  }
}

export async function deleteContactoRecord(id: string, audit?: AuditActorContext): Promise<void> {
  try {
    const [existing] = await db.select().from(contactos).where(eq(contactos.id, id)).limit(1);
    await db.delete(contactos).where(eq(contactos.id, id));
    if (existing) {
      await recordAuditEvent({
        entityType: 'contacto',
        entityId: id,
        entityLabel: buildAuditEntityLabel('contacto', existing),
        action: 'delete',
        audit,
      });
    }
  } catch (error) {
    console.error('deleteContactoRecord failed:', error);
    throw new Error('Error al eliminar contacto.', { cause: error });
  }
}

export async function createComunicacionRecord(
  input: Partial<Comunicacion>,
  audit?: AuditActorContext
): Promise<Comunicacion> {
  try {
    const existing = await db.select({ id: comunicaciones.id }).from(comunicaciones);
    const id = input.id?.trim() || generateSequentialId(existing.map((r) => r.id), 'COM');
    const extId = input.externalId?.trim() || null;
    const row = {
      id,
      fecha: input.fecha || new Date().toISOString().slice(0, 10),
      cliente: input.cliente || '',
      proyecto: input.proyecto || '',
      canal: input.canal || 'Email',
      sentido: input.sentido === 'generado' ? 'generado' : 'recibido',
      participantes: input.participantes || '',
      resumen: input.resumen || '',
      acuerdos: input.acuerdos || '',
      proximaAccion: input.proximaAccion || '',
      responsable: input.responsable || '',
      fechaLimite: input.fechaLimite || input.fecha || new Date().toISOString().slice(0, 10),
      estadoRevision: input.estadoRevision || 'aprobado',
      origenIngesta: input.origenIngesta || 'manual',
      externalId: extId,
      remitente: input.remitente || '',
      asunto: input.asunto || '',
      urlOrigen: sanitizeHttpsUrl(input.urlOrigen || ''),
      ownerEmail: String(input.ownerEmail || '').trim().toLowerCase(),
    };

    let inserted = false;
    if (extId) {
      const res = await db
        .insert(comunicaciones)
        .values(row)
        .onConflictDoNothing({ target: comunicaciones.externalId })
        .returning({ id: comunicaciones.id });
      inserted = res.length > 0;
    } else {
      await db.insert(comunicaciones).values(row).onConflictDoUpdate({ target: comunicaciones.id, set: row });
      inserted = true;
    }

    if (inserted) {
      await recordAuditEvent({
        entityType: 'comunicacion',
        entityId: row.id,
        entityLabel: buildAuditEntityLabel('comunicacion', row),
        action: 'create',
        audit,
      });
    }

    return {
      ...row,
      sentido: row.sentido as Comunicacion['sentido'],
      estadoRevision: row.estadoRevision as Comunicacion['estadoRevision'],
      externalId: row.externalId || undefined,
      ownerEmail: row.ownerEmail || undefined,
    };
  } catch (error) {
    console.error('createComunicacionRecord failed:', error);
    throw new Error('Error al registrar comunicación.', { cause: error });
  }
}

export async function updateComunicacionRecord(
  id: string,
  updates: Partial<Comunicacion>,
  audit?: AuditActorContext
): Promise<void> {
  try {
    const [current] = await db.select().from(comunicaciones).where(eq(comunicaciones.id, id)).limit(1);
    if (!current) throw new Error('Comunicación no encontrada.');
    const setObj: Record<string, unknown> = {};
    if (updates.fecha !== undefined) setObj.fecha = updates.fecha;
    if (updates.cliente !== undefined) setObj.cliente = updates.cliente;
    if (updates.proyecto !== undefined) setObj.proyecto = updates.proyecto;
    if (updates.canal !== undefined) setObj.canal = updates.canal;
    if (updates.sentido !== undefined) setObj.sentido = updates.sentido;
    if (updates.participantes !== undefined) setObj.participantes = updates.participantes;
    if (updates.resumen !== undefined) setObj.resumen = updates.resumen;
    if (updates.acuerdos !== undefined) setObj.acuerdos = updates.acuerdos;
    if (updates.proximaAccion !== undefined) setObj.proximaAccion = updates.proximaAccion;
    if (updates.responsable !== undefined) setObj.responsable = updates.responsable;
    if (updates.fechaLimite !== undefined) setObj.fechaLimite = updates.fechaLimite;
    if (updates.estadoRevision !== undefined) setObj.estadoRevision = updates.estadoRevision;
    if (updates.origenIngesta !== undefined) setObj.origenIngesta = updates.origenIngesta;
    if (updates.externalId !== undefined) setObj.externalId = updates.externalId || null;
    if (updates.remitente !== undefined) setObj.remitente = updates.remitente;
    if (updates.asunto !== undefined) setObj.asunto = updates.asunto;
    if (updates.urlOrigen !== undefined) setObj.urlOrigen = sanitizeHttpsUrl(updates.urlOrigen);
    if (updates.ownerEmail !== undefined) setObj.ownerEmail = String(updates.ownerEmail || '').trim().toLowerCase();

    if (Object.keys(setObj).length > 0) {
      await db.update(comunicaciones).set(setObj).where(eq(comunicaciones.id, id));
      const afterObj = { ...current, ...setObj };
      const changes = computeAuditFieldChanges('comunicacion', current, afterObj, Object.keys(setObj));
      if (changes.length > 0) {
        await recordAuditEvent({
          entityType: 'comunicacion',
          entityId: id,
          entityLabel: buildAuditEntityLabel('comunicacion', afterObj),
          action: 'update',
          audit,
          summary: `Modificó: ${changes.map((c) => c.label || c.field).slice(0, 4).join(', ')}${changes.length > 4 ? ` (+${changes.length - 4})` : ''}`,
          changes,
        });
      }
    }
  } catch (error) {
    console.error('updateComunicacionRecord failed:', error);
    throw new Error('Error al actualizar comunicación.', { cause: error });
  }
}

export async function deleteComunicacionRecord(id: string, audit?: AuditActorContext): Promise<void> {
  try {
    const [existing] = await db.select().from(comunicaciones).where(eq(comunicaciones.id, id)).limit(1);
    await db.delete(comunicaciones).where(eq(comunicaciones.id, id));
    if (existing) {
      await recordAuditEvent({
        entityType: 'comunicacion',
        entityId: id,
        entityLabel: buildAuditEntityLabel('comunicacion', existing),
        action: 'delete',
        audit,
      });
    }
  } catch (error) {
    console.error('deleteComunicacionRecord failed:', error);
    throw new Error('Error al eliminar comunicación.', { cause: error });
  }
}

export async function createEntregableRecord(
  input: Partial<Entregable>,
  audit?: AuditActorContext
): Promise<Entregable> {
  try {
    const existing = await db.select({ id: entregables.id }).from(entregables);
    const id = input.id?.trim() || generateSequentialId(existing.map((r) => r.id), 'DOC');
    const safeUrl = sanitizeHttpsUrl(input.driveUrl || '');
    const row = {
      id,
      cliente: input.cliente || '',
      proyecto: input.proyecto || '',
      categoria: input.categoria || 'Documento',
      titulo: input.titulo || 'Documento sin título',
      version: input.version || 'v1.0',
      estado: input.estado || 'Borrador',
      fecha: input.fecha || new Date().toISOString().slice(0, 10),
      driveUrl: safeUrl,
      previewUrl: input.previewUrl ? sanitizeHttpsUrl(input.previewUrl) : toDrivePreviewUrl(safeUrl),
      responsable: input.responsable || '',
      notas: input.notas || '',
      mimeType: input.mimeType || '',
      driveFileId: input.driveFileId?.trim() || null,
      folderPath: input.folderPath || '',
    };

    let inserted = false;
    if (row.driveFileId) {
      const res = await db
        .insert(entregables)
        .values(row)
        .onConflictDoNothing({ target: entregables.driveFileId })
        .returning({ id: entregables.id });
      inserted = res.length > 0;
    } else {
      await db.insert(entregables).values(row).onConflictDoUpdate({ target: entregables.id, set: row });
      inserted = true;
    }

    if (inserted) {
      await recordAuditEvent({
        entityType: 'entregable',
        entityId: row.id,
        entityLabel: buildAuditEntityLabel('entregable', row),
        action: 'create',
        audit,
      });
    }

    return { ...row, driveFileId: row.driveFileId || undefined };
  } catch (error) {
    console.error('createEntregableRecord failed:', error);
    throw new Error('Error al crear entregable.', { cause: error });
  }
}

export async function updateEntregableRecord(
  id: string,
  updates: Partial<Entregable>,
  audit?: AuditActorContext
): Promise<void> {
  try {
    const [current] = await db.select().from(entregables).where(eq(entregables.id, id)).limit(1);
    if (!current) throw new Error('Entregable no encontrado.');
    const setObj: Record<string, unknown> = {};
    if (updates.cliente !== undefined) setObj.cliente = updates.cliente;
    if (updates.proyecto !== undefined) setObj.proyecto = updates.proyecto;
    if (updates.categoria !== undefined) setObj.categoria = updates.categoria;
    if (updates.titulo !== undefined) setObj.titulo = updates.titulo;
    if (updates.version !== undefined) setObj.version = updates.version;
    if (updates.estado !== undefined) setObj.estado = updates.estado;
    if (updates.fecha !== undefined) setObj.fecha = updates.fecha;
    if (updates.driveUrl !== undefined) {
      const safeUrl = sanitizeHttpsUrl(updates.driveUrl);
      setObj.driveUrl = safeUrl;
      setObj.previewUrl = toDrivePreviewUrl(safeUrl);
    }
    if (updates.responsable !== undefined) setObj.responsable = updates.responsable;
    if (updates.notas !== undefined) setObj.notas = updates.notas;
    if (updates.mimeType !== undefined) setObj.mimeType = updates.mimeType;
    if (updates.driveFileId !== undefined) setObj.driveFileId = updates.driveFileId || null;
    if (updates.folderPath !== undefined) setObj.folderPath = updates.folderPath;

    if (Object.keys(setObj).length > 0) {
      await db.update(entregables).set(setObj).where(eq(entregables.id, id));
      const afterObj = { ...current, ...setObj };
      const changes = computeAuditFieldChanges('entregable', current, afterObj, Object.keys(setObj));
      if (changes.length > 0) {
        await recordAuditEvent({
          entityType: 'entregable',
          entityId: id,
          entityLabel: buildAuditEntityLabel('entregable', afterObj),
          action: 'update',
          audit,
          summary: `Modificó: ${changes.map((c) => c.label || c.field).slice(0, 4).join(', ')}${changes.length > 4 ? ` (+${changes.length - 4})` : ''}`,
          changes,
        });
      }
    }
  } catch (error) {
    console.error('updateEntregableRecord failed:', error);
    throw new Error('Error al actualizar entregable.', { cause: error });
  }
}

export async function deleteEntregableRecord(
  id: string,
  audit?: AuditActorContext
): Promise<{ driveFileId: string | null }> {
  try {
    const [existing] = await db.select().from(entregables).where(eq(entregables.id, id)).limit(1);
    await db.delete(entregables).where(eq(entregables.id, id));
    if (existing) {
      await recordAuditEvent({
        entityType: 'entregable',
        entityId: id,
        entityLabel: buildAuditEntityLabel('entregable', existing),
        action: 'delete',
        audit,
      });
    }
    return { driveFileId: existing?.driveFileId || null };
  } catch (error) {
    console.error('deleteEntregableRecord failed:', error);
    throw new Error('Error al eliminar entregable.', { cause: error });
  }
}

export async function createHitoRecord(
  input: Partial<Hito>,
  audit?: AuditActorContext
): Promise<Hito> {
  try {
    const existing = await db.select({ id: hitos.id }).from(hitos);
    const id = input.id?.trim() || generateSequentialId(existing.map((r) => r.id), 'HIT');
    const row = {
      id,
      fecha: input.fecha || new Date().toISOString().slice(0, 10),
      bloque: input.bloque || '10:00 - 11:00',
      cliente: input.cliente || '',
      proyecto: input.proyecto || '',
      tipoEvento: input.tipoEvento || 'Reunión Comercial',
      titulo: input.titulo || 'Hito sin título',
      participantes: input.participantes || '',
      estado: input.estado || 'Programado',
      notas: input.notas || '',
      ubicacion: input.ubicacion || '',
      mapsUrl: sanitizeHttpsUrl(input.mapsUrl || ''),
      syncCalendar: input.syncCalendar || 'Programado',
      googleEventId: input.googleEventId || '',
      lane: input.lane || inferLane({ titulo: input.titulo, tipoEvento: input.tipoEvento }),
      channel: input.channel || inferChannel({ titulo: input.titulo, tipoEvento: input.tipoEvento }),
    };
    await db.insert(hitos).values(row).onConflictDoUpdate({ target: hitos.id, set: row });
    await recordAuditEvent({
      entityType: 'hito',
      entityId: row.id,
      entityLabel: buildAuditEntityLabel('hito', row),
      action: 'create',
      audit,
    });
    return {
      ...row,
      lane: row.lane as Hito['lane'],
      channel: row.channel as Hito['channel'],
      googleEventId: row.googleEventId || undefined,
    };
  } catch (error) {
    console.error('createHitoRecord failed:', error);
    throw new Error('Error al crear hito.', { cause: error });
  }
}

export async function updateHitoRecord(
  id: string,
  updates: Partial<Hito>,
  audit?: AuditActorContext
): Promise<Hito | null> {
  try {
    const [current] = await db.select().from(hitos).where(eq(hitos.id, id)).limit(1);
    if (!current) return null;
    const setObj: Record<string, unknown> = {};
    if (updates.fecha !== undefined) setObj.fecha = updates.fecha;
    if (updates.bloque !== undefined) setObj.bloque = updates.bloque;
    if (updates.cliente !== undefined) setObj.cliente = updates.cliente;
    if (updates.proyecto !== undefined) setObj.proyecto = updates.proyecto;
    if (updates.tipoEvento !== undefined) setObj.tipoEvento = updates.tipoEvento;
    if (updates.titulo !== undefined) setObj.titulo = updates.titulo;
    if (updates.participantes !== undefined) setObj.participantes = updates.participantes;
    if (updates.estado !== undefined) setObj.estado = updates.estado;
    if (updates.notas !== undefined) setObj.notas = updates.notas;
    if (updates.ubicacion !== undefined) setObj.ubicacion = updates.ubicacion;
    if (updates.mapsUrl !== undefined) setObj.mapsUrl = sanitizeHttpsUrl(updates.mapsUrl);
    if (updates.syncCalendar !== undefined) setObj.syncCalendar = updates.syncCalendar;
    if (updates.googleEventId !== undefined) setObj.googleEventId = updates.googleEventId;
    if (updates.lane !== undefined) setObj.lane = updates.lane;
    if (updates.channel !== undefined) setObj.channel = updates.channel;

    if (Object.keys(setObj).length > 0) {
      await db.update(hitos).set(setObj).where(eq(hitos.id, id));
      const afterObj = { ...current, ...setObj };
      const changes = computeAuditFieldChanges('hito', current, afterObj, Object.keys(setObj));
      if (changes.length > 0) {
        await recordAuditEvent({
          entityType: 'hito',
          entityId: id,
          entityLabel: buildAuditEntityLabel('hito', afterObj),
          action: 'update',
          audit,
          summary: `Modificó: ${changes.map((c) => c.label || c.field).slice(0, 4).join(', ')}${changes.length > 4 ? ` (+${changes.length - 4})` : ''}`,
          changes,
        });
      }
    }
    const [updated] = await db.select().from(hitos).where(eq(hitos.id, id)).limit(1);
    if (!updated) return null;
    return {
      ...updated,
      lane: updated.lane as Hito['lane'],
      channel: updated.channel as Hito['channel'],
      googleEventId: updated.googleEventId || undefined,
    };
  } catch (error) {
    console.error('updateHitoRecord failed:', error);
    throw new Error('Error al actualizar hito.', { cause: error });
  }
}

export async function deleteHitoRecord(
  id: string,
  audit?: AuditActorContext
): Promise<{ googleEventId: string }> {
  try {
    const [existing] = await db.select().from(hitos).where(eq(hitos.id, id)).limit(1);
    await db.delete(hitos).where(eq(hitos.id, id));
    if (existing) {
      await recordAuditEvent({
        entityType: 'hito',
        entityId: id,
        entityLabel: buildAuditEntityLabel('hito', existing),
        action: 'delete',
        audit,
      });
    }
    return { googleEventId: existing?.googleEventId || '' };
  } catch (error) {
    console.error('deleteHitoRecord failed:', error);
    throw new Error('Error al eliminar hito.', { cause: error });
  }
}

export async function createTesoreriaRecord(
  input: Partial<MovimientoTesoreria>,
  audit?: AuditActorContext
): Promise<MovimientoTesoreria> {
  try {
    const existing = await db.select({ id: tesoreria.id }).from(tesoreria);
    const id = input.id?.trim() || generateSequentialId(existing.map((r) => r.id), 'TES');
    const safeAttachment = input.attachment
      ? {
          ...input.attachment,
          url: sanitizeHttpsUrl(input.attachment.url),
        }
      : null;
    const row = {
      id,
      fecha: input.fecha || new Date().toISOString().slice(0, 10),
      tipoDocumento: input.tipoDocumento || 'Factura',
      numDocumento: input.numDocumento || '',
      glosa: input.glosa || '',
      cliente: input.cliente || '',
      proyecto: input.proyecto || '',
      neto: Number(input.neto || 0),
      fechaPago: input.fechaPago || '',
      montoPago: Number(input.montoPago || 0),
      estado: input.estado || 'Presupuesto',
      tipoPago: input.tipoPago || 'Transferencia',
      bancoAbono: input.bancoAbono || '',
      notas: input.notas || '',
      attachment: safeAttachment,
    };
    await db.insert(tesoreria).values(row).onConflictDoUpdate({ target: tesoreria.id, set: row });
    await recordAuditEvent({
      entityType: 'tesoreria',
      entityId: row.id,
      entityLabel: buildAuditEntityLabel('tesoreria', row),
      action: 'create',
      audit,
    });
    return row;
  } catch (error) {
    console.error('createTesoreriaRecord failed:', error);
    throw new Error('Error al crear movimiento en Tesorería.', { cause: error });
  }
}

export async function updateTesoreriaRecord(
  id: string,
  updates: Partial<MovimientoTesoreria>,
  audit?: AuditActorContext
): Promise<void> {
  try {
    const [current] = await db.select().from(tesoreria).where(eq(tesoreria.id, id)).limit(1);
    if (!current) throw new Error('Movimiento de Tesorería no encontrado.');
    const setObj: Record<string, unknown> = {};
    if (updates.fecha !== undefined) setObj.fecha = updates.fecha;
    if (updates.tipoDocumento !== undefined) setObj.tipoDocumento = updates.tipoDocumento;
    if (updates.numDocumento !== undefined) setObj.numDocumento = updates.numDocumento;
    if (updates.glosa !== undefined) setObj.glosa = updates.glosa;
    if (updates.cliente !== undefined) setObj.cliente = updates.cliente;
    if (updates.proyecto !== undefined) setObj.proyecto = updates.proyecto;
    if (updates.neto !== undefined) setObj.neto = Number(updates.neto || 0);
    if (updates.fechaPago !== undefined) setObj.fechaPago = updates.fechaPago;
    if (updates.montoPago !== undefined) setObj.montoPago = Number(updates.montoPago || 0);
    if (updates.estado !== undefined) setObj.estado = updates.estado;
    if (updates.tipoPago !== undefined) setObj.tipoPago = updates.tipoPago;
    if (updates.bancoAbono !== undefined) setObj.bancoAbono = updates.bancoAbono;
    if (updates.notas !== undefined) setObj.notas = updates.notas;
    if (updates.attachment !== undefined) {
      setObj.attachment = updates.attachment
        ? { ...updates.attachment, url: sanitizeHttpsUrl(updates.attachment.url) }
        : null;
    }

    if (Object.keys(setObj).length > 0) {
      await db.update(tesoreria).set(setObj).where(eq(tesoreria.id, id));
      const afterObj = { ...current, ...setObj };
      const changes = computeAuditFieldChanges('tesoreria', current, afterObj, Object.keys(setObj));
      if (changes.length > 0) {
        await recordAuditEvent({
          entityType: 'tesoreria',
          entityId: id,
          entityLabel: buildAuditEntityLabel('tesoreria', afterObj),
          action: 'update',
          audit,
          summary: `Modificó: ${changes.map((c) => c.label || c.field).slice(0, 4).join(', ')}${changes.length > 4 ? ` (+${changes.length - 4})` : ''}`,
          changes,
        });
      }
    }
  } catch (error) {
    console.error('updateTesoreriaRecord failed:', error);
    throw new Error('Error al actualizar movimiento en Tesorería.', { cause: error });
  }
}

export async function deleteTesoreriaRecord(id: string, audit?: AuditActorContext): Promise<void> {
  try {
    const [existing] = await db.select().from(tesoreria).where(eq(tesoreria.id, id)).limit(1);
    await db.delete(tesoreria).where(eq(tesoreria.id, id));
    if (existing) {
      await recordAuditEvent({
        entityType: 'tesoreria',
        entityId: id,
        entityLabel: buildAuditEntityLabel('tesoreria', existing),
        action: 'delete',
        audit,
      });
    }
  } catch (error) {
    console.error('deleteTesoreriaRecord failed:', error);
    throw new Error('Error al eliminar movimiento en Tesorería.', { cause: error });
  }
}

export async function saveCatalogVariablesRecord(
  columns: CatalogColumn[],
  sheetOptions: SheetOptions
): Promise<void> {
  try {
    await db
      .insert(catalogConfig)
      .values({
        key: 'main_catalog',
        columns,
        sheetOptions,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: catalogConfig.key,
        set: {
          columns,
          sheetOptions,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    console.error('saveCatalogVariablesRecord failed:', error);
    throw new Error('Error al guardar variables de catálogo.', { cause: error });
  }
}

export async function importCrmSnapshot(snapshot: Partial<AppData>): Promise<{
  counts: Record<string, number>;
}> {
  const safeStr = (val: unknown, fallback = ''): string => {
    if (val === undefined || val === null) return fallback;
    return String(val);
  };
  const safeNum = (val: unknown): number => {
    const n = Number(val ?? 0);
    return Number.isFinite(n) ? n : 0;
  };
  const safeInt = (val: unknown): number => Math.round(safeNum(val));

  try {
    const counts: Record<string, number> = {
      clientes: 0,
      contactos: 0,
      proyectos: 0,
      comunicaciones: 0,
      entregables: 0,
      calendario: 0,
      tesoreria: 0,
    };

    await db.transaction(async (tx) => {
      const existingCliRows = await tx.select({ id: clientes.id }).from(clientes);
      const clienteIdSet = new Set<string>(existingCliRows.map((r) => r.id));

      const cliById = new Map<string, Cliente>();
      for (const c of snapshot.clientes || []) {
        const id = safeStr(c?.id).trim();
        const empresa = safeStr(c?.empresa).trim();
        if (!id || !empresa) continue;
        cliById.set(id, { ...c, id, empresa });
      }
      for (const c of cliById.values()) {
        clienteIdSet.add(c.id);
        const row = {
          id: c.id,
          empresa: c.empresa,
          industria: safeStr(c.industria),
          tipoRelacion: safeStr(c.tipoRelacion, 'Cliente Activo') || 'Cliente Activo',
          contacto: safeStr(c.contacto),
          cargo: safeStr(c.cargo),
          email: safeStr(c.email),
          telefono: safeStr(c.telefono),
          direccion: safeStr(c.direccion),
          mapsUrl: sanitizeHttpsUrl(c.mapsUrl || ''),
          etiquetaGmail: safeStr(c.etiquetaGmail),
          syncContactos: safeStr(c.syncContactos, 'Pendiente') || 'Pendiente',
          sponsor: safeStr(c.sponsor),
          responsable: safeStr(c.responsable),
          estadoCuenta: safeStr(c.estadoCuenta, 'Activa') || 'Activa',
          notas: safeStr(c.notas),
        };
        await tx.insert(clientes).values(row).onConflictDoUpdate({ target: clientes.id, set: row });
        counts.clientes++;
      }

      const conById = new Map<string, Contacto>();
      for (const ct of snapshot.contactos || []) {
        const id = safeStr(ct?.id).trim();
        const nombre = safeStr(ct?.nombre).trim();
        if (!id || !nombre) continue;
        conById.set(id, { ...ct, id, nombre });
      }
      for (const ct of conById.values()) {
        const rawCid = safeStr(ct.clienteId).trim();
        const validClienteId = rawCid && clienteIdSet.has(rawCid) ? rawCid : null;
        const row = {
          id: ct.id,
          clienteId: validClienteId,
          empresa: safeStr(ct.empresa),
          nombre: ct.nombre,
          cargo: safeStr(ct.cargo),
          email: safeStr(ct.email),
          telefono: safeStr(ct.telefono),
          esPrincipal: Boolean(ct.esPrincipal),
          syncContactos: safeStr(ct.syncContactos, 'Pendiente') || 'Pendiente',
          notas: safeStr(ct.notas),
        };
        await tx.insert(contactos).values(row).onConflictDoUpdate({ target: contactos.id, set: row });
        counts.contactos++;
      }

      const proyById = new Map<string, Proyecto>();
      for (const p of snapshot.proyectos || []) {
        const id = safeStr(p?.id).trim();
        const iniciativa = safeStr(p?.iniciativa).trim();
        if (!id || !iniciativa) continue;
        proyById.set(id, { ...p, id, iniciativa });
      }
      for (const p of proyById.values()) {
        const estado = safeStr(p.estado, 'Lead / Descubrimiento') || 'Lead / Descubrimiento';
        const prioridad = safeStr(p.prioridad, 'Media') || 'Media';
        const temp = deriveProjectTemperature(estado, prioridad, p.temperatura);
        const row = {
          id: p.id,
          cliente: safeStr(p.cliente),
          iniciativa: p.iniciativa,
          linea: safeStr(p.linea, '01 · Loyalty & Benefits') || '01 · Loyalty & Benefits',
          etapa:
            safeStr(p.etapa, 'Etapa 1: Conocer (Know / Diagnóstico)') ||
            'Etapa 1: Conocer (Know / Diagnóstico)',
          estado,
          prioridad,
          avance: safeInt(p.avance),
          honorarios: safeNum(p.honorarios),
          facturado: safeNum(p.facturado),
          pagado: safeNum(p.pagado),
          proximoPagoMonto: safeNum(p.proximoPagoMonto),
          fechaProximoPago: safeStr(p.fechaProximoPago),
          estadoCobranza: safeStr(p.estadoCobranza, 'Por Facturar') || 'Por Facturar',
          hitoFacturacion: safeStr(p.hitoFacturacion),
          fechaInicio: safeStr(p.fechaInicio),
          fechaEntrega: safeStr(p.fechaEntrega),
          responsable: safeStr(p.responsable),
          proximoPaso: safeStr(p.proximoPaso),
          ultimoResumen: safeStr(p.ultimoResumen),
          driveUrl: sanitizeHttpsUrl(p.driveUrl || ''),
          temperatura: temp,
        };
        await tx.insert(proyectos).values(row).onConflictDoUpdate({ target: proyectos.id, set: row });
        counts.proyectos++;
      }

      const comById = new Map<string, Comunicacion>();
      for (const m of snapshot.comunicaciones || []) {
        const id = safeStr(m?.id).trim();
        if (!id) continue;
        comById.set(id, { ...m, id });
      }
      const seenExtIds = new Set<string>();
      const comRows = Array.from(comById.values()).map((m) => {
        let extId: string | null = safeStr(m.externalId).trim() || null;
        if (extId) {
          if (seenExtIds.has(extId)) {
            extId = null;
          } else {
            seenExtIds.add(extId);
          }
        }
        return {
          id: m.id,
          fecha: safeStr(m.fecha) || new Date().toISOString().slice(0, 10),
          cliente: safeStr(m.cliente),
          proyecto: safeStr(m.proyecto),
          canal: safeStr(m.canal, 'Email') || 'Email',
          sentido: m.sentido === 'generado' ? 'generado' : 'recibido',
          participantes: safeStr(m.participantes),
          resumen: safeStr(m.resumen),
          acuerdos: safeStr(m.acuerdos),
          proximaAccion: safeStr(m.proximaAccion),
          responsable: safeStr(m.responsable),
          fechaLimite: safeStr(m.fechaLimite),
          estadoRevision: safeStr(m.estadoRevision, 'aprobado') || 'aprobado',
          origenIngesta: safeStr(m.origenIngesta, 'manual') || 'manual',
          externalId: extId,
          remitente: safeStr(m.remitente),
          asunto: safeStr(m.asunto),
          urlOrigen: sanitizeHttpsUrl(m.urlOrigen || ''),
        };
      });
      if (comRows.length > 0) {
        const existingComs = await tx
          .select({ id: comunicaciones.id, externalId: comunicaciones.externalId })
          .from(comunicaciones);
        const incomingComIds = new Set(comRows.map((r) => r.id));
        const incomingComIdByExt = new Map<string, string>();
        for (const r of comRows) {
          if (r.externalId) incomingComIdByExt.set(r.externalId, r.id);
        }
        for (const ex of existingComs) {
          if (!ex.externalId) continue;
          const targetId = incomingComIdByExt.get(ex.externalId);
          if (targetId && targetId !== ex.id) {
            if (incomingComIds.has(ex.id)) {
              await tx
                .update(comunicaciones)
                .set({ externalId: null })
                .where(eq(comunicaciones.id, ex.id));
            } else {
              await tx.delete(comunicaciones).where(eq(comunicaciones.id, ex.id));
            }
          }
        }
        for (const row of comRows) {
          await tx
            .insert(comunicaciones)
            .values(row)
            .onConflictDoUpdate({ target: comunicaciones.id, set: row });
          counts.comunicaciones++;
        }
      }

      const docById = new Map<string, Entregable>();
      for (const d of snapshot.entregables || []) {
        const id = safeStr(d?.id).trim();
        const titulo = safeStr(d?.titulo).trim();
        if (!id || !titulo) continue;
        docById.set(id, { ...d, id, titulo });
      }
      const seenDriveIds = new Set<string>();
      const docRows = Array.from(docById.values()).map((d) => {
        const safeUrl = sanitizeHttpsUrl(d.driveUrl || '');
        let driveFileId: string | null = safeStr(d.driveFileId).trim() || null;
        if (driveFileId) {
          if (seenDriveIds.has(driveFileId)) {
            driveFileId = null;
          } else {
            seenDriveIds.add(driveFileId);
          }
        }
        return {
          id: d.id,
          cliente: safeStr(d.cliente),
          proyecto: safeStr(d.proyecto),
          categoria: safeStr(d.categoria),
          titulo: d.titulo,
          version: safeStr(d.version, 'v1.0') || 'v1.0',
          estado: safeStr(d.estado, 'Borrador') || 'Borrador',
          fecha: safeStr(d.fecha),
          driveUrl: safeUrl,
          previewUrl: d.previewUrl ? sanitizeHttpsUrl(d.previewUrl) : toDrivePreviewUrl(safeUrl),
          responsable: safeStr(d.responsable),
          notas: safeStr(d.notas),
          mimeType: safeStr(d.mimeType),
          driveFileId,
          folderPath: safeStr(d.folderPath),
        };
      });
      if (docRows.length > 0) {
        const existingDocs = await tx
          .select({ id: entregables.id, driveFileId: entregables.driveFileId })
          .from(entregables);
        const incomingDocIds = new Set(docRows.map((r) => r.id));
        const incomingDocIdByDrive = new Map<string, string>();
        for (const r of docRows) {
          if (r.driveFileId) incomingDocIdByDrive.set(r.driveFileId, r.id);
        }
        for (const ex of existingDocs) {
          if (!ex.driveFileId) continue;
          const targetId = incomingDocIdByDrive.get(ex.driveFileId);
          if (targetId && targetId !== ex.id) {
            if (incomingDocIds.has(ex.id)) {
              await tx
                .update(entregables)
                .set({ driveFileId: null })
                .where(eq(entregables.id, ex.id));
            } else {
              await tx.delete(entregables).where(eq(entregables.id, ex.id));
            }
          }
        }
        for (const row of docRows) {
          await tx
            .insert(entregables)
            .values(row)
            .onConflictDoUpdate({ target: entregables.id, set: row });
          counts.entregables++;
        }
      }

      const hitoById = new Map<string, Hito>();
      for (const h of snapshot.calendario || []) {
        const id = safeStr(h?.id).trim();
        const titulo = safeStr(h?.titulo).trim();
        if (!id || !titulo) continue;
        hitoById.set(id, { ...h, id, titulo });
      }
      for (const h of hitoById.values()) {
        const tipoEvento = safeStr(h.tipoEvento);
        const row = {
          id: h.id,
          fecha: safeStr(h.fecha) || new Date().toISOString().slice(0, 10),
          bloque: safeStr(h.bloque, '10:00 - 11:00') || '10:00 - 11:00',
          cliente: safeStr(h.cliente),
          proyecto: safeStr(h.proyecto),
          tipoEvento,
          titulo: h.titulo,
          participantes: safeStr(h.participantes),
          estado: safeStr(h.estado, 'Programado') || 'Programado',
          notas: safeStr(h.notas),
          ubicacion: safeStr(h.ubicacion),
          mapsUrl: sanitizeHttpsUrl(h.mapsUrl || ''),
          syncCalendar: safeStr(h.syncCalendar, 'Programado') || 'Programado',
          googleEventId: safeStr(h.googleEventId),
          lane: safeStr(h.lane) || inferLane({ titulo: h.titulo, tipoEvento }),
          channel: safeStr(h.channel) || inferChannel({ titulo: h.titulo, tipoEvento }),
        };
        await tx.insert(hitos).values(row).onConflictDoUpdate({ target: hitos.id, set: row });
        counts.calendario++;
      }

      const tesById = new Map<string, MovimientoTesoreria>();
      for (const t of snapshot.tesoreria || []) {
        const id = safeStr(t?.id).trim();
        if (!id) continue;
        tesById.set(id, { ...t, id });
      }
      for (const t of tesById.values()) {
        const row = {
          id: t.id,
          fecha: safeStr(t.fecha) || new Date().toISOString().slice(0, 10),
          tipoDocumento: safeStr(t.tipoDocumento),
          numDocumento: safeStr(t.numDocumento),
          glosa: safeStr(t.glosa),
          cliente: safeStr(t.cliente),
          proyecto: safeStr(t.proyecto),
          neto: safeNum(t.neto),
          fechaPago: safeStr(t.fechaPago),
          montoPago: safeNum(t.montoPago),
          estado: safeStr(t.estado, 'Presupuesto') || 'Presupuesto',
          tipoPago: safeStr(t.tipoPago),
          bancoAbono: safeStr(t.bancoAbono),
          notas: safeStr(t.notas),
          attachment: t.attachment
            ? {
                name: safeStr(t.attachment.name),
                category: safeStr(t.attachment.category),
                url: sanitizeHttpsUrl(t.attachment.url),
                isImage: Boolean(t.attachment.isImage),
                ...(typeof t.attachment.sizeKB === 'number' && Number.isFinite(t.attachment.sizeKB)
                  ? { sizeKB: t.attachment.sizeKB }
                  : {}),
              }
            : null,
        };
        await tx.insert(tesoreria).values(row).onConflictDoUpdate({ target: tesoreria.id, set: row });
        counts.tesoreria++;
      }

      if (snapshot.catalogColumns || snapshot.sheetOptions) {
        const rawOpts = snapshot.sheetOptions || DEFAULT_CATALOG_FALLBACKS;
        const cleanOpts: SheetOptions = JSON.parse(JSON.stringify(rawOpts));
        const rawCols = snapshot.catalogColumns?.length
          ? snapshot.catalogColumns
          : buildDefaultCatalogColumns(cleanOpts);
        const cleanCols: CatalogColumn[] = rawCols.map((col, idx) => ({
          colIndex: typeof col.colIndex === 'number' && Number.isFinite(col.colIndex) ? col.colIndex : idx + 1,
          colLetter: safeStr(col.colLetter, String.fromCharCode(65 + idx)),
          header: safeStr(col.header, `Columna ${idx + 1}`),
          ...(col.key ? { key: safeStr(col.key) } : {}),
          values: Array.isArray(col.values) ? col.values.map((v) => safeStr(v)).filter(Boolean) : [],
        }));
        await tx
          .insert(catalogConfig)
          .values({
            key: 'main_catalog',
            columns: cleanCols,
            sheetOptions: cleanOpts,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: catalogConfig.key,
            set: {
              columns: cleanCols,
              sheetOptions: cleanOpts,
              updatedAt: new Date(),
            },
          });
      }
    });

    return { counts };
  } catch (error) {
    console.error('importCrmSnapshot failed:', error);
    throw new Error('Error al migrar datos al CRM.', { cause: error });
  }
}

export async function getOrCreateWebhookKey(): Promise<string> {
  try {
    const [existing] = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, 'webhook_key'))
      .limit(1);
    if (existing?.value) return existing.value;
    const generated = crypto.randomBytes(24).toString('hex');
    await db
      .insert(appSettings)
      .values({ key: 'webhook_key', value: generated, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value: generated, updatedAt: new Date() },
      });
    return generated;
  } catch (error) {
    console.error('getOrCreateWebhookKey failed:', error);
    throw new Error('Error al obtener llave de webhook.', { cause: error });
  }
}

export async function rotateWebhookKey(): Promise<string> {
  try {
    const generated = crypto.randomBytes(24).toString('hex');
    await db
      .insert(appSettings)
      .values({ key: 'webhook_key', value: generated, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value: generated, updatedAt: new Date() },
      });
    return generated;
  } catch (error) {
    console.error('rotateWebhookKey failed:', error);
    throw new Error('Error al rotar llave de webhook.', { cause: error });
  }
}

/* ============================================================================
   ROLE-BASED DATA SCOPING & PRIVATE INBOX ISOLATION
============================================================================ */
export interface CrmAccessContext {
  email: string;
  nombre: string;
  rol: string;
  isAdmin: boolean;
  scope: RoleScope;
  canViewCompanyInbox: boolean;
  canUseAgent: boolean;
  modules: NavViewId[];
  allowedFolders: string[];
}

function normalizeMatchToken(val: unknown): string {
  return normalizeRespName(String(val || ''))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function matchesAssignedUser(
  responsableField: string | undefined,
  ownerEmailField: string | undefined,
  actor: { email: string; nombre: string }
): boolean {
  const actorEmail = String(actor.email || '').trim().toLowerCase();
  const ownerEmail = String(ownerEmailField || '').trim().toLowerCase();
  if (actorEmail && ownerEmail && actorEmail === ownerEmail) {
    return true;
  }

  const respRaw = String(responsableField || '').trim();
  if (!respRaw) return false;

  const respLow = respRaw.toLowerCase();
  if (actorEmail && respLow.includes(actorEmail)) return true;

  const respNorm = normalizeMatchToken(respRaw);
  const actorNameNorm = normalizeMatchToken(actor.nombre);
  if (!respNorm || !actorNameNorm) return false;
  if (respNorm === actorNameNorm) return true;

  const respWords = respNorm.split(/\s+/).filter(Boolean);
  const actorWords = actorNameNorm.split(/\s+/).filter(Boolean);
  const emailLocal = actorEmail.split('@')[0]?.replace(/[^a-z0-9]/g, '') || '';

  if (respWords.length === 1) {
    const single = respWords[0];
    if (single.length >= 3) {
      if (actorWords[0] === single || emailLocal === single) return true;
    }
  } else if (actorWords.length >= 2) {
    const respSet = new Set(respWords);
    if (actorWords.every((w) => respSet.has(w))) return true;
    const actorSet = new Set(actorWords);
    if (respWords.every((w) => actorSet.has(w))) return true;
  }

  return false;
}

export function canActorAccessComunicacion(
  com: Comunicacion,
  actor: CrmAccessContext,
  visibleClientNames: Set<string>,
  visibleProjectIds: Set<string>
): boolean {
  const estado = com.estadoRevision || 'aprobado';
  const actorEmail = actor.email.trim().toLowerCase();
  const ownerEmail = String(com.ownerEmail || '').trim().toLowerCase();

  if (estado === 'por_revisar' || estado === 'descartado') {
    if (ownerEmail) {
      return ownerEmail === actorEmail;
    }
    const origen = String(com.origenIngesta || '').trim().toLowerCase();
    if (origen === 'gmail') {
      return actor.isAdmin;
    }
    return actor.isAdmin || actor.canViewCompanyInbox;
  }

  if (actor.isAdmin || actor.scope === 'all') {
    return true;
  }

  if (ownerEmail && ownerEmail === actorEmail) return true;
  if (matchesAssignedUser(com.responsable, com.ownerEmail, actor)) return true;

  const cliKey = String(com.cliente || '').trim().toLowerCase();
  if (cliKey && visibleClientNames.has(cliKey)) return true;

  const proyKey = extractProjectKey(com.proyecto || '').trim().toLowerCase();
  if (proyKey && visibleProjectIds.has(proyKey)) return true;

  return false;
}

function normalizeFolderSegment(val: unknown): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchDriveRootFolderByPath(
  folderPath: string | undefined,
  rootFolders: DriveRootFolderConfig[]
): DriveRootFolderConfig | null {
  const raw = String(folderPath || '').trim();
  if (!raw) return null;
  const parts = raw
    .split('/')
    .map((p) => normalizeFolderSegment(p))
    .filter(Boolean);
  if (parts.length === 0) return null;

  const trimmed =
    parts[0] === 'drive outside co.' ||
    parts[0] === 'repositorio outside co.' ||
    parts[0] === 'outside co.'
      ? parts.slice(1)
      : parts;
  const first = trimmed[0] || '';
  if (!first) return null;

  for (const rf of rootFolders) {
    if (normalizeFolderSegment(rf.name) === first || normalizeFolderSegment(rf.id) === first) {
      return rf;
    }
  }
  return null;
}

function filterDataForActor(full: AppData, actor: CrmAccessContext): {
  data: AppData;
  visibleClientNames: Set<string>;
  visibleClientIds: Set<string>;
  visibleProjectIds: Set<string>;
} {
  const hasModule = (m: NavViewId) => actor.isAdmin || actor.modules.includes(m);
  const canViewFinanzas = hasModule('finanzas');
  const fullAccessScope = actor.isAdmin || actor.scope === 'all';
  const allRootFolders = full.driveRootFolders || [];
  const allowedFolderSet = new Set(
    actor.isAdmin ? allRootFolders.map((f) => f.id) : actor.allowedFolders || []
  );
  const visibleRootFolders = allRootFolders.filter(
    (f) => actor.isAdmin || allowedFolderSet.has(f.id)
  );

  let proyectosList = full.proyectos;
  if (!fullAccessScope) {
    proyectosList = full.proyectos.filter((p) =>
      matchesAssignedUser(p.responsable, undefined, actor)
    );
  }
  if (!canViewFinanzas) {
    proyectosList = proyectosList.map((p) => ({
      ...p,
      honorarios: 0,
      facturado: 0,
      pagado: 0,
      proximoPagoMonto: 0,
      fechaProximoPago: '',
      estadoCobranza: '',
      hitoFacturacion: '',
    }));
  }

  const visibleProjectClients = new Set(
    proyectosList.map((p) => p.cliente.trim().toLowerCase()).filter(Boolean)
  );
  const visibleProjectIds = new Set(
    proyectosList.map((p) => p.id.trim().toLowerCase()).filter(Boolean)
  );

  let clientesList = full.clientes;
  if (!fullAccessScope) {
    clientesList = full.clientes.filter(
      (c) =>
        matchesAssignedUser(c.responsable, undefined, actor) ||
        matchesAssignedUser(c.sponsor, undefined, actor) ||
        visibleProjectClients.has(c.empresa.trim().toLowerCase())
    );
  }

  const visibleClientNames = new Set([
    ...visibleProjectClients,
    ...clientesList.map((c) => c.empresa.trim().toLowerCase()).filter(Boolean),
  ]);
  const visibleClientIds = new Set(clientesList.map((c) => c.id));

  let contactosList = full.contactos;
  if (!fullAccessScope) {
    contactosList = full.contactos.filter(
      (ct) =>
        (ct.clienteId && visibleClientIds.has(ct.clienteId)) ||
        visibleClientNames.has(ct.empresa.trim().toLowerCase())
    );
  }

  let comunicacionesList = full.comunicaciones;
  if (!hasModule('comunicaciones') && !hasModule('dashboard') && !hasModule('proyectos')) {
    comunicacionesList = [];
  } else {
    comunicacionesList = full.comunicaciones.filter((m) =>
      canActorAccessComunicacion(m, actor, visibleClientNames, visibleProjectIds)
    );
  }

  let entregablesList = full.entregables;
  if (!hasModule('entregables') && !hasModule('proyectos') && !hasModule('calendario')) {
    entregablesList = [];
  } else if (!actor.isAdmin) {
    entregablesList = full.entregables.filter((d) => {
      const matchedRoot = matchDriveRootFolderByPath(d.folderPath, allRootFolders);
      if (matchedRoot && matchedRoot.kind !== 'clients') {
        if (!allowedFolderSet.has(matchedRoot.id)) return false;
        const cleanCli = d.cliente.trim().toLowerCase();
        if (!fullAccessScope && cleanCli && cleanCli !== 'general') {
          return (
            matchesAssignedUser(d.responsable, undefined, actor) ||
            visibleClientNames.has(cleanCli) ||
            visibleProjectIds.has(extractProjectKey(d.proyecto).trim().toLowerCase())
          );
        }
        return true;
      }

      if (!allowedFolderSet.has('clientes')) {
        return false;
      }
      if (!fullAccessScope) {
        return (
          matchesAssignedUser(d.responsable, undefined, actor) ||
          visibleClientNames.has(d.cliente.trim().toLowerCase()) ||
          visibleProjectIds.has(extractProjectKey(d.proyecto).trim().toLowerCase())
        );
      }
      return true;
    });
  }

  let calendarioList = full.calendario;
  if (!hasModule('calendario') && !hasModule('dashboard')) {
    calendarioList = [];
  } else if (!fullAccessScope) {
    calendarioList = full.calendario.filter(
      (h) =>
        visibleClientNames.has(h.cliente.trim().toLowerCase()) ||
        visibleProjectIds.has(extractProjectKey(h.proyecto).trim().toLowerCase()) ||
        matchesAssignedUser(h.participantes, undefined, actor)
    );
  }

  const tesoreriaList = canViewFinanzas ? full.tesoreria : [];

  return {
    data: {
      ...full,
      proyectos: proyectosList,
      clientes: clientesList,
      contactos: contactosList,
      comunicaciones: comunicacionesList,
      entregables: entregablesList,
      calendario: calendarioList,
      tesoreria: tesoreriaList,
      driveRootFolders: visibleRootFolders,
    },
    visibleClientNames,
    visibleClientIds,
    visibleProjectIds,
  };
}

export async function getScopedCrmData(actor: CrmAccessContext): Promise<AppData> {
  const full = await getFullCrmData();
  return filterDataForActor(full, actor).data;
}

export async function getScopedCrmContext(actor: CrmAccessContext) {
  const full = await getFullCrmData();
  const scoped = filterDataForActor(full, actor);
  return {
    full,
    ...scoped,
  };
}

