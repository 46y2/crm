import { and, desc, eq, gte } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  clientes,
  comunicaciones,
  contactos,
  entregables,
  hitos,
  proyectos,
  tesoreria,
  type AuditFieldChange,
} from './schema.ts';
import type {
  AuditAction,
  AuditDateRangePreset,
  AuditEntityType,
  AuditLogEntry,
  EntityAuditDetailResponse,
  GlobalAuditResponse,
  NavViewId,
} from '../types.ts';
import { getScopedCrmContext, type CrmAccessContext } from './crm.ts';

export interface AuditActorContext {
  actorEmail?: string;
  actorName?: string;
  source?: 'crm' | 'siwa' | 'gmail' | 'drive' | 'calendar' | 'webhook' | 'system';
}

export const AUDIT_ENTITY_LABELS: Record<AuditEntityType, string> = {
  proyecto: 'Proyecto',
  cliente: 'Cliente',
  contacto: 'Contacto',
  comunicacion: 'Comunicación',
  entregable: 'Entregable',
  hito: 'Hito / Calendario',
  tesoreria: 'Tesorería',
};

const ENTITY_TO_MODULE: Record<AuditEntityType, NavViewId> = {
  proyecto: 'proyectos',
  cliente: 'clientes',
  contacto: 'clientes',
  comunicacion: 'comunicaciones',
  entregable: 'entregables',
  hito: 'calendario',
  tesoreria: 'finanzas',
};

const FIELD_LABEL_MAP: Record<AuditEntityType, Record<string, string>> = {
  proyecto: {
    cliente: 'Cliente',
    iniciativa: 'Iniciativa',
    linea: 'Línea de servicio',
    etapa: 'Etapa',
    estado: 'Estado',
    prioridad: 'Prioridad',
    avance: 'Avance (%)',
    honorarios: 'Honorarios',
    facturado: 'Facturado',
    pagado: 'Pagado',
    proximoPagoMonto: 'Próximo pago',
    fechaProximoPago: 'Fecha próximo pago',
    estadoCobranza: 'Estado cobranza',
    hitoFacturacion: 'Hito facturación',
    fechaInicio: 'Fecha inicio',
    fechaEntrega: 'Fecha entrega',
    responsable: 'Responsable',
    proximoPaso: 'Próximo paso',
    ultimoResumen: 'Último resumen',
    driveUrl: 'Carpeta Drive',
  },
  cliente: {
    empresa: 'Empresa',
    industria: 'Industria',
    tipoRelacion: 'Tipo relación',
    contacto: 'Contacto principal',
    cargo: 'Cargo',
    email: 'Correo',
    telefono: 'Teléfono',
    direccion: 'Dirección',
    mapsUrl: 'Enlace Maps',
    etiquetaGmail: 'Etiqueta Gmail',
    syncContactos: 'Estado sincronización',
    sponsor: 'Sponsor',
    responsable: 'Responsable',
    estadoCuenta: 'Estado cuenta',
    notas: 'Notas',
  },
  contacto: {
    empresa: 'Empresa',
    nombre: 'Nombre',
    cargo: 'Cargo',
    email: 'Correo',
    telefono: 'Teléfono',
    esPrincipal: 'Contacto principal',
    syncContactos: 'Estado sincronización',
    notas: 'Notas',
  },
  comunicacion: {
    fecha: 'Fecha',
    cliente: 'Cliente',
    proyecto: 'Proyecto',
    canal: 'Canal',
    sentido: 'Sentido',
    participantes: 'Participantes',
    resumen: 'Resumen',
    acuerdos: 'Acuerdos',
    proximaAccion: 'Próxima acción',
    responsable: 'Responsable',
    fechaLimite: 'Fecha límite',
    estadoRevision: 'Estado revisión',
    asunto: 'Asunto',
  },
  entregable: {
    cliente: 'Cliente',
    proyecto: 'Proyecto',
    categoria: 'Categoría',
    titulo: 'Título',
    version: 'Versión',
    estado: 'Estado',
    fecha: 'Fecha',
    driveUrl: 'Enlace Drive',
    responsable: 'Responsable',
    notas: 'Notas',
    folderPath: 'Carpeta',
  },
  hito: {
    fecha: 'Fecha',
    bloque: 'Bloque horario',
    cliente: 'Cliente',
    proyecto: 'Proyecto',
    tipoEvento: 'Tipo evento',
    titulo: 'Título',
    participantes: 'Participantes',
    estado: 'Estado',
    notas: 'Notas',
    ubicacion: 'Ubicación',
    mapsUrl: 'Enlace',
    syncCalendar: 'Sync Calendar',
    lane: 'Carril Roadmap',
    channel: 'Canal Roadmap',
  },
  tesoreria: {
    fecha: 'Fecha',
    tipoDocumento: 'Tipo documento',
    numDocumento: 'N° documento',
    glosa: 'Glosa',
    cliente: 'Cliente',
    proyecto: 'Proyecto',
    neto: 'Monto neto',
    fechaPago: 'Fecha pago',
    montoPago: 'Monto pago',
    estado: 'Estado',
    tipoPago: 'Medio de pago',
    bancoAbono: 'Banco abono',
    notas: 'Notas',
  },
};

