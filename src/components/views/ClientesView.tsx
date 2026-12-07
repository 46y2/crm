import React, { useMemo, useState } from 'react';
import {
  Envelope as Mail,
  Whatsapp as MessageCircle,
  Telephone as Phone,
  GeoAlt as MapPin,
  Pencil,
  Plus,
  Buildings as Building2,
  PersonCheck as UserCheck,
  People as Users,
  PersonPlus as UserPlus,
  Trash as Trash2,
  ArrowRepeat as Loader2,
  Star,
  CalendarPlus,
} from 'react-bootstrap-icons';
import { AppData, Cliente, Contacto, GlobalFilters, Hito, RoadmapLaneId, RoadmapPreset } from '../../types';
import {
  buildHitoPresetFromCliente,
  buildResponsableOptions,
  DEFAULT_CATALOG_FALLBACKS,
  matchOptionByNormalized,
  matchesCommonFilters,
  mergeSelectOptions,
  ROADMAP_LANE_OPTIONS,
  sanitizeHttpsUrl,
} from '../../services/api';
import {
  ConfirmDeleteModal,
  getStatusAccentTone,
  IconActionBtn,
  ModalShell,
  ModuleHeaderCard,
  SemanticCard,
  StatusDotBadge,
} from '../ui/CardPrimitives';
import { ModalAuditMenuButton } from '../ui/AuditPopover';

interface ClientesViewProps {
  data: AppData;
  filters: GlobalFilters;
  onCreateCliente: (payload: Omit<Cliente, 'id'>) => Promise<void>;
  onUpdateCliente: (id: string, updates: Partial<Cliente>) => Promise<void>;
  onDeleteCliente: (id: string) => Promise<void>;
  onCreateContacto: (payload: Omit<Contacto, 'id'>) => Promise<void>;
  onUpdateContacto: (id: string, updates: Partial<Contacto>) => Promise<void>;
  onDeleteContacto: (id: string) => Promise<void>;
  onOpenEmail: (cliente?: string, proyectoId?: string, clienteId?: string, contactoId?: string) => void;
  onOpenWhatsApp: (cliente?: string, proyectoId?: string, clienteId?: string, contactoId?: string) => void;
  onCreateHito: (payload: Omit<Hito, 'id'>) => Promise<void>;
  onSendToRoadmap: (preset: RoadmapPreset) => void;
}

const EMPTY_CLIENT_FORM = {
  empresa: '',
  industria: '',
  tipoRelacion: 'Cliente Activo',
  direccion: '',
  mapsUrl: '',
  etiquetaGmail: '',
  sponsor: 'Christian Díaz',
  responsable: 'Christian Díaz',
  estadoCuenta: 'Activa',
  notas: '',
};

const EMPTY_CONTACT_FORM = {
  clienteId: '',
  empresa: '',
  nombre: '',
  cargo: '',
  email: '',
  telefono: '',
  esPrincipal: false,
  syncContactos: 'Pendiente',
  notas: '',
};

