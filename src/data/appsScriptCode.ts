export const FULL_APPS_SCRIPT_CODE = `/**
 * API_WEBAPP.gs — Control de Proyectos Outside Co. (v2.1 Completo)
 * Backend bidireccional completo (POST con autenticación por token firmado HMAC-SHA256)
 * para Google Sheets (incluye Contactos, Tesorería, Sentido en Comunicaciones y Roadmap),
 * Gmail, Drive y Calendar.
 *
 * Auto-repara pestañas y columnas faltantes en Google Sheets al sincronizar o escribir.
 */

const AUTH_CONFIG = {
  SECRET_PROP: 'OUTSIDE_AUTH_SECRET',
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
      'Responsable Seguimiento', 'Fecha Límite'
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
  }
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🔐 Outside Co. Auth')
    .addItem('➕ Crear / Actualizar Usuario', 'uiCrearOActualizarUsuario')
    .addItem('🔑 Resetear Clave de Usuario', 'uiResetearClaveUsuario')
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

    const authUser = verifyToken_(body.token);

    if (action === 'getData') {
      return jsonResponse_({ status: 'ok', user: authUser, ...buildFullPayload_() });
    }
    if (action === 'changePassword') return jsonResponse_(handleChangePassword_(authUser, data));
    if (action === 'updateProfile') return jsonResponse_(handleUpdateProfile_(authUser, data));
    if (action === 'listDriveFiles') return jsonResponse_(handleListDriveFiles_(data));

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
      case 'updateComunicacion': message = handleUpdateComunicacion_(data); break;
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
   CRUD HANDLERS: COMUNICACIONES & GMAIL
============================================================================ */
function handleCreateComunicacion_(d, authUser) {
  const sheet = getOrCreateSheet_('comunicaciones');
  const nextId = ensureUniqueId_(sheet, SHEET_SCHEMAS.comunicaciones.idHeaders, d.id, 'COM');
  appendRecord_(sheet, {
    'ID Com': nextId,
    'Fecha': d.fecha || todayIso_(),
    'Cliente': d.cliente || '',
    'Proyecto': d.proyecto || '',
    'Canal': d.canal || 'Mail',
    'Sentido': d.sentido || 'generado',
    'Participantes': d.participantes || '',
    'Resumen Ejecutivo': d.resumen || '',
    'Acuerdos / Compromisos': d.acuerdos || '',
    'Próxima Acción': d.proximaAccion || '',
    'Responsable Seguimiento': d.responsable || (authUser ? authUser.nombre : ''),
    'Fecha Límite': d.fechaLimite || ''
  });
  return 'Comunicación ' + nextId + ' registrada en Google Sheets.';
}

function handleUpdateComunicacion_(d) {
  const sheet = getOrCreateSheet_('comunicaciones');
  updateRecordById_(sheet, SHEET_SCHEMAS.comunicaciones.idHeaders, d.id, {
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
    'Fecha Límite': d.fechaLimite
  });
  return 'Comunicación ' + d.id + ' actualizada en bitácora.';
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
    canal: 'Mail',
    sentido: 'generado',
    participantes: to + (d.cc ? ' (CC: ' + d.cc + ')' : ''),
    resumen: '[Enviado] ' + subject + ' — ' + body.slice(0, 140),
    acuerdos: 'Correo enviado vía Gmail desde CRM Outside Co.',
    proximaAccion: d.proximaAccion || '',
    responsable: authUser ? authUser.nombre : '',
    fechaLimite: todayIso_()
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
    const folder = getOrCreateEntregablesFolder_();
    const createdFile = folder.createFile(blob);
    driveUrl = createdFile.getUrl();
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

function getOrCreateEntregablesFolder_() {
  const folderName = 'Outside Co. Entregables';
  const iter = DriveApp.getFoldersByName(folderName);
  if (iter.hasNext()) return iter.next();
  return DriveApp.createFolder(folderName);
}

function handleListDriveFiles_(d) {
  const limit = Math.min(50, Math.max(5, Number(d.limit || 30)));
  const query = String(d.query || '').trim();
  let folderId = String(d.folderId || '').trim();

  if (!folderId && d.projectDriveUrl && !d.ignoreProjectFolder) {
    const m = String(d.projectDriveUrl).match(/folders\\/([a-zA-Z0-9_-]+)/);
    if (m && m[1]) folderId = m[1];
  }

  let folderName = 'Mi Drive';
  let folders = [];
  let files = [];

  if (query) {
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
        updatedAt: Utilities.formatDate(f.getLastUpdated(), Session.getScriptTimeZone(), 'yyyy-MM-dd')
      });
    }
    return { status: 'ok', folderId: '', folderName: 'Resultados: ' + query, folders: folders, files: files };
  }

  const targetFolder = folderId ? DriveApp.getFolderById(folderId) : DriveApp.getRootFolder();
  folderName = folderId ? targetFolder.getName() : 'Mi Drive';

  const subFolders = targetFolder.getFolders();
  while (subFolders.hasNext() && folders.length < limit) {
    const sf = subFolders.next();
    folders.push({ id: sf.getId(), name: sf.getName() });
  }

  const fileIter = targetFolder.getFiles();
  while (fileIter.hasNext() && files.length < limit) {
    const f = fileIter.next();
    files.push({
      id: f.getId(),
      name: f.getName(),
      mimeType: f.getMimeType(),
      url: f.getUrl(),
      size: f.getSize(),
      updatedAt: Utilities.formatDate(f.getLastUpdated(), Session.getScriptTimeZone(), 'yyyy-MM-dd')
    });
  }

  return {
    status: 'ok',
    folderId: targetFolder.getId(),
    folderName: folderName,
    folders: folders,
    files: files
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
  ensureSheetHeaders_(sheet, schema.headers);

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
  ['carpeta drive proyecto', 'drive']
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
    .replace(/\\s*\\([^)]*\\)\\s*/g, ' ')
    .replace(/\\s+/g, ' ')
    .trim()
    .toLowerCase();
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
    // Match normalizado (sin paréntesis como "(Socio)") o prefijo
    const valNorm = normalizeLabelForMatch_(valStr);
    for (let i = 0; i < allowed.length; i++) {
      const optNorm = normalizeLabelForMatch_(allowed[i]);
      if (optNorm === valNorm) return allowed[i];
    }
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

function extractColumnOptions_(sheet, keyCandidates, valuesMatrix, extraSeed) {
  const out = [];
  const seen = {};
  const add = function (raw) {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const low = clean.toLowerCase();
    if (seen[low]) return;
    seen[low] = true;
    out.push(clean);
  };
  if (sheet && sheet.getLastRow() >= 2) {
    const headersLow = valuesMatrix[0].map(function (h) { return String(h || '').trim().toLowerCase(); });
    let colIdx = -1;
    for (let i = 0; i < keyCandidates.length; i++) {
      colIdx = resolveHeaderIndex_(headersLow, keyCandidates[i]);
      if (colIdx >= 0) break;
    }
    if (colIdx >= 0) {
      const dvList = getAllowedListFromValidation_(sheet.getRange(2, colIdx + 1).getDataValidation());
      if (dvList) dvList.forEach(add);
      for (let r = 1; r < valuesMatrix.length; r++) {
        add(valuesMatrix[r][colIdx]);
      }
    }
  }
  if (Array.isArray(extraSeed)) extraSeed.forEach(add);
  return out;
}

function buildSheetOptions_(proyectos, clientes) {
  const prjSheet = findSheetBySchema_('proyectos');
  const prjValues = prjSheet && prjSheet.getLastRow() >= 1 ? prjSheet.getDataRange().getValues() : [];
  const usuSheet = findSheetBySchema_('usuarios');
  const userNames = [];
  if (usuSheet && usuSheet.getLastRow() >= 2) {
    const uVals = usuSheet.getDataRange().getValues();
    const uHead = uVals[0].map(function (h) { return String(h || '').trim().toLowerCase(); });
    const nameCol = uHead.indexOf('nombre');
    if (nameCol >= 0) {
      for (let r = 1; r < uVals.length; r++) {
        const n = String(uVals[r][nameCol] || '').trim();
        if (n) userNames.push(n);
      }
    }
  }
  const cliResp = (clientes || []).map(function (c) { return c['Responsable Outside'] || c['responsable'] || ''; });
  return {
    responsables: extractColumnOptions_(prjSheet, ['Responsable'], prjValues, userNames.concat(cliResp)),
    estados: extractColumnOptions_(prjSheet, ['Estado Solicitud', 'Estado'], prjValues, []),
    etapas: extractColumnOptions_(prjSheet, ['Etapa Framework Outside', 'Etapa'], prjValues, []),
    prioridades: extractColumnOptions_(prjSheet, ['Prioridad'], prjValues, []),
    lineas: extractColumnOptions_(prjSheet, ['Línea de Servicio', 'Linea'], prjValues, [])
  };
}

function buildFullPayload_() {
  const proyectos = readSheetObjects_('proyectos');
  const clientes = readSheetObjects_('clientes');
  return {
    proyectos: proyectos,
    clientes: clientes,
    contactos: readSheetObjects_('contactos'),
    comunicaciones: readSheetObjects_('comunicaciones'),
    entregables: readSheetObjects_('entregables'),
    calendario: readSheetObjects_('calendario'),
    tesoreria: readSheetObjects_('tesoreria'),
    sheetOptions: buildSheetOptions_(proyectos, clientes)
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