function formatFieldVal(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'boolean') return val ? 'Sí' : 'No';
  const s = String(val).trim();
  return s.length > 140 ? `${s.slice(0, 137)}...` : s;
}

export function buildAuditEntityLabel(
  entityType: AuditEntityType,
  row: Record<string, unknown> | null | undefined
): string {
  if (!row) return '';
  switch (entityType) {
    case 'proyecto':
      return [row.cliente, row.iniciativa].filter(Boolean).join(' · ') || String(row.id || '');
    case 'cliente':
      return String(row.empresa || row.id || '');
    case 'contacto':
      return [row.nombre, row.empresa].filter(Boolean).join(' · ') || String(row.id || '');
    case 'comunicacion':
      return (
        [row.cliente, row.canal, row.asunto || row.resumen]
          .filter(Boolean)
          .map((x) => String(x).slice(0, 60))
          .join(' · ') || String(row.id || '')
      );
    case 'entregable':
      return [row.titulo, row.cliente].filter(Boolean).join(' · ') || String(row.id || '');
    case 'hito':
      return [row.titulo, row.cliente].filter(Boolean).join(' · ') || String(row.id || '');
    case 'tesoreria':
      return (
        [row.tipoDocumento, row.numDocumento || row.glosa, row.cliente]
          .filter(Boolean)
          .join(' · ') || String(row.id || '')
      );
  }
}

export function computeAuditFieldChanges(
  entityType: AuditEntityType,
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  updatedKeys?: Iterable<string>
): AuditFieldChange[] {
  const labels = FIELD_LABEL_MAP[entityType] || {};
  const keys = updatedKeys ? Array.from(updatedKeys) : Object.keys(labels);
  const out: AuditFieldChange[] = [];

  for (const field of keys) {
    if (!labels[field]) continue;
    const prevStr = formatFieldVal(before[field]);
    const nextStr = formatFieldVal(after[field]);
    if (prevStr === nextStr) continue;
    out.push({
      field,
      label: labels[field],
      before: prevStr || '(vacío)',
      after: nextStr || '(vacío)',
    });
  }

  if (entityType === 'tesoreria') {
    const prevAtt = (before.attachment as { name?: string } | null)?.name || '';
    const nextAtt = (after.attachment as { name?: string } | null)?.name || '';
    if (prevAtt !== nextAtt) {
      out.push({
        field: 'attachment',
        label: 'Respaldo adjunto',
        before: prevAtt || '(sin respaldo)',
        after: nextAtt || '(sin respaldo)',
      });
    }
  }

  return out;
}