export const ClientesView: React.FC<ClientesViewProps> = ({
  data,
  filters,
  onCreateCliente,
  onUpdateCliente,
  onDeleteCliente,
  onCreateContacto,
  onUpdateContacto,
  onDeleteContacto,
  onOpenEmail,
  onOpenWhatsApp,
  onCreateHito,
  onSendToRoadmap,
}) => {
  const [viewMode, setViewMode] = useState<'clientes' | 'contactos'>('clientes');

  // Cliente modal states
  const [clienteFormOpen, setClienteFormOpen] = useState(false);
  const [editingClienteId, setEditingClienteId] = useState<string | null>(null);
  const [detailCliente, setDetailCliente] = useState<Cliente | null>(null);
  const [clienteForm, setClienteForm] = useState(EMPTY_CLIENT_FORM);
  const [savingCliente, setSavingCliente] = useState(false);
  const [sendClienteToRoadmap, setSendClienteToRoadmap] = useState(false);
  const [clienteHitoFecha, setClienteHitoFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [clienteHitoLane, setClienteHitoLane] = useState<RoadmapLaneId>('tronco');

  // Contacto modal states
  const [contactoFormOpen, setContactoFormOpen] = useState(false);
  const [editingContactoId, setEditingContactoId] = useState<string | null>(null);
  const [detailContacto, setDetailContacto] = useState<Contacto | null>(null);
  const [contactoForm, setContactoForm] = useState(EMPTY_CONTACT_FORM);
  const [savingContacto, setSavingContacto] = useState(false);

  // Universal Delete state
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'cliente'; item: Cliente }
    | { kind: 'contacto'; item: Contacto }
    | null
  >(null);

  const getContactsForCliente = React.useCallback(
    (c: Cliente): Contacto[] => {
      const empLow = c.empresa.trim().toLowerCase();
      return data.contactos
        .filter(
          (ct) =>
            (ct.clienteId && ct.clienteId === c.id) ||
            ct.empresa.trim().toLowerCase() === empLow
        )
        .sort((a, b) => Number(Boolean(b.esPrincipal)) - Number(Boolean(a.esPrincipal)));
    },
    [data.contactos]
  );

  const getClienteForContacto = React.useCallback(
    (ct: Contacto): Cliente | null => {
      return (
        (ct.clienteId ? data.clientes.find((c) => c.id === ct.clienteId) : null) ||
        data.clientes.find(
          (c) => c.empresa.trim().toLowerCase() === ct.empresa.trim().toLowerCase()
        ) ||
        null
      );
    },
    [data.clientes]
  );

  const filteredClientes = useMemo(
    () =>
      data.clientes.filter((c) => {
        const linked = getContactsForCliente(c);
        const contactsSearch = linked
          .map((ct) => `${ct.id} ${ct.nombre} ${ct.cargo} ${ct.email} ${ct.telefono}`)
          .join(' ');
        return matchesCommonFilters(
          c as unknown as Record<string, unknown>,
          filters,
          data.proyectos,
          `${c.id} ${c.empresa} ${c.industria} ${c.direccion} ${c.notas} ${contactsSearch}`
        );
      }),
    [data.clientes, data.proyectos, filters, getContactsForCliente]
  );

  const filteredContactos = useMemo(
    () =>
      data.contactos.filter((ct) => {
        const parent = getClienteForContacto(ct);
        const targetRecord = parent
          ? (parent as unknown as Record<string, unknown>)
          : ({
              empresa: ct.empresa,
              cliente: ct.empresa,
            } as Record<string, unknown>);
        return matchesCommonFilters(
          targetRecord,
          filters,
          data.proyectos,
          `${ct.id} ${ct.empresa} ${ct.nombre} ${ct.cargo} ${ct.email} ${ct.telefono} ${
            ct.notas || ''
          } ${parent?.industria || ''}`
        );
      }),
    [data.contactos, data.proyectos, filters, getClienteForContacto]
  );

  const tipoRelacionOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.tiposRelacion,
        DEFAULT_CATALOG_FALLBACKS.tiposRelacion,
        clienteForm.tipoRelacion,
        Boolean(editingClienteId)
      ),
    [data.sheetOptions?.tiposRelacion, clienteForm.tipoRelacion, editingClienteId]
  );

  const estadoCuentaOptions = useMemo(
    () =>
      mergeSelectOptions(
        data.sheetOptions?.estadosCuenta,
        DEFAULT_CATALOG_FALLBACKS.estadosCuenta,
        clienteForm.estadoCuenta,
        Boolean(editingClienteId)
      ),
    [data.sheetOptions?.estadosCuenta, clienteForm.estadoCuenta, editingClienteId]
  );

  // Cliente handlers
  const openCreateCliente = () => {
    const defaultTipoRel =
      mergeSelectOptions(data.sheetOptions?.tiposRelacion, DEFAULT_CATALOG_FALLBACKS.tiposRelacion)[0] ||
      'Cliente Activo';
    const defaultEstadoCuenta =
      mergeSelectOptions(data.sheetOptions?.estadosCuenta, DEFAULT_CATALOG_FALLBACKS.estadosCuenta)[0] ||
      'Activa';
    const defaultResp = buildResponsableOptions(data)[0] || 'Christian Díaz';
    setEditingClienteId(null);
    setClienteForm({
      ...EMPTY_CLIENT_FORM,
      tipoRelacion: defaultTipoRel,
      estadoCuenta: defaultEstadoCuenta,
      sponsor: defaultResp,
      responsable: defaultResp,
    });
    setSendClienteToRoadmap(false);
    setClienteHitoFecha(new Date().toISOString().slice(0, 10));
    setClienteHitoLane('tronco');
    setClienteFormOpen(true);
  };

  const openEditCliente = (c: Cliente) => {
    const tipoOpts = mergeSelectOptions(
      data.sheetOptions?.tiposRelacion,
      DEFAULT_CATALOG_FALLBACKS.tiposRelacion,
      c.tipoRelacion,
      true
    );
    const estadoOpts = mergeSelectOptions(
      data.sheetOptions?.estadosCuenta,
      DEFAULT_CATALOG_FALLBACKS.estadosCuenta,
      c.estadoCuenta,
      true
    );
    const respOpts = buildResponsableOptions(data, c.responsable, true);
    setEditingClienteId(c.id);
    setClienteForm({
      empresa: c.empresa,
      industria: c.industria,
      tipoRelacion: matchOptionByNormalized(tipoOpts, c.tipoRelacion),
      direccion: c.direccion,
      mapsUrl: c.mapsUrl || '',
      etiquetaGmail: c.etiquetaGmail,
      sponsor: c.sponsor,
      responsable: matchOptionByNormalized(respOpts, c.responsable),
      estadoCuenta: matchOptionByNormalized(estadoOpts, c.estadoCuenta),
      notas: c.notas,
    });
    setSendClienteToRoadmap(false);
    setClienteFormOpen(true);
  };

  const handleClienteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCliente(true);
    try {
      const existing = editingClienteId
        ? data.clientes.find((c) => c.id === editingClienteId)
        : null;
      const payload = {
        ...clienteForm,
        mapsUrl: clienteForm.mapsUrl ? sanitizeHttpsUrl(clienteForm.mapsUrl) : '',
        contacto: existing?.contacto || '',
        cargo: existing?.cargo || '',
        email: existing?.email || '',
        telefono: existing?.telefono || '',
        syncContactos: existing?.syncContactos || 'Pendiente',
      };
      if (editingClienteId) {
        await onUpdateCliente(editingClienteId, payload);
        if (detailCliente?.id === editingClienteId) {
          setDetailCliente((prev) => (prev ? { ...prev, ...payload } : null));
        }
      } else {
        await onCreateCliente(payload);
        if (sendClienteToRoadmap) {
          const preset = buildHitoPresetFromCliente(payload, data.sheetOptions);
          await onCreateHito({
            fecha: clienteHitoFecha || preset.fecha,
            bloque: preset.bloque,
            cliente: preset.cliente,
            proyecto: preset.proyecto,
            tipoEvento: preset.tipoEvento,
            titulo: preset.titulo,
            participantes: preset.participantes,
            estado: preset.estado,
            notas: preset.notas,
            ubicacion: preset.ubicacion,
            mapsUrl: '',
            syncCalendar: 'Programado',
            lane: clienteHitoLane,
            channel: preset.channel,
          });
        }
      }
      setClienteFormOpen(false);
    } finally {
      setSavingCliente(false);
    }
  };

  // Contacto handlers
  const openCreateContacto = (presetCliente?: Cliente) => {
    const defaultCli =
      presetCliente ||
      (filters.cliente
        ? data.clientes.find((c) => c.empresa.toLowerCase() === filters.cliente.toLowerCase())
        : null) ||
      data.clientes[0];
    setEditingContactoId(null);
    setContactoForm({
      ...EMPTY_CONTACT_FORM,
      clienteId: defaultCli?.id || '',
      empresa: defaultCli?.empresa || '',
      esPrincipal: defaultCli ? getContactsForCliente(defaultCli).length === 0 : false,
    });
    setContactoFormOpen(true);
  };

  const openEditContacto = (ct: Contacto) => {
    const parent = getClienteForContacto(ct);
    setEditingContactoId(ct.id);
    setContactoForm({
      clienteId: parent?.id || ct.clienteId || '',
      empresa: parent?.empresa || ct.empresa,
      nombre: ct.nombre,
      cargo: ct.cargo,
      email: ct.email,
      telefono: ct.telefono,
      esPrincipal: Boolean(ct.esPrincipal),
      syncContactos: ct.syncContactos || 'Pendiente',
      notas: ct.notas || '',
    });
    setContactoFormOpen(true);
  };

  const handleContactoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingContacto(true);
    try {
      const selectedCli =
        data.clientes.find((c) => c.id === contactoForm.clienteId) ||
        data.clientes.find(
          (c) => c.empresa.toLowerCase() === contactoForm.empresa.trim().toLowerCase()
        );
      const payload: Omit<Contacto, 'id'> = {
        clienteId: selectedCli?.id || contactoForm.clienteId || '',
        empresa: selectedCli?.empresa || contactoForm.empresa.trim(),
        nombre: contactoForm.nombre.trim(),
        cargo: contactoForm.cargo.trim(),
        email: contactoForm.email.trim(),
        telefono: contactoForm.telefono.trim(),
        esPrincipal: contactoForm.esPrincipal,
        syncContactos: contactoForm.syncContactos,
        notas: contactoForm.notas.trim(),
      };
      if (editingContactoId) {
        await onUpdateContacto(editingContactoId, payload);
        if (detailContacto?.id === editingContactoId) {
          setDetailContacto((prev) => (prev ? { ...prev, ...payload } : null));
        }
      } else {
        await onCreateContacto(payload);
      }
      setContactoFormOpen(false);
    } finally {
      setSavingContacto(false);
    }
  };

  const getMapsHref = (c: Cliente | null) => {
    if (!c) return '';
    const safeMaps = sanitizeHttpsUrl(c.mapsUrl);
    if (safeMaps) return safeMaps;
    if (c.direccion) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.direccion)}`;
    return '';
  };

  const getTelHref = (tel: string) => {
    const cleaned = tel.replace(/[^\d+]/g, '');
    return cleaned ? `tel:${cleaned}` : '';
  };

  const detailClienteContacts = detailCliente ? getContactsForCliente(detailCliente) : [];
  const detailContactoParent = detailContacto ? getClienteForContacto(detailContacto) : null;

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      {/* Top Toolbar: Switcher + Separate Create Buttons */}
      <ModuleHeaderCard
        accent="emerald"
        title={
          viewMode === 'clientes'
            ? `Clientes / Empresas (${filteredClientes.length})`
            : `Contactos Registrados (${filteredContactos.length})`
        }
        subtitle="1 cliente puede tener múltiples contactos · Creación y gestión independiente de cuentas y personas"
        actions={
          <>
            <div className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setViewMode('clientes')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  viewMode === 'clientes'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Clientes ({filteredClientes.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('contactos')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  viewMode === 'contactos'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Contactos ({filteredContactos.length})</span>
              </button>
            </div>

            {viewMode === 'clientes' ? (
              <button
                type="button"
                onClick={openCreateCliente}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo Cliente</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openCreateContacto()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo Contacto</span>
              </button>
            )}
          </>
        }
      />

      {/* VIEW 1: POR CLIENTE */}
      {viewMode === 'clientes' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredClientes.length === 0 ? (
            <div className="col-span-full py-12 text-center text-xs text-[var(--ink-muted)] rounded-2xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)]">
              No hay clientes para los filtros actuales.
            </div>
          ) : (
            filteredClientes.map((c) => {
              const linkedContacts = getContactsForCliente(c);
              const primaryContact = linkedContacts.find((x) => x.esPrincipal) || linkedContacts[0] || null;
              const mapsHref = getMapsHref(c);
              const telHref = getTelHref(primaryContact?.telefono || c.telefono || '');

              return (
                <SemanticCard
                  key={c.id}
                  accent={getStatusAccentTone(c.estadoCuenta)}
                  hoverable
                  onClick={() => setDetailCliente(c)}
                  className="p-4 sm:p-5 flex flex-col justify-between gap-3 text-xs cursor-pointer"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-indigo-600 dark:text-[#BFB2EA]">
                        {c.id} · {c.tipoRelacion}
                      </span>
                      <StatusDotBadge label={c.estadoCuenta} />
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold text-[var(--ink-primary)]">{c.empresa}</h3>
                      <div className="text-[11px] text-[var(--ink-secondary)]">{c.industria || '—'}</div>
                    </div>

                    {/* Linked Contacts Well */}
                    <div
                      className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] inline-flex items-center gap-1">
                          <Users className="w-3 h-3 text-indigo-600 dark:text-[#BFB2EA]" />
                          <span>Contactos ({linkedContacts.length})</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => openCreateContacto(c)}
                          title={`Agregar contacto a ${c.empresa}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-[#BFB2EA] hover:underline cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Agregar</span>
                        </button>
                      </div>

                      {linkedContacts.length === 0 ? (
                        <p className="text-[11px] text-[var(--ink-muted)] py-1">
                          Sin contactos asociados aún.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {linkedContacts.slice(0, 3).map((ct) => (
                            <button
                              key={ct.id}
                              type="button"
                              onClick={() => setDetailContacto(ct)}
                              className="w-full text-left p-2 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition flex items-start justify-between gap-2 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-[var(--ink-primary)] flex items-center gap-1 truncate">
                                  <span className="truncate">{ct.nombre}</span>
                                  {ct.esPrincipal && (
                                    <Star className="w-3 h-3 text-amber-500 shrink-0" />
                                  )}
                                </div>
                                <div className="text-[11px] text-[var(--ink-secondary)] truncate">
                                  {ct.cargo || 'Contacto'}
                                </div>
                              </div>
                              <div className="text-right shrink-0 space-y-0.5">
                                {ct.email && (
                                  <div className="text-[10px] text-indigo-600 dark:text-[#BFB2EA] truncate max-w-[130px]">
                                    {ct.email}
                                  </div>
                                )}
                                {ct.telefono && (
                                  <div className="text-[10px] font-mono text-[var(--ink-muted)]">
                                    {ct.telefono}
                                  </div>
                                )}
                              </div>
                            </button>
                          ))}
                          {linkedContacts.length > 3 && (
                            <button
                              type="button"
                              onClick={() => setDetailCliente(c)}
                              className="w-full text-center text-[11px] font-semibold text-indigo-600 dark:text-[#BFB2EA] hover:underline pt-0.5 cursor-pointer"
                            >
                              Ver {linkedContacts.length - 3} contacto(s) más
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Icon-only actions */}
                  <div
                    className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <IconActionBtn
                      icon={Pencil}
                      title="Editar Cliente"
                      onClick={() => openEditCliente(c)}
                    />
                    <div className="flex items-center gap-1.5">
                      <IconActionBtn
                        icon={Mail}
                        tone="indigo"
                        title="Enviar Correo"
                        onClick={() => onOpenEmail(c.empresa, undefined, c.id, primaryContact?.id)}
                      />
                      <IconActionBtn
                        icon={MessageCircle}
                        tone="emerald"
                        title="Enviar WhatsApp"
                        onClick={() => onOpenWhatsApp(c.empresa, undefined, c.id, primaryContact?.id)}
                      />
                      {telHref && (
                        <IconActionBtn
                          icon={Phone}
                          tone="sky"
                          title={`Llamar a ${primaryContact?.telefono || c.telefono}`}
                          href={telHref}
                        />
                      )}
                      {mapsHref && (
                        <IconActionBtn
                          icon={MapPin}
                          tone="rose"
                          title={`Ver ubicación: ${c.direccion}`}
                          href={mapsHref}
                        />
                      )}
                    </div>
                  </div>
                </SemanticCard>
              );
            })
          )}
        </div>
      ) : (
        /* VIEW 2: POR CONTACTO */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredContactos.length === 0 ? (
            <div className="col-span-full py-12 text-center text-xs text-[var(--ink-muted)] rounded-2xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)]">
              No hay contactos para los filtros actuales.
            </div>
          ) : (
            filteredContactos.map((ct) => {
              const parent = getClienteForContacto(ct);
              const mapsHref = getMapsHref(parent);
              const telHref = getTelHref(ct.telefono);
              const accent = parent ? getStatusAccentTone(parent.estadoCuenta) : 'indigo';

              return (
                <SemanticCard
                  key={ct.id}
                  accent={accent}
                  hoverable
                  onClick={() => setDetailContacto(ct)}
                  className="p-4 sm:p-5 flex flex-col justify-between gap-3 text-xs cursor-pointer"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-indigo-600 dark:text-[#BFB2EA] inline-flex items-center gap-1.5">
                        <span>{ct.id}</span>
                        {ct.esPrincipal && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                            <Star className="w-3 h-3 text-amber-500" />
                            <span>Principal</span>
                          </span>
                        )}
                      </span>
                      {parent ? (
                        <StatusDotBadge label={parent.estadoCuenta} />
                      ) : (
                        <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                          {ct.syncContactos || 'Contacto'}
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold text-[var(--ink-primary)]">{ct.nombre}</h3>
                      <div className="text-[11px] text-[var(--ink-secondary)]">
                        {ct.cargo || 'Contacto registrado'}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-1.5">
                      <div className="flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                        <Building2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="truncate">{parent?.empresa || ct.empresa || 'Sin empresa'}</span>
                      </div>
                      {ct.email && (
                        <div className="flex items-center gap-1.5 text-[var(--ink-primary)] min-w-0">
                          <Mail className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-[#BFB2EA]" />
                          <span className="truncate">{ct.email}</span>
                        </div>
                      )}
                      {ct.telefono && (
                        <div className="flex items-center gap-1.5 text-[var(--ink-primary)]">
                          <Phone className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                          <span className="font-mono">{ct.telefono}</span>
                        </div>
                      )}
                      {ct.notas && (
                        <p className="text-[11px] text-[var(--ink-muted)] pt-1 line-clamp-2">{ct.notas}</p>
                      )}
                    </div>
                  </div>

                  {/* Icon-only actions */}
                  <div
                    className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <IconActionBtn
                      icon={Pencil}
                      title="Editar Contacto"
                      onClick={() => openEditContacto(ct)}
                    />
                    <div className="flex items-center gap-1.5">
                      <IconActionBtn
                        icon={Mail}
                        tone="indigo"
                        title={`Enviar Correo a ${ct.nombre}`}
                        onClick={() =>
                          onOpenEmail(parent?.empresa || ct.empresa, undefined, parent?.id, ct.id)
                        }
                      />
                      <IconActionBtn
                        icon={MessageCircle}
                        tone="emerald"
                        title={`Enviar WhatsApp a ${ct.nombre}`}
                        onClick={() =>
                          onOpenWhatsApp(parent?.empresa || ct.empresa, undefined, parent?.id, ct.id)
                        }
                      />
                      {telHref && (
                        <IconActionBtn
                          icon={Phone}
                          tone="sky"
                          title={`Llamar a ${ct.telefono}`}
                          href={telHref}
                        />
                      )}
                      {mapsHref && (
                        <IconActionBtn
                          icon={MapPin}
                          tone="rose"
                          title={`Ver ubicación: ${parent?.direccion}`}
                          href={mapsHref}
                        />
                      )}
                    </div>
                  </div>
                </SemanticCard>
              );
            })
          )}
        </div>
      )}

      {/* CLIENTE DETAIL MODAL */}
      <ModalShell
        open={Boolean(detailCliente)}
        onClose={() => setDetailCliente(null)}
        title={detailCliente?.empresa || ''}
        subtitle={detailCliente ? `${detailCliente.id} · ${detailCliente.industria || 'Cliente Outside Co.'}` : ''}
        maxWidthClass="max-w-2xl"
        headerActions={
          detailCliente ? (
            <ModalAuditMenuButton entityType="cliente" entityId={detailCliente.id} />
          ) : undefined
        }
      >
        {detailCliente && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
              <div>
                <span className="text-[var(--ink-muted)] block">Tipo Relación</span>
                <span className="font-bold text-[var(--ink-primary)] mt-0.5 block">
                  {detailCliente.tipoRelacion}
                </span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] flex items-center gap-1">
                  <Building2 className="w-3 h-3" /> Estado Cuenta
                </span>
                <div className="mt-1">
                  <StatusDotBadge label={detailCliente.estadoCuenta} />
                </div>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Responsable Outside</span>
                <span className="font-semibold text-[var(--ink-primary)] mt-0.5 block">
                  {detailCliente.responsable || '—'}
                </span>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <span className="text-[var(--ink-muted)] block">Dirección</span>
                <span className="text-[var(--ink-primary)]">{detailCliente.direccion || '—'}</span>
              </div>
            </div>

            {detailCliente.notas && (
              <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
                <span className="text-[10px] font-bold uppercase text-[var(--ink-muted)] block mb-1">
                  Notas de Cuenta
                </span>
                <p className="text-[var(--ink-secondary)] leading-relaxed">{detailCliente.notas}</p>
              </div>
            )}

            {/* Contacts inside Cliente Detail */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Contactos de {detailCliente.empresa} ({detailClienteContacts.length})
                </span>
                <button
                  type="button"
                  onClick={() => openCreateContacto(detailCliente)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold cursor-pointer"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>Agregar Contacto</span>
                </button>
              </div>

              {detailClienteContacts.length === 0 ? (
                <div className="p-4 rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-subtle)] text-center text-[var(--ink-muted)]">
                  Este cliente aún no tiene contactos registrados.
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                  {detailClienteContacts.map((ct) => {
                    const telHref = getTelHref(ct.telefono);
                    return (
                      <div
                        key={ct.id}
                        className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
                            <span>{ct.nombre}</span>
                            {ct.esPrincipal && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                <Star className="w-3 h-3 text-amber-500" />
                                <span>Principal</span>
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--ink-secondary)]">
                            {ct.cargo || 'Sin cargo'} · <span className="font-mono">{ct.id}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] pt-0.5">
                            {ct.email && (
                              <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-[#BFB2EA]">
                                <Mail className="w-3 h-3" />
                                <span>{ct.email}</span>
                              </span>
                            )}
                            {ct.telefono && (
                              <span className="inline-flex items-center gap-1 font-mono text-sky-600 dark:text-sky-400">
                                <Phone className="w-3 h-3" />
                                <span>{ct.telefono}</span>
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <IconActionBtn
                            icon={Mail}
                            tone="indigo"
                            title="Enviar Correo"
                            onClick={() => {
                              onOpenEmail(detailCliente.empresa, undefined, detailCliente.id, ct.id);
                              setDetailCliente(null);
                            }}
                          />
                          <IconActionBtn
                            icon={MessageCircle}
                            tone="emerald"
                            title="Enviar WhatsApp"
                            onClick={() => {
                              onOpenWhatsApp(detailCliente.empresa, undefined, detailCliente.id, ct.id);
                              setDetailCliente(null);
                            }}
                          />
                          {telHref && (
                            <IconActionBtn icon={Phone} tone="sky" title="Llamar" href={telHref} />
                          )}
                          <IconActionBtn
                            icon={Pencil}
                            title="Editar Contacto"
                            onClick={() => openEditContacto(ct)}
                          />
                          <IconActionBtn
                            icon={Trash2}
                            tone="rose"
                            title="Eliminar Contacto"
                            onClick={() => setDeleteTarget({ kind: 'contacto', item: ct })}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-1.5">
                <IconActionBtn
                  icon={Mail}
                  tone="indigo"
                  title="Enviar Correo"
                  onClick={() => {
                    const primary = detailClienteContacts[0];
                    onOpenEmail(detailCliente.empresa, undefined, detailCliente.id, primary?.id);
                    setDetailCliente(null);
                  }}
                />
                <IconActionBtn
                  icon={MessageCircle}
                  tone="emerald"
                  title="Enviar WhatsApp"
                  onClick={() => {
                    const primary = detailClienteContacts[0];
                    onOpenWhatsApp(detailCliente.empresa, undefined, detailCliente.id, primary?.id);
                    setDetailCliente(null);
                  }}
                />
                {getMapsHref(detailCliente) && (
                  <IconActionBtn
                    icon={MapPin}
                    tone="rose"
                    title="Ver en Google Maps"
                    href={getMapsHref(detailCliente)}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSendToRoadmap(buildHitoPresetFromCliente(detailCliente, data.sheetOptions))}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-well)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-indigo-600 dark:text-[#BFB2EA] font-semibold cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Enviar a Cronograma</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ kind: 'cliente', item: detailCliente })}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const c = detailCliente;
                    setDetailCliente(null);
                    openEditCliente(c);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailCliente(null)}
                  className="px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      {/* CONTACTO DETAIL MODAL */}
      <ModalShell
        open={Boolean(detailContacto)}
        onClose={() => setDetailContacto(null)}
        title={detailContacto?.nombre || ''}
        subtitle={
          detailContacto
            ? `${detailContacto.id} · ${detailContactoParent?.empresa || detailContacto.empresa}`
            : ''
        }
        headerActions={
          detailContacto ? (
            <ModalAuditMenuButton entityType="contacto" entityId={detailContacto.id} />
          ) : undefined
        }
      >
        {detailContacto && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
              <div>
                <span className="text-[var(--ink-muted)] flex items-center gap-1">
                  <UserCheck className="w-3 h-3" /> Cargo
                </span>
                <span className="font-bold text-[var(--ink-primary)] block mt-0.5">
                  {detailContacto.cargo || '—'}
                </span>
                {detailContacto.esPrincipal && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                    <Star className="w-3 h-3 text-amber-500" />
                    <span>Contacto Principal</span>
                  </span>
                )}
              </div>
              <div>
                <span className="text-[var(--ink-muted)] flex items-center gap-1">
                  <Building2 className="w-3 h-3" /> Cliente / Empresa
                </span>
                <span className="font-bold text-[var(--ink-primary)] block mt-0.5">
                  {detailContactoParent?.empresa || detailContacto.empresa || '—'}
                </span>
                {detailContactoParent && (
                  <div className="mt-1">
                    <StatusDotBadge label={detailContactoParent.estadoCuenta} />
                  </div>
                )}
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Email</span>
                <span className="font-medium text-[var(--ink-primary)] break-all inline-flex items-center gap-1.5 mt-0.5">
                  <Mail className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-[#BFB2EA]" />
                  <span>{detailContacto.email || '—'}</span>
                </span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Teléfono</span>
                <span className="font-mono text-[var(--ink-primary)] inline-flex items-center gap-1.5 mt-0.5">
                  <Phone className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                  <span>{detailContacto.telefono || '—'}</span>
                </span>
              </div>
            </div>

            {detailContacto.notas && (
              <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
                <span className="text-[10px] font-bold uppercase text-[var(--ink-muted)] block mb-1">
                  Notas del Contacto
                </span>
                <p className="text-[var(--ink-secondary)] leading-relaxed">{detailContacto.notas}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-1.5">
                <IconActionBtn
                  icon={Mail}
                  tone="indigo"
                  title="Enviar Correo"
                  onClick={() => {
                    onOpenEmail(
                      detailContactoParent?.empresa || detailContacto.empresa,
                      undefined,
                      detailContactoParent?.id,
                      detailContacto.id
                    );
                    setDetailContacto(null);
                  }}
                />
                <IconActionBtn
                  icon={MessageCircle}
                  tone="emerald"
                  title="Enviar WhatsApp"
                  onClick={() => {
                    onOpenWhatsApp(
                      detailContactoParent?.empresa || detailContacto.empresa,
                      undefined,
                      detailContactoParent?.id,
                      detailContacto.id
                    );
                    setDetailContacto(null);
                  }}
                />
                {getTelHref(detailContacto.telefono) && (
                  <IconActionBtn
                    icon={Phone}
                    tone="sky"
                    title="Llamar"
                    href={getTelHref(detailContacto.telefono)}
                  />
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ kind: 'contacto', item: detailContacto })}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ct = detailContacto;
                    setDetailContacto(null);
                    openEditContacto(ct);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailContacto(null)}
                  className="px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      {/* CREATE / EDIT CLIENTE MODAL (EMPRESA ONLY) */}
      <ModalShell
        open={clienteFormOpen}
        onClose={() => setClienteFormOpen(false)}
        title={editingClienteId ? `Editar Cliente · ${editingClienteId}` : 'Nuevo Cliente'}
        subtitle="Cuenta / Empresa · Directorio CRM Outside Co."
        maxWidthClass="max-w-xl"
        headerActions={
          editingClienteId ? (
            <ModalAuditMenuButton entityType="cliente" entityId={editingClienteId} />
          ) : undefined
        }
      >
        <form onSubmit={handleClienteSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Empresa</label>
              <input
                type="text"
                required
                value={clienteForm.empresa}
                onChange={(e) => setClienteForm((s) => ({ ...s, empresa: e.target.value }))}
                placeholder="Ej. Nuevo Pudahuel"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Industria</label>
              <input
                type="text"
                value={clienteForm.industria}
                onChange={(e) => setClienteForm((s) => ({ ...s, industria: e.target.value }))}
                placeholder="Ej. Retail & Beneficios"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Tipo Relación</label>
              <select
                value={clienteForm.tipoRelacion}
                onChange={(e) => setClienteForm((s) => ({ ...s, tipoRelacion: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {tipoRelacionOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Estado Cuenta</label>
              <select
                value={clienteForm.estadoCuenta}
                onChange={(e) => setClienteForm((s) => ({ ...s, estadoCuenta: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {estadoCuentaOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Responsable Outside</label>
              <select
                value={matchOptionByNormalized(
                  buildResponsableOptions(data, clienteForm.responsable, Boolean(editingClienteId)),
                  clienteForm.responsable
                )}
                onChange={(e) => setClienteForm((s) => ({ ...s, responsable: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                {buildResponsableOptions(data, clienteForm.responsable, Boolean(editingClienteId)).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Dirección Casa Matriz</label>
              <input
                type="text"
                value={clienteForm.direccion}
                onChange={(e) => setClienteForm((s) => ({ ...s, direccion: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Etiqueta Gmail</label>
              <input
                type="text"
                value={clienteForm.etiquetaGmail}
                onChange={(e) => setClienteForm((s) => ({ ...s, etiquetaGmail: e.target.value }))}
                placeholder="Outside/Cliente"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Sponsor Ejecutivo</label>
              <input
                type="text"
                value={clienteForm.sponsor}
                onChange={(e) => setClienteForm((s) => ({ ...s, sponsor: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Enlace Google Maps (https://)</label>
              <input
                type="url"
                value={clienteForm.mapsUrl}
                onChange={(e) => setClienteForm((s) => ({ ...s, mapsUrl: e.target.value }))}
                placeholder="https://maps.google.com/..."
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Notas de Cuenta</label>
            <textarea
              rows={2}
              value={clienteForm.notas}
              onChange={(e) => setClienteForm((s) => ({ ...s, notas: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          {!editingClienteId && (
            <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-2.5">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={sendClienteToRoadmap}
                  onChange={(e) => setSendClienteToRoadmap(e.target.checked)}
                  className="rounded border-[var(--border-strong)] accent-indigo-600"
                />
                <CalendarPlus className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA] shrink-0" />
                <span className="font-semibold text-[var(--ink-primary)]">
                  Enviar también al Roadmap / Cronograma / Tabla
                </span>
              </label>
              {sendClienteToRoadmap && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
                  <div>
                    <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Fecha en Cronograma</label>
                    <input
                      type="date"
                      value={clienteHitoFecha}
                      onChange={(e) => setClienteHitoFecha(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Carril Roadmap</label>
                    <select
                      value={clienteHitoLane}
                      onChange={(e) => setClienteHitoLane(e.target.value as RoadmapLaneId)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                    >
                      {ROADMAP_LANE_OPTIONS.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5 flex-wrap">
              {editingClienteId && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const found = data.clientes.find((c) => c.id === editingClienteId) || null;
                      if (found) setDeleteTarget({ kind: 'cliente', item: found });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToRoadmap(buildHitoPresetFromCliente(clienteForm, data.sheetOptions))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-well)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-indigo-600 dark:text-[#BFB2EA] font-semibold cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Enviar a Cronograma</span>
                  </button>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setClienteFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingCliente}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
              >
                {savingCliente && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                <span>
                  {savingCliente
                    ? editingClienteId
                      ? 'Actualizando...'
                      : 'Guardando...'
                    : editingClienteId
                    ? 'Guardar Cambios'
                    : 'Crear Cliente'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </ModalShell>

      {/* CREATE / EDIT CONTACTO MODAL (PERSONA VINCULADA A CLIENTE) */}
      <ModalShell
        open={contactoFormOpen}
        onClose={() => setContactoFormOpen(false)}
        title={editingContactoId ? `Editar Contacto · ${editingContactoId}` : 'Nuevo Contacto'}
        subtitle="Persona vinculada a un Cliente Outside Co."
        maxWidthClass="max-w-lg"
        headerActions={
          editingContactoId ? (
            <ModalAuditMenuButton entityType="contacto" entityId={editingContactoId} />
          ) : undefined
        }
      >
        <form onSubmit={handleContactoSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Cliente / Empresa</label>
            <select
              required
              value={contactoForm.clienteId}
              onChange={(e) => {
                const cid = e.target.value;
                const cli = data.clientes.find((c) => c.id === cid);
                setContactoForm((s) => ({
                  ...s,
                  clienteId: cid,
                  empresa: cli?.empresa || '',
                }));
              }}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              <option value="">Seleccionar cliente...</option>
              {data.clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.empresa} ({c.id})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Nombre Completo</label>
              <input
                type="text"
                required
                value={contactoForm.nombre}
                onChange={(e) => setContactoForm((s) => ({ ...s, nombre: e.target.value }))}
                placeholder="Ej. Sofía Martínez"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Cargo</label>
              <input
                type="text"
                value={contactoForm.cargo}
                onChange={(e) => setContactoForm((s) => ({ ...s, cargo: e.target.value }))}
                placeholder="Ej. Gerente Comercial"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Email</label>
              <input
                type="email"
                value={contactoForm.email}
                onChange={(e) => setContactoForm((s) => ({ ...s, email: e.target.value }))}
                placeholder="nombre@empresa.cl"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Teléfono / WhatsApp</label>
              <input
                type="text"
                value={contactoForm.telefono}
                onChange={(e) => setContactoForm((s) => ({ ...s, telefono: e.target.value }))}
                placeholder="+56 9 8000 0000"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                Sincronización Contactos
              </label>
              <select
                value={contactoForm.syncContactos}
                onChange={(e) => setContactoForm((s) => ({ ...s, syncContactos: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                <option value="Pendiente">Pendiente</option>
                <option value="Sincronizado">Sincronizado</option>
              </select>
            </div>
            <label className="inline-flex items-center gap-2 pt-4 cursor-pointer select-none text-[var(--ink-primary)] font-medium">
              <input
                type="checkbox"
                checked={contactoForm.esPrincipal}
                onChange={(e) => setContactoForm((s) => ({ ...s, esPrincipal: e.target.checked }))}
                className="rounded border-[var(--border-strong)] accent-indigo-600"
              />
              <span>Contacto principal del cliente</span>
            </label>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Notas</label>
            <textarea
              rows={2}
              value={contactoForm.notas}
              onChange={(e) => setContactoForm((s) => ({ ...s, notas: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <div>
              {editingContactoId && (
                <button
                  type="button"
                  onClick={() => {
                    const found = data.contactos.find((ct) => ct.id === editingContactoId) || null;
                    if (found) setDeleteTarget({ kind: 'contacto', item: found });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar Contacto</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setContactoFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingContacto}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
              >
                {savingContacto && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                <span>
                  {savingContacto
                    ? editingContactoId
                      ? 'Actualizando...'
                      : 'Guardando...'
                    : editingContactoId
                    ? 'Guardar Cambios'
                    : 'Crear Contacto'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </ModalShell>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        itemLabel={
          deleteTarget
            ? deleteTarget.kind === 'cliente'
              ? `${deleteTarget.item.id} · ${deleteTarget.item.empresa}`
              : `${deleteTarget.item.id} · ${deleteTarget.item.nombre} (${deleteTarget.item.empresa})`
            : ''
        }
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'cliente') {
            await onDeleteCliente(deleteTarget.item.id);
            if (detailCliente?.id === deleteTarget.item.id) setDetailCliente(null);
            if (editingClienteId === deleteTarget.item.id) setClienteFormOpen(false);
          } else {
            await onDeleteContacto(deleteTarget.item.id);
            if (detailContacto?.id === deleteTarget.item.id) setDetailContacto(null);
            if (editingContactoId === deleteTarget.item.id) setContactoFormOpen(false);
          }
        }}
      />
    </div>
  );
};
