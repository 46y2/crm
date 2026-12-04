import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle as CheckCircle2,
  ExclamationTriangle as AlertTriangle,
  InfoCircle as Info,
  XCircle,
  ArrowCounterclockwise as RotateCcw,
  XLg as X,
} from 'react-bootstrap-icons';
import {
  AppData,
  AuthUser,
  CatalogColumn,
  Cliente,
  Comunicacion,
  Contacto,
  Entregable,
  GlobalFilters,
  Hito,
  MovimientoTesoreria,
  NavViewId,
  Proyecto,
  RoadmapPreset,
  SheetOptions,
  ThemeMode,
  ToastItem,
} from './types';
import {
  buildHitoPresetFromComunicacion,
  buildResponsableOptions,
  callAppsScript,
  DEFAULT_CATALOG_FALLBACKS,
  deriveProjectTemperature,
  generateNextId,
  getProjectFilterKey,
  inferChannel,
  inferLane,
  loadDemoProfile,
  loadInitialData,
  loadSavedAuth,
  matchOptionByNormalized,
  mergeSelectOptions,
  normalizeLivePayload,
  resolveCatalogCanal,
  resolveCatalogOptionByKeywords,
  sanitizeHttpsUrl,
  STORAGE_KEYS,
  syncDriveEntregables,
  syncGmailInbox,
  toDrivePreviewUrl,
} from './services/api';
import { LayoutShell } from './components/LayoutShell';
import {
  ChangePasswordModal,
  ConfigModal,
  EditProfileModal,
  LoginModal,
  SendEmailModal,
  SendToRoadmapModal,
  SendWhatsAppModal,
  VariablesModal,
} from './components/modals/WorkspaceModals';
import { DashboardView } from './components/views/DashboardView';
import { ProyectosView } from './components/views/ProyectosView';
import { ClientesView } from './components/views/ClientesView';
import { ComunicacionesView } from './components/views/ComunicacionesView';
import { EntregablesView } from './components/views/EntregablesView';
import { CalendarioView } from './components/views/CalendarioView';
import { FinanzasView } from './components/views/FinanzasView';