export async function recordAuditEvent(params: {
  entityType: AuditEntityType;
  entityId: string;
  entityLabel?: string;
  action: AuditAction;
  audit?: AuditActorContext;
  summary?: string;
  changes?: AuditFieldChange[];
}): Promise<void> {
  try {
    const actorEmail = String(params.audit?.actorEmail || '').trim().toLowerCase();
    const actorName =
      String(params.audit?.actorName || '').trim() ||
      (actorEmail ? actorEmail.split('@')[0] : 'Sistema CRM');
    const source = params.audit?.source || 'crm';
    const label = String(params.entityLabel || params.entityId || '').trim().slice(0, 180);

    const actionVerb =
      params.action === 'create'
        ? 'Creó'
        : params.action === 'update'
        ? 'Modificó'
        : 'Eliminó';
    const typeLabel = AUDIT_ENTITY_LABELS[params.entityType] || params.entityType;
    const defaultSummary = `${actionVerb} ${typeLabel.toLowerCase()}${label ? `: ${label}` : ''}`;

    await db.insert(auditLogs).values({
      entityType: params.entityType,
      entityId: String(params.entityId),
      entityLabel: label,
      action: params.action,
      actorEmail,
      actorName,
      summary: String(params.summary || defaultSummary).slice(0, 320),
      changes: params.changes && params.changes.length > 0 ? params.changes : null,
      source,
    });
  } catch (error) {
    console.error('recordAuditEvent failed:', error);
  }
}

async function fetchEntityFallbackMeta(
  entityType: AuditEntityType,
  entityId: string
): Promise<{ createdAt: Date | null; label: string } | null> {
  switch (entityType) {
    case 'proyecto': {
      const [row] = await db.select().from(proyectos).where(eq(proyectos.id, entityId)).limit(1);
      return row ? { createdAt: row.createdAt || null, label: buildAuditEntityLabel('proyecto', row) } : null;
    }
    case 'cliente': {
      const [row] = await db.select().from(clientes).where(eq(clientes.id, entityId)).limit(1);
      return row ? { createdAt: row.createdAt || null, label: buildAuditEntityLabel('cliente', row) } : null;
    }
    case 'contacto': {
      const [row] = await db.select().from(contactos).where(eq(contactos.id, entityId)).limit(1);
      return row ? { createdAt: row.createdAt || null, label: buildAuditEntityLabel('contacto', row) } : null;
    }
    case 'comunicacion': {
      const [row] = await db.select().from(comunicaciones).where(eq(comunicaciones.id, entityId)).limit(1);
      return row ? { createdAt: row.createdAt || null, label: buildAuditEntityLabel('comunicacion', row) } : null;
    }
    case 'entregable': {
      const [row] = await db.select().from(entregables).where(eq(entregables.id, entityId)).limit(1);
      return row ? { createdAt: row.createdAt || null, label: buildAuditEntityLabel('entregable', row) } : null;
    }
    case 'hito': {
      const [row] = await db.select().from(hitos).where(eq(hitos.id, entityId)).limit(1);
      return row ? { createdAt: row.createdAt || null, label: buildAuditEntityLabel('hito', row) } : null;
    }
    case 'tesoreria': {
      const [row] = await db.select().from(tesoreria).where(eq(tesoreria.id, entityId)).limit(1);
      return row ? { createdAt: row.createdAt || null, label: buildAuditEntityLabel('tesoreria', row) } : null;
    }
  }
}

function mapAuditRow(row: typeof auditLogs.$inferSelect): AuditLogEntry {
  return {
    id: row.id,
    entityType: row.entityType as AuditEntityType,
    entityId: row.entityId,
    entityLabel: row.entityLabel,
    action: row.action as AuditAction,
    actorEmail: row.actorEmail,
    actorName: row.actorName,
    summary: row.summary,
    changes: row.changes || null,
    source: row.source,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getEntityAuditHistory(
  entityType: AuditEntityType,
  entityId: string
): Promise<EntityAuditDetailResponse> {
  const [rows, entityMeta] = await Promise.all([
    db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityType, entityType), eq(auditLogs.entityId, entityId)))
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id)),
    fetchEntityFallbackMeta(entityType, entityId),
  ]);

  const mapped = rows.map(mapAuditRow);
  const createEvent = [...mapped].reverse().find((r) => r.action === 'create');
  const modifications = mapped.filter((r) => r.action === 'update');

  const resolvedLabel =
    entityMeta?.label ||
    mapped[0]?.entityLabel ||
    `${AUDIT_ENTITY_LABELS[entityType]} ${entityId}`;

  return {
    entityType,
    entityId,
    entityLabel: resolvedLabel,
    created: createEvent
      ? {
          actorName: createEvent.actorName || createEvent.actorEmail || 'Usuario CRM',
          actorEmail: createEvent.actorEmail,
          createdAt: createEvent.createdAt,
          source: createEvent.source,
          inferred: false,
        }
      : {
          actorName: 'Registro previo (sin trazabilidad de creador)',
          actorEmail: '',
          createdAt: entityMeta?.createdAt ? entityMeta.createdAt.toISOString() : null,
          source: 'system',
          inferred: true,
        },
    modifications,
    events: mapped,
  };
}

