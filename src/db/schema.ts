import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { CatalogColumn, SheetOptions, TreasuryAttachment } from '../types.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  nombre: text('nombre').notNull().default(''),
  rol: text('rol').notNull().default('Consultor Outside'),
  fotoUrl: text('foto_url').notNull().default(''),
  ubicacion: text('ubicacion').notNull().default(''),
  ubicacionLat: doublePrecision('ubicacion_lat'),
  ubicacionLng: doublePrecision('ubicacion_lng'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const clientes = pgTable('clientes', {
  id: text('id').primaryKey(),
  empresa: text('empresa').notNull(),
  industria: text('industria').notNull().default(''),
  tipoRelacion: text('tipo_relacion').notNull().default('Cliente Activo'),
  contacto: text('contacto').notNull().default(''),
  cargo: text('cargo').notNull().default(''),
  email: text('email').notNull().default(''),
  telefono: text('telefono').notNull().default(''),
  direccion: text('direccion').notNull().default(''),
  mapsUrl: text('maps_url').notNull().default(''),
  etiquetaGmail: text('etiqueta_gmail').notNull().default(''),
  syncContactos: text('sync_contactos').notNull().default('Pendiente'),
  sponsor: text('sponsor').notNull().default(''),
  responsable: text('responsable').notNull().default(''),
  estadoCuenta: text('estado_cuenta').notNull().default('Activa'),
  notas: text('notas').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const contactos = pgTable('contactos', {
  id: text('id').primaryKey(),
  clienteId: text('cliente_id').references(() => clientes.id, { onDelete: 'set null' }),
  empresa: text('empresa').notNull().default(''),
  nombre: text('nombre').notNull(),
  cargo: text('cargo').notNull().default(''),
  email: text('email').notNull().default(''),
  telefono: text('telefono').notNull().default(''),
  esPrincipal: boolean('es_principal').notNull().default(false),
  syncContactos: text('sync_contactos').notNull().default('Pendiente'),
  notas: text('notas').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const proyectos = pgTable('proyectos', {
  id: text('id').primaryKey(),
  cliente: text('cliente').notNull(),
  iniciativa: text('iniciativa').notNull(),
  linea: text('linea').notNull().default('01 · Loyalty & Benefits'),
  etapa: text('etapa').notNull().default('Etapa 1: Conocer (Know / Diagnóstico)'),
  estado: text('estado').notNull().default('Lead / Descubrimiento'),
  prioridad: text('prioridad').notNull().default('Media'),
  avance: integer('avance').notNull().default(0),
  honorarios: doublePrecision('honorarios').notNull().default(0),
  facturado: doublePrecision('facturado').notNull().default(0),
  pagado: doublePrecision('pagado').notNull().default(0),
  proximoPagoMonto: doublePrecision('proximo_pago_monto').notNull().default(0),
  fechaProximoPago: text('fecha_proximo_pago').notNull().default(''),
  estadoCobranza: text('estado_cobranza').notNull().default('Por Facturar'),
  hitoFacturacion: text('hito_facturacion').notNull().default(''),
  fechaInicio: text('fecha_inicio').notNull().default(''),
  fechaEntrega: text('fecha_entrega').notNull().default(''),
  responsable: text('responsable').notNull().default(''),
  proximoPaso: text('proximo_paso').notNull().default(''),
  ultimoResumen: text('ultimo_resumen').notNull().default(''),
  driveUrl: text('drive_url').notNull().default(''),
  temperatura: text('temperatura').notNull().default('cold'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const comunicaciones = pgTable('comunicaciones', {
  id: text('id').primaryKey(),
  fecha: text('fecha').notNull(),
  cliente: text('cliente').notNull().default(''),
  proyecto: text('proyecto').notNull().default(''),
  canal: text('canal').notNull().default('Email'),
  sentido: text('sentido').notNull().default('recibido'),
  participantes: text('participantes').notNull().default(''),
  resumen: text('resumen').notNull().default(''),
  acuerdos: text('acuerdos').notNull().default(''),
  proximaAccion: text('proxima_accion').notNull().default(''),
  responsable: text('responsable').notNull().default(''),
  fechaLimite: text('fecha_limite').notNull().default(''),
  estadoRevision: text('estado_revision').notNull().default('aprobado'),
  origenIngesta: text('origen_ingesta').notNull().default('manual'),
  externalId: text('external_id').unique(),
  remitente: text('remitente').notNull().default(''),
  asunto: text('asunto').notNull().default(''),
  urlOrigen: text('url_origen').notNull().default(''),
  ownerEmail: text('owner_email').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const entregables = pgTable('entregables', {
  id: text('id').primaryKey(),
  cliente: text('cliente').notNull().default(''),
  proyecto: text('proyecto').notNull().default(''),
  categoria: text('categoria').notNull().default(''),
  titulo: text('titulo').notNull(),
  version: text('version').notNull().default('v1.0'),
  estado: text('estado').notNull().default('Borrador'),
  fecha: text('fecha').notNull().default(''),
  driveUrl: text('drive_url').notNull().default(''),
  previewUrl: text('preview_url').notNull().default(''),
  responsable: text('responsable').notNull().default(''),
  notas: text('notas').notNull().default(''),
  mimeType: text('mime_type').notNull().default(''),
  driveFileId: text('drive_file_id').unique(),
  folderPath: text('folder_path').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const hitos = pgTable('hitos', {
  id: text('id').primaryKey(),
  fecha: text('fecha').notNull(),
  bloque: text('bloque').notNull().default('10:00 - 11:00'),
  cliente: text('cliente').notNull().default(''),
  proyecto: text('proyecto').notNull().default(''),
  tipoEvento: text('tipo_evento').notNull().default(''),
  titulo: text('titulo').notNull(),
  participantes: text('participantes').notNull().default(''),
  estado: text('estado').notNull().default('Programado'),
  notas: text('notas').notNull().default(''),
  ubicacion: text('ubicacion').notNull().default(''),
  mapsUrl: text('maps_url').notNull().default(''),
  syncCalendar: text('sync_calendar').notNull().default('Programado'),
  googleEventId: text('google_event_id').notNull().default(''),
  lane: text('lane').notNull().default('tronco'),
  channel: text('channel').notNull().default('reunion'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const tesoreria = pgTable('tesoreria', {
  id: text('id').primaryKey(),
  fecha: text('fecha').notNull(),
  tipoDocumento: text('tipo_documento').notNull().default(''),
  numDocumento: text('num_documento').notNull().default(''),
  glosa: text('glosa').notNull().default(''),
  cliente: text('cliente').notNull().default(''),
  proyecto: text('proyecto').notNull().default(''),
  neto: doublePrecision('neto').notNull().default(0),
  fechaPago: text('fecha_pago').notNull().default(''),
  montoPago: doublePrecision('monto_pago').notNull().default(0),
  estado: text('estado').notNull().default('Presupuesto'),
  tipoPago: text('tipo_pago').notNull().default(''),
  bancoAbono: text('banco_abono').notNull().default(''),
  notas: text('notas').notNull().default(''),
  attachment: jsonb('attachment').$type<TreasuryAttachment | null>(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const catalogConfig = pgTable('catalog_config', {
  key: text('key').primaryKey(),
  columns: jsonb('columns').$type<CatalogColumn[]>().notNull(),
  sheetOptions: jsonb('sheet_options').$type<SheetOptions>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export interface AuditFieldChange {
  field: string;
  label?: string;
  before?: string;
  after?: string;
}

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  entityLabel: text('entity_label').notNull().default(''),
  action: text('action').notNull(),
  actorEmail: text('actor_email').notNull().default(''),
  actorName: text('actor_name').notNull().default(''),
  summary: text('summary').notNull().default(''),
  changes: jsonb('changes').$type<AuditFieldChange[]>(),
  source: text('source').notNull().default('crm'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const clientesRelations = relations(clientes, ({ many }) => ({
  contactos: many(contactos),
}));

export const contactosRelations = relations(contactos, ({ one }) => ({
  cliente: one(clientes, {
    fields: [contactos.clienteId],
    references: [clientes.id],
  }),
}));
