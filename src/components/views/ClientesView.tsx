import React, { useMemo, useState } from 'react';
import { Mail, MessageCircle, Phone, MapPin, Pencil, Plus, Building2, UserCheck, Trash2, Loader2 } from 'lucide-react';
import { AppData, Cliente, GlobalFilters } from '../../types';
import { matchesCommonFilters, sanitizeHttpsUrl } from '../../services/api';
import {
  ConfirmDeleteModal,
  getStatusAccentTone,
  IconActionBtn,
  ModalShell,
  SemanticCard,
  StatusDotBadge,
} from '../ui/CardPrimitives';

interface ClientesViewProps {
  data: AppData;
  filters: GlobalFilters;
  onCreateCliente: (payload: Omit<Cliente, 'id'>) => Promise<void>;
  onUpdateCliente: (id: string, updates: Partial<Cliente>) => Promise<void>;
  onDeleteCliente: (id: string) => Promise<void>;
  onOpenEmail: (cliente?: string, proyectoId?: string, clienteId?: string) => void;
  onOpenWhatsApp: (cliente?: string, proyectoId?: string, clienteId?: string) => void;
}

const EMPTY_CLIENT_FORM = {
  empresa: '',
  industria: '',
  tipoRelacion: 'Cliente Activo',
  contacto: '',
  cargo: '',
  email: '',
  telefono: '',
  direccion: '',
  mapsUrl: '',
  etiquetaGmail: '',
  syncContactos: 'Pendiente',
  sponsor: 'Christian Díaz',
  responsable: 'Christian Díaz',
  estadoCuenta: 'Activa',
  notas: '',
};