export function resolveRangeStartDate(range: AuditDateRangePreset): Date {
  const now = new Date();
  const start = new Date(now);
  if (range === '1w') {
    start.setDate(start.getDate() - 7);
  } else if (range === '1m') {
    start.setMonth(start.getMonth() - 1);
  } else {
    start.setFullYear(start.getFullYear() - 1);
  }
  return start;
}

export async function getGlobalAuditLogs(opts: {
  actor: CrmAccessContext;
  range?: AuditDateRangePreset;
  action?: 'all' | AuditAction;
  entityType?: 'all' | AuditEntityType;
  search?: string;
  limit?: number;
}): Promise<GlobalAuditResponse> {
  const range: AuditDateRangePreset =
    opts.range === '1w' || opts.range === '12m' ? opts.range : '1m';
  const sinceDate = resolveRangeStartDate(range);

  const conditions = [gte(auditLogs.createdAt, sinceDate)];
  if (opts.action && opts.action !== 'all') {
    conditions.push(eq(auditLogs.action, opts.action));
  }
  if (opts.entityType && opts.entityType !== 'all') {
    conditions.push(eq(auditLogs.entityType, opts.entityType));
  }

  const rawRows = await db
    .select()
    .from(auditLogs)
    .where(and(...conditions))
    .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
    .limit(Math.min(500, Math.max(50, opts.limit || 300)));

  let mapped = rawRows.map(mapAuditRow);

  if (!opts.actor.isAdmin) {
    const allowedMods = new Set(opts.actor.modules);
    mapped = mapped.filter((entry) => allowedMods.has(ENTITY_TO_MODULE[entry.entityType]));

    if (opts.actor.scope === 'assigned') {
      const scoped = await getScopedCrmContext(opts.actor);
      const visibleIdsByType: Record<AuditEntityType, Set<string>> = {
        proyecto: new Set(scoped.data.proyectos.map((x) => x.id)),
        cliente: new Set(scoped.data.clientes.map((x) => x.id)),
        contacto: new Set(scoped.data.contactos.map((x) => x.id)),
        comunicacion: new Set(scoped.data.comunicaciones.map((x) => x.id)),
        entregable: new Set(scoped.data.entregables.map((x) => x.id)),
        hito: new Set(scoped.data.calendario.map((x) => x.id)),
        tesoreria: new Set(scoped.data.tesoreria.map((x) => x.id)),
      };
      const actorMail = opts.actor.email.toLowerCase();
      mapped = mapped.filter(
        (entry) =>
          visibleIdsByType[entry.entityType]?.has(entry.entityId) ||
          (actorMail && entry.actorEmail.toLowerCase() === actorMail)
      );
    }
  }

  const q = String(opts.search || '').trim().toLowerCase();
  if (q) {
    mapped = mapped.filter((entry) => {
      const hay = `${entry.entityId} ${entry.entityLabel} ${entry.actorName} ${entry.actorEmail} ${entry.summary}`.toLowerCase();
      return hay.includes(q);
    });
  }

  const counts = {
    create: mapped.filter((e) => e.action === 'create').length,
    update: mapped.filter((e) => e.action === 'update').length,
    delete: mapped.filter((e) => e.action === 'delete').length,
  };

  return {
    range,
    since: sinceDate.toISOString(),
    total: mapped.length,
    counts,
    logs: mapped,
  };
}
