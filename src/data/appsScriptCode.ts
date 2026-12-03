export const FULL_APPS_SCRIPT_CODE = `/**
 * API_WEBAPP.gs — Control de Proyectos Outside Co. (v2.4 Completo)
 * Backend bidireccional completo (POST con autenticación por token firmado HMAC-SHA256)
 * para Google Sheets (incluye Contactos, Tesorería, Bandeja "A revisar" de Comunicaciones y Roadmap),
 * Ingesta automática Gmail (etiquetas/dominios), Webhook Formulario Web, Drive y Calendar.
 *
 * Auto-repara pestañas y columnas faltantes en Google Sheets al sincronizar o escribir.
 */

const DRIVE_ROOT_FOLDER_ID = '1IuifGGgeLQR44UhD0bNin6gvJj4caBku';
const DRIVE_TOP_SECTIONS = ['Clientes', 'Legal', 'Biblioteca de Conocimiento'];

const AUTH_CONFIG = {
  SECRET_PROP: 'OUTSIDE_AUTH_SECRET',
  WEBHOOK_SECRET_PROP: 'OUTSIDE_WEBHOOK_SECRET',
  TTL_HOURS_PROP: 'OUTSIDE_TOKEN_TTL_HOURS',
  DEFAULT_TTL_HOURS: 168,
  MAX_LOGIN_ATTEMPTS: 5,
  LOCKOUT_SECONDS: 900
};

const SHEET_SCHEMAS = {
  proyectos: {
    name: 'Proyectos',
    aliases: ['Proyectos & Solicitudes', 'Proyectos'],
    idHeaders: ['ID Proyecto', 'id'],
    headers: [
      'ID Proyecto', 'Cliente', 'Nombre Iniciativa', 'Línea de Servicio',
      'Etapa Framework Outside', 'Estado Solicitud', 'Prioridad', '% Avance',
      'Presupuesto / Honorarios', 'Monto Facturado', 'Monto Pagado',
      'Próximo Pago Estimado', 'Fecha Próximo Pago', 'Estado Cobranza',
      'Hito Facturación / Glosa', 'Fecha Inicio', 'Fecha Entrega Comprometida',
      'Responsable', 'Próximo Paso', 'Último Resumen Correo (IA)', 'Carpeta Drive Proyecto',
      'Temperatura'
    ]
  },
  clientes: {
    name: 'Clientes',
    aliases: ['Clientes & Contactos', 'Clientes'],
    idHeaders: ['ID Cliente', 'id'],
    headers: [
      'ID Cliente', 'Empresa', 'Industria', 'Tipo Relación', 'Contacto Principal',
      'Cargo', 'Email', 'Teléfono', 'Dirección Casa Matriz / Ubicación',
      'Enlace Google Maps', 'Etiqueta Gmail', 'Sincronización Contactos',
      'Sponsor Ejecutivo', 'Responsable Outside', 'Estado Cuenta', 'Notas'
    ]
  },
  contactos: {
    name: 'Contactos',
    aliases: ['Contactos', 'Contactos Clientes'],
    idHeaders: ['ID Contacto', 'id'],
    headers: [
      'ID Contacto', 'ID Cliente', 'Empresa', 'Nombre', 'Cargo',
      'Email', 'Teléfono', 'Principal', 'Sincronización Contactos', 'Notas'
    ]
  },
  comunicaciones: {
    name: 'Comunicaciones',
    aliases: ['Comunicaciones & Bitácora', 'Bitácora', 'Comunicaciones'],
    idHeaders: ['ID Com', 'id'],
    headers: [
      'ID Com', 'Fecha', 'Cliente', 'Proyecto', 'Canal', 'Sentido', 'Participantes',
      'Resumen Ejecutivo', 'Acuerdos / Compromisos', 'Próxima Acción',
      'Responsable Seguimiento', 'Fecha Límite',
      'Estado Revisión', 'Origen Ingesta', 'ID Externo', 'Remitente / Email', 'Asunto', 'Enlace Origen'
    ]
  },
  entregables: {
    name: 'Entregables',
    aliases: ['Entregables & Drive', 'Documentos', 'Entregables'],
    idHeaders: ['ID Doc', 'id'],
    headers: [
      'ID Doc', 'Cliente', 'Proyecto', 'Categoría', 'Nombre Documento',
      'Versión', 'Estado', 'Fecha', 'Enlace / Ubicación Drive',
      'Responsable', 'Notas de Respaldo'
    ]
  },
  calendario: {
    name: 'Calendario',
    aliases: ['Calendario & Hitos', 'Hitos', 'Calendario'],
    idHeaders: ['ID Evento Calendar', 'id'],
    headers: [
      'ID Evento Calendar', 'Fecha', 'Hora / Bloque', 'Cliente', 'Proyecto',
      'Tipo Evento', 'Título / Objetivo', 'Participantes Clave', 'Estado',
      'Link Reunión / Notas', 'Ubicación / Sala', 'Ruta Google Maps', 'Estado Sync Calendar',
      'Carril Roadmap', 'Canal Roadmap'
    ]
  },
  tesoreria: {
    name: 'Tesorería',
    aliases: ['Tesorería', 'Tesoreria', 'Finanzas & Pagos'],
    idHeaders: ['ID Tesorería', 'ID', 'id'],
    headers: [
      'ID Tesorería', 'Fecha Documento', 'Tipo Documento', 'N° Documento',
      'Glosa', 'Cliente', 'Proyecto', 'Monto Doc. (Neto)', 'Fecha Pago',
      'Monto Movimiento', 'Estado Cobranza', 'Tipo de Pago', 'Banco Abono',
      'Notas', 'Respaldo Nombre', 'Respaldo Categoría', 'Respaldo URL'
    ]
  },
  usuarios: {
    name: 'Usuarios',
    aliases: ['Usuarios', 'Accesos'],
    idHeaders: ['Email', 'email'],
    headers: [
      'Email', 'Nombre', 'Rol', 'Salt', 'Hash Clave', 'Activo', 'Último Acceso', 'Foto Perfil'
    ]
  },
  parametros: {
    name: 'Parámetros & Catálogo',
    aliases: ['Parámetros & Catálogo', 'Parametros & Catalogo', 'Parámetros', 'Parametros', 'Catálogo', 'Catalogo'],
    idHeaders: [],
    headers: [
      'Línea de Servicio', 'Etapa Framework Outside', 'Estado Solicitud',
      'Prioridad', 'Responsable Outside', 'Tipo Reunión / Evento',
      'Canal Comunicación', 'Categoría Entregable', 'Estado Entregable',
      'Estado Hito / Calendario', 'Estado Cobranza', 'Tipo Documento'
    ]
  }
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🔐 Outside Co. Auth')
    .addItem('➕ Crear / Actualizar Usuario', 'uiCrearOActualizarUsuario')
    .addItem('🔑 Resetear Clave de Usuario', 'uiResetearClaveUsuario')
    .addSeparator()
    .addItem('📧 Sincronizar Gmail → A revisar', 'cronSyncGmailComunicaciones')
    .addItem('🌐 Ver / Rotar Webhook Web', 'uiConfigurarWebhookWeb')
    .addSeparator()
    .addItem('🛡️ Rotar Secreto (Cerrar todas las sesiones)', 'uiRotarSecretoSesiones')
    .addToUi();
}

function doGet() {
  return jsonResponse_({
    status: 'error',
    code: 'AUTH_REQUIRED',
    message: 'Este Web App requiere autenticación vía POST con token de sesión.'
  });
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = String(body.action || '').trim();
    const data = body.data || {};

    if (action === 'login') return jsonResponse_(handleLogin_(data));
    if (action === 'ingestWebLead') return jsonResponse_(handleIngestWebLead_(body));

    const authUser = verifyToken_(body.token);

    if (action === 'getData') {
      return jsonResponse_({ status: 'ok', user: authUser, ...buildFullPayload_() });
    }
    if (action === 'changePassword') return jsonResponse_(handleChangePassword_(authUser, data));
    if (action === 'updateProfile') return jsonResponse_(handleUpdateProfile_(authUser, data));
    if (action === 'listDriveFiles') return jsonResponse_(handleListDriveFiles_(data));
    if (action === 'syncDriveEntregables') {
      const syncResult = handleSyncDriveEntregables_(data, authUser);
      return jsonResponse_({
        status: 'ok',
        message: syncResult.message,
        syncSummary: syncResult.syncSummary,
        user: authUser,
        ...buildFullPayload_()
      });
    }
    if (action === 'syncGmailInbox') {
      const gmailRes = handleSyncGmailInbox_(data, authUser);
      return jsonResponse_({
        status: 'ok',
        message: gmailRes.message,
        addedCount: gmailRes.addedCount,
        skippedCount: gmailRes.skippedCount,
        user: authUser,
        ...buildFullPayload_()
      });
    }

    let message = 'Operación completada en Google Sheets.';
    switch (action) {
      case 'createProyecto': message = handleCreateProyecto_(data, authUser); break;
      case 'updateProyecto': message = handleUpdateProyecto_(data); break;
      case 'deleteProyecto': message = handleDeleteById_('proyectos', data.id, 'Proyecto'); break;
      case 'updateFinanzasProyecto': message = handleUpdateFinanzasProyecto_(data); break;
      case 'createCliente': message = handleCreateCliente_(data, authUser); break;
      case 'updateCliente': message = handleUpdateCliente_(data); break;
      case 'deleteCliente': message = handleDeleteById_('clientes', data.id, 'Cliente'); break;
      case 'createContacto': message = handleCreateContacto_(data); break;
      case 'updateContacto': message = handleUpdateContacto_(data); break;
      case 'deleteContacto': message = handleDeleteById_('contactos', data.id, 'Contacto'); break;
      case 'createComunicacion': message = handleCreateComunicacion_(data, authUser); break;
      case 'updateComunicacion': message = handleUpdateComunicacion_(data, authUser); break;
      case 'deleteComunicacion': message = handleDeleteById_('comunicaciones', data.id, 'Comunicación'); break;
      case 'createEntregable': message = handleCreateEntregable_(data, authUser); break;
      case 'updateEntregable': message = handleUpdateEntregable_(data); break;
      case 'deleteEntregable': message = handleDeleteById_('entregables', data.id, 'Entregable'); break;
      case 'createHito': message = handleCreateHito_(data); break;
      case 'updateHito': message = handleUpdateHito_(data); break;
      case 'deleteHito': message = handleDeleteById_('calendario', data.id, 'Hito'); break;
      case 'createTesoreria': message = handleCreateTesoreria_(data); break;
      case 'updateTesoreria': message = handleUpdateTesoreria_(data); break;
      case 'deleteTesoreria': message = handleDeleteById_('tesoreria', data.id, 'Movimiento Tesorería'); break;
      case 'saveCatalogVariables': message = handleSaveCatalogVariables_(data); break;
      case 'sendEmailProyecto': message = handleSendEmailProyecto_(data, authUser); break;
      default: throw new Error('Acción no soportada: ' + action);
    }

    return jsonResponse_({
      status: 'ok',
      message: message,
      user: authUser,
      ...buildFullPayload_()
    });
  } catch (err) {
    return jsonResponse_({
      status: 'error',
      code: err.code || 'SERVER_ERROR',
      message: err.message || String(err)
    });
  }
}

/* ============================================================================
   CRUD HANDLERS: PROYECTOS
============================================================================ */
function handleCreateProyecto_(d, authUser) {
  const sheet = getOrCreateSheet_('proyectos');
  const nextId = ensureUniqueId_(sheet, SHEET_SCHEMAS.proyectos.idHeaders, d.id, 'PRJ');
  appendRecord_(sheet, {
    'ID Proyecto': nextId,
    'Cliente': d.cliente || '',
    'Nombre Iniciativa': d.iniciativa || '',
    'Línea de Servicio': d.linea || '01 · Loyalty & Benefits',
    'Etapa Framework Outside': d.etapa || 'Etapa 1: Conocer (Know / Diagnóstico)',
    'Estado Solicitud': d.estado || 'Lead / Descubrimiento',
    'Prioridad': d.prioridad || 'Media',
    '% Avance': Number(d.avance || 0),
    'Presupuesto / Honorarios': Number(d.honorarios || 0),
    'Monto Facturado': Number(d.facturado || 0),
    'Monto Pagado': Number(d.pagado || 0),
    'Próximo Pago Estimado': Number(d.proximoPagoMonto || 0),
    'Fecha Próximo Pago': d.fechaProximoPago || d.fechaEntrega || '',
    'Estado Cobranza': d.estadoCobranza || 'Por Facturar',
    'Hito Facturación / Glosa': d.hitoFacturacion || '',
    'Fecha Inicio': d.fechaInicio || todayIso_(),
    'Fecha Entrega Comprometida': d.fechaEntrega || '',
    'Responsable': d.responsable || (authUser ? authUser.nombre : ''),
    'Próximo Paso': d.proximoPaso || '',
    'Último Resumen Correo (IA)': d.ultimoResumen || '',
    'Carpeta Drive Proyecto': d.driveUrl || '',
    'Temperatura': d.temperatura || ''
  });
  return 'Proyecto ' + nextId + ' creado en Google Sheets.';
}

function handleUpdateProyecto_(d) {
  const sheet = getOrCreateSheet_('proyectos');
  const updates = {};
  if (d.cliente !== undefined) updates['Cliente'] = d.cliente;
  if (d.iniciativa !== undefined) updates['Nombre Iniciativa'] = d.iniciativa;
  if (d.linea !== undefined) updates['Línea de Servicio'] = d.linea;
  if (d.etapa !== undefined) updates['Etapa Framework Outside'] = d.etapa;
  if (d.estado !== undefined) updates['Estado Solicitud'] = d.estado;
  if (d.prioridad !== undefined) updates['Prioridad'] = d.prioridad;
  if (d.avance !== undefined) updates['% Avance'] = Number(d.avance || 0);
  if (d.honorarios !== undefined) updates['Presupuesto / Honorarios'] = Number(d.honorarios || 0);
  if (d.facturado !== undefined) updates['Monto Facturado'] = Number(d.facturado || 0);
  if (d.pagado !== undefined) updates['Monto Pagado'] = Number(d.pagado || 0);
  if (d.proximoPagoMonto !== undefined) updates['Próximo Pago Estimado'] = Number(d.proximoPagoMonto || 0);
  if (d.fechaProximoPago !== undefined) updates['Fecha Próximo Pago'] = d.fechaProximoPago;
  if (d.estadoCobranza !== undefined) updates['Estado Cobranza'] = d.estadoCobranza;
  if (d.hitoFacturacion !== undefined) updates['Hito Facturación / Glosa'] = d.hitoFacturacion;
  if (d.fechaInicio !== undefined) updates['Fecha Inicio'] = d.fechaInicio;
  if (d.fechaEntrega !== undefined) updates['Fecha Entrega Comprometida'] = d.fechaEntrega;
  if (d.responsable !== undefined) updates['Responsable'] = d.responsable;
  if (d.proximoPaso !== undefined) updates['Próximo Paso'] = d.proximoPaso;
  if (d.ultimoResumen !== undefined) updates['Último Resumen Correo (IA)'] = d.ultimoResumen;
  if (d.driveUrl !== undefined) updates['Carpeta Drive Proyecto'] = d.driveUrl;
  if (d.temperatura !== undefined) updates['Temperatura'] = d.temperatura;
  updateRecordById_(sheet, SHEET_SCHEMAS.proyectos.idHeaders, d.id, updates);
  return 'Proyecto ' + d.id + ' actualizado en Google Sheets.';
}

function handleUpdateFinanzasProyecto_(d) {
  return handleUpdateProyecto_(d);
}

/* ============================================================================
   CRUD HANDLERS: CLIENTES
============================================================================ */
function handleCreateCliente_(d, authUser) {
  const sheet = getOrCreateSheet_('clientes');
  const nextId = ensureUniqueId_(sheet, SHEET_SCHEMAS.clientes.idHeaders, d.id, 'CLI');
  appendRecord_(sheet, {
    'ID Cliente': nextId,
    'Empresa': d.empresa || '',
    'Industria': d.industria || '',
    'Tipo Relación': d.tipoRelacion || 'Cliente Activo',
    'Contacto Principal': d.contacto || '',
    'Cargo': d.cargo || '',
    'Email': d.email || '',
    'Teléfono': d.telefono || '',
    'Dirección Casa Matriz / Ubicación': d.direccion !== undefined ? d.direccion : (d.direccionCasaMatriz || ''),
    'Enlace Google Maps': d.mapsUrl || '',
    'Etiqueta Gmail': d.etiquetaGmail || '',
    'Sincronización Contactos': d.syncContactos || 'Pendiente',
    'Sponsor Ejecutivo': d.sponsor || (authUser ? authUser.nombre : ''),
    'Responsable Outside': d.responsable || (authUser ? authUser.nombre : ''),
    'Estado Cuenta': d.estadoCuenta || 'Activa',
    'Notas': d.notas || ''
  });
  if (d.contacto || d.email || d.telefono) {
    const conSheet = getOrCreateSheet_('contactos');
    const conId = nextPrefixedId_(conSheet, SHEET_SCHEMAS.contactos.idHeaders, 'CON');
    appendRecord_(conSheet, {
      'ID Contacto': conId,
      'ID Cliente': nextId,
      'Empresa': d.empresa || '',
      'Nombre': d.contacto || d.empresa || '',
      'Cargo': d.cargo || 'Contacto Principal',
      'Email': d.email || '',
      'Teléfono': d.telefono || '',
      'Principal': 'Sí',
      'Sincronización Contactos': d.syncContactos || 'Pendiente',
      'Notas': ''
    });
  }
  return 'Cliente ' + (d.empresa || nextId) + ' creado en Google Sheets.';
}

function handleUpdateCliente_(d) {
  const sheet = getOrCreateSheet_('clientes');
  const updates = {};
  if (d.empresa !== undefined) updates['Empresa'] = d.empresa;
  if (d.industria !== undefined) updates['Industria'] = d.industria;
  if (d.tipoRelacion !== undefined) updates['Tipo Relación'] = d.tipoRelacion;
  if (d.contacto !== undefined) updates['Contacto Principal'] = d.contacto;
  if (d.cargo !== undefined) updates['Cargo'] = d.cargo;
  if (d.email !== undefined) updates['Email'] = d.email;
  if (d.telefono !== undefined) updates['Teléfono'] = d.telefono;
  if (d.direccion !== undefined || d.direccionCasaMatriz !== undefined) {
    updates['Dirección Casa Matriz / Ubicación'] = d.direccion !== undefined ? d.direccion : d.direccionCasaMatriz;
  }
  if (d.mapsUrl !== undefined) updates['Enlace Google Maps'] = d.mapsUrl;
  if (d.etiquetaGmail !== undefined) updates['Etiqueta Gmail'] = d.etiquetaGmail;
  if (d.syncContactos !== undefined) updates['Sincronización Contactos'] = d.syncContactos;
  if (d.sponsor !== undefined) updates['Sponsor Ejecutivo'] = d.sponsor;
  if (d.responsable !== undefined) updates['Responsable Outside'] = d.responsable;
  if (d.estadoCuenta !== undefined) updates['Estado Cuenta'] = d.estadoCuenta;
  if (d.notas !== undefined) updates['Notas'] = d.notas;

  updateRecordById_(sheet, SHEET_SCHEMAS.clientes.idHeaders, d.id, updates);

  // Si cambió el nombre de empresa, sincronizamos Empresa en la hoja Contactos
  if (d.empresa) {
    syncEmpresaInContactos_(d.id, d.empresa);
  }
  return 'Cliente ' + d.id + ' actualizado en Google Sheets.';
}

function syncEmpresaInContactos_(clienteId, nuevaEmpresa) {
  const conSheet = findSheetBySchema_('contactos');
  if (!conSheet || conSheet.getLastRow() < 2) return;
  const values = conSheet.getDataRange().getValues();
  const headers = values[0].map(function (h) { return String(h || '').trim(); });
  const cliIdCol = headers.indexOf('ID Cliente');
  const empCol = headers.indexOf('Empresa');
  if (cliIdCol < 0 || empCol < 0) return;
  const targetId = String(clienteId || '').trim().toLowerCase();
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][cliIdCol] || '').trim().toLowerCase() === targetId) {
      conSheet.getRange(r + 1, empCol + 1).setValue(nuevaEmpresa);
    }
  }
}

/* ============================================================================
   CRUD HANDLERS: CONTACTOS
============================================================================ */
function handleCreateContacto_(d) {
  const sheet = getOrCreateSheet_('contactos');
  const nextId = ensureUniqueId_(sheet, SHEET_SCHEMAS.contactos.idHeaders, d.id, 'CON');
  const isPrimary = Boolean(d.esPrincipal);
  if (isPrimary && (d.clienteId || d.empresa)) {
    clearSiblingPrimaryContactos_(sheet, d.clienteId, d.empresa, '');
  }
  appendRecord_(sheet, {
    'ID Contacto': nextId,
    'ID Cliente': d.clienteId || '',
    'Empresa': d.empresa || '',
    'Nombre': d.nombre || '',
    'Cargo': d.cargo || '',
    'Email': d.email || '',
    'Teléfono': d.telefono || '',
    'Principal': isPrimary ? 'Sí' : 'No',
    'Sincronización Contactos': d.syncContactos || 'Pendiente',
    'Notas': d.notas || ''
  });
  if (isPrimary && (d.clienteId || d.empresa)) {
    syncPrimaryContactoToCliente_(d);
  }
  return 'Contacto ' + (d.nombre || nextId) + ' creado en Google Sheets.';
}

function handleUpdateContacto_(d) {
  const sheet = getOrCreateSheet_('contactos');
  if (d.esPrincipal === true && (d.clienteId || d.empresa)) {
    clearSiblingPrimaryContactos_(sheet, d.clienteId, d.empresa, d.id);
  }
  const updates = {
    'ID Cliente': d.clienteId,
    'Empresa': d.empresa,
    'Nombre': d.nombre,
    'Cargo': d.cargo,
    'Email': d.email,
    'Teléfono': d.telefono,
    'Principal': d.esPrincipal !== undefined ? (d.esPrincipal ? 'Sí' : 'No') : undefined,
    'Sincronización Contactos': d.syncContactos,
    'Notas': d.notas
  };
  const updated = updateRecordByIdOptional_(sheet, SHEET_SCHEMAS.contactos.idHeaders, d.id, updates);
  if (!updated) {
    // Upsert por si provenía de proyección inicial sin fila previa en Contactos
    appendRecord_(sheet, {
      'ID Contacto': ensureUniqueId_(sheet, SHEET_SCHEMAS.contactos.idHeaders, d.id, 'CON'),
      'ID Cliente': d.clienteId || '',
      'Empresa': d.empresa || '',
      'Nombre': d.nombre || '',
      'Cargo': d.cargo || '',
      'Email': d.email || '',
      'Teléfono': d.telefono || '',
      'Principal': d.esPrincipal ? 'Sí' : 'No',
      'Sincronización Contactos': d.syncContactos || 'Pendiente',
      'Notas': d.notas || ''
    });
  }
  if (d.esPrincipal === true && (d.clienteId || d.empresa)) {
    syncPrimaryContactoToCliente_(d);
  }
  return 'Contacto ' + (d.nombre || d.id) + ' actualizado en Google Sheets.';
}

function syncPrimaryContactoToCliente_(d) {
  const cliSheet = findSheetBySchema_('clientes');
  if (!cliSheet || cliSheet.getLastRow() < 2) return;
  const cliUpdates = {};
  if (d.nombre !== undefined) cliUpdates['Contacto Principal'] = d.nombre;
  if (d.cargo !== undefined) cliUpdates['Cargo'] = d.cargo;
  if (d.email !== undefined) cliUpdates['Email'] = d.email;
  if (d.telefono !== undefined) cliUpdates['Teléfono'] = d.telefono;
  if (d.syncContactos !== undefined) cliUpdates['Sincronización Contactos'] = d.syncContactos;
  if (Object.keys(cliUpdates).length === 0) return;
  if (d.clienteId) {
    const ok = updateRecordByIdOptional_(cliSheet, SHEET_SCHEMAS.clientes.idHeaders, d.clienteId, cliUpdates);
    if (ok) return;
  }
  if (d.empresa) {
    updateRecordByIdOptional_(cliSheet, ['Empresa', 'empresa'], d.empresa, cliUpdates);
  }
}

function clearSiblingPrimaryContactos_(sheet, clienteId, empresa, excludeId) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return;
  const headers = values[0].map(function (h) { return String(h || '').trim(); });
  const idCol = headers.indexOf('ID Contacto');
  const cliIdCol = headers.indexOf('ID Cliente');
  const empCol = headers.indexOf('Empresa');
  const priCol = headers.indexOf('Principal');
  if (priCol < 0) return;
  const targetCliId = String(clienteId || '').trim().toLowerCase();
  const targetEmp = String(empresa || '').trim().toLowerCase();
  const skipId = String(excludeId || '').trim().toLowerCase();

  for (let r = 1; r < values.length; r++) {
    const rowId = idCol >= 0 ? String(values[r][idCol] || '').trim().toLowerCase() : '';
    if (skipId && rowId === skipId) continue;
    const rowCliId = cliIdCol >= 0 ? String(values[r][cliIdCol] || '').trim().toLowerCase() : '';
    const rowEmp = empCol >= 0 ? String(values[r][empCol] || '').trim().toLowerCase() : '';
    const sameClient = (targetCliId && rowCliId === targetCliId) || (targetEmp && rowEmp === targetEmp);
    if (sameClient) {
      sheet.getRange(r + 1, priCol + 1).setValue('No');
    }
  }
}

/* ============================================================================
   CRUD HANDLERS: COMUNICACIONES, BANDEJA "A REVISAR", GMAIL & WEBHOOK WEB
============================================================================ */
function resolveAllowedCanal_(preferredKind, fallbackVal) {
  const comSheet = findSheetBySchema_('comunicaciones');
  const comHdr = getSheetHeadersLow_(comSheet);
  const dvOpts = extractValidationOnlyOptions_(comSheet, ['Canal'], comHdr);
  const catCols = buildCatalogColumns_();
  let catOpts = [];
  for (let i = 0; i < catCols.length; i++) {
    if (catCols[i].key === 'canales' && catCols[i].values && catCols[i].values.length > 0) {
      catOpts = catCols[i].values;
      break;
    }
  }
  const pool = dedupeStrings_(dvOpts.concat(catOpts));
  if (pool.length === 0) return fallbackVal;
  const matched = findCatalogSynonymMatch_(preferredKind || fallbackVal, pool);
  return matched || fallbackVal;
}

function handleCreateComunicacion_(d, authUser) {
  const sheet = getOrCreateSheet_('comunicaciones');
  const nextId = ensureUniqueId_(sheet, SHEET_SCHEMAS.comunicaciones.idHeaders, d.id, 'COM');
  const resolvedCanal = d.canal ? d.canal : resolveAllowedCanal_('mail', 'Email');
  appendRecord_(sheet, {
    'ID Com': nextId,
    'Fecha': d.fecha || todayIso_(),
    'Cliente': d.cliente || '',
    'Proyecto': d.proyecto || '',
    'Canal': resolvedCanal,
    'Sentido': d.sentido || 'generado',
    'Participantes': d.participantes || '',
    'Resumen Ejecutivo': d.resumen || '',
    'Acuerdos / Compromisos': d.acuerdos || '',
    'Próxima Acción': d.proximaAccion || '',
    'Responsable Seguimiento': d.responsable || (authUser ? authUser.nombre : ''),
    'Fecha Límite': d.fechaLimite || '',
    'Estado Revisión': d.estadoRevision || 'aprobado',
    'Origen Ingesta': d.origenIngesta || 'manual',
    'ID Externo': d.externalId || '',
    'Remitente / Email': d.remitente || '',
    'Asunto': d.asunto || '',
    'Enlace Origen': d.urlOrigen || ''
  });
  return 'Comunicación ' + nextId + ' registrada en Google Sheets.';
}

function handleUpdateComunicacion_(d, authUser) {
  const sheet = getOrCreateSheet_('comunicaciones');
  const ok = updateRecordByIdOptional_(sheet, SHEET_SCHEMAS.comunicaciones.idHeaders, d.id, {
    'Fecha': d.fecha,
    'Cliente': d.cliente,
    'Proyecto': d.proyecto,
    'Canal': d.canal,
    'Sentido': d.sentido,
    'Participantes': d.participantes,
    'Resumen Ejecutivo': d.resumen,
    'Acuerdos / Compromisos': d.acuerdos,
    'Próxima Acción': d.proximaAccion,
    'Responsable Seguimiento': d.responsable,
    'Fecha Límite': d.fechaLimite,
    'Estado Revisión': d.estadoRevision,
    'Origen Ingesta': d.origenIngesta,
    'ID Externo': d.externalId,
    'Remitente / Email': d.remitente,
    'Asunto': d.asunto,
    'Enlace Origen': d.urlOrigen
  });
  if (!ok) {
    handleCreateComunicacion_(d, authUser);
  }
  return 'Comunicación ' + d.id + ' actualizada en bitácora.';
}

function getWebhookSecret_() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty(AUTH_CONFIG.WEBHOOK_SECRET_PROP);
  if (!secret) {
    secret = 'wh_' + Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    props.setProperty(AUTH_CONFIG.WEBHOOK_SECRET_PROP, secret);
  }
  return secret;
}

function uiConfigurarWebhookWeb() {
  const ui = SpreadsheetApp.getUi();
  const current = getWebhookSecret_();
  const resp = ui.alert(
    'Webhook Formulario Web (Outside Co.)',
    'Tu webhookKey actual es:\\n\\n' + current + '\\n\\nEnvía un POST a tu URL /exec con:\\n' +
    '{"action":"ingestWebLead","webhookKey":"' + current + '","data":{"nombre":"...","empresa":"...","email":"...","mensaje":"...","origenUrl":"https://..."}}\\n\\n¿Deseas rotar (generar nueva) webhookKey?',
    ui.ButtonSet.YES_NO
  );
  if (resp === ui.Button.YES) {
    const next = 'wh_' + Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    PropertiesService.getScriptProperties().setProperty(AUTH_CONFIG.WEBHOOK_SECRET_PROP, next);
    ui.alert('Nueva webhookKey generada: ' + next);
  }
}

function buildClientIdentityIndex_() {
  const cliObjects = readSheetObjects_('clientes');
  const conObjects = readSheetObjects_('contactos');
  const byEmail = {};
  const byDomain = {};
  const byEmpresa = {};
  const gmailLabels = [];
  const PUBLIC_DOMAINS = {
    'gmail.com': true, 'hotmail.com': true, 'outlook.com': true, 'yahoo.com': true,
    'icloud.com': true, 'live.com': true, 'me.com': true, 'proton.me': true
  };

  cliObjects.forEach(function (c) {
    const empresa = String(c['Empresa'] || c['empresa'] || '').trim();
    if (!empresa) return;
    byEmpresa[empresa.toLowerCase()] = empresa;
    const email = String(c['Email'] || c['email'] || '').trim().toLowerCase();
    if (email && email.indexOf('@') > 0) {
      byEmail[email] = empresa;
      const dom = email.split('@')[1];
      if (dom && !PUBLIC_DOMAINS[dom]) byDomain[dom] = empresa;
    }
    const label = String(c['Etiqueta Gmail'] || c['etiquetaGmail'] || '').trim();
    if (label) gmailLabels.push({ label: label, empresa: empresa });
  });

  conObjects.forEach(function (ct) {
    const empresa = String(ct['Empresa'] || ct['empresa'] || '').trim();
    const email = String(ct['Email'] || ct['email'] || '').trim().toLowerCase();
    if (!empresa || !email || email.indexOf('@') < 0) return;
    byEmail[email] = empresa;
    const dom = email.split('@')[1];
    if (dom && !PUBLIC_DOMAINS[dom] && !byDomain[dom]) byDomain[dom] = empresa;
  });

  return { byEmail: byEmail, byDomain: byDomain, byEmpresa: byEmpresa, gmailLabels: gmailLabels };
}

function matchClienteFromEmailOrCompany_(idx, emailStr, empresaStr) {
  const emailLow = String(emailStr || '').trim().toLowerCase();
  const empLow = String(empresaStr || '').trim().toLowerCase();
  if (empLow && idx.byEmpresa[empLow]) return idx.byEmpresa[empLow];
  if (emailLow && idx.byEmail[emailLow]) return idx.byEmail[emailLow];
  if (emailLow && emailLow.indexOf('@') > 0) {
    const dom = emailLow.split('@')[1];
    if (dom && idx.byDomain[dom]) return idx.byDomain[dom];
  }
  return '';
}

function extractCleanEmail_(rawFrom) {
  const m = String(rawFrom || '').match(/<([^>]+)>/);
  return (m ? m[1] : String(rawFrom || '')).trim().toLowerCase();
}

function handleIngestWebLead_(body) {
  const expected = getWebhookSecret_();
  const provided = String(body.webhookKey || (body.data && body.data.webhookKey) || '').trim();
  if (!provided || provided !== expected) {
    const err = new Error('webhookKey inválida o ausente.');
    err.code = 'WEBHOOK_UNAUTHORIZED';
    throw err;
  }
  const d = body.data || {};
  const nombre = String(d.nombre || d.name || '').trim();
  const empresa = String(d.empresa || d.company || '').trim();
  const email = String(d.email || '').trim().toLowerCase();
  const telefono = String(d.telefono || d.phone || '').trim();
  const mensaje = String(d.mensaje || d.message || d.resumen || '').trim();
  const origenUrl = String(d.origenUrl || d.url || '').trim();
  if (!mensaje && !nombre && !email) {
    throw new Error('Payload Web vacío: se requiere al menos nombre, email o mensaje.');
  }

  const rawExt = String(d.externalId || '').trim();
  const digestSeed = (email || nombre) + '|' + todayIso_() + '|' + mensaje.slice(0, 80);
  const extId = rawExt ? ('web:' + rawExt) : ('web:' + bytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, digestSeed)).slice(0, 16));

  const comSheet = getOrCreateSheet_('comunicaciones');
  const existing = readSheetObjects_('comunicaciones');
  for (let i = 0; i < existing.length; i++) {
    if (String(existing[i]['ID Externo'] || '').trim() === extId) {
      return { status: 'ok', duplicated: true, externalId: extId, message: 'Registro Web ya existía (omitido por idempotencia).' };
    }
  }

  const identityIdx = buildClientIdentityIndex_();
  const matchedCliente = matchClienteFromEmailOrCompany_(identityIdx, email, empresa);
  const nextId = nextPrefixedId_(comSheet, SHEET_SCHEMAS.comunicaciones.idHeaders, 'COM');
  const remitenteDisplay = [nombre, email ? '<' + email + '>' : '', telefono, empresa ? '(' + empresa + ')' : ''].filter(Boolean).join(' ');

  appendRecord_(comSheet, {
    'ID Com': nextId,
    'Fecha': todayIso_(),
    'Cliente': matchedCliente || empresa,
    'Proyecto': String(d.proyecto || '').trim(),
    'Canal': 'Web',
    'Sentido': 'recibido',
    'Participantes': remitenteDisplay || 'Formulario Web',
    'Resumen Ejecutivo': mensaje.slice(0, 400),
    'Acuerdos / Compromisos': '',
    'Próxima Acción': String(d.proximaAccion || 'Calificar consulta web').trim(),
    'Responsable Seguimiento': String(d.responsable || '').trim(),
    'Fecha Límite': todayIso_(),
    'Estado Revisión': 'por_revisar',
    'Origen Ingesta': 'web',
    'ID Externo': extId,
    'Remitente / Email': remitenteDisplay,
    'Asunto': String(d.asunto || 'Formulario Web Outside Co.').trim(),
    'Enlace Origen': origenUrl
  });

  return { status: 'ok', id: nextId, externalId: extId, estadoRevision: 'por_revisar', message: 'Lead Web ingresado en bandeja "A revisar".' };
}

function handleSyncGmailInbox_(d, authUser) {
  const daysBack = Math.min(30, Math.max(1, Number((d && d.daysBack) || 14)));
  const maxThreads = Math.min(40, Math.max(5, Number((d && d.maxThreads) || 25)));
  const identityIdx = buildClientIdentityIndex_();
  const comSheet = getOrCreateSheet_('comunicaciones');
  const existingRows = readSheetObjects_('comunicaciones');
  const seenExt = {};
  existingRows.forEach(function (r) {
    const ext = String(r['ID Externo'] || '').trim();
    if (ext) seenExt[ext] = true;
  });

  const labelQueries = identityIdx.gmailLabels.map(function (item) {
    return 'label:"' + item.label.replace(/"/g, '') + '"';
  });
  const domainQueries = Object.keys(identityIdx.byDomain).map(function (dom) {
    return 'from:@' + dom + ' OR to:@' + dom;
  });
  const baseQuery = (labelQueries.length > 0 || domainQueries.length > 0)
    ? '(' + labelQueries.concat(domainQueries).join(' OR ') + ') newer_than:' + daysBack + 'd -category:promotions -category:social'
    : 'in:inbox newer_than:' + Math.min(daysBack, 7) + 'd -category:promotions -category:social -category:updates -from:noreply -from:no-reply';

  const threads = GmailApp.search(baseQuery, 0, maxThreads);
  const myEmail = String((authUser && authUser.email) || Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  const tz = getSpreadsheetTimeZone_();
  let addedCount = 0;
  let skippedCount = 0;
  let nextSeq = parseInt((nextPrefixedId_(comSheet, SHEET_SCHEMAS.comunicaciones.idHeaders, 'COM').match(/(\\d+)$/) || ['0', '1'])[1], 10) || 1;

  const gmailCanal = resolveAllowedCanal_('mail', 'Email');

  threads.forEach(function (thread) {
    const threadLabels = thread.getLabels().map(function (l) { return l.getName().toLowerCase(); });
    let labelCliente = '';
    for (let i = 0; i < identityIdx.gmailLabels.length; i++) {
      if (threadLabels.indexOf(identityIdx.gmailLabels[i].label.toLowerCase()) >= 0) {
        labelCliente = identityIdx.gmailLabels[i].empresa;
        break;
      }
    }

    const messages = thread.getMessages();
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg) return;
    const extId = 'gmail:' + lastMsg.getId();
    if (seenExt[extId]) {
      skippedCount++;
      return;
    }

    const fromRaw = String(lastMsg.getFrom() || '').trim();
    const fromEmail = extractCleanEmail_(fromRaw);
    if (fromEmail.indexOf('noreply') >= 0 || fromEmail.indexOf('no-reply') >= 0 || fromEmail.indexOf('mailer-daemon') >= 0) {
      skippedCount++;
      return;
    }
    try {
      const unsub = lastMsg.getHeader ? lastMsg.getHeader('List-Unsubscribe') : '';
      if (unsub) {
        skippedCount++;
        return;
      }
    } catch (hdrErr) {}

    const isOutbound = Boolean(myEmail && fromEmail === myEmail);
    const toRaw = String(lastMsg.getTo() || '').trim();
    const counterEmail = isOutbound ? extractCleanEmail_(toRaw) : fromEmail;
    const matchedCliente = labelCliente || matchClienteFromEmailOrCompany_(identityIdx, counterEmail, '');
    const subject = String(lastMsg.getSubject() || thread.getFirstMessageSubject() || 'Correo Gmail').trim();
    const plainBody = String(lastMsg.getPlainBody() || '').replace(/\\s+/g, ' ').trim();
    const comId = 'COM-' + ('000' + nextSeq).slice(-3);
    nextSeq++;

    appendRecord_(comSheet, {
      'ID Com': comId,
      'Fecha': Utilities.formatDate(lastMsg.getDate(), tz, 'yyyy-MM-dd'),
      'Cliente': matchedCliente,
      'Proyecto': '',
      'Canal': gmailCanal,
      'Sentido': isOutbound ? 'generado' : 'recibido',
      'Participantes': isOutbound ? toRaw : fromRaw,
      'Resumen Ejecutivo': plainBody.slice(0, 320) || subject,
      'Acuerdos / Compromisos': '',
      'Próxima Acción': isOutbound ? 'Esperar respuesta' : 'Responder / revisar correo',
      'Responsable Seguimiento': authUser ? authUser.nombre : '',
      'Fecha Límite': todayIso_(),
      'Estado Revisión': 'por_revisar',
      'Origen Ingesta': 'gmail',
      'ID Externo': extId,
      'Remitente / Email': isOutbound ? toRaw : fromRaw,
      'Asunto': subject,
      'Enlace Origen': 'https://mail.google.com/mail/u/0/#all/' + thread.getId()
    });

    seenExt[extId] = true;
    addedCount++;
  });

  const msg = addedCount > 0
    ? addedCount + ' correo(s) nuevo(s) enviado(s) a la bandeja "A revisar".'
    : 'Gmail sincronizado sin mensajes nuevos pendientes (' + skippedCount + ' ya procesados).';
  return { addedCount: addedCount, skippedCount: skippedCount, message: msg };
}

function cronSyncGmailComunicaciones() {
  const res = handleSyncGmailInbox_({ daysBack: 14, maxThreads: 25 }, { email: Session.getActiveUser().getEmail(), nombre: '' });
  Logger.log(res.message);
}

function handleSendEmailProyecto_(d, authUser) {
  const to = String(d.to || '').trim();
  const subject = String(d.subject || '').trim();
  const body = String(d.body || '');
  if (!to) throw new Error('Destinatario (Email) requerido.');
  if (!subject) throw new Error('Asunto requerido.');

  const mailOptions = {};
  if (d.cc) mailOptions.cc = String(d.cc).trim();
  GmailApp.sendEmail(to, subject, body, mailOptions);

  handleCreateComunicacion_({
    fecha: todayIso_(),
    cliente: d.cliente || '',
    proyecto: d.proyecto || '',
    canal: resolveAllowedCanal_('mail', 'Email'),
    sentido: 'generado',
    participantes: to + (d.cc ? ' (CC: ' + d.cc + ')' : ''),
    resumen: '[Enviado] ' + subject + ' — ' + body.slice(0, 140),
    acuerdos: 'Correo enviado vía Gmail desde CRM Outside Co.',
    proximaAccion: d.proximaAccion || '',
    responsable: authUser ? authUser.nombre : '',
    fechaLimite: todayIso_(),
    estadoRevision: 'aprobado',
    origenIngesta: 'manual',
    asunto: subject,
    remitente: to
  }, authUser);

  return 'Correo enviado a ' + to + ' y registrado en Bitácora.';
}

/* ============================================================================
   CRUD HANDLERS: ENTREGABLES & GOOGLE DRIVE
============================================================================ */
function handleCreateEntregable_(d, authUser) {
  const sheet = getOrCreateSheet_('entregables');
  const nextId = ensureUniqueId_(sheet, SHEET_SCHEMAS.entregables.idHeaders, d.id, 'DOC');
  let driveUrl = String(d.driveUrl || '').trim();

  if (d.fileBase64 && d.fileName) {
    const bytes = Utilities.base64Decode(String(d.fileBase64));
    const mime = String(d.fileMimeType || 'application/octet-stream');
    const blob = Utilities.newBlob(bytes, mime, String(d.fileName));
    const folder = getOrCreateEntregablesFolder_(d.cliente || '');
    try {
      const createdFile = folder.createFile(blob);
      driveUrl = createdFile.getUrl();
    } catch (err) {
      throw translateDriveError_(err, 'subir el archivo a Google Drive');
    }
  }

  appendRecord_(sheet, {
    'ID Doc': nextId,
    'Cliente': d.cliente || '',
    'Proyecto': d.proyecto || '',
    'Categoría': d.categoria || 'Entregable Final',
    'Nombre Documento': d.titulo || d.fileName || 'Documento',
    'Versión': d.version || 'v1.0',
    'Estado': d.estadoDoc || d.estado || 'Borrador',
    'Fecha': d.fecha || todayIso_(),
    'Enlace / Ubicación Drive': driveUrl,
    'Responsable': d.responsable || (authUser ? authUser.nombre : ''),
    'Notas de Respaldo': d.notas || ''
  });
  return 'Entregable ' + nextId + ' registrado en Google Sheets.';
}

function handleUpdateEntregable_(d) {
  const sheet = getOrCreateSheet_('entregables');
  updateRecordById_(sheet, SHEET_SCHEMAS.entregables.idHeaders, d.id, {
    'Cliente': d.cliente,
    'Proyecto': d.proyecto,
    'Categoría': d.categoria,
    'Nombre Documento': d.titulo,
    'Versión': d.version,
    'Estado': d.estadoDoc !== undefined ? d.estadoDoc : d.estado,
    'Fecha': d.fecha,
    'Enlace / Ubicación Drive': d.driveUrl,
    'Responsable': d.responsable,
    'Notas de Respaldo': d.notas
  });
  return 'Entregable ' + d.id + ' actualizado en Google Sheets.';
}

function normalizeDriveName_(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .replace(/\\s+/g, ' ')
    .trim();
}

function extractDriveFileId_(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  const m =
    s.match(/\\/file\\/d\\/([a-zA-Z0-9_-]{10,})/) ||
    s.match(/\\/document\\/d\\/([a-zA-Z0-9_-]{10,})/) ||
    s.match(/\\/spreadsheets\\/d\\/([a-zA-Z0-9_-]{10,})/) ||
    s.match(/\\/presentation\\/d\\/([a-zA-Z0-9_-]{10,})/) ||
    s.match(/\\/folders\\/([a-zA-Z0-9_-]{10,})/) ||
    s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  return (m && m[1]) ? m[1] : '';
}

function isDrivePermissionError_(err) {
  const msg = String((err && err.message) || err || '').toLowerCase();
  return (
    msg.indexOf('permission') >= 0 ||
    msg.indexOf('permiso') >= 0 ||
    msg.indexOf('autoriz') >= 0 ||
    msg.indexOf('access') >= 0 ||
    msg.indexOf('denied') >= 0 ||
    msg.indexOf('no tiene') >= 0 ||
    msg.indexOf('not found') >= 0 ||
    msg.indexOf('no encontrada') >= 0 ||
    msg.indexOf('no se encontró') >= 0
  );
}

function translateDriveError_(err, actionLabel) {
  const raw = String((err && err.message) || err || 'Error desconocido');
  if (isDrivePermissionError_(err)) {
    const out = new Error(
      'Permisos de Google Drive insuficientes para ' + actionLabel +
      '. El acceso y edición siguen estrictamente los permisos configurados en Google Drive.'
    );
    out.code = 'DRIVE_PERMISSION_DENIED';
    return out;
  }
  return new Error('Error en Google Drive al ' + actionLabel + ': ' + raw);
}

function getDriveRootFolder_() {
  try {
    return DriveApp.getFolderById(DRIVE_ROOT_FOLDER_ID);
  } catch (err) {
    throw translateDriveError_(err, 'acceder a la carpeta raíz de Outside Co.');
  }
}

function findDriveSubfolderByName_(parentFolder, targetName) {
  const targetNorm = normalizeDriveName_(targetName);
  if (!parentFolder || !targetNorm) return null;
  const iter = parentFolder.getFolders();
  while (iter.hasNext()) {
    const sf = iter.next();
    if (normalizeDriveName_(sf.getName()) === targetNorm) {
      return sf;
    }
  }
  return null;
}

function getOrCreateEntregablesFolder_(clienteName) {
  const rootFolder = getDriveRootFolder_();
  let clientesFolder = null;
  try {
    clientesFolder = findDriveSubfolderByName_(rootFolder, 'Clientes');
    if (!clientesFolder) {
      clientesFolder = rootFolder.createFolder('Clientes');
    }
  } catch (err) {
    throw translateDriveError_(err, 'acceder o crear la carpeta "Clientes"');
  }

  const cleanCli = String(clienteName || '').trim();
  if (!cleanCli) return clientesFolder;

  try {
    const existingCliFolder = findDriveSubfolderByName_(clientesFolder, cleanCli);
    if (existingCliFolder) return existingCliFolder;
    return clientesFolder.createFolder(cleanCli);
  } catch (err) {
    throw translateDriveError_(err, 'acceder o crear la carpeta del cliente "' + cleanCli + '"');
  }
}

function inferDriveSyncCategory_(fileName, mimeType, allowedList) {
  const lower = normalizeDriveName_(fileName);
  const mime = String(mimeType || '').toLowerCase();
  let candidate = 'Entregable Final';
  if (lower.indexOf('benchmark') >= 0) candidate = 'Benchmark Report';
  else if (lower.indexOf('propuesta') >= 0 || lower.indexOf('cotizacion') >= 0) candidate = 'Propuesta Comercial';
  else if (lower.indexOf('minuta') >= 0 || lower.indexOf('acta') >= 0) candidate = 'Minuta / Acta';
  else if (lower.indexOf('modelo') >= 0 || lower.indexOf('pricing') >= 0 || mime.indexOf('spreadsheet') >= 0 || mime.indexOf('excel') >= 0) candidate = 'Modelo Financiero';
  else if (lower.indexOf('insumo') >= 0 || lower.indexOf('brief') >= 0) candidate = 'Insumo Cliente';

  if (allowedList && allowedList.length > 0) {
    const candLow = candidate.toLowerCase();
    for (let i = 0; i < allowedList.length; i++) {
      if (allowedList[i].toLowerCase() === candLow) return allowedList[i];
    }
    for (let i = 0; i < allowedList.length; i++) {
      if (allowedList[i].toLowerCase().indexOf(candLow.split(' ')[0]) >= 0) return allowedList[i];
    }
    return allowedList[0];
  }
  return candidate;
}

function collectFilesInClientTree_(folder, relPath, visitedFolders, outFiles, warnings) {
  const folderId = folder.getId();
  if (visitedFolders[folderId]) return;
  visitedFolders[folderId] = true;

  try {
    const fIter = folder.getFiles();
    while (fIter.hasNext()) {
      const f = fIter.next();
      try {
        if (f.isTrashed && f.isTrashed()) continue;
        let fileId = f.getId();
        let fileName = f.getName();
        let mimeType = f.getMimeType();
        let fileUrl = f.getUrl();
        let updated = f.getLastUpdated();

        if (mimeType === 'application/vnd.google-apps.shortcut') {
          try {
            const targetId = f.getTargetId ? f.getTargetId() : '';
            if (targetId) {
              const targetFile = DriveApp.getFileById(targetId);
              fileId = targetFile.getId();
              mimeType = targetFile.getMimeType();
              fileUrl = targetFile.getUrl();
              updated = targetFile.getLastUpdated();
            }
          } catch (scErr) {
            warnings.push('Acceso restringido por Drive al acceso directo "' + fileName + '".');
            continue;
          }
        }

        outFiles.push({
          id: fileId,
          name: fileName,
          mimeType: mimeType,
          url: fileUrl,
          updatedAt: Utilities.formatDate(updated, getSpreadsheetTimeZone_(), 'yyyy-MM-dd'),
          relPath: relPath
        });
      } catch (fileErr) {
        warnings.push('Archivo omitido en "' + relPath + '" por permisos de Drive.');
      }
    }
  } catch (listErr) {
    warnings.push('Sin permiso en Google Drive para listar archivos de "' + relPath + '".');
  }

  try {
    const sfIter = folder.getFolders();
    while (sfIter.hasNext()) {
      const sf = sfIter.next();
      collectFilesInClientTree_(sf, relPath + '/' + sf.getName(), visitedFolders, outFiles, warnings);
    }
  } catch (subErr) {
    warnings.push('Sin permiso en Google Drive para abrir subcarpetas de "' + relPath + '".');
  }
}

function handleSyncDriveEntregables_(d, authUser) {
  const rootFolder = getDriveRootFolder_();
  let clientesFolder = null;
  try {
    clientesFolder = findDriveSubfolderByName_(rootFolder, 'Clientes');
  } catch (err) {
    throw translateDriveError_(err, 'acceder a la carpeta "Clientes"');
  }
  if (!clientesFolder) {
    throw new Error('No se encontró la subcarpeta "Clientes" dentro de la carpeta raíz de Google Drive.');
  }

  const cliObjects = readSheetObjects_('clientes');
  const clientCanonicalMap = {};
  cliObjects.forEach(function (c) {
    const emp = String(c['Empresa'] || c['empresa'] || '').trim();
    if (emp) clientCanonicalMap[normalizeDriveName_(emp)] = emp;
  });

  const entSheet = getOrCreateSheet_('entregables');
  const existingEnts = readSheetObjects_('entregables');
  const seenFileIds = {};
  const seenClientTitles = {};
  existingEnts.forEach(function (row) {
    const url = String(row['Enlace / Ubicación Drive'] || row['driveUrl'] || '').trim();
    const fid = extractDriveFileId_(url);
    if (fid) seenFileIds[fid] = true;
    const cliNorm = normalizeDriveName_(row['Cliente'] || row['cliente'] || '');
    const titNorm = normalizeDriveName_(row['Nombre Documento'] || row['titulo'] || '');
    if (cliNorm && titNorm) seenClientTitles[cliNorm + '::' + titNorm] = true;
  });

  // Leer validaciones opcionales de Categoría y Estado en Entregables
  const entHeadersLow = getSheetHeadersLow_(entSheet);
  const catColIdx = resolveHeaderIndex_(entHeadersLow, 'Categoría');
  const estColIdx = resolveHeaderIndex_(entHeadersLow, 'Estado');
  const catAllowed = catColIdx >= 0 && entSheet.getLastRow() >= 2
    ? getAllowedListFromValidation_(entSheet.getRange(2, catColIdx + 1).getDataValidation())
    : null;
  const estAllowed = estColIdx >= 0 && entSheet.getLastRow() >= 2
    ? getAllowedListFromValidation_(entSheet.getRange(2, estColIdx + 1).getDataValidation())
    : null;
  let defaultEstado = 'Borrador';
  if (estAllowed && estAllowed.length > 0) {
    const draftOpt = estAllowed.filter(function (v) { return v.toLowerCase().indexOf('borrador') >= 0; })[0];
    defaultEstado = draftOpt || estAllowed[0];
  }

  const nextIdSeed = nextPrefixedId_(entSheet, SHEET_SCHEMAS.entregables.idHeaders, 'DOC');
  let nextSeq = parseInt((nextIdSeed.match(/(\\d+)$/) || ['0', '1'])[1], 10) || 1;

  const filterClienteNorm = d && d.cliente ? normalizeDriveName_(d.cliente) : '';
  const warnings = [];
  let foldersScanned = 0;
  let addedCount = 0;
  let existingCount = 0;

  let clientFolderIter;
  try {
    clientFolderIter = clientesFolder.getFolders();
  } catch (err) {
    throw translateDriveError_(err, 'listar las carpetas dentro de "Clientes"');
  }

  const visited = {};
  while (clientFolderIter.hasNext()) {
    const cf = clientFolderIter.next();
    const folderTitle = String(cf.getName() || '').trim();
    const folderNorm = normalizeDriveName_(folderTitle);
    if (filterClienteNorm && folderNorm !== filterClienteNorm) continue;

    foldersScanned++;
    const canonicalCliente = clientCanonicalMap[folderNorm] || folderTitle;
    const foundFiles = [];
    collectFilesInClientTree_(cf, 'Clientes/' + folderTitle, visited, foundFiles, warnings);

    foundFiles.forEach(function (fileObj) {
      const titleNorm = normalizeDriveName_(fileObj.name);
      const pairKey = normalizeDriveName_(canonicalCliente) + '::' + titleNorm;
      if (seenFileIds[fileObj.id] || seenClientTitles[pairKey]) {
        existingCount++;
        return;
      }

      const docId = 'DOC-' + ('000' + nextSeq).slice(-3);
      nextSeq++;
      const categoria = inferDriveSyncCategory_(fileObj.name, fileObj.mimeType, catAllowed);

      appendRecord_(entSheet, {
        'ID Doc': docId,
        'Cliente': canonicalCliente,
        'Proyecto': '',
        'Categoría': categoria,
        'Nombre Documento': fileObj.name,
        'Versión': 'v1.0',
        'Estado': defaultEstado,
        'Fecha': fileObj.updatedAt || todayIso_(),
        'Enlace / Ubicación Drive': fileObj.url,
        'Responsable': authUser ? authUser.nombre : '',
        'Notas de Respaldo': 'Sincronizado desde Drive (' + fileObj.relPath + ')'
      });

      seenFileIds[fileObj.id] = true;
      seenClientTitles[pairKey] = true;
      addedCount++;
    });
  }

  const summaryMsg = addedCount > 0
    ? addedCount + ' archivo' + (addedCount === 1 ? '' : 's') + ' rescatado' + (addedCount === 1 ? '' : 's') + ' desde Drive/Clientes (' + foldersScanned + ' carpetas revisadas).'
    : 'Drive/Clientes sincronizado (' + foldersScanned + ' carpetas revisadas, sin archivos nuevos por agregar).';

  return {
    message: summaryMsg,
    syncSummary: {
      addedCount: addedCount,
      existingCount: existingCount,
      foldersScanned: foldersScanned,
      warnings: warnings
    }
  };
}

function handleListDriveFiles_(d) {
  const limit = Math.min(100, Math.max(5, Number(d.limit || 80)));
  const query = String(d.query || '').trim();
  let folderId = String(d.folderId || '').trim();
  const section = String(d.section || '').trim();
  const clienteFilter = String(d.cliente || '').trim();
  const warnings = [];

  if (!folderId && d.projectDriveUrl && !d.ignoreProjectFolder) {
    const m = String(d.projectDriveUrl).match(/folders\\/([a-zA-Z0-9_-]+)/);
    if (m && m[1]) folderId = m[1];
  }

  const folders = [];
  const files = [];

  if (query) {
    try {
      const safeQ = query.replace(/'/g, "\\\\'");
      const fIter = DriveApp.searchFiles("trashed = false and title contains '" + safeQ + "'");
      while (fIter.hasNext() && files.length < limit) {
        const f = fIter.next();
        files.push({
          id: f.getId(),
          name: f.getName(),
          mimeType: f.getMimeType(),
          url: f.getUrl(),
          size: f.getSize(),
          updatedAt: Utilities.formatDate(f.getLastUpdated(), getSpreadsheetTimeZone_(), 'yyyy-MM-dd'),
          canEdit: true,
          accessRole: 'Google Drive'
        });
      }
    } catch (err) {
      throw translateDriveError_(err, 'buscar archivos en Google Drive');
    }
    return {
      status: 'ok',
      folderId: DRIVE_ROOT_FOLDER_ID,
      rootFolderId: DRIVE_ROOT_FOLDER_ID,
      folderName: 'Resultados: ' + query,
      folderUrl: 'https://drive.google.com/drive/folders/' + DRIVE_ROOT_FOLDER_ID,
      folders: folders,
      files: files,
      warnings: warnings
    };
  }

  let targetFolder = null;
  try {
    targetFolder = folderId ? DriveApp.getFolderById(folderId) : getDriveRootFolder_();
    if (!folderId && section) {
      const secFolder = findDriveSubfolderByName_(targetFolder, section);
      if (!secFolder) {
        return {
          status: 'ok',
          folderId: '',
          rootFolderId: DRIVE_ROOT_FOLDER_ID,
          folderName: section,
          folderUrl: targetFolder.getUrl(),
          folders: [],
          files: [],
          warnings: ['La carpeta "' + section + '" aún no existe en la raíz de Google Drive.']
        };
      }
      targetFolder = secFolder;
      if (clienteFilter && normalizeDriveName_(section) === 'clientes') {
        const cliFolder = findDriveSubfolderByName_(secFolder, clienteFilter);
        if (!cliFolder) {
          return {
            status: 'ok',
            folderId: '',
            rootFolderId: DRIVE_ROOT_FOLDER_ID,
            folderName: clienteFilter,
            folderUrl: secFolder.getUrl(),
            folders: [],
            files: [],
            warnings: ['Aún no existe la subcarpeta "' + clienteFilter + '" dentro de Clientes en Drive.']
          };
        }
        targetFolder = cliFolder;
      }
    }
  } catch (err) {
    throw translateDriveError_(err, 'abrir la carpeta de Google Drive');
  }

  const folderName = targetFolder.getName() || 'Repositorio Outside Co.';
  const folderUrl = targetFolder.getUrl();

  try {
    const subFolders = targetFolder.getFolders();
    while (subFolders.hasNext() && folders.length < limit) {
      const sf = subFolders.next();
      try {
        folders.push({ id: sf.getId(), name: sf.getName(), url: sf.getUrl() });
      } catch (sfErr) {
        warnings.push('Subcarpeta omitida por permisos de Google Drive.');
      }
    }
  } catch (err) {
    warnings.push(translateDriveError_(err, 'listar subcarpetas en "' + folderName + '"').message);
  }

  try {
    const fileIter = targetFolder.getFiles();
    while (fileIter.hasNext() && files.length < limit) {
      const f = fileIter.next();
      try {
        if (f.isTrashed && f.isTrashed()) continue;
        files.push({
          id: f.getId(),
          name: f.getName(),
          mimeType: f.getMimeType(),
          url: f.getUrl(),
          size: f.getSize(),
          updatedAt: Utilities.formatDate(f.getLastUpdated(), getSpreadsheetTimeZone_(), 'yyyy-MM-dd'),
          canEdit: true,
          accessRole: 'Google Drive'
        });
      } catch (fErr) {
        warnings.push('Archivo omitido en "' + folderName + '" por permisos de Google Drive.');
      }
    }
  } catch (err) {
    warnings.push(translateDriveError_(err, 'listar archivos en "' + folderName + '"').message);
  }

  return {
    status: 'ok',
    folderId: targetFolder.getId(),
    rootFolderId: DRIVE_ROOT_FOLDER_ID,
    folderName: folderName,
    folderUrl: folderUrl,
    folders: folders,
    files: files,
    warnings: warnings
  };
}

/* ============================================================================
   CRUD HANDLERS: CALENDARIO / HITOS
============================================================================ */
function handleCreateHito_(d) {
  const sheet = getOrCreateSheet_('calendario');
  const nextId = ensureUniqueId_(sheet, SHEET_SCHEMAS.calendario.idHeaders, d.id, 'HIT');
  appendRecord_(sheet, {
    'ID Evento Calendar': nextId,
    'Fecha': d.fecha || todayIso_(),
    'Hora / Bloque': d.bloque || '',
    'Cliente': d.cliente || '',
    'Proyecto': d.proyecto || '',
    'Tipo Evento': d.tipoEvento || 'Reunión Comercial',
    'Título / Objetivo': d.titulo || '',
    'Participantes Clave': d.participantes || '',
    'Estado': d.estadoHito || d.estado || 'Programado',
    'Link Reunión / Notas': d.notas || '',
    'Ubicación / Sala': d.ubicacionSala !== undefined ? d.ubicacionSala : (d.ubicacion || 'Google Meet'),
    'Ruta Google Maps': d.mapsUrl || '',
    'Estado Sync Calendar': d.syncCalendar || 'Programado',
    'Carril Roadmap': d.lane || 'tronco',
    'Canal Roadmap': d.channel || 'reunion'
  });
  return 'Hito ' + nextId + ' creado en Google Sheets.';
}

function handleUpdateHito_(d) {
  const sheet = getOrCreateSheet_('calendario');
  const ubicacion = d.ubicacion !== undefined ? d.ubicacion : d.ubicacionSala;
  updateRecordById_(sheet, SHEET_SCHEMAS.calendario.idHeaders, d.id, {
    'Fecha': d.fecha,
    'Hora / Bloque': d.bloque,
    'Cliente': d.cliente,
    'Proyecto': d.proyecto,
    'Tipo Evento': d.tipoEvento,
    'Título / Objetivo': d.titulo,
    'Participantes Clave': d.participantes,
    'Estado': d.estadoHito !== undefined ? d.estadoHito : d.estado,
    'Link Reunión / Notas': d.notas,
    'Ubicación / Sala': ubicacion,
    'Ruta Google Maps': d.mapsUrl,
    'Estado Sync Calendar': d.syncCalendar,
    'Carril Roadmap': d.lane,
    'Canal Roadmap': d.channel
  });
  return 'Hito ' + d.id + ' actualizado en Google Sheets.';
}

/* ============================================================================
   CRUD HANDLERS: TESORERÍA
============================================================================ */
function handleCreateTesoreria_(d) {
  const sheet = getOrCreateSheet_('tesoreria');
  const nextId = ensureUniqueId_(sheet, SHEET_SCHEMAS.tesoreria.idHeaders, d.id, 'TES');
  const attUrl = d.attachment && d.attachment.url && /^https:\\/\\//i.test(String(d.attachment.url))
    ? String(d.attachment.url)
    : '';
  appendRecord_(sheet, {
    'ID Tesorería': nextId,
    'Fecha Documento': d.fecha || todayIso_(),
    'Tipo Documento': d.tipoDocumento || '',
    'N° Documento': d.numDocumento || '',
    'Glosa': d.glosa || '',
    'Cliente': d.cliente || '',
    'Proyecto': d.proyecto || '',
    'Monto Doc. (Neto)': Number(d.neto || 0),
    'Fecha Pago': d.fechaPago || '',
    'Monto Movimiento': Number(d.montoPago || 0),
    'Estado Cobranza': d.estado || 'Presupuesto',
    'Tipo de Pago': d.tipoPago || 'Transferencia',
    'Banco Abono': d.bancoAbono || 'Por definir',
    'Notas': d.notas || '',
    'Respaldo Nombre': d.attachment ? (d.attachment.name || '') : '',
    'Respaldo Categoría': d.attachment ? (d.attachment.category || '') : '',
    'Respaldo URL': attUrl
  });
  return 'Movimiento ' + nextId + ' registrado en Tesorería.';
}

function handleUpdateTesoreria_(d) {
  const sheet = getOrCreateSheet_('tesoreria');
  const updates = {
    'Fecha Documento': d.fecha,
    'Tipo Documento': d.tipoDocumento,
    'N° Documento': d.numDocumento,
    'Glosa': d.glosa,
    'Cliente': d.cliente,
    'Proyecto': d.proyecto,
    'Monto Doc. (Neto)': d.neto !== undefined ? Number(d.neto || 0) : undefined,
    'Fecha Pago': d.fechaPago,
    'Monto Movimiento': d.montoPago !== undefined ? Number(d.montoPago || 0) : undefined,
    'Estado Cobranza': d.estado,
    'Tipo de Pago': d.tipoPago,
    'Banco Abono': d.bancoAbono,
    'Notas': d.notas
  };
  if (d.attachment !== undefined) {
    const attUrl = d.attachment && d.attachment.url && /^https:\\/\\//i.test(String(d.attachment.url))
      ? String(d.attachment.url)
      : '';
    updates['Respaldo Nombre'] = d.attachment ? (d.attachment.name || '') : '';
    updates['Respaldo Categoría'] = d.attachment ? (d.attachment.category || '') : '';
    updates['Respaldo URL'] = attUrl;
  }
  updateRecordById_(sheet, SHEET_SCHEMAS.tesoreria.idHeaders, d.id, updates);
  return 'Movimiento ' + d.id + ' actualizado en Tesorería.';
}

/* ============================================================================
   GENERIC SHEET HELPERS & AUTO-PROVISIONING
============================================================================ */
function handleDeleteById_(schemaKey, idValue, label) {
  const sheet = getOrCreateSheet_(schemaKey);
  const idHeaders = SHEET_SCHEMAS[schemaKey].idHeaders;
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) throw new Error('Sin registros.');
  const headers = values[0].map(function (h) { return String(h || '').trim(); });
  let idCol = -1;
  for (let i = 0; i < idHeaders.length; i++) {
    idCol = headers.indexOf(idHeaders[i]);
    if (idCol >= 0) break;
  }
  if (idCol < 0) throw new Error('Columna ID no encontrada.');
  const target = String(idValue || '').trim().toLowerCase();
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][idCol] || '').trim().toLowerCase() === target) {
      sheet.deleteRow(r + 1);
      return label + ' ' + idValue + ' eliminado.';
    }
  }
  throw new Error('Registro no encontrado: ' + idValue);
}

function findSheetBySchema_(schemaKey) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const schema = SHEET_SCHEMAS[schemaKey];
  const candidates = [schema.name].concat(schema.aliases || []);
  const sheets = ss.getSheets();
  for (let c = 0; c < candidates.length; c++) {
    const candLow = String(candidates[c]).trim().toLowerCase();
    for (let s = 0; s < sheets.length; s++) {
      if (sheets[s].getName().trim().toLowerCase() === candLow) {
        return sheets[s];
      }
    }
  }
  return null;
}

function ensureSheetHeaders_(sheet, expectedHeaders) {
  if (!expectedHeaders || expectedHeaders.length === 0) return;
  if (sheet.getLastRow() === 0 || sheet.getLastColumn() === 0) {
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
    sheet.setFrozenRows(1);
    return;
  }
  const currentLastCol = sheet.getLastColumn();
  const existingHeaders = sheet.getRange(1, 1, 1, currentLastCol).getValues()[0]
    .map(function (h) { return String(h || '').trim(); });
  const existingLow = existingHeaders.map(function (h) { return h.toLowerCase(); });
  const missing = [];
  for (let i = 0; i < expectedHeaders.length; i++) {
    const exp = String(expectedHeaders[i]).trim();
    if (existingLow.indexOf(exp.toLowerCase()) < 0) {
      missing.push(exp);
    }
  }
  if (missing.length > 0) {
    sheet.getRange(1, currentLastCol + 1, 1, missing.length).setValues([missing]);
  }
}

function getOrCreateSheet_(schemaKey) {
  const schema = SHEET_SCHEMAS[schemaKey];
  let sheet = findSheetBySchema_(schemaKey);
  let wasCreated = false;
  if (!sheet) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    sheet = ss.insertSheet(schema.name);
    wasCreated = true;
  }
  if (schemaKey !== 'parametros' || wasCreated || sheet.getLastRow() === 0 || sheet.getLastColumn() === 0) {
    ensureSheetHeaders_(sheet, schema.headers);
  }

  // Al crear por primera vez la pestaña Contactos, migrar contactos principales desde Clientes
  if (schemaKey === 'contactos' && wasCreated) {
    seedInitialContactosFromClientes_(sheet);
  }
  return sheet;
}

function seedInitialContactosFromClientes_(conSheet) {
  const cliObjects = readSheetObjects_('clientes');
  if (!cliObjects || cliObjects.length === 0) return;
  let seq = 1;
  cliObjects.forEach(function (c) {
    const nombre = String(c['Contacto Principal'] || c['contacto'] || '').trim();
    const email = String(c['Email'] || c['email'] || '').trim();
    const tel = String(c['Teléfono'] || c['telefono'] || '').trim();
    const empresa = String(c['Empresa'] || c['empresa'] || '').trim();
    const cliId = String(c['ID Cliente'] || c['id'] || '').trim();
    if (!nombre && !email && !tel) return;
    const id = 'CON-' + ('000' + seq).slice(-3);
    seq++;
    appendRecord_(conSheet, {
      'ID Contacto': id,
      'ID Cliente': cliId,
      'Empresa': empresa,
      'Nombre': nombre || empresa,
      'Cargo': String(c['Cargo'] || c['cargo'] || 'Contacto Principal').trim(),
      'Email': email,
      'Teléfono': tel,
      'Principal': 'Sí',
      'Sincronización Contactos': String(c['Sincronización Contactos'] || 'Pendiente').trim(),
      'Notas': ''
    });
  });
}

function getSpreadsheetTimeZone_() {
  try {
    return SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || Session.getScriptTimeZone();
  } catch (e) {
    return Session.getScriptTimeZone();
  }
}

const HEADER_ALIAS_GROUPS = [
  ['% avance', 'avance', 'avance %'],
  ['estado solicitud', 'estado'],
  ['etapa framework outside', 'etapa'],
  ['presupuesto / honorarios', 'honorarios'],
  ['nombre iniciativa', 'iniciativa'],
  ['línea de servicio', 'linea de servicio', 'linea'],
  ['fecha entrega comprometida', 'fecha entrega'],
  ['carpeta drive proyecto', 'drive'],
  ['tipo evento', 'tipo de evento', 'tipo reunión', 'tipo reunion', 'tipo de reunión', 'tipo de reunion']
];

function resolveHeaderIndex_(headersLow, key) {
  const keyLow = String(key || '').trim().toLowerCase();
  const exact = headersLow.indexOf(keyLow);
  if (exact >= 0) return exact;
  for (let g = 0; g < HEADER_ALIAS_GROUPS.length; g++) {
    const grp = HEADER_ALIAS_GROUPS[g];
    if (grp.indexOf(keyLow) >= 0) {
      for (let i = 0; i < grp.length; i++) {
        const idx = headersLow.indexOf(grp[i]);
        if (idx >= 0) return idx;
      }
    }
  }
  return -1;
}

function getAllowedListFromValidation_(dv) {
  if (!dv) return null;
  try {
    const crit = dv.getCriteriaType();
    const args = dv.getCriteriaValues() || [];
    if (crit === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST && Array.isArray(args[0])) {
      return args[0].map(function (v) { return String(v === null || v === undefined ? '' : v).trim(); }).filter(Boolean);
    }
    if (crit === SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE && args[0] && typeof args[0].getValues === 'function') {
      const matrix = args[0].getValues();
      const out = [];
      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          const s = String(matrix[r][c] === null || matrix[r][c] === undefined ? '' : matrix[r][c]).trim();
          if (s && out.indexOf(s) < 0) out.push(s);
        }
      }
      return out;
    }
  } catch (e) {
    // ignore validation read failure
  }
  return null;
}

function normalizeLabelForMatch_(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .replace(/\\s*\\([^)]*\\)\\s*/g, ' ')
    .replace(/\\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const MATCH_SYNONYM_GROUPS_ = [
  ['mail', 'email', 'e-mail', 'correo', 'correo electronico', 'gmail'],
  ['tiktok', 'tik tok'],
  ['videollamada', 'video llamada', 'meet', 'google meet', 'zoom', 'teams'],
  ['reunion presencial', 'presencial', 'reunion / workshop', 'workshop'],
  ['prospecto', 'lead', 'lead / descubrimiento', 'cliente potencial'],
  ['en prospeccion', 'prospeccion', 'prospecto', 'activa'],
  ['pendiente', 'por sincronizar', 'sin sincronizar', 'no sincronizado', 'no']
];

function findCatalogSynonymMatch_(valStr, allowed) {
  const valNorm = normalizeLabelForMatch_(valStr);
  if (!valNorm || !allowed || allowed.length === 0) return '';
  for (let i = 0; i < allowed.length; i++) {
    if (normalizeLabelForMatch_(allowed[i]) === valNorm) return allowed[i];
  }
  for (let g = 0; g < MATCH_SYNONYM_GROUPS_.length; g++) {
    const grp = MATCH_SYNONYM_GROUPS_[g];
    if (grp.indexOf(valNorm) >= 0) {
      for (let k = 0; k < grp.length; k++) {
        for (let i = 0; i < allowed.length; i++) {
          if (normalizeLabelForMatch_(allowed[i]) === grp[k]) return allowed[i];
        }
      }
      for (let i = 0; i < allowed.length; i++) {
        const optNorm = normalizeLabelForMatch_(allowed[i]);
        for (let k = 0; k < grp.length; k++) {
          if (optNorm.indexOf(grp[k]) >= 0) return allowed[i];
        }
      }
    }
  }
  return '';
}

function isPercentColumnKey_(headerName) {
  const h = String(headerName || '').trim().toLowerCase();
  return h === '% avance' || h === 'avance' || h === 'avance %';
}

function isPercentScaledCell_(sheet, colIdx, refCell, valuesMatrix) {
  try {
    const fmt = String(refCell.getNumberFormat() || '');
    if (fmt.indexOf('%') >= 0) return true;
    const dv = refCell.getDataValidation();
    if (dv) {
      const crit = dv.getCriteriaType();
      const args = dv.getCriteriaValues() || [];
      if (
        (crit === SpreadsheetApp.DataValidationCriteria.NUMBER_BETWEEN ||
          crit === SpreadsheetApp.DataValidationCriteria.NUMBER_NOT_BETWEEN) &&
        args.length >= 2 &&
        Number(args[1]) <= 1
      ) {
        return true;
      }
      if (
        (crit === SpreadsheetApp.DataValidationCriteria.NUMBER_LESS_THAN_OR_EQUAL_TO ||
          crit === SpreadsheetApp.DataValidationCriteria.NUMBER_LESS_THAN) &&
        args.length >= 1 &&
        Number(args[0]) <= 1
      ) {
        return true;
      }
    }
  } catch (e) {
    // ignore
  }
  if (valuesMatrix && valuesMatrix.length >= 2) {
    let hasDecimalFraction = false;
    let hasAboveOne = false;
    for (let r = 1; r < valuesMatrix.length; r++) {
      const v = valuesMatrix[r][colIdx];
      if (typeof v === 'number' && !isNaN(v) && v > 0) {
        if (v < 1) hasDecimalFraction = true;
        if (v > 1) hasAboveOne = true;
      }
    }
    if (hasDecimalFraction && !hasAboveOne) return true;
  }
  return false;
}

function prepareCellValueForWrite_(sheet, targetRow, colIdx, headerName, rawValue, valuesMatrix) {
  let val = rawValue;
  const refRow = targetRow >= 2 ? targetRow : (sheet.getLastRow() >= 2 ? 2 : 1);
  const refCell = sheet.getRange(refRow, colIdx + 1);

  if (isPercentColumnKey_(headerName) && typeof val === 'number' && !isNaN(val)) {
    let pct = val;
    if (pct > 0 && pct <= 1 && isPercentScaledCell_(sheet, colIdx, refCell, valuesMatrix)) {
      // Ya viene en escala 0..1 o es <=1%: si viene del UI 0..100, asumimos 0..100 salvo decimal puro
      pct = pct;
    }
    if (isPercentScaledCell_(sheet, colIdx, refCell, valuesMatrix)) {
      val = pct > 1 ? pct / 100 : (pct === 1 ? 0.01 : pct);
    }
  }

  let dv = null;
  try {
    dv = refCell.getDataValidation();
  } catch (e) {
    dv = null;
  }
  if (!dv) return val;

  const allowed = getAllowedListFromValidation_(dv);
  if (allowed && allowed.length > 0) {
    const valStr = String(val === null || val === undefined ? '' : val).trim();
    if (!valStr) return val;
    // Match exacto o porcentaje (ej: 5 -> '5%')
    if (allowed.indexOf(valStr) >= 0) return valStr;
    if (isPercentColumnKey_(headerName) && typeof rawValue === 'number') {
      const pctLabel = String(Math.round(rawValue)) + '%';
      if (allowed.indexOf(pctLabel) >= 0) return pctLabel;
    }
    // Match case-insensitive
    const valLow = valStr.toLowerCase();
    for (let i = 0; i < allowed.length; i++) {
      if (allowed[i].toLowerCase() === valLow) return allowed[i];
    }
    // Match normalizado (sin tildes ni paréntesis como "(Socio)") o sinónimos
    const synMatch = findCatalogSynonymMatch_(valStr, allowed);
    if (synMatch) return synMatch;
    const valNorm = normalizeLabelForMatch_(valStr);
    for (let i = 0; i < allowed.length; i++) {
      const optNorm = normalizeLabelForMatch_(allowed[i]);
      if (optNorm.indexOf(valNorm) === 0 || valNorm.indexOf(optNorm) === 0) return allowed[i];
    }
    if (dv.getAllowInvalid() === false) {
      throw new Error(
        'El valor "' + valStr + '" para "' + headerName + '" no coincide con la lista permitida en Google Sheets (' +
        allowed.slice(0, 8).join(', ') + (allowed.length > 8 ? ', ...' : '') + ').'
      );
    }
  }
  return val;
}

function readSheetObjects_(schemaKey) {
  const sheet = getOrCreateSheet_(schemaKey);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const tz = getSpreadsheetTimeZone_();
  const headers = values[0].map(function (h) { return String(h || '').trim(); });
  const out = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    let hasAny = false;
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      const h = headers[c];
      if (!h) continue;
      let val = row[c];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, tz, 'yyyy-MM-dd');
      }
      if (val !== '' && val !== null && val !== undefined) hasAny = true;
      obj[h] = val;
    }
    if (hasAny) out.push(obj);
  }
  return out;
}

function appendRecord_(sheet, recordMap) {
  const keys = Object.keys(recordMap);
  const lastRowBefore = sheet.getLastRow();
  const existingHeadersLow = lastRowBefore >= 1 && sheet.getLastColumn() >= 1
    ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
        .map(function (h) { return String(h || '').trim().toLowerCase(); })
    : [];
  const missingKeys = keys.filter(function (k) { return resolveHeaderIndex_(existingHeadersLow, k) < 0; });
  if (missingKeys.length > 0) {
    ensureSheetHeaders_(sheet, missingKeys);
  }
  const valuesMatrix = sheet.getDataRange().getValues();
  const headers = valuesMatrix[0].map(function (h) { return String(h || '').trim(); });
  const headerLow = headers.map(function (h) { return h.toLowerCase(); });
  const row = new Array(headers.length).fill('');
  const targetRow = lastRowBefore + 1;
  keys.forEach(function (k) {
    if (recordMap[k] === undefined) return;
    const idx = resolveHeaderIndex_(headerLow, k);
    if (idx >= 0) {
      row[idx] = prepareCellValueForWrite_(sheet, targetRow, idx, headers[idx], recordMap[k], valuesMatrix);
    }
  });
  sheet.appendRow(row);
}

function updateRecordByIdOptional_(sheet, idHeaders, idValue, updatesMap) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return false;
  const headers = values[0].map(function (h) { return String(h || '').trim(); });
  const headerLow = headers.map(function (h) { return h.toLowerCase(); });

  let idCol = -1;
  for (let i = 0; i < idHeaders.length; i++) {
    idCol = headerLow.indexOf(String(idHeaders[i]).trim().toLowerCase());
    if (idCol >= 0) break;
  }
  if (idCol < 0) return false;

  const target = String(idValue || '').trim().toLowerCase();
  let targetRow = -1;
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][idCol] || '').trim().toLowerCase() === target) {
      targetRow = r + 1;
      break;
    }
  }
  if (targetRow < 0) return false;

  const updateKeys = Object.keys(updatesMap).filter(function (k) { return updatesMap[k] !== undefined; });
  const missingKeys = updateKeys.filter(function (k) { return resolveHeaderIndex_(headerLow, k) < 0; });
  if (missingKeys.length > 0) {
    ensureSheetHeaders_(sheet, missingKeys);
  }
  const updatedHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    .map(function (h) { return String(h || '').trim(); });
  const updatedLow = updatedHeaders.map(function (h) { return h.toLowerCase(); });

  // Preparar y pre-validar todas las celdas ANTES de escribir ninguna (evita guardados parciales)
  const pendingWrites = [];
  updateKeys.forEach(function (k) {
    const colIdx = resolveHeaderIndex_(updatedLow, k);
    if (colIdx >= 0) {
      const prepared = prepareCellValueForWrite_(sheet, targetRow, colIdx, updatedHeaders[colIdx], updatesMap[k], values);
      pendingWrites.push({ colIdx: colIdx, header: updatedHeaders[colIdx], value: prepared });
    }
  });

  pendingWrites.forEach(function (w) {
    const cell = sheet.getRange(targetRow, w.colIdx + 1);
    try {
      cell.setValue(w.value);
    } catch (err) {
      throw new Error(
        'Error en columna "' + w.header + '" (' + cell.getA1Notation() + '): ' + (err.message || String(err))
      );
    }
  });
  return true;
}

function updateRecordById_(sheet, idHeaders, idValue, updatesMap) {
  const ok = updateRecordByIdOptional_(sheet, idHeaders, idValue, updatesMap);
  if (!ok) throw new Error('Registro no encontrado en Google Sheets: ' + idValue);
}

function ensureUniqueId_(sheet, idHeaders, candidateId, prefix) {
  const cand = String(candidateId || '').trim();
  if (!cand) return nextPrefixedId_(sheet, idHeaders, prefix);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return cand;
  const headers = values[0].map(function (h) { return String(h || '').trim().toLowerCase(); });
  let idCol = -1;
  for (let i = 0; i < idHeaders.length; i++) {
    idCol = headers.indexOf(String(idHeaders[i]).trim().toLowerCase());
    if (idCol >= 0) break;
  }
  if (idCol < 0) return cand;
  const target = cand.toLowerCase();
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][idCol] || '').trim().toLowerCase() === target) {
      return nextPrefixedId_(sheet, idHeaders, prefix);
    }
  }
  return cand;
}

function nextPrefixedId_(sheet, idHeaders, prefix) {
  const values = sheet.getDataRange().getValues();
  let maxNum = 0;
  if (values.length >= 2) {
    const headers = values[0].map(function (h) { return String(h || '').trim().toLowerCase(); });
    let idCol = -1;
    for (let i = 0; i < idHeaders.length; i++) {
      idCol = headers.indexOf(String(idHeaders[i]).trim().toLowerCase());
      if (idCol >= 0) break;
    }
    if (idCol >= 0) {
      const re = new RegExp('^' + prefix + '-(\\\\d+)$', 'i');
      for (let r = 1; r < values.length; r++) {
        const m = String(values[r][idCol] || '').trim().match(re);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxNum) maxNum = n;
        }
      }
    }
  }
  return prefix + '-' + ('000' + (maxNum + 1)).slice(-3);
}

function todayIso_() {
  return Utilities.formatDate(new Date(), getSpreadsheetTimeZone_(), 'yyyy-MM-dd');
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeCatalogHeaderText_(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .replace(/\\s+/g, ' ')
    .trim();
}

const CATALOG_COLUMN_DEFS = {
  lineas: {
    defaultHeader: 'Línea de Servicio',
    match: function (hNorm) { return hNorm.indexOf('linea') >= 0 || hNorm.indexOf('servicio') >= 0; }
  },
  etapas: {
    defaultHeader: 'Etapa Framework Outside',
    match: function (hNorm) { return hNorm.indexOf('etapa') >= 0 || hNorm.indexOf('framework') >= 0; }
  },
  prioridades: {
    defaultHeader: 'Prioridad',
    match: function (hNorm) { return hNorm.indexOf('prioridad') >= 0; }
  },
  responsables: {
    defaultHeader: 'Responsable Outside',
    match: function (hNorm) {
      return hNorm.indexOf('responsable') >= 0 || hNorm.indexOf('consultor') >= 0 || hNorm.indexOf('socio') >= 0;
    }
  },
  tiposEvento: {
    defaultHeader: 'Tipo Reunión / Evento',
    match: function (hNorm) {
      return hNorm.indexOf('reunion') >= 0 || (hNorm.indexOf('tipo') >= 0 && hNorm.indexOf('evento') >= 0) || hNorm.indexOf('tipo hito') >= 0;
    }
  },
  canales: {
    defaultHeader: 'Canal Comunicación',
    match: function (hNorm) { return hNorm.indexOf('canal') >= 0; }
  },
  categoriasDoc: {
    defaultHeader: 'Categoría Entregable',
    match: function (hNorm) { return hNorm.indexOf('categor') >= 0; }
  },
  estadosDoc: {
    defaultHeader: 'Estado Entregable',
    match: function (hNorm) {
      return hNorm.indexOf('estado') >= 0 && (hNorm.indexOf('entregable') >= 0 || hNorm.indexOf('doc') >= 0);
    }
  },
  estadosHito: {
    defaultHeader: 'Estado Hito / Calendario',
    match: function (hNorm) {
      return hNorm.indexOf('estado') >= 0 && (hNorm.indexOf('hito') >= 0 || hNorm.indexOf('calend') >= 0 || hNorm.indexOf('evento') >= 0 || hNorm.indexOf('reunion') >= 0);
    }
  },
  estadosCobranza: {
    defaultHeader: 'Estado Cobranza',
    match: function (hNorm) {
      return hNorm.indexOf('cobranza') >= 0 || (hNorm.indexOf('estado') >= 0 && (hNorm.indexOf('pago') >= 0 || hNorm.indexOf('tesorer') >= 0 || hNorm.indexOf('finanz') >= 0));
    }
  },
  estadosCuenta: {
    defaultHeader: 'Estado Cuenta',
    match: function (hNorm) { return hNorm.indexOf('estado') >= 0 && hNorm.indexOf('cuenta') >= 0; }
  },
  tiposRelacion: {
    defaultHeader: 'Tipo Relación',
    match: function (hNorm) { return hNorm.indexOf('relaci') >= 0; }
  },
  tiposDocumento: {
    defaultHeader: 'Tipo Documento',
    match: function (hNorm) { return hNorm.indexOf('tipo') >= 0 && hNorm.indexOf('doc') >= 0; }
  },
  tiposPago: {
    defaultHeader: 'Tipo de Pago',
    match: function (hNorm) { return (hNorm.indexOf('tipo') >= 0 || hNorm.indexOf('medio') >= 0 || hNorm.indexOf('forma') >= 0) && hNorm.indexOf('pago') >= 0; }
  },
  bancos: {
    defaultHeader: 'Banco Abono',
    match: function (hNorm) { return hNorm.indexOf('banco') >= 0; }
  },
  ubicaciones: {
    defaultHeader: 'Ubicación / Sala',
    match: function (hNorm) { return hNorm.indexOf('ubicaci') >= 0 || hNorm.indexOf('sala') >= 0 || hNorm.indexOf('modalidad') >= 0; }
  },
  estados: {
    defaultHeader: 'Estado Solicitud',
    match: function (hNorm) {
      if (hNorm.indexOf('cobranza') >= 0 || hNorm.indexOf('cuenta') >= 0 || hNorm.indexOf('sync') >= 0 || hNorm.indexOf('entregable') >= 0 || hNorm.indexOf('doc') >= 0 || hNorm.indexOf('hito') >= 0 || hNorm.indexOf('calend') >= 0) return false;
      return hNorm.indexOf('estado') >= 0;
    }
  }
};

const CATALOG_KEY_ORDER = [
  'lineas', 'etapas', 'prioridades', 'responsables', 'tiposEvento',
  'canales', 'categoriasDoc', 'estadosDoc', 'estadosHito', 'estadosCobranza',
  'estadosCuenta', 'tiposRelacion', 'tiposDocumento', 'tiposPago', 'bancos',
  'ubicaciones', 'estados'
];

function detectCatalogKey_(header) {
  const hNorm = normalizeCatalogHeaderText_(header);
  if (!hNorm) return '';
  for (let i = 0; i < CATALOG_KEY_ORDER.length; i++) {
    const k = CATALOG_KEY_ORDER[i];
    if (CATALOG_COLUMN_DEFS[k].match(hNorm)) return k;
  }
  return '';
}

function colIndexToLetter_(idx) {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function findCatalogLayout_(sheet) {
  const values = sheet.getLastRow() >= 1 && sheet.getLastColumn() >= 1 ? sheet.getDataRange().getValues() : [];
  let headerRow = 1;
  if (values.length >= 2) {
    const nonEmptyCount = function (row) {
      return row.filter(function (cell) { return String(cell || '').trim() !== ''; }).length;
    };
    const keyMatchesCount = function (row) {
      return row.filter(function (cell) { return detectCatalogKey_(cell) !== ''; }).length;
    };
    const r1Keys = keyMatchesCount(values[0]);
    const r2Keys = keyMatchesCount(values[1]);
    const r1Count = nonEmptyCount(values[0]);
    const r2Count = nonEmptyCount(values[1]);
    if (r2Keys > r1Keys || (r1Count <= 1 && r2Count >= 2)) {
      headerRow = 2;
    }
  }
  const headers = values.length >= headerRow
    ? values[headerRow - 1].map(function (h) { return String(h || '').trim(); })
    : [];
  return { values: values, headerRow: headerRow, headers: headers };
}

function findCatalogColumnIdx_(headers, key) {
  const def = CATALOG_COLUMN_DEFS[key];
  if (!def) return -1;
  for (let c = 0; c < headers.length; c++) {
    const hNorm = normalizeCatalogHeaderText_(headers[c]);
    if (hNorm && def.match(hNorm)) return c;
  }
  return -1;
}

function dedupeStrings_(arr) {
  const out = [];
  const seen = {};
  (arr || []).forEach(function (raw) {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const low = clean.toLowerCase();
    if (seen[low]) return;
    seen[low] = true;
    out.push(clean);
  });
  return out;
}

function buildCatalogColumns_() {
  const catSheet = findSheetBySchema_('parametros');
  if (!catSheet) return [];
  const layout = findCatalogLayout_(catSheet);
  const maxCols = Math.max(layout.headers.length, catSheet.getLastColumn());
  const cols = [];

  for (let c = 0; c < maxCols; c++) {
    const rawHeader = layout.headers[c] ? String(layout.headers[c]).trim() : '';
    const vals = [];
    for (let r = layout.headerRow; r < layout.values.length; r++) {
      const cell = String((layout.values[r] && layout.values[r][c]) !== undefined ? layout.values[r][c] : '').trim();
      if (cell) vals.push(cell);
    }
    const deduped = dedupeStrings_(vals);
    if (!rawHeader && deduped.length === 0) continue;
    const header = rawHeader || ('Columna ' + colIndexToLetter_(c));
    cols.push({
      colIndex: c,
      colLetter: colIndexToLetter_(c),
      header: header,
      key: detectCatalogKey_(header) || undefined,
      values: deduped
    });
  }
  return cols;
}

function handleSaveCatalogVariables_(d) {
  const sheet = getOrCreateSheet_('parametros');
  const writeColumnAt_ = function (colIdx, headerText, valuesList, renameHeaderIfDifferent) {
    const layout = findCatalogLayout_(sheet);
    if (colIdx < 0) {
      const nextCol = Math.max(1, sheet.getLastColumn() + 1);
      sheet.getRange(layout.headerRow, nextCol).setValue(headerText);
      colIdx = nextCol - 1;
    } else if (renameHeaderIfDifferent && headerText && String(layout.headers[colIdx] || '').trim() !== headerText) {
      sheet.getRange(layout.headerRow, colIdx + 1).setValue(headerText);
    }

    const startDataRow = layout.headerRow + 1;
    const clearRowsCount = Math.max(1, sheet.getLastRow() - layout.headerRow);
    if (sheet.getLastRow() >= startDataRow) {
      sheet.getRange(startDataRow, colIdx + 1, clearRowsCount, 1).clearContent();
    }
    const cleanedList = dedupeStrings_(valuesList || []);
    if (cleanedList.length > 0) {
      const rows2d = cleanedList.map(function (v) { return [v]; });
      sheet.getRange(startDataRow, colIdx + 1, rows2d.length, 1).setValues(rows2d);
    }
  };

  if (d && Array.isArray(d.columns)) {
    d.columns.forEach(function (colSpec) {
      if (!colSpec || typeof colSpec !== 'object') return;
      const layout = findCatalogLayout_(sheet);
      const headerText = String(colSpec.header || '').trim();
      const hNorm = normalizeCatalogHeaderText_(headerText);
      let colIdx = -1;

      if (typeof colSpec.colIndex === 'number' && colSpec.colIndex >= 0 && colSpec.colIndex < layout.headers.length) {
        const existingNorm = normalizeCatalogHeaderText_(layout.headers[colSpec.colIndex]);
        if (!existingNorm || existingNorm === hNorm) {
          colIdx = colSpec.colIndex;
        }
      }
      if (colIdx < 0 && hNorm) {
        for (let c = 0; c < layout.headers.length; c++) {
          if (normalizeCatalogHeaderText_(layout.headers[c]) === hNorm) {
            colIdx = c;
            break;
          }
        }
      }
      if (colIdx < 0 && colSpec.key && CATALOG_COLUMN_DEFS[colSpec.key]) {
        colIdx = findCatalogColumnIdx_(layout.headers, colSpec.key);
      }

      const fallbackHeader = headerText || (colSpec.key && CATALOG_COLUMN_DEFS[colSpec.key] ? CATALOG_COLUMN_DEFS[colSpec.key].defaultHeader : 'Nueva Variable');
      writeColumnAt_(colIdx, fallbackHeader, colSpec.values || [], false);
    });
    return 'Variables de Parámetros & Catálogo actualizadas en Google Sheets.';
  }

  const catalog = (d && d.catalog) ? d.catalog : d;
  if (!catalog || typeof catalog !== 'object') {
    throw new Error('Datos de catálogo inválidos.');
  }
  Object.keys(catalog).forEach(function (key) {
    if (!Array.isArray(catalog[key])) return;
    const layout = findCatalogLayout_(sheet);
    const colIdx = CATALOG_COLUMN_DEFS[key] ? findCatalogColumnIdx_(layout.headers, key) : -1;
    const defaultHdr = CATALOG_COLUMN_DEFS[key] ? CATALOG_COLUMN_DEFS[key].defaultHeader : key;
    writeColumnAt_(colIdx, defaultHdr, catalog[key], false);
  });

  return 'Variables de Parámetros & Catálogo actualizadas en Google Sheets.';
}

function extractValidationOnlyOptions_(sheet, keyCandidates, headersLow) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  let colIdx = -1;
  for (let i = 0; i < keyCandidates.length; i++) {
    colIdx = resolveHeaderIndex_(headersLow, keyCandidates[i]);
    if (colIdx >= 0) break;
  }
  if (colIdx < 0) return [];
  const dvList = getAllowedListFromValidation_(sheet.getRange(2, colIdx + 1).getDataValidation());
  return dedupeStrings_(dvList || []);
}

function getSheetHeadersLow_(sheet) {
  if (!sheet || sheet.getLastColumn() < 1 || sheet.getLastRow() < 1) return [];
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    .map(function (h) { return String(h || '').trim().toLowerCase(); });
}

function buildSheetOptions_(catalogCols) {
  const cols = Array.isArray(catalogCols) ? catalogCols : buildCatalogColumns_();
  const prjSheet = findSheetBySchema_('proyectos');
  const calSheet = findSheetBySchema_('calendario');
  const comSheet = findSheetBySchema_('comunicaciones');
  const entSheet = findSheetBySchema_('entregables');
  const cliSheet = findSheetBySchema_('clientes');
  const tesSheet = findSheetBySchema_('tesoreria');

  const prjHdr = getSheetHeadersLow_(prjSheet);
  const calHdr = getSheetHeadersLow_(calSheet);
  const comHdr = getSheetHeadersLow_(comSheet);
  const entHdr = getSheetHeadersLow_(entSheet);
  const cliHdr = getSheetHeadersLow_(cliSheet);
  const tesHdr = getSheetHeadersLow_(tesSheet);

  const readCatOrValidation = function (catKey, targetSheet, targetHdr, colCandidates) {
    const matched = cols.filter(function (c) { return c.key === catKey; });
    if (matched.length > 0 && matched[0].values.length > 0) {
      return matched[0].values;
    }
    if (targetSheet && colCandidates && colCandidates.length > 0) {
      return extractValidationOnlyOptions_(targetSheet, colCandidates, targetHdr);
    }
    return [];
  };

  return {
    lineas: readCatOrValidation('lineas', prjSheet, prjHdr, ['Línea de Servicio', 'Linea']),
    etapas: readCatOrValidation('etapas', prjSheet, prjHdr, ['Etapa Framework Outside', 'Etapa']),
    estados: readCatOrValidation('estados', prjSheet, prjHdr, ['Estado Solicitud', 'Estado']),
    prioridades: readCatOrValidation('prioridades', prjSheet, prjHdr, ['Prioridad']),
    responsables: readCatOrValidation('responsables', prjSheet, prjHdr, ['Responsable', 'Responsable Outside']),
    tiposEvento: readCatOrValidation('tiposEvento', calSheet, calHdr, ['Tipo Evento', 'Tipo de Reunión', 'Tipo Reunión']),
    canales: readCatOrValidation('canales', comSheet, comHdr, ['Canal']),
    categoriasDoc: readCatOrValidation('categoriasDoc', entSheet, entHdr, ['Categoría', 'Categoria']),
    estadosDoc: readCatOrValidation('estadosDoc', entSheet, entHdr, ['Estado']),
    estadosHito: readCatOrValidation('estadosHito', calSheet, calHdr, ['Estado']),
    estadosCobranza: readCatOrValidation('estadosCobranza', tesSheet, tesHdr, ['Estado Cobranza']),
    tiposDocumento: readCatOrValidation('tiposDocumento', tesSheet, tesHdr, ['Tipo Documento']),
    tiposPago: readCatOrValidation('tiposPago', tesSheet, tesHdr, ['Tipo de Pago']),
    bancos: readCatOrValidation('bancos', tesSheet, tesHdr, ['Banco Abono']),
    tiposRelacion: readCatOrValidation('tiposRelacion', cliSheet, cliHdr, ['Tipo Relación']),
    estadosCuenta: readCatOrValidation('estadosCuenta', cliSheet, cliHdr, ['Estado Cuenta']),
    ubicaciones: readCatOrValidation('ubicaciones', calSheet, calHdr, ['Ubicación / Sala'])
  };
}

function buildFullPayload_() {
  const catalogCols = buildCatalogColumns_();
  return {
    proyectos: readSheetObjects_('proyectos'),
    clientes: readSheetObjects_('clientes'),
    contactos: readSheetObjects_('contactos'),
    comunicaciones: readSheetObjects_('comunicaciones'),
    entregables: readSheetObjects_('entregables'),
    calendario: readSheetObjects_('calendario'),
    tesoreria: readSheetObjects_('tesoreria'),
    sheetOptions: buildSheetOptions_(catalogCols),
    catalogColumns: catalogCols
  };
}

/* ============================================================================
   AUTH & USUARIOS (HMAC-SHA256 + SALT + RATE LIMIT)
============================================================================ */
function getAuthSecret_() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty(AUTH_CONFIG.SECRET_PROP);
  if (!secret) {
    secret = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty(AUTH_CONFIG.SECRET_PROP, secret);
  }
  return secret;
}

function bytesToHex_(bytes) {
  return bytes.map(function (b) {
    const v = b < 0 ? b + 256 : b;
    return ('0' + v.toString(16)).slice(-2);
  }).join('');
}

function hashPassword_(password, salt) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(salt) + ':' + String(password),
    Utilities.Charset.UTF_8
  );
  return bytesToHex_(bytes);
}

function hmacHex_(msg, secret) {
  const bytes = Utilities.computeHmacSha256Signature(String(msg), String(secret));
  return bytesToHex_(bytes);
}

function base64UrlEncode_(str) {
  return Utilities.base64EncodeWebSafe(str, Utilities.Charset.UTF_8).replace(/=+$/, '');
}

function base64UrlDecode_(b64) {
  const bytes = Utilities.base64DecodeWebSafe(String(b64));
  return Utilities.newBlob(bytes).getDataAsString('UTF-8');
}

function signToken_(userObj) {
  const ttlHours = Number(PropertiesService.getScriptProperties().getProperty(AUTH_CONFIG.TTL_HOURS_PROP) || AUTH_CONFIG.DEFAULT_TTL_HOURS);
  const payload = {
    email: userObj.email,
    nombre: userObj.nombre,
    rol: userObj.rol,
    exp: Math.floor(Date.now() / 1000) + ttlHours * 3600
  };
  const encoded = base64UrlEncode_(JSON.stringify(payload));
  const sig = hmacHex_(encoded, getAuthSecret_());
  return encoded + '.' + sig;
}

function verifyToken_(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) {
    const err = new Error('Token inválido o ausente.');
    err.code = 'AUTH_INVALID';
    throw err;
  }
  const expectedSig = hmacHex_(parts[0], getAuthSecret_());
  if (parts[1] !== expectedSig) {
    const err = new Error('Sesión no autorizada.');
    err.code = 'AUTH_UNAUTHORIZED';
    throw err;
  }
  const payload = JSON.parse(base64UrlDecode_(parts[0]));
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
    const err = new Error('Tu sesión expiró.');
    err.code = 'AUTH_EXPIRED';
    throw err;
  }
  const userRow = findUsuarioRow_(payload.email);
  return {
    email: payload.email,
    nombre: userRow ? String(userRow.obj['Nombre'] || payload.nombre) : payload.nombre,
    rol: userRow ? String(userRow.obj['Rol'] || payload.rol) : payload.rol,
    fotoUrl: userRow ? String(userRow.obj['Foto Perfil'] || '') : '',
    exp: payload.exp
  };
}

function findUsuarioRow_(email) {
  const sheet = getOrCreateSheet_('usuarios');
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return null;
  const headers = values[0].map(function (h) { return String(h || '').trim(); });
  const emailCol = headers.indexOf('Email');
  if (emailCol < 0) return null;
  const target = String(email || '').trim().toLowerCase();
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][emailCol] || '').trim().toLowerCase() === target) {
      const obj = {};
      for (let c = 0; c < headers.length; c++) obj[headers[c]] = values[r][c];
      return { sheet: sheet, rowNum: r + 1, headers: headers, obj: obj };
    }
  }
  return null;
}

function handleLogin_(d) {
  const email = String(d.email || '').trim().toLowerCase();
  const password = String(d.password || '');
  if (!email || !password) throw new Error('Ingresa correo y contraseña.');

  const cache = CacheService.getScriptCache();
  const lockKey = 'lock_' + email;
  const attemptsKey = 'att_' + email;
  if (cache.get(lockKey)) {
    throw new Error('Demasiados intentos fallidos. Intenta en 15 minutos.');
  }

  const found = findUsuarioRow_(email);
  const activoStr = found ? String(found.obj['Activo'] || 'Sí').trim().toLowerCase() : '';
  const isActive = found && !['no', 'false', '0', 'inactivo'].includes(activoStr);
  const ok = isActive && hashPassword_(password, found.obj['Salt'] || '') === String(found.obj['Hash Clave'] || '');

  if (!ok) {
    const prev = Number(cache.get(attemptsKey) || 0) + 1;
    cache.put(attemptsKey, String(prev), AUTH_CONFIG.LOCKOUT_SECONDS);
    if (prev >= AUTH_CONFIG.MAX_LOGIN_ATTEMPTS) {
      cache.put(lockKey, '1', AUTH_CONFIG.LOCKOUT_SECONDS);
    }
    throw new Error('Credenciales incorrectas o usuario inactivo.');
  }

  cache.remove(attemptsKey);
  const lastCol = found.headers.indexOf('Último Acceso');
  if (lastCol >= 0) {
    found.sheet.getRange(found.rowNum, lastCol + 1).setValue(new Date());
  }

  const user = {
    email: String(found.obj['Email'] || email).trim(),
    nombre: String(found.obj['Nombre'] || email).trim(),
    rol: String(found.obj['Rol'] || 'Socio').trim(),
    fotoUrl: String(found.obj['Foto Perfil'] || '').trim()
  };
  return { status: 'ok', token: signToken_(user), user: user };
}

function handleChangePassword_(authUser, d) {
  const curr = String(d.currentPassword || '');
  const next = String(d.newPassword || '');
  if (next.length < 6) throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  const found = findUsuarioRow_(authUser.email);
  if (!found) throw new Error('Usuario no encontrado.');
  if (hashPassword_(curr, found.obj['Salt'] || '') !== String(found.obj['Hash Clave'] || '')) {
    throw new Error('La contraseña actual es incorrecta.');
  }
  const newSalt = Utilities.getUuid().slice(0, 12);
  const newHash = hashPassword_(next, newSalt);
  updateRecordById_(found.sheet, SHEET_SCHEMAS.usuarios.idHeaders, authUser.email, {
    'Salt': newSalt,
    'Hash Clave': newHash
  });
  return { status: 'ok', message: 'Contraseña actualizada.' };
}

function handleUpdateProfile_(authUser, d) {
  const found = findUsuarioRow_(authUser.email);
  if (!found) throw new Error('Usuario no encontrado.');
  const updates = {};
  if (d.nombre !== undefined) updates['Nombre'] = String(d.nombre).trim();
  if (d.fotoUrl !== undefined) updates['Foto Perfil'] = String(d.fotoUrl).trim();
  updateRecordById_(found.sheet, SHEET_SCHEMAS.usuarios.idHeaders, authUser.email, updates);
  return {
    status: 'ok',
    user: {
      email: authUser.email,
      nombre: updates['Nombre'] !== undefined ? updates['Nombre'] : authUser.nombre,
      rol: authUser.rol,
      fotoUrl: updates['Foto Perfil'] !== undefined ? updates['Foto Perfil'] : authUser.fotoUrl
    }
  };
}

function uiCrearOActualizarUsuario() {
  const ui = SpreadsheetApp.getUi();
  const rEmail = ui.prompt('Correo electrónico del usuario:');
  if (rEmail.getSelectedButton() !== ui.Button.OK) return;
  const email = rEmail.getResponseText().trim().toLowerCase();
  if (!email) return;

  const rName = ui.prompt('Nombre completo:');
  if (rName.getSelectedButton() !== ui.Button.OK) return;
  const nombre = rName.getResponseText().trim() || email;

  const rRol = ui.prompt('Rol (ej. Socio / Consultor):');
  if (rRol.getSelectedButton() !== ui.Button.OK) return;
  const rol = rRol.getResponseText().trim() || 'Socio';

  const rPass = ui.prompt('Contraseña inicial (mín. 6 caracteres):');
  if (rPass.getSelectedButton() !== ui.Button.OK) return;
  const pass = rPass.getResponseText();
  if (pass.length < 6) { ui.alert('La contraseña debe tener al menos 6 caracteres.'); return; }

  const salt = Utilities.getUuid().slice(0, 12);
  const hash = hashPassword_(pass, salt);
  const sheet = getOrCreateSheet_('usuarios');
  const existing = findUsuarioRow_(email);
  if (existing) {
    updateRecordById_(sheet, SHEET_SCHEMAS.usuarios.idHeaders, email, {
      'Nombre': nombre, 'Rol': rol, 'Salt': salt, 'Hash Clave': hash, 'Activo': 'Sí'
    });
  } else {
    appendRecord_(sheet, {
      'Email': email, 'Nombre': nombre, 'Rol': rol, 'Salt': salt, 'Hash Clave': hash, 'Activo': 'Sí'
    });
  }
  ui.alert('Usuario ' + email + ' guardado correctamente.');
}

function uiResetearClaveUsuario() {
  const ui = SpreadsheetApp.getUi();
  const rEmail = ui.prompt('Correo del usuario a resetear:');
  if (rEmail.getSelectedButton() !== ui.Button.OK) return;
  const email = rEmail.getResponseText().trim().toLowerCase();
  const found = findUsuarioRow_(email);
  if (!found) { ui.alert('Usuario no encontrado.'); return; }

  const rPass = ui.prompt('Nueva contraseña (mín. 6 caracteres):');
  if (rPass.getSelectedButton() !== ui.Button.OK) return;
  const pass = rPass.getResponseText();
  if (pass.length < 6) { ui.alert('Mínimo 6 caracteres.'); return; }

  const salt = Utilities.getUuid().slice(0, 12);
  updateRecordById_(found.sheet, SHEET_SCHEMAS.usuarios.idHeaders, email, {
    'Salt': salt, 'Hash Clave': hashPassword_(pass, salt)
  });
  ui.alert('Contraseña reseteada para ' + email + '.');
}

function uiRotarSecretoSesiones() {
  PropertiesService.getScriptProperties().setProperty(
    AUTH_CONFIG.SECRET_PROP,
    Utilities.getUuid() + '-' + Utilities.getUuid()
  );
  SpreadsheetApp.getUi().alert('Secreto rotado. Todas las sesiones activas deberán volver a iniciar sesión.');
}
`;