export const ClientesView: React.FC<ClientesViewProps> = ({
  data,
  filters,
  onCreateCliente,
  onUpdateCliente,
  onDeleteCliente,
  onOpenEmail,
  onOpenWhatsApp,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailCliente, setDetailCliente] = useState<Cliente | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Cliente | null>(null);
  const [formState, setFormState] = useState(EMPTY_CLIENT_FORM);
  const [saving, setSaving] = useState(false);

  const filteredList = useMemo(
    () =>
      data.clientes.filter((c) =>
        matchesCommonFilters(
          c as unknown as Record<string, unknown>,
          filters,
          data.proyectos,
          `${c.id} ${c.empresa} ${c.contacto} ${c.industria} ${c.email} ${c.telefono}`
        )
      ),
    [data.clientes, data.proyectos, filters]
  );

  const openCreate = () => {
    setEditingId(null);
    setFormState(EMPTY_CLIENT_FORM);
    setFormOpen(true);
  };

  const openEdit = (c: Cliente) => {
    setEditingId(c.id);
    setFormState({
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
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...formState,
        mapsUrl: formState.mapsUrl ? sanitizeHttpsUrl(formState.mapsUrl) : '',
      };
      if (editingId) {
        await onUpdateCliente(editingId, payload);
      } else {
        await onCreateCliente(payload);
      }
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const getMapsHref = (c: Cliente) => {
    if (c.mapsUrl) return c.mapsUrl;
    if (c.direccion) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.direccion)}`;
    return '';
  };

  const getTelHref = (tel: string) => {
    const cleaned = tel.replace(/[^\d+]/g, '');
    return cleaned ? `tel:${cleaned}` : '';
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      <SemanticCard accent="emerald" className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[var(--ink-primary)]">
            Clientes &amp; Contactos ({filteredList.length})
          </h2>
          <p className="text-[11px] text-[var(--ink-secondary)]">
            Directorio CRM sincronizado con Google Contacts, etiquetas Gmail y mensajería directa
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Nuevo Cliente / Contacto</span>
        </button>
      </SemanticCard>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredList.length === 0 ? (
          <div className="col-span-full py-12 text-center text-xs text-[var(--ink-muted)] rounded-2xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)]">
            No hay contactos para los filtros actuales.
          </div>
        ) : (
          filteredList.map((c) => {
            const mapsHref = getMapsHref(c);
            const telHref = getTelHref(c.telefono);
            return (
              <SemanticCard
                key={c.id}
                accent={getStatusAccentTone(c.estadoCuenta)}
                hoverable
                onClick={() => setDetailCliente(c)}
                className="p-4 sm:p-5 flex flex-col justify-between gap-3 text-xs cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-indigo-600 dark:text-[#BFB2EA]">
                      {c.id} · {c.tipoRelacion}
                    </span>
                    <StatusDotBadge label={c.estadoCuenta} />
                  </div>

                  <h3 className="text-base font-extrabold text-[var(--ink-primary)]">{c.empresa}</h3>
                  <div className="text-[11px] text-[var(--ink-secondary)]">{c.industria || '—'}</div>

                  <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-1.5">
                    <div className="font-bold text-sm text-[var(--ink-primary)]">{c.contacto || 'Sin contacto'}</div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">{c.cargo || 'Contacto Principal'}</div>
                    {c.email && (
                      <div className="flex items-center gap-1.5 text-[var(--ink-primary)] min-w-0">
                        <Mail className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-[#BFB2EA]" />
                        <span className="truncate">{c.email}</span>
                      </div>
                    )}
                    {c.telefono && (
                      <div className="flex items-center gap-1.5 text-[var(--ink-primary)]">
                        <Phone className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                        <span className="font-mono">{c.telefono}</span>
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
                    title="Editar Cliente / Contacto"
                    onClick={() => openEdit(c)}
                  />
                  <div className="flex items-center gap-1.5">
                    <IconActionBtn
                      icon={Mail}
                      tone="indigo"
                      title="Enviar Correo"
                      onClick={() => onOpenEmail(c.empresa, undefined, c.id)}
                    />
                    <IconActionBtn
                      icon={MessageCircle}
                      tone="emerald"
                      title="Enviar WhatsApp"
                      onClick={() => onOpenWhatsApp(c.empresa, undefined, c.id)}
                    />
                    {telHref && (
                      <IconActionBtn
                        icon={Phone}
                        tone="sky"
                        title={`Llamar a ${c.telefono}`}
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

      {/* CLIENTE DETAIL MODAL (WITH EDIT BUTTON) */}
      <ModalShell
        open={Boolean(detailCliente)}
        onClose={() => setDetailCliente(null)}
        title={detailCliente?.empresa || ''}
        subtitle={detailCliente ? `${detailCliente.id} · ${detailCliente.industria}` : ''}
      >
        {detailCliente && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
              <div>
                <span className="text-[var(--ink-muted)] flex items-center gap-1">
                  <UserCheck className="w-3 h-3" /> Contacto
                </span>
                <span className="font-bold text-[var(--ink-primary)] block mt-0.5">
                  {detailCliente.contacto}
                </span>
                <span className="text-[11px] text-[var(--ink-secondary)]">{detailCliente.cargo}</span>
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
                <span className="text-[var(--ink-muted)] block">Email</span>
                <span className="font-medium text-[var(--ink-primary)] break-all inline-flex items-center gap-1.5 mt-0.5">
                  <Mail className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-[#BFB2EA]" />
                  <span>{detailCliente.email || '—'}</span>
                </span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Teléfono</span>
                <span className="font-mono text-[var(--ink-primary)] inline-flex items-center gap-1.5 mt-0.5">
                  <Phone className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                  <span>{detailCliente.telefono || '—'}</span>
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-[var(--ink-muted)] block">Dirección</span>
                <span className="text-[var(--ink-primary)]">{detailCliente.direccion || '—'}</span>
              </div>
            </div>

            {detailCliente.notas && (
              <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
                <span className="text-[10px] font-bold uppercase text-[var(--ink-muted)] block mb-1">
                  Notas
                </span>
                <p className="text-[var(--ink-secondary)] leading-relaxed">{detailCliente.notas}</p>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-1.5">
                <IconActionBtn
                  icon={Mail}
                  tone="indigo"
                  title="Enviar Correo"
                  onClick={() => {
                    onOpenEmail(detailCliente.empresa, undefined, detailCliente.id);
                    setDetailCliente(null);
                  }}
                />
                <IconActionBtn
                  icon={MessageCircle}
                  tone="emerald"
                  title="Enviar WhatsApp"
                  onClick={() => {
                    onOpenWhatsApp(detailCliente.empresa, undefined, detailCliente.id);
                    setDetailCliente(null);
                  }}
                />
                {getTelHref(detailCliente.telefono) && (
                  <IconActionBtn
                    icon={Phone}
                    tone="sky"
                    title="Llamar"
                    href={getTelHref(detailCliente.telefono)}
                  />
                )}
                {getMapsHref(detailCliente) && (
                  <IconActionBtn
                    icon={MapPin}
                    tone="rose"
                    title="Ver en Google Maps"
                    href={getMapsHref(detailCliente)}
                  />
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(detailCliente)}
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
                    openEdit(c);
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

      {/* CREATE / EDIT CLIENTE MODAL */}
      <ModalShell
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? `Editar Cliente · ${editingId}` : 'Nuevo Cliente / Contacto'}
        subtitle="Directorio CRM Outside Co."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Empresa</label>
              <input
                type="text"
                required
                value={formState.empresa}
                onChange={(e) => setFormState((s) => ({ ...s, empresa: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Industria</label>
              <input
                type="text"
                value={formState.industria}
                onChange={(e) => setFormState((s) => ({ ...s, industria: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Contacto Principal</label>
              <input
                type="text"
                required
                value={formState.contacto}
                onChange={(e) => setFormState((s) => ({ ...s, contacto: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Cargo</label>
              <input
                type="text"
                value={formState.cargo}
                onChange={(e) => setFormState((s) => ({ ...s, cargo: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Estado Cuenta</label>
              <select
                value={formState.estadoCuenta}
                onChange={(e) => setFormState((s) => ({ ...s, estadoCuenta: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                <option value="Activa">Activa</option>
                <option value="En Prospección">En Prospección</option>
                <option value="En Pausa">En Pausa</option>
                <option value="Inactiva">Inactiva</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Email</label>
              <input
                type="email"
                value={formState.email}
                onChange={(e) => setFormState((s) => ({ ...s, email: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Teléfono / WhatsApp</label>
              <input
                type="text"
                value={formState.telefono}
                onChange={(e) => setFormState((s) => ({ ...s, telefono: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Dirección</label>
              <input
                type="text"
                value={formState.direccion}
                onChange={(e) => setFormState((s) => ({ ...s, direccion: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Tipo Relación</label>
              <select
                value={formState.tipoRelacion}
                onChange={(e) => setFormState((s) => ({ ...s, tipoRelacion: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
              >
                <option value="Cliente Activo">Cliente Activo</option>
                <option value="Prospecto">Prospecto</option>
                <option value="Partner">Partner</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Notas</label>
            <textarea
              rows={2}
              value={formState.notas}
              onChange={(e) => setFormState((s) => ({ ...s, notas: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <div>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    const found = data.clientes.find((c) => c.id === editingId) || null;
                    if (found) setDeleteTarget(found);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-rose-500/10 border border-[var(--border-subtle)] hover:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar Cliente</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                <span>
                  {saving ? (editingId ? 'Actualizando...' : 'Guardando...') : editingId ? 'Guardar Cambios' : 'Crear Cliente'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </ModalShell>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        itemLabel={deleteTarget ? `${deleteTarget.id} · ${deleteTarget.empresa}` : ''}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await onDeleteCliente(deleteTarget.id);
          if (detailCliente?.id === deleteTarget.id) setDetailCliente(null);
          if (editingId === deleteTarget.id) setFormOpen(false);
        }}
      />
    </div>
  );
};