const DEFAULT_FILTERS: GlobalFilters = {
  cliente: '',
  proyecto: '',
  servicio: '',
  estado: '',
  responsable: '',
  search: '',
};

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export default function App() {
  // Theme & Shell State
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.COLLAPSED) === '1';
    } catch {
      return false;
    }
  });

  const [filtersExpanded, setFiltersExpanded] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 768;
    }
    return true;
  });

  const [currentView, setCurrentView] = useState<NavViewId>('dashboard');
  const [filters, setFilters] = useState<GlobalFilters>(DEFAULT_FILTERS);

  // Apps Script & Auth State
  const [scriptUrl, setScriptUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.SCRIPT_URL) || '';
    } catch {
      return '';
    }
  });

  const [savedAuth] = useState(() => loadSavedAuth());
  const [authToken, setAuthToken] = useState<string>(savedAuth.token);
  const [authUser, setAuthUser] = useState<AuthUser | null>(savedAuth.user);
  const [authPersistent, setAuthPersistent] = useState<boolean>(savedAuth.persistent);
  const [demoProfile, setDemoProfile] = useState<AuthUser>(() => loadDemoProfile());

  const [data, setData] = useState<AppData>(() => loadInitialData(scriptUrl, savedAuth.token));
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const [demoSessionActive, setDemoSessionActive] = useState<boolean>(false);

  // Workspace Modals State (la página de inicio es usuario y clave si no hay sesión activa)
  const [loginModalOpen, setLoginModalOpen] = useState<boolean>(() => !savedAuth.token);
  const [configModalOpen, setConfigModalOpen] = useState<boolean>(false);
  const [variablesModalOpen, setVariablesModalOpen] = useState<boolean>(false);
  const [editProfileOpen, setEditProfileOpen] = useState<boolean>(false);
  const [changePassOpen, setChangePassOpen] = useState<boolean>(false);

  const [emailModalCtx, setEmailModalCtx] = useState<{
    open: boolean;
    cliente?: string;
    proyectoId?: string;
    clienteId?: string;
    contactoId?: string;
  }>({ open: false });

  const [waModalCtx, setWaModalCtx] = useState<{
    open: boolean;
    cliente?: string;
    proyectoId?: string;
    clienteId?: string;
    contactoId?: string;
  }>({ open: false });

  // Cross-view deep-link triggers
  const [externalEditingProyId, setExternalEditingProyId] = useState<string | null>(null);
  const [externalEditCom, setExternalEditCom] = useState<Comunicacion | null>(null);
  const [externalViewerDoc, setExternalViewerDoc] = useState<Entregable | null>(null);
  const [externalEditHito, setExternalEditHito] = useState<Hito | null>(null);
  const [calCreateTrigger, setCalCreateTrigger] = useState<number>(0);
  const [roadmapPreset, setRoadmapPreset] = useState<RoadmapPreset | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastCounterRef = useRef(1);

  const isLiveConnected = Boolean(scriptUrl && authToken);

  const pushToast = useCallback(
    (message: string, type: ToastItem['type'] = 'info', onUndo?: () => void) => {
      const id = toastCounterRef.current++;
      setToasts((prev) => [...prev.slice(-3), { id, message, type, onUndo }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, onUndo ? 6500 : 4200);
    },
    []
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Apply theme class to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Cache data locally whenever it changes
  const persistCache = useCallback((nextData: AppData) => {
    try {
      localStorage.setItem(STORAGE_KEYS.CACHED_DATA, JSON.stringify(nextData));
    } catch {
      // ignore quota errors
    }
  }, []);

  const persistAuth = useCallback((token: string, user: AuthUser | null, persistent: boolean) => {
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
      sessionStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      sessionStorage.removeItem(STORAGE_KEYS.AUTH_USER);
      if (token && user) {
        const targetStore = persistent ? localStorage : sessionStorage;
        targetStore.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
        targetStore.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(user));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEYS.COLLAPSED, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Cascading Filter Change
  const handleFilterChange = (key: keyof GlobalFilters, value: string) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'cliente' && next.proyecto) {
        const match = data.proyectos.find((p) => getProjectFilterKey(p) === next.proyecto);
        if (match && value && match.cliente.toLowerCase() !== value.toLowerCase()) {
          next.proyecto = '';
        }
      }
      if (key === 'proyecto' && value) {
        const match = data.proyectos.find((p) => getProjectFilterKey(p) === value);
        if (match && next.cliente && match.cliente.toLowerCase() !== next.cliente.toLowerCase()) {
          next.cliente = match.cliente;
        }
      }
      return next;
    });
  };

  const handleResetFilters = () => setFilters(DEFAULT_FILTERS);

  // Sync live data from Google Apps Script
  const syncAllData = useCallback(
    async (urlOverride?: string, tokenOverride?: string, silent = false) => {
      const targetUrl = urlOverride !== undefined ? urlOverride : scriptUrl;
      const targetToken = tokenOverride !== undefined ? tokenOverride : authToken;

      if (!targetUrl) {
        if (!silent) {
          pushToast('Modo Demo activo. Configura la URL de Apps Script para sincronizar Sheets.', 'info');
        }
        return;
      }
      if (!targetToken) {
        if (!silent) setLoginModalOpen(true);
        return;
      }

      setIsSyncing(true);
      try {
        const json = await callAppsScript(targetUrl, 'getData', targetToken);
        if (json.status === 'error') {
          if (
            String(json.code || '').includes('AUTH') ||
            String(json.message || '').toLowerCase().includes('autorizado') ||
            String(json.message || '').toLowerCase().includes('token')
          ) {
            setAuthToken('');
            setAuthUser(null);
            persistAuth('', null, true);
            setLoginModalOpen(true);
            pushToast('Tu sesión expiró. Inicia sesión nuevamente.', 'warning');
            return;
          }
          throw new Error(String(json.message || 'Error al sincronizar datos.'));
        }

        const rawPayload = (json.data as Record<string, unknown>) || json;
        const normalized = normalizeLivePayload(rawPayload);
        setData(normalized);
        persistCache(normalized);

        if (json.user && typeof json.user === 'object') {
          const updatedUser = json.user as AuthUser;
          setAuthUser(updatedUser);
          persistAuth(targetToken, updatedUser, authPersistent);
        }

        if (!silent) {
          pushToast('Datos sincronizados en vivo desde Google Sheets.', 'success');
        }
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Error conectando con Apps Script.', 'error');
      } finally {
        setIsSyncing(false);
      }
    },
    [scriptUrl, authToken, authPersistent, persistAuth, persistCache, pushToast]
  );

  // Auto-sync on boot if live URL + token exist
  const didBootSyncRef = useRef(false);
  useEffect(() => {
    if (didBootSyncRef.current) return;
    didBootSyncRef.current = true;
    if (scriptUrl && authToken) {
      syncAllData(scriptUrl, authToken, true);
    }
  }, [scriptUrl, authToken, syncAllData]);

  // Generic mutation wrapper (Live Apps Script with local fallback + instant optimistic consistency)
  const runMutation = useCallback(
    async (
      action: string,
      payload: unknown,
      localUpdater: (prev: AppData) => AppData,
      successMsg: string,
      onUndo?: () => void
    ): Promise<AppData | null> => {
      if (scriptUrl && authToken) {
        setIsSyncing(true);
        try {
          const json = await callAppsScript(scriptUrl, action, authToken, payload);
          if (json.status === 'error') {
            const msg = String(json.message || '');
            if (msg.toLowerCase().includes('autorizado') || String(json.code || '').includes('AUTH')) {
              setAuthToken('');
              setAuthUser(null);
              persistAuth('', null, true);
              setLoginModalOpen(true);
              pushToast('Sesión expirada. Inicia sesión para guardar cambios en vivo.', 'warning');
              return null;
            }
            if (msg.toLowerCase().includes('no soportada')) {
              setData((prev) => {
                const next = localUpdater(prev);
                persistCache(next);
                return next;
              });
              pushToast(
                'Actualizado localmente. Actualiza tu Apps Script v2 desde Configuración para persistir esta acción.',
                'warning'
              );
              return null;
            }
            throw new Error(msg || 'No se pudo completar la operación.');
          }

          let syncedResult: AppData | null = null;
          const rawPayload = (json.data as Record<string, unknown>) || json;
          if (Array.isArray(rawPayload.proyectos)) {
            const normalized = normalizeLivePayload(rawPayload);
            setData((prev) => {
              const localNext = localUpdater(prev);
              const next: AppData = {
                ...normalized,
                contactos: Array.isArray(rawPayload.contactos) ? normalized.contactos : localNext.contactos,
                tesoreria: Array.isArray(rawPayload.tesoreria) ? normalized.tesoreria : localNext.tesoreria,
                sheetOptions: rawPayload.sheetOptions ? normalized.sheetOptions : localNext.sheetOptions,
                catalogColumns: Array.isArray(rawPayload.catalogColumns)
                  ? normalized.catalogColumns
                  : localNext.catalogColumns,
              };
              persistCache(next);
              return next;
            });
            syncedResult = normalized;

            if (
              action === 'createComunicacion' &&
              payload &&
              typeof payload === 'object' &&
              (payload as Partial<Comunicacion>).estadoRevision === 'por_revisar'
            ) {
              const targetExt = String((payload as Partial<Comunicacion>).externalId || '').trim();
              const matchedSaved = targetExt
                ? normalized.comunicaciones.find((c) => c.externalId === targetExt)
                : normalized.comunicaciones[normalized.comunicaciones.length - 1];
              if (!matchedSaved || matchedSaved.estadoRevision !== 'por_revisar') {
                pushToast(
                  'Guardado en Sheets, pero falta actualizar Apps Script a v2.4 desde Configuración para persistir la bandeja "A revisar".',
                  'warning'
                );
                return syncedResult;
              }
            }
          } else {
            setData((prev) => {
              const next = localUpdater(prev);
              persistCache(next);
              return next;
            });
          }
          pushToast(String(json.message || successMsg), 'success', onUndo);
          return syncedResult;
        } catch (err) {
          pushToast(err instanceof Error ? err.message : 'Error en servidor Apps Script.', 'error');
          throw err;
        } finally {
          setIsSyncing(false);
        }
      } else {
        setData((prev) => {
          const next = localUpdater(prev);
          persistCache(next);
          return next;
        });
        pushToast(successMsg, 'success', onUndo);
        return null;
      }
    },
    [scriptUrl, authToken, persistAuth, persistCache, pushToast]
  );

  /* ============================================================================
     AUTH & CONFIG HANDLERS
  ============================================================================ */
  const handleSaveScriptUrl = async (newUrl: string, shouldSync: boolean) => {
    setScriptUrl(newUrl);
    try {
      if (newUrl) localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, newUrl);
      else localStorage.removeItem(STORAGE_KEYS.SCRIPT_URL);
    } catch {
      // ignore
    }
    if (!newUrl) {
      setAuthToken('');
      setAuthUser(null);
      persistAuth('', null, true);
      pushToast('URL eliminada. Trabajando en Modo Demo local.', 'info');
      return;
    }
    if (shouldSync) {
      if (authToken) {
        await syncAllData(newUrl, authToken, false);
      } else {
        setLoginModalOpen(true);
        pushToast('URL guardada. Inicia sesión para sincronizar tus datos.', 'info');
      }
    }
  };

  const handleSubmitLogin = async (email: string, password: string, remember: boolean) => {
    if (!scriptUrl) {
      throw new Error('Primero configura la URL /exec de Google Apps Script.');
    }
    const json = await callAppsScript(scriptUrl, 'login', '', { email, password });
    if (json.status === 'error') {
      throw new Error(String(json.message || 'Credenciales incorrectas.'));
    }
    const token = String(json.token || '');
    const user = json.user as AuthUser;
    if (!token || !user) {
      throw new Error('Respuesta de autenticación incompleta.');
    }
    setAuthToken(token);
    setAuthUser(user);
    setAuthPersistent(remember);
    persistAuth(token, user, remember);
    setDemoSessionActive(false);
    setLoginModalOpen(false);
    pushToast(`Bienvenido, ${user.nombre}`, 'success');
    await syncAllData(scriptUrl, token, true);
  };

  const handleLogout = () => {
    setAuthToken('');
    setAuthUser(null);
    persistAuth('', null, true);
    setDemoSessionActive(false);
    setLoginModalOpen(true);
    pushToast('Sesión cerrada.', 'info');
  };

  const handleSaveProfile = async (nombre: string, fotoUrl: string) => {
    if (isLiveConnected && authUser) {
      const json = await callAppsScript(scriptUrl, 'updateProfile', authToken, { nombre, fotoUrl });
      if (json.status === 'error') {
        throw new Error(String(json.message || 'No se pudo actualizar perfil.'));
      }
      const nextUser: AuthUser = { ...authUser, nombre, fotoUrl };
      setAuthUser(nextUser);
      persistAuth(authToken, nextUser, authPersistent);
      pushToast('Perfil actualizado en Google Sheets.', 'success');
    } else {
      const nextDemo: AuthUser = { ...demoProfile, nombre, fotoUrl };
      setDemoProfile(nextDemo);
      try {
        localStorage.setItem(STORAGE_KEYS.DEMO_PROFILE, JSON.stringify(nextDemo));
      } catch {
        // ignore
      }
      pushToast('Perfil local actualizado.', 'success');
    }
  };

  const handleChangePassword = async (currentPassword: string, newPassword: string) => {
    if (!isLiveConnected) {
      throw new Error('Inicia sesión en vivo para cambiar la contraseña.');
    }
    const json = await callAppsScript(scriptUrl, 'changePassword', authToken, {
      currentPassword,
      newPassword,
    });
    if (json.status === 'error') {
      throw new Error(String(json.message || 'No se pudo cambiar la contraseña.'));
    }
    pushToast('Contraseña actualizada correctamente.', 'success');
  };

  const handleSaveCatalogVariables = async (payload: {
    columns: CatalogColumn[];
    sheetOptions: SheetOptions;
  }) => {
    await runMutation(
      'saveCatalogVariables',
      { columns: payload.columns },
      (prev) => ({
        ...prev,
        sheetOptions: payload.sheetOptions,
        catalogColumns: payload.columns,
      }),
      'Variables de Parámetros & Catálogo guardadas.'
    );
  };

  /* ============================================================================
     CRUD HANDLERS (PROYECTOS, CLIENTES, COMUNICACIONES, ENTREGABLES, HITOS, TESORERÍA)
  ============================================================================ */
  const handleCreateProyecto = async (payload: Omit<Proyecto, 'id'>): Promise<Proyecto> => {
    const nextId = generateNextId(data.proyectos, 'PRJ');
    const newProy: Proyecto = {
      id: nextId,
      ...payload,
      temperatura: payload.temperatura || deriveProjectTemperature(payload.estado, payload.prioridad),
    };
    await runMutation(
      'createProyecto',
      newProy,
      (prev) => ({ ...prev, proyectos: [newProy, ...prev.proyectos] }),
      `Proyecto ${nextId} creado.`
    );
    return newProy;
  };

  const handleUpdateProyecto = async (id: string, updates: Partial<Proyecto>) => {
    const current = data.proyectos.find((p) => p.id === id);
    const nextEstado = updates.estado !== undefined ? updates.estado : current?.estado || '';
    const nextPrioridad = updates.prioridad !== undefined ? updates.prioridad : current?.prioridad || '';
    const derivedTemp =
      updates.temperatura !== undefined
        ? updates.temperatura
        : updates.estado !== undefined || updates.prioridad !== undefined
        ? deriveProjectTemperature(nextEstado, nextPrioridad)
        : current?.temperatura;
    const payloadUpdates: Partial<Proyecto> =
      derivedTemp !== undefined ? { ...updates, temperatura: derivedTemp } : updates;

    await runMutation(
      'updateProyecto',
      { id, ...payloadUpdates },
      (prev) => ({
        ...prev,
        proyectos: prev.proyectos.map((p) => (p.id === id ? { ...p, ...payloadUpdates } : p)),
      }),
      `Proyecto ${id} actualizado.`
    );
  };

  const handleDeleteProyecto = async (id: string) => {
    const deletedItem = data.proyectos.find((p) => p.id === id);
    await runMutation(
      'deleteProyecto',
      { id },
      (prev) => ({
        ...prev,
        proyectos: prev.proyectos.filter((p) => p.id !== id),
      }),
      `Proyecto ${deletedItem?.id || id} eliminado.`,
      deletedItem
        ? () => {
            void runMutation(
              'createProyecto',
              deletedItem,
              (prev) => ({ ...prev, proyectos: [deletedItem, ...prev.proyectos] }),
              `Proyecto ${deletedItem.id} restaurado.`
            );
          }
        : undefined
    );
  };

  const handleCreateCliente = async (payload: Omit<Cliente, 'id'>) => {
    const nextId = generateNextId(data.clientes, 'CLI');
    const newCli: Cliente = { id: nextId, ...payload };
    await runMutation(
      'createCliente',
      { ...newCli, direccionCasaMatriz: newCli.direccion },
      (prev) => ({ ...prev, clientes: [newCli, ...prev.clientes] }),
      `Cliente ${newCli.empresa} agregado.`
    );
  };

  const handleUpdateCliente = async (id: string, updates: Partial<Cliente>) => {
    const prevCliente = data.clientes.find((c) => c.id === id);
    await runMutation(
      'updateCliente',
      { id, ...updates },
      (prev) => ({
        ...prev,
        clientes: prev.clientes.map((c) => (c.id === id ? { ...c, ...updates } : c)),
        contactos: updates.empresa
          ? prev.contactos.map((ct) =>
              ct.clienteId === id ||
              (prevCliente && ct.empresa.toLowerCase() === prevCliente.empresa.toLowerCase())
                ? { ...ct, clienteId: id, empresa: updates.empresa as string }
                : ct
            )
          : prev.contactos,
      }),
      `Cliente ${id} actualizado.`
    );
  };

  const handleDeleteCliente = async (id: string) => {
    const deletedItem = data.clientes.find((c) => c.id === id);
    await runMutation(
      'deleteCliente',
      { id },
      (prev) => ({
        ...prev,
        clientes: prev.clientes.filter((c) => c.id !== id),
      }),
      `Cliente ${deletedItem?.empresa || id} eliminado.`,
      deletedItem
        ? () => {
            void runMutation(
              'createCliente',
              { ...deletedItem, direccionCasaMatriz: deletedItem.direccion },
              (prev) => ({ ...prev, clientes: [deletedItem, ...prev.clientes] }),
              `Cliente ${deletedItem.empresa} restaurado.`
            );
          }
        : undefined
    );
  };

  const handleCreateContacto = async (payload: Omit<Contacto, 'id'>) => {
    const nextId = generateNextId(data.contactos, 'CON');
    const newContacto: Contacto = { id: nextId, ...payload };
    await runMutation(
      'createContacto',
      newContacto,
      (prev) => {
        const nextContactos = payload.esPrincipal
          ? prev.contactos.map((ct) =>
              (ct.clienteId && payload.clienteId && ct.clienteId === payload.clienteId) ||
              ct.empresa.toLowerCase() === payload.empresa.toLowerCase()
                ? { ...ct, esPrincipal: false }
                : ct
            )
          : prev.contactos;
        const nextClientes = payload.esPrincipal
          ? prev.clientes.map((c) =>
              (payload.clienteId && c.id === payload.clienteId) ||
              c.empresa.toLowerCase() === payload.empresa.toLowerCase()
                ? {
                    ...c,
                    contacto: payload.nombre,
                    cargo: payload.cargo,
                    email: payload.email,
                    telefono: payload.telefono,
                    syncContactos: payload.syncContactos ?? c.syncContactos,
                  }
                : c
            )
          : prev.clientes;
        return { ...prev, contactos: [newContacto, ...nextContactos], clientes: nextClientes };
      },
      `Contacto ${newContacto.nombre} agregado.`
    );
  };

  const handleUpdateContacto = async (id: string, updates: Partial<Contacto>) => {
    const current = data.contactos.find((ct) => ct.id === id);
    const merged = { ...current, ...updates, id };
    await runMutation(
      'updateContacto',
      merged,
      (prev) => {
        const nextContactos = prev.contactos.map((ct) => {
          if (ct.id === id) return { ...ct, ...updates };
          if (
            updates.esPrincipal &&
            ((merged.clienteId && ct.clienteId === merged.clienteId) ||
              (merged.empresa && ct.empresa.toLowerCase() === merged.empresa.toLowerCase()))
          ) {
            return { ...ct, esPrincipal: false };
          }
          return ct;
        });
        const nextClientes = merged.esPrincipal
          ? prev.clientes.map((c) =>
              (merged.clienteId && c.id === merged.clienteId) ||
              (merged.empresa && c.empresa.toLowerCase() === merged.empresa.toLowerCase())
                ? {
                    ...c,
                    contacto: merged.nombre ?? c.contacto,
                    cargo: merged.cargo ?? c.cargo,
                    email: merged.email ?? c.email,
                    telefono: merged.telefono ?? c.telefono,
                    syncContactos: merged.syncContactos ?? c.syncContactos,
                  }
                : c
            )
          : prev.clientes;
        return { ...prev, contactos: nextContactos, clientes: nextClientes };
      },
      `Contacto ${merged.nombre || id} actualizado.`
    );
  };

  const handleDeleteContacto = async (id: string) => {
    const deletedItem = data.contactos.find((ct) => ct.id === id);
    await runMutation(
      'deleteContacto',
      { id },
      (prev) => ({
        ...prev,
        contactos: prev.contactos.filter((ct) => ct.id !== id),
      }),
      `Contacto ${deletedItem?.nombre || id} eliminado.`,
      deletedItem
        ? () => {
            void runMutation(
              'createContacto',
              deletedItem,
              (prev) => ({ ...prev, contactos: [deletedItem, ...prev.contactos] }),
              `Contacto ${deletedItem.nombre} restaurado.`
            );
          }
        : undefined
    );
  };

  const handleCreateComunicacion = async (payload: Omit<Comunicacion, 'id'>) => {
    const nextId = generateNextId(data.comunicaciones, 'COM');
    const newCom: Comunicacion = {
      id: nextId,
      estadoRevision: 'aprobado',
      origenIngesta: 'manual',
      ...payload,
    };
    await runMutation(
      'createComunicacion',
      newCom,
      (prev) => ({ ...prev, comunicaciones: [newCom, ...prev.comunicaciones] }),
      payload.estadoRevision === 'por_revisar'
        ? 'Comunicación ingresada a bandeja "A revisar".'
        : 'Registro guardado en Bitácora.'
    );
  };

  const handleUpdateComunicacion = async (id: string, updates: Partial<Comunicacion>) => {
    const current = data.comunicaciones.find((c) => c.id === id);
    const merged = { ...current, ...updates, id };
    await runMutation(
      'updateComunicacion',
      merged,
      (prev) => ({
        ...prev,
        comunicaciones: prev.comunicaciones.map((c) => (c.id === id ? { ...c, ...updates } : c)),
      }),
      `Registro ${id} actualizado.`
    );
  };

  const handleApproveComunicacion = async (
    id: string,
    updates: Partial<Comunicacion>,
    newProspecto?: { empresa: string; contacto?: string; email?: string }
  ) => {
    const respOpts = buildResponsableOptions(data, updates.responsable);
    const candidateResp = matchOptionByNormalized(
      respOpts,
      updates.responsable || authUser?.nombre || demoProfile.nombre
    );
    const validResponsable = respOpts.includes(candidateResp)
      ? candidateResp
      : respOpts[0] || candidateResp;
    const candidateSponsor = matchOptionByNormalized(
      respOpts,
      authUser?.nombre || validResponsable
    );
    const validSponsor = respOpts.includes(candidateSponsor)
      ? candidateSponsor
      : validResponsable || respOpts[0] || candidateSponsor;

    if (newProspecto && newProspecto.empresa.trim()) {
      const exists = data.clientes.some(
        (c) => c.empresa.trim().toLowerCase() === newProspecto.empresa.trim().toLowerCase()
      );
      if (!exists) {
        const tipoRelacion = resolveCatalogOptionByKeywords(
          data.sheetOptions?.tiposRelacion,
          DEFAULT_CATALOG_FALLBACKS.tiposRelacion,
          ['prospect', 'lead']
        );
        const estadoCuenta = resolveCatalogOptionByKeywords(
          data.sheetOptions?.estadosCuenta,
          DEFAULT_CATALOG_FALLBACKS.estadosCuenta,
          ['prospec', 'activ']
        );
        await handleCreateCliente({
          empresa: newProspecto.empresa.trim(),
          industria: 'Por definir',
          tipoRelacion,
          contacto: newProspecto.contacto || '',
          cargo: '',
          email: newProspecto.email || '',
          telefono: '',
          direccion: '',
          etiquetaGmail: '',
          syncContactos: 'Pendiente',
          sponsor: validSponsor,
          responsable: validResponsable,
          estadoCuenta,
          notas: 'Prospecto creado desde bandeja "A revisar" de Comunicaciones.',
        });
      }
    }

    const current = data.comunicaciones.find((c) => c.id === id);
    const canalOpts = mergeSelectOptions(
      data.sheetOptions?.canales,
      DEFAULT_CATALOG_FALLBACKS.canales
    );
    const resolvedCanal = resolveCatalogCanal(
      canalOpts,
      updates.canal || current?.canal || 'mail'
    );
    const today = new Date().toISOString().slice(0, 10);
    const merged: Partial<Comunicacion> & { id: string } = {
      ...current,
      ...updates,
      id,
      fecha: updates.fecha || current?.fecha || today,
      canal: resolvedCanal,
      sentido: updates.sentido || current?.sentido || 'recibido',
      responsable: validResponsable,
      fechaLimite: updates.fechaLimite || current?.fechaLimite || updates.fecha || current?.fecha || today,
      estadoRevision: 'aprobado',
    };
    await runMutation(
      'updateComunicacion',
      merged,
      (prev) => ({
        ...prev,
        comunicaciones: prev.comunicaciones.map((c) =>
          c.id === id
            ? {
                ...c,
                ...updates,
                canal: resolvedCanal,
                responsable: validResponsable,
                estadoRevision: 'aprobado',
              }
            : c
        ),
      }),
      `Comunicación ${id} agregada a Bitácora CRM.`
    );
  };

  const handleDiscardComunicacion = async (id: string) => {
    const current = data.comunicaciones.find((c) => c.id === id);
    const merged = { ...current, id, estadoRevision: 'descartado' as const };
    await runMutation(
      'updateComunicacion',
      merged,
      (prev) => ({
        ...prev,
        comunicaciones: prev.comunicaciones.map((c) =>
          c.id === id ? { ...c, estadoRevision: 'descartado' } : c
        ),
      }),
      `Comunicación ${id} descartada (no volverá a reingresar).`,
      current
        ? () => {
            void runMutation(
              'updateComunicacion',
              { ...current, id, estadoRevision: 'por_revisar' },
              (prev) => ({
                ...prev,
                comunicaciones: prev.comunicaciones.map((c) =>
                  c.id === id ? { ...c, estadoRevision: 'por_revisar' } : c
                ),
              }),
              `Comunicación ${id} devuelta a "A revisar".`
            );
          }
        : undefined
    );
  };

  const handleRestoreComunicacion = async (id: string) => {
    const current = data.comunicaciones.find((c) => c.id === id);
    const merged = { ...current, id, estadoRevision: 'por_revisar' as const };
    await runMutation(
      'updateComunicacion',
      merged,
      (prev) => ({
        ...prev,
        comunicaciones: prev.comunicaciones.map((c) =>
          c.id === id ? { ...c, estadoRevision: 'por_revisar' } : c
        ),
      }),
      `Comunicación ${id} restaurada a "A revisar".`
    );
  };

  const handleSyncGmailInbox = async () => {
    if (!scriptUrl || !authToken) {
      pushToast(
        'Modo Demo: en vivo, Apps Script lee Gmail por etiqueta/dominio y envía los correos nuevos a "A revisar".',
        'info'
      );
      return;
    }
    setIsSyncing(true);
    try {
      const res = await syncGmailInbox(scriptUrl, authToken, { daysBack: 14, maxThreads: 25 });
      setData(res.data);
      persistCache(res.data);
      pushToast(res.message, res.addedCount > 0 ? 'success' : 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo sincronizar Gmail.';
      if (msg.toLowerCase().includes('no soportada')) {
        pushToast(
          'Actualiza tu código de Apps Script (v2.4) desde Configuración para activar Sync Gmail y Webhook Web.',
          'warning'
        );
      } else {
        pushToast(msg, 'error');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteComunicacion = async (id: string) => {
    const deletedItem = data.comunicaciones.find((c) => c.id === id);
    await runMutation(
      'deleteComunicacion',
      { id },
      (prev) => ({
        ...prev,
        comunicaciones: prev.comunicaciones.filter((c) => c.id !== id),
      }),
      `Registro ${id} eliminado.`,
      deletedItem
        ? () => {
            void runMutation(
              'createComunicacion',
              deletedItem,
              (prev) => ({ ...prev, comunicaciones: [deletedItem, ...prev.comunicaciones] }),
              `Registro ${id} restaurado.`
            );
          }
        : undefined
    );
  };

  const handleCreateEntregable = async (payload: {
    cliente: string;
    proyecto: string;
    categoria: string;
    titulo: string;
    version: string;
    estadoDoc: string;
    driveUrl: string;
    notas: string;
    fileBase64?: string;
    fileName?: string;
    fileMimeType?: string;
    localPreviewUrl?: string;
  }) => {
    const nextId = generateNextId(data.entregables, 'DOC');
    const safeUrl = sanitizeHttpsUrl(payload.driveUrl);
    const newDoc: Entregable = {
      id: nextId,
      cliente: payload.cliente,
      proyecto: payload.proyecto,
      categoria: payload.categoria,
      titulo: payload.titulo,
      version: payload.version || 'v1.0',
      estado: payload.estadoDoc || 'Borrador',
      fecha: TODAY_ISO,
      driveUrl: safeUrl,
      previewUrl: toDrivePreviewUrl(safeUrl),
      localPreviewUrl: payload.localPreviewUrl,
      responsable: authUser?.nombre || demoProfile.nombre,
      notas: payload.notas,
    };
    const serverFields: Record<string, unknown> = {
      cliente: payload.cliente,
      proyecto: payload.proyecto,
      categoria: payload.categoria,
      titulo: payload.titulo,
      version: payload.version,
      estadoDoc: payload.estadoDoc,
      driveUrl: safeUrl,
      notas: payload.notas,
      fileBase64: payload.fileBase64,
      fileName: payload.fileName,
      fileMimeType: payload.fileMimeType,
      id: nextId,
      fecha: TODAY_ISO,
      responsable: newDoc.responsable,
    };
    const synced = await runMutation(
      'createEntregable',
      serverFields,
      (prev) => ({ ...prev, entregables: [newDoc, ...prev.entregables] }),
      `Documento "${payload.titulo}" registrado.`
    );
    const savedDoc =
      synced?.entregables.find(
        (d) =>
          d.id === nextId ||
          (d.titulo.trim().toLowerCase() === payload.titulo.trim().toLowerCase() &&
            d.cliente.trim().toLowerCase() === payload.cliente.trim().toLowerCase())
      ) || newDoc;
    return savedDoc;
  };

  const handleUpdateEntregable = async (id: string, updates: Partial<Entregable>) => {
    const current = data.entregables.find((d) => d.id === id);
    const merged = { ...current, ...updates, id };
    const serverMerged = { ...merged };
    delete serverMerged.localPreviewUrl;
    delete serverMerged.previewUrl;
    await runMutation(
      'updateEntregable',
      {
        ...serverMerged,
        estadoDoc: merged.estado,
      },
      (prev) => ({
        ...prev,
        entregables: prev.entregables.map((d) => (d.id === id ? { ...d, ...updates } : d)),
      }),
      `Entregable ${id} actualizado.`
    );
  };

  const handleDeleteEntregable = async (id: string) => {
    const deletedItem = data.entregables.find((d) => d.id === id);
    await runMutation(
      'deleteEntregable',
      { id },
      (prev) => ({
        ...prev,
        entregables: prev.entregables.filter((d) => d.id !== id),
      }),
      `Entregable ${deletedItem?.titulo || id} eliminado.`,
      deletedItem
        ? () => {
            void runMutation(
              'createEntregable',
              {
                cliente: deletedItem.cliente,
                proyecto: deletedItem.proyecto,
                categoria: deletedItem.categoria,
                titulo: deletedItem.titulo,
                version: deletedItem.version,
                estadoDoc: deletedItem.estado,
                driveUrl: deletedItem.driveUrl,
                notas: deletedItem.notas,
              },
              (prev) => ({ ...prev, entregables: [deletedItem, ...prev.entregables] }),
              `Entregable ${deletedItem.id} restaurado.`
            );
          }
        : undefined
    );
  };

  const handleSyncDriveEntregables = useCallback(
    async (clienteFilter?: string) => {
      if (!scriptUrl || !authToken) {
        pushToast(
          'Modo Demo: carpetas Clientes, Legal y Biblioteca de Conocimiento activas. Conecta Apps Script v2.3 para rescatar archivos reales de Google Drive.',
          'info'
        );
        return;
      }
      setIsSyncing(true);
      try {
        const res = await syncDriveEntregables(scriptUrl, authToken, { cliente: clienteFilter });
        setData(res.data);
        persistCache(res.data);
        pushToast(res.message, res.syncSummary.addedCount > 0 ? 'success' : 'info');
        if (res.syncSummary.warnings.length > 0) {
          pushToast(res.syncSummary.warnings[0], 'warning');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error al sincronizar Google Drive.';
        if (msg.toLowerCase().includes('no soportada')) {
          pushToast(
            'Actualiza tu código de Apps Script (v2.3) desde Configuración para habilitar el rescate automático desde Drive/Clientes.',
            'warning'
          );
        } else if (msg.toLowerCase().includes('autorizado') || msg.toLowerCase().includes('token')) {
          setAuthToken('');
          setAuthUser(null);
          persistAuth('', null, true);
          setLoginModalOpen(true);
          pushToast('Tu sesión expiró. Inicia sesión nuevamente.', 'warning');
        } else {
          pushToast(msg, 'error');
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [scriptUrl, authToken, persistAuth, persistCache, pushToast]
  );

  const handleCreateHito = async (payload: Omit<Hito, 'id'>) => {
    const nextId = generateNextId(data.calendario, 'HIT');
    const newHito: Hito = {
      id: nextId,
      ...payload,
      lane: payload.lane || inferLane(payload),
      channel: payload.channel || inferChannel(payload),
    };
    await runMutation(
      'createHito',
      {
        ...newHito,
        estadoHito: newHito.estado,
        ubicacionSala: newHito.ubicacion,
      },
      (prev) => ({ ...prev, calendario: [...prev.calendario, newHito] }),
      `Hito "${newHito.titulo}" agregado al roadmap.`
    );
  };

  const handleUpdateHito = async (id: string, updates: Partial<Hito>) => {
    const current = data.calendario.find((h) => h.id === id);
    const merged = { ...current, ...updates, id };
    await runMutation(
      'updateHito',
      {
        ...merged,
        estadoHito: merged.estado,
        ubicacionSala: merged.ubicacion,
      },
      (prev) => ({
        ...prev,
        calendario: prev.calendario.map((h) => (h.id === id ? { ...h, ...updates } : h)),
      }),
      `Hito ${id} actualizado.`
    );
  };

  const handleDeleteHito = async (id: string) => {
    const deletedHito = data.calendario.find((h) => h.id === id);
    await runMutation(
      'deleteHito',
      { id },
      (prev) => ({
        ...prev,
        calendario: prev.calendario.filter((h) => h.id !== id),
      }),
      `Hito ${id} eliminado.`,
      deletedHito
        ? () => {
            void runMutation(
              'createHito',
              {
                ...deletedHito,
                estadoHito: deletedHito.estado,
                ubicacionSala: deletedHito.ubicacion,
              },
              (prev) => ({ ...prev, calendario: [...prev.calendario, deletedHito] }),
              `Hito ${id} restaurado.`
            );
          }
        : undefined
    );
  };

  const handleCreateMovimiento = async (payload: Omit<MovimientoTesoreria, 'id'>) => {
    const nextId = generateNextId(data.tesoreria, 'TES');
    const newMov: MovimientoTesoreria = { id: nextId, ...payload };
    const serverMov: MovimientoTesoreria = {
      ...newMov,
      attachment: newMov.attachment
        ? { ...newMov.attachment, url: sanitizeHttpsUrl(newMov.attachment.url) }
        : null,
    };
    await runMutation(
      'createTesoreria',
      serverMov,
      (prev) => ({ ...prev, tesoreria: [newMov, ...prev.tesoreria] }),
      `Movimiento ${nextId} creado en Tesorería.`
    );
  };

  const handleUpdateMovimiento = async (id: string, updates: Partial<MovimientoTesoreria>) => {
    const current = data.tesoreria.find((t) => t.id === id);
    const merged = { ...current, ...updates, id };
    const serverMerged = {
      ...merged,
      attachment:
        merged.attachment !== undefined
          ? merged.attachment
            ? { ...merged.attachment, url: sanitizeHttpsUrl(merged.attachment.url) }
            : null
          : undefined,
    };
    await runMutation(
      'updateTesoreria',
      serverMerged,
      (prev) => ({
        ...prev,
        tesoreria: prev.tesoreria.map((t) => (t.id === id ? { ...t, ...updates } : t)),
      }),
      `Movimiento ${id} actualizado.`
    );
  };

  const handleDeleteMovimiento = async (id: string) => {
    const deletedMov = data.tesoreria.find((t) => t.id === id);
    await runMutation(
      'deleteTesoreria',
      { id },
      (prev) => ({
        ...prev,
        tesoreria: prev.tesoreria.filter((t) => t.id !== id),
      }),
      `Movimiento ${id} eliminado.`,
      deletedMov
        ? () => {
            void runMutation(
              'createTesoreria',
              deletedMov,
              (prev) => ({ ...prev, tesoreria: [deletedMov, ...prev.tesoreria] }),
              `Movimiento ${id} restaurado.`
            );
          }
        : undefined
    );
  };

  /* ============================================================================
     MESSAGING & NAVIGATION SHORTCUTS
  ============================================================================ */
  const handleOpenEmail = (
    cliente?: string,
    proyectoId?: string,
    clienteId?: string,
    contactoId?: string
  ) => {
    setEmailModalCtx({ open: true, cliente, proyectoId, clienteId, contactoId });
  };

  const handleOpenWhatsApp = (
    cliente?: string,
    proyectoId?: string,
    clienteId?: string,
    contactoId?: string
  ) => {
    setWaModalCtx({ open: true, cliente, proyectoId, clienteId, contactoId });
  };

  const handleSendEmail = async (payload: {
    cliente: string;
    proyecto: string;
    to: string;
    cc: string;
    subject: string;
    body: string;
    proximaAccion: string;
    sendToRoadmap?: boolean;
  }) => {
    const { sendToRoadmap, ...emailPayload } = payload;
    const newId = generateNextId(data.comunicaciones, 'COM');
    const localCom: Comunicacion = {
      id: newId,
      fecha: TODAY_ISO,
      cliente: payload.cliente,
      proyecto: payload.proyecto,
      canal: 'Mail',
      sentido: 'generado',
      participantes: payload.to,
      resumen: `[Enviado] ${payload.subject} — ${payload.body.slice(0, 120)}`,
      acuerdos: 'Correo enviado desde CRM Outside Co.',
      proximaAccion: payload.proximaAccion,
      responsable: authUser?.nombre || demoProfile.nombre,
      fechaLimite: TODAY_ISO,
    };

    if (isLiveConnected) {
      await runMutation(
        'sendEmailProyecto',
        emailPayload,
        (prev) => ({ ...prev, comunicaciones: [localCom, ...prev.comunicaciones] }),
        `Correo enviado a ${payload.to} y registrado en Bitácora.`
      );
    } else {
      setData((prev) => {
        const next = { ...prev, comunicaciones: [localCom, ...prev.comunicaciones] };
        persistCache(next);
        return next;
      });
      pushToast(`Correo simulado para ${payload.to} y guardado en Bitácora (Modo Demo).`, 'success');
    }

    if (sendToRoadmap) {
      const preset = buildHitoPresetFromComunicacion(localCom, data.sheetOptions);
      await handleCreateHito({
        fecha: preset.fecha,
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
        lane: preset.lane,
        channel: preset.channel,
      });
    }
  };

  const handleLogWhatsApp = async (payload: {
    cliente: string;
    proyecto: string;
    phone: string;
    message: string;
    proximaAccion: string;
    sendToRoadmap?: boolean;
  }) => {
    const comData: Omit<Comunicacion, 'id'> = {
      fecha: TODAY_ISO,
      cliente: payload.cliente,
      proyecto: payload.proyecto,
      canal: 'WhatsApp',
      sentido: 'generado',
      participantes: payload.phone,
      resumen: payload.message,
      acuerdos: 'Mensaje iniciado vía WhatsApp directo.',
      proximaAccion: payload.proximaAccion,
      responsable: authUser?.nombre || demoProfile.nombre,
      fechaLimite: TODAY_ISO,
    };
    await handleCreateComunicacion(comData);

    if (payload.sendToRoadmap) {
      const preset = buildHitoPresetFromComunicacion(comData, data.sheetOptions);
      await handleCreateHito({
        fecha: preset.fecha,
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
        lane: preset.lane,
        channel: preset.channel,
      });
    }
  };

  return (
    <>
      <LayoutShell
        currentView={currentView}
        onSelectView={setCurrentView}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={handleToggleSidebar}
        filters={filters}
        onFilterChange={handleFilterChange}
        onResetFilters={handleResetFilters}
        filtersExpanded={filtersExpanded}
        onToggleFiltersExpanded={() => setFiltersExpanded((prev) => !prev)}
        proyectos={data.proyectos}
        extraClientes={data.clientes.map((c) => c.empresa)}
        authUser={authUser}
        demoProfile={demoProfile}
        scriptUrl={scriptUrl}
        isLiveConnected={isLiveConnected}
        isSyncing={isSyncing}
        onSync={() => syncAllData()}
        onOpenConfig={() => setConfigModalOpen(true)}
        onOpenVariables={() => setVariablesModalOpen(true)}
        onOpenLogin={() => setLoginModalOpen(true)}
        onOpenEditProfile={() => setEditProfileOpen(true)}
        onOpenChangePassword={() => setChangePassOpen(true)}
        onLogout={handleLogout}
      >
        {currentView === 'dashboard' && (
          <DashboardView
            data={data}
            filters={filters}
            onEditProyecto={(proyectoId) => {
              setExternalEditingProyId(proyectoId);
              setCurrentView('proyectos');
            }}
            onEditHito={(hito) => {
              setExternalEditHito(hito);
              setCurrentView('calendario');
            }}
            onCreateHito={() => {
              setCalCreateTrigger((n) => n + 1);
              setCurrentView('calendario');
            }}
            onEditComunicacion={(com) => {
              setExternalEditCom(com);
              setCurrentView('comunicaciones');
            }}
            onOpenEmail={handleOpenEmail}
            onOpenWhatsApp={handleOpenWhatsApp}
          />
        )}

        {currentView === 'proyectos' && (
          <ProyectosView
            data={data}
            filters={filters}
            externalEditingId={externalEditingProyId}
            onClearExternalEditing={() => setExternalEditingProyId(null)}
            onCreateProyecto={handleCreateProyecto}
            onUpdateProyecto={handleUpdateProyecto}
            onDeleteProyecto={handleDeleteProyecto}
            onOpenEmail={handleOpenEmail}
            onOpenWhatsApp={handleOpenWhatsApp}
            onOpenVariables={() => setVariablesModalOpen(true)}
            onViewEntregable={(doc) => {
              setExternalViewerDoc(doc);
              setCurrentView('entregables');
            }}
            onCreateHito={handleCreateHito}
            onSendToRoadmap={setRoadmapPreset}
          />
        )}

        {currentView === 'clientes' && (
          <ClientesView
            data={data}
            filters={filters}
            onCreateCliente={handleCreateCliente}
            onUpdateCliente={handleUpdateCliente}
            onDeleteCliente={handleDeleteCliente}
            onCreateContacto={handleCreateContacto}
            onUpdateContacto={handleUpdateContacto}
            onDeleteContacto={handleDeleteContacto}
            onOpenEmail={handleOpenEmail}
            onOpenWhatsApp={handleOpenWhatsApp}
            onCreateHito={handleCreateHito}
            onSendToRoadmap={setRoadmapPreset}
          />
        )}

        {currentView === 'comunicaciones' && (
          <ComunicacionesView
            data={data}
            filters={filters}
            scriptUrl={scriptUrl}
            isLiveConnected={isLiveConnected}
            isSyncing={isSyncing}
            externalEditCom={externalEditCom}
            onClearExternalEdit={() => setExternalEditCom(null)}
            onCreateComunicacion={handleCreateComunicacion}
            onUpdateComunicacion={handleUpdateComunicacion}
            onApproveComunicacion={handleApproveComunicacion}
            onDiscardComunicacion={handleDiscardComunicacion}
            onRestoreComunicacion={handleRestoreComunicacion}
            onSyncGmailInbox={handleSyncGmailInbox}
            onDeleteComunicacion={handleDeleteComunicacion}
            onCreateHito={handleCreateHito}
            onSendToRoadmap={setRoadmapPreset}
            onOpenConfig={() => setConfigModalOpen(true)}
          />
        )}

        {currentView === 'entregables' && (
          <EntregablesView
            data={data}
            filters={filters}
            scriptUrl={scriptUrl}
            authToken={authToken}
            isSyncing={isSyncing}
            externalViewerDoc={externalViewerDoc}
            onClearExternalViewer={() => setExternalViewerDoc(null)}
            onCreateEntregable={handleCreateEntregable}
            onUpdateEntregable={handleUpdateEntregable}
            onDeleteEntregable={handleDeleteEntregable}
            onSyncDriveEntregables={handleSyncDriveEntregables}
            onCreateHito={handleCreateHito}
            onSendToRoadmap={setRoadmapPreset}
          />
        )}

        {currentView === 'calendario' && (
          <CalendarioView
            data={data}
            filters={filters}
            externalCreateTrigger={calCreateTrigger}
            externalEditHito={externalEditHito}
            onClearExternalEdit={() => setExternalEditHito(null)}
            onCreateHito={handleCreateHito}
            onUpdateHito={handleUpdateHito}
            onDeleteHito={handleDeleteHito}
            onViewEntregable={(doc) => {
              setExternalViewerDoc(doc);
              setCurrentView('entregables');
            }}
          />
        )}

        {currentView === 'finanzas' && (
          <FinanzasView
            data={data}
            filters={filters}
            isSyncing={isSyncing}
            onSync={() => syncAllData()}
            onCreateMovimiento={handleCreateMovimiento}
            onUpdateMovimiento={handleUpdateMovimiento}
            onDeleteMovimiento={handleDeleteMovimiento}
            onCreateHito={handleCreateHito}
            onSendToRoadmap={setRoadmapPreset}
          />
        )}
      </LayoutShell>

      {/* Modals */}
      <LoginModal
        open={loginModalOpen}
        onClose={() => {
          setDemoSessionActive(true);
          setLoginModalOpen(false);
        }}
        scriptUrl={scriptUrl}
        theme={theme}
        onOpenConfig={() => {
          setLoginModalOpen(false);
          setConfigModalOpen(true);
        }}
        onSubmitLogin={handleSubmitLogin}
      />

      <ConfigModal
        open={configModalOpen}
        onClose={() => {
          setConfigModalOpen(false);
          if (!authToken && !demoSessionActive) {
            setLoginModalOpen(true);
          }
        }}
        scriptUrl={scriptUrl}
        onSaveUrl={handleSaveScriptUrl}
        onOpenLogin={() => setLoginModalOpen(true)}
        onOpenVariables={() => setVariablesModalOpen(true)}
      />

      <VariablesModal
        open={variablesModalOpen}
        onClose={() => setVariablesModalOpen(false)}
        sheetOptions={data.sheetOptions}
        catalogColumns={data.catalogColumns}
        isLiveConnected={isLiveConnected}
        onOpenConfig={() => setConfigModalOpen(true)}
        onSaveCatalog={handleSaveCatalogVariables}
      />

      <EditProfileModal
        open={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        user={authUser || demoProfile}
        isLive={isLiveConnected}
        onSaveProfile={handleSaveProfile}
        onOpenChangePassword={() => setChangePassOpen(true)}
      />

      <ChangePasswordModal
        open={changePassOpen}
        onClose={() => setChangePassOpen(false)}
        onChangePassword={handleChangePassword}
      />

      <SendEmailModal
        open={emailModalCtx.open}
        onClose={() => setEmailModalCtx({ open: false })}
        initialCliente={emailModalCtx.cliente}
        initialProyectoId={emailModalCtx.proyectoId}
        initialClienteId={emailModalCtx.clienteId}
        initialContactoId={emailModalCtx.contactoId}
        clientes={data.clientes}
        contactos={data.contactos}
        proyectos={data.proyectos}
        onSendEmail={handleSendEmail}
      />

      <SendWhatsAppModal
        open={waModalCtx.open}
        onClose={() => setWaModalCtx({ open: false })}
        initialCliente={waModalCtx.cliente}
        initialProyectoId={waModalCtx.proyectoId}
        initialClienteId={waModalCtx.clienteId}
        initialContactoId={waModalCtx.contactoId}
        clientes={data.clientes}
        contactos={data.contactos}
        proyectos={data.proyectos}
        onLogWhatsApp={handleLogWhatsApp}
      />

      <SendToRoadmapModal
        open={Boolean(roadmapPreset)}
        preset={roadmapPreset}
        data={data}
        onClose={() => setRoadmapPreset(null)}
        onConfirmSend={async (payload, openRoadmap) => {
          await handleCreateHito(payload);
          if (openRoadmap) setCurrentView('calendario');
        }}
      />

      {/* Toast Notifications (Bottom-left so it doesn't overlap Dashboard's bottom-right navigator) */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none">
          {toasts.map((t) => {
            const Icon =
              t.type === 'success'
                ? CheckCircle2
                : t.type === 'warning'
                ? AlertTriangle
                : t.type === 'error'
                ? XCircle
                : Info;
            const iconColor =
              t.type === 'success'
                ? 'text-emerald-500'
                : t.type === 'warning'
                ? 'text-amber-500'
                : t.type === 'error'
                ? 'text-rose-500'
                : 'text-sky-500';

            return (
              <div
                key={t.id}
                className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl text-xs text-[var(--ink-primary)]"
              >
                <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
                <span className="flex-1 leading-snug">{t.message}</span>
                {t.onUndo && (
                  <button
                    type="button"
                    onClick={() => {
                      t.onUndo?.();
                      dismissToast(t.id);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-[#BFB2EA] font-bold hover:bg-indigo-500/25 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Deshacer</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  title="Cerrar"
                  aria-label="Cerrar notificación"
                  className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
