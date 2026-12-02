export const FULL_APPS_SCRIPT_CODE = `/**
 * API_WEBAPP.gs — Control de Proyectos Outside Co. (v2.0)
 * Backend bidireccional (POST con autenticación por token firmado HMAC-SHA256)
 * para Google Sheets (incluye hoja "Tesorería"), Gmail, Drive y Calendar.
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
      'Responsable', 'Próximo Paso', 'Último Resumen Correo (IA)', 'Carpeta Drive Proyecto'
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
  if (d.fechaEntrega !== undefined) updates['Fecha Entrega Comprometida'] = d.fechaEntrega;
  if (d.responsable !== undefined) updates['Responsable'] = d.responsable;
  if (d.proximoPaso !== undefined) updates['Próximo Paso'] = d.proximoPaso;
  if (d.driveUrl !== undefined) updates['Carpeta Drive Proyecto'] = d.driveUrl;
  updateRecordById_(sheet, SHEET_SCHEMAS.proyectos.idHeaders, d.id, updates);
  return 'Proyecto ' + d.id + ' actualizado en Google Sheets.';
}

function handleCreateContacto_(d) {
  const sheet = getOrCreateSheet_('contactos');
  const nextId = d.id || nextPrefixedId_(sheet, SHEET_SCHEMAS.contactos.idHeaders, 'CON');
  appendRecord_(sheet, {
    'ID Contacto': nextId,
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
  return 'Contacto ' + nextId + ' creado en Google Sheets.';
}

function handleUpdateContacto_(d) {
  const sheet = getOrCreateSheet_('contactos');
  updateRecordById_(sheet, SHEET_SCHEMAS.contactos.idHeaders, d.id, {
    'ID Cliente': d.clienteId,
    'Empresa': d.empresa,
    'Nombre': d.nombre,
    'Cargo': d.cargo,
    'Email': d.email,
    'Teléfono': d.telefono,
    'Principal': d.esPrincipal !== undefined ? (d.esPrincipal ? 'Sí' : 'No') : undefined,
    'Sincronización Contactos': d.syncContactos,
    'Notas': d.notas
  });
  return 'Contacto ' + d.id + ' actualizado en Google Sheets.';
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

function handleUpdateHito_(d) {
  const sheet = getOrCreateSheet_('calendario');
  const ubicacion = d.ubicacion !== undefined ? d.ubicacion : undefined;
  const updates = {
    'Fecha': d.fecha,
    'Hora / Bloque': d.bloque,
    'Cliente': d.cliente,
    'Proyecto': d.proyecto,
    'Tipo Evento': d.tipoEvento,
    'Título / Objetivo': d.titulo,
    'Participantes Clave': d.participantes,
    'Estado': d.estadoHito || d.estado,
    'Link Reunión / Notas': d.notas,
    'Ubicación / Sala': ubicacion,
    'Carril Roadmap': d.lane,
    'Canal Roadmap': d.channel
  };
  updateRecordById_(sheet, SHEET_SCHEMAS.calendario.idHeaders, d.id, updates);
  return 'Hito ' + d.id + ' actualizado en Google Sheets.';
}

function handleCreateTesoreria_(d) {
  const sheet = getOrCreateSheet_('tesoreria');
  const nextId = nextPrefixedId_(sheet, SHEET_SCHEMAS.tesoreria.idHeaders, 'TES');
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
    'Respaldo URL': d.attachment ? (d.attachment.url || '') : ''
  });
  return 'Movimiento ' + nextId + ' registrado en Tesorería.';
}

function handleUpdateTesoreria_(d) {
  const sheet = getOrCreateSheet_('tesoreria');
  updateRecordById_(sheet, SHEET_SCHEMAS.tesoreria.idHeaders, d.id, {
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
    'Notas': d.notas,
    'Respaldo Nombre': d.attachment ? (d.attachment.name || '') : '',
    'Respaldo Categoría': d.attachment ? (d.attachment.category || '') : '',
    'Respaldo URL': d.attachment ? (d.attachment.url || '') : ''
  });
  return 'Movimiento ' + d.id + ' actualizado en Tesorería.';
}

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

function buildFullPayload_() {
  return {
    proyectos: readSheetObjects_('proyectos'),
    clientes: readSheetObjects_('clientes'),
    contactos: readSheetObjects_('contactos'),
    comunicaciones: readSheetObjects_('comunicaciones'),
    entregables: readSheetObjects_('entregables'),
    calendario: readSheetObjects_('calendario'),
    tesoreria: readSheetObjects_('tesoreria')
  };
}

// (Conserva todas las funciones auxiliares de HMAC Auth, Drive, Gmail y Sheets de API_WEBAPP.gs)
`;
