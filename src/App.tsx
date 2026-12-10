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
  WeatherTodayInfo,
} from './types';
import {
  buildHitoPresetFromComunicacion,
  buildResponsableOptions,
  DEFAULT_CATALOG_FALLBACKS,
  deriveProjectTemperature,
  generateNextId,
  getProjectFilterKey,
  inferChannel,
  inferLane,
  loadDemoProfile,
  loadInitialData,
  matchOptionByNormalized,
  mergeSelectOptions,
  resolveCatalogCanal,
  resolveCatalogOptionByKeywords,
  sanitizeHttpsUrl,
  STORAGE_KEYS,
  toDrivePreviewUrl,
} from './services/api';
import { OUTSIDE_INITIAL_DATA } from './data/initialData';
import {
  clearWorkspaceAccessToken,
  getWorkspaceAccessToken,
  signInWithGoogleWorkspace,
  signOutFirebase,
  subscribeFirebaseAuth,
} from './lib/firebase';
import {
  ApiRequestError,
  createCloudCliente,
  createCloudComunicacion,
  createCloudContacto,
  createCloudEntregable,
  createCloudHito,
  createCloudProyecto,
  createCloudTesoreria,
  deleteCloudCliente,
  deleteCloudComunicacion,
  deleteCloudContacto,
  deleteCloudEntregable,
  deleteCloudHito,
  deleteCloudProyecto,
  deleteCloudTesoreria,
  fetchCloudCrmData,
  fetchTodayWeather,
  geocodeLocationInput,
  patchCloudUserProfile,
  saveCloudCatalog,
  sendWorkspaceGmail,
  syncWorkspaceCalendar,
  syncWorkspaceDrive,
  syncWorkspaceGmail,
  updateCloudCliente,
  updateCloudComunicacion,
  updateCloudContacto,
  updateCloudEntregable,
  updateCloudHito,
  updateCloudProyecto,
  updateCloudTesoreria,
  WorkspaceAuthRequiredError,
} from './services/cloudApi';
import { LayoutShell } from './components/LayoutShell';
import {
  EditProfileModal,
  LoginModal,
  SendEmailModal,
  SendToRoadmapModal,
  SendWhatsAppModal,
  SettingsMenuTab,
  VariablesModal,
} from './components/modals/WorkspaceModals';
import { DashboardView } from './components/views/DashboardView';
import { ProyectosView } from './components/views/ProyectosView';
import { ClientesView } from './components/views/ClientesView';
import { ComunicacionesView } from './components/views/ComunicacionesView';
import { EntregablesView } from './components/views/EntregablesView';
import { CalendarioView } from './components/views/CalendarioView';
import { FinanzasView } from './components/views/FinanzasView';
import { SiwaAgentWidget } from './components/SiwaAgentWidget';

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
  const [entregablesSubView, setEntregablesSubView] = useState<'documentos' | 'generador'>('documentos');
  const [filters, setFilters] = useState<GlobalFilters>(DEFAULT_FILTERS);

  // Firebase Auth + In-Memory Google Workspace OAuth State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [hasWorkspaceToken, setHasWorkspaceToken] = useState<boolean>(() =>
    Boolean(getWorkspaceAccessToken())
  );
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [loginError, setLoginError] = useState<string>('');
  const [demoProfile, setDemoProfile] = useState<AuthUser>(() => loadDemoProfile());

  const [data, setData] = useState<AppData>(() => loadInitialData('', ''));
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const [demoSessionActive, setDemoSessionActive] = useState<boolean>(false);
  const demoSessionRef = useRef(demoSessionActive);
  demoSessionRef.current = demoSessionActive;

  // Workspace Modals State
  const [loginModalOpen, setLoginModalOpen] = useState<boolean>(false);
  const [variablesModalOpen, setVariablesModalOpen] = useState<boolean>(false);
  const [settingsTab, setSettingsTab] = useState<SettingsMenuTab>('catalog');
  const [editProfileOpen, setEditProfileOpen] = useState<boolean>(false);

  const openSettingsModal = useCallback((tab: SettingsMenuTab = 'catalog') => {
    setSettingsTab(tab);
    setVariablesModalOpen(true);
  }, []);

  // Weather & Maps Quota Defense State
  const [weatherInfo, setWeatherInfo] = useState<WeatherTodayInfo | null>(null);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(false);
  const [weatherError, setWeatherError] = useState<string>('');
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);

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

  const isLiveConnected = isAuthenticated;
  const isAdminUser = !isAuthenticated ? true : Boolean(authUser?.isAdmin);
  const canViewFinanzas = !isAuthenticated ? true : Boolean(authUser?.canViewFinanzas);
  const canViewCompanyInbox = !isAuthenticated ? true : Boolean(authUser?.canViewCompanyInbox || authUser?.isAdmin);

  useEffect(() => {
    if (!isAuthenticated || !authUser?.allowedModules?.length) return;
    if (!authUser.allowedModules.includes(currentView)) {
      setCurrentView(authUser.allowedModules[0]);
    }
  }, [isAuthenticated, authUser, currentView]);

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const activeProfile = authUser || demoProfile;
  const profileUbicacion = (activeProfile.ubicacion || '').trim();
  const profileLat =
    typeof activeProfile.ubicacionLat === 'number' ? activeProfile.ubicacionLat : undefined;
  const profileLng =
    typeof activeProfile.ubicacionLng === 'number' ? activeProfile.ubicacionLng : undefined;
  const hasConfiguredLocation = Boolean(
    profileUbicacion || (profileLat !== undefined && profileLng !== undefined)
  );

  useEffect(() => {
    if (!hasConfiguredLocation) {
      setWeatherInfo(null);
      setWeatherError('');
      setWeatherLoading(false);
      return;
    }
    let cancelled = false;
    const loadWeather = async (silent = false) => {
      if (!silent && !cancelled) setWeatherLoading(true);
      try {
        const res = await fetchTodayWeather({
          lat: profileLat,
          lng: profileLng,
          ubicacion: profileUbicacion || undefined,
        });
        if (!cancelled) {
          setWeatherInfo(res);
          setWeatherError('');
        }
      } catch (err) {
        if (!cancelled) {
          setWeatherError(err instanceof Error ? err.message : 'No se pudo cargar el clima de hoy.');
        }
      } finally {
        if (!cancelled) setWeatherLoading(false);
      }
    };
    void loadWeather(false);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadWeather(true);
      }
    }, 30 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [hasConfiguredLocation, profileUbicacion, profileLat, profileLng]);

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

  const clearCachedSessionData = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEYS.CACHED_DATA);
    } catch {
      // ignore storage errors
    }
    setData(JSON.parse(JSON.stringify(OUTSIDE_INITIAL_DATA)) as AppData);
    setFilters(DEFAULT_FILTERS);
  }, []);

  // Clear any legacy local auth tokens on mount
  useEffect(() => {
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
      sessionStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      sessionStorage.removeItem(STORAGE_KEYS.AUTH_USER);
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

  const handleWorkspaceAuthExpired = useCallback(() => {
    clearWorkspaceAccessToken();
    setHasWorkspaceToken(false);
  }, []);

  // Automatic Google Workspace sync (Gmail, Drive, Calendar)
  const workspaceSyncRunningRef = useRef(false);
  const runWorkspaceAutoSync = useCallback(
    async (silent = true) => {
      if (workspaceSyncRunningRef.current || !getWorkspaceAccessToken()) return;
      workspaceSyncRunningRef.current = true;
      if (!silent) setIsSyncing(true);
      try {
        let latestData: AppData | null = null;
        let authExpired = false;
        let addedGmail = 0;
        let addedDrive = 0;
        let calendarChanges = 0;

        try {
          const gmailRes = await syncWorkspaceGmail({ daysBack: 14, maxThreads: 25 });
          latestData = gmailRes.data;
          addedGmail = gmailRes.addedCount || 0;
        } catch (err) {
          if (err instanceof WorkspaceAuthRequiredError) {
            authExpired = true;
          }
        }

        if (!authExpired) {
          try {
            const driveRes = await syncWorkspaceDrive();
            latestData = driveRes.data;
            addedDrive = driveRes.syncSummary?.addedCount || 0;
          } catch (err) {
            if (err instanceof WorkspaceAuthRequiredError) {
              authExpired = true;
            }
          }
        }

        if (!authExpired) {
          try {
            const calRes = await syncWorkspaceCalendar();
            latestData = calRes.data;
            calendarChanges =
              (calRes.pushedCount || 0) + (calRes.pulledCount || 0) + (calRes.updatedCount || 0);
          } catch (err) {
            if (err instanceof WorkspaceAuthRequiredError) {
              authExpired = true;
            }
          }
        }

        if (authExpired) {
          handleWorkspaceAuthExpired();
          if (!silent) {
            pushToast('Tu sesión de Google Workspace expiró. Vuelve a conectar permisos.', 'warning');
          }
        } else if (latestData) {
          setData(latestData);
          persistCache(latestData);
          if (!silent) {
            const total = addedGmail + addedDrive + calendarChanges;
            pushToast(
              total > 0
                ? `Workspace sincronizado (+${addedGmail} correos, +${addedDrive} archivos Drive, ${calendarChanges} eventos Calendar).`
                : 'CRM y Google Workspace al día.',
              total > 0 ? 'success' : 'info'
            );
          }
        }
      } finally {
        workspaceSyncRunningRef.current = false;
        if (!silent) setIsSyncing(false);
      }
    },
    [handleWorkspaceAuthExpired, persistCache, pushToast]
  );

  // Sync CRM data (+ Workspace if token active)
  const syncAllData = useCallback(
    async (silent = false) => {
      if (!isAuthenticated) {
        if (!silent) {
          pushToast('Modo Demo activo. Ingresa con Google para sincronizar tu espacio de trabajo.', 'info');
        }
        return;
      }

      setIsSyncing(true);
      try {
        const res = await fetchCloudCrmData();
        setData(res.data);
        persistCache(res.data);
        if (res.user) {
          setAuthUser(res.user);
        }

        if (getWorkspaceAccessToken()) {
          await runWorkspaceAutoSync(silent);
        } else if (!silent) {
          pushToast('Datos del CRM actualizados.', 'success');
        }
      } catch (err) {
        if (err instanceof ApiRequestError && err.status === 403) {
          await signOutFirebase();
          clearCachedSessionData();
          setIsAuthenticated(false);
          setHasWorkspaceToken(false);
          setAuthUser(null);
          setLoginError(err.message);
          setLoginModalOpen(true);
          pushToast(err.message, 'error');
          return;
        }
        if (err instanceof ApiRequestError && err.status === 401) {
          clearWorkspaceAccessToken();
          clearCachedSessionData();
          setIsAuthenticated(false);
          setHasWorkspaceToken(false);
          setAuthUser(null);
          setLoginModalOpen(true);
          pushToast('Tu sesión expiró. Ingresa con Google nuevamente.', 'warning');
          return;
        }
        if (!silent) {
          pushToast(err instanceof Error ? err.message : 'Error sincronizando datos.', 'error');
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [clearCachedSessionData, isAuthenticated, persistCache, pushToast, runWorkspaceAutoSync]
  );

  // Subscribe to Firebase Auth changes
  useEffect(() => {
    const unsubscribe = subscribeFirebaseAuth((fbUser) => {
      if (fbUser) {
        setIsAuthenticated(true);
        setHasWorkspaceToken(Boolean(getWorkspaceAccessToken()));
        setLoginModalOpen(false);
        setDemoSessionActive(false);
        setAuthUser((prev) =>
          prev || {
            email: fbUser.email || '',
            nombre: fbUser.displayName || fbUser.email?.split('@')[0] || 'Usuario',
            rol: 'Consultor',
            fotoUrl: fbUser.photoURL || '',
          }
        );
      } else {
        setIsAuthenticated(false);
        setHasWorkspaceToken(false);
        setAuthUser(null);
        if (!demoSessionRef.current) {
          setLoginModalOpen(true);
        }
      }
    });
    return unsubscribe;
  }, []);

  // Load CRM data & run initial silent auto-sync when authenticated
  useEffect(() => {
    if (!isAuthenticated) return;
    void syncAllData(true);
  }, [isAuthenticated, syncAllData]);

  // Automatic background Google Workspace sync every 3 minutes while tab is visible
  useEffect(() => {
    if (!isAuthenticated || !hasWorkspaceToken) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runWorkspaceAutoSync(true);
      }
    }, 180000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, hasWorkspaceToken, runWorkspaceAutoSync]);

  // Generic mutation wrapper (Authenticated REST API with Demo fallback)
  const runCloudMutation = useCallback(
    async <T = unknown>(
      cloudCall: () => Promise<{ message: string; item?: T; data: AppData }>,
      localUpdater: (prev: AppData) => AppData,
      fallbackMsg: string,
      onUndo?: () => void
    ): Promise<{ data: AppData | null; item?: T }> => {
      if (isAuthenticated) {
        setIsSyncing(true);
        try {
          const res = await cloudCall();
          setData(res.data);
          persistCache(res.data);
          pushToast(res.message || fallbackMsg, 'success', onUndo);
          return { data: res.data, item: res.item };
        } catch (err) {
          if (err instanceof ApiRequestError && err.status === 401) {
            setLoginModalOpen(true);
          }
          pushToast(err instanceof Error ? err.message : 'Error guardando cambios.', 'error');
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
        pushToast(fallbackMsg, 'success', onUndo);
        return { data: null };
      }
    },
    [isAuthenticated, persistCache, pushToast]
  );

  /* ============================================================================
     AUTH & WORKSPACE HANDLERS
  ============================================================================ */
  const handleGoogleSignIn = async () => {
    setLoginError('');
    const res = await signInWithGoogleWorkspace(false);
    try {
      const crmRes = await fetchCloudCrmData();
      setData(crmRes.data);
      persistCache(crmRes.data);
      if (crmRes.user) {
        setAuthUser(crmRes.user);
      }
      setIsAuthenticated(true);
      setHasWorkspaceToken(Boolean(res.workspaceAccessToken));
      setDemoSessionActive(false);
      setLoginModalOpen(false);
      pushToast(`Bienvenido, ${crmRes.user?.nombre || res.user.displayName || res.user.email}`, 'success');
      if (res.workspaceAccessToken) {
        await runWorkspaceAutoSync(true);
      }
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 403) {
        await signOutFirebase();
        clearCachedSessionData();
        setIsAuthenticated(false);
        setHasWorkspaceToken(false);
        setAuthUser(null);
        setLoginError(err.message);
        setLoginModalOpen(true);
      }
      throw err;
    }
  };

  const handleReconnectWorkspace = async () => {
    const res = await signInWithGoogleWorkspace(true);
    const hasTok = Boolean(res.workspaceAccessToken);
    setIsAuthenticated(true);
    setHasWorkspaceToken(hasTok);
    if (!hasTok) {
      throw new Error('No se recibieron permisos de Google Workspace. Intenta aceptar los accesos solicitados.');
    }
    await runWorkspaceAutoSync(false);
  };

  const handleLogout = async () => {
    await signOutFirebase();
    clearCachedSessionData();
    setIsAuthenticated(false);
    setHasWorkspaceToken(false);
    setAuthUser(null);
    setDemoSessionActive(false);
    setLoginModalOpen(true);
    pushToast('Sesión cerrada.', 'info');
  };

  const handleSaveProfile = async (
    nombre: string,
    fotoUrl: string,
    location?: {
      ubicacion: string;
      ubicacionLat?: number | null;
      ubicacionLng?: number | null;
    }
  ) => {
    const trimmedLoc = location?.ubicacion?.trim() || '';
    if (isAuthenticated && authUser) {
      const res = await patchCloudUserProfile(nombre, fotoUrl, location);
      setAuthUser(res.user);
      pushToast('Perfil actualizado correctamente.', 'success');
    } else {
      let resolvedLabel = trimmedLoc;
      let resolvedLat: number | undefined =
        typeof location?.ubicacionLat === 'number' ? location.ubicacionLat : undefined;
      let resolvedLng: number | undefined =
        typeof location?.ubicacionLng === 'number' ? location.ubicacionLng : undefined;

      if (!trimmedLoc) {
        resolvedLabel = '';
        resolvedLat = undefined;
        resolvedLng = undefined;
      } else if (resolvedLat === undefined || resolvedLng === undefined) {
        try {
          const geo = await geocodeLocationInput({ address: trimmedLoc });
          resolvedLabel = geo.label || trimmedLoc;
          resolvedLat = geo.lat;
          resolvedLng = geo.lng;
        } catch {
          resolvedLat = undefined;
          resolvedLng = undefined;
        }
      }

      const nextDemo: AuthUser = {
        ...demoProfile,
        nombre,
        fotoUrl,
        ubicacion: resolvedLabel || undefined,
        ubicacionLat: resolvedLat,
        ubicacionLng: resolvedLng,
      };
      setDemoProfile(nextDemo);
      try {
        localStorage.setItem(STORAGE_KEYS.DEMO_PROFILE, JSON.stringify(nextDemo));
      } catch {
        // ignore
      }
      pushToast('Perfil local actualizado.', 'success');
    }
  };

  const handleSaveCatalogVariables = async (payload: {
    columns: CatalogColumn[];
    sheetOptions: SheetOptions;
  }) => {
    await runCloudMutation(
      () => saveCloudCatalog(payload.columns, payload.sheetOptions),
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
    const res = await runCloudMutation(
      () => createCloudProyecto(newProy),
      (prev) => ({ ...prev, proyectos: [newProy, ...prev.proyectos] }),
      `Proyecto ${nextId} creado.`
    );
    return res.item || newProy;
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

    await runCloudMutation(
      () => updateCloudProyecto(id, payloadUpdates),
      (prev) => ({
        ...prev,
        proyectos: prev.proyectos.map((p) => (p.id === id ? { ...p, ...payloadUpdates } : p)),
      }),
      `Proyecto ${id} actualizado.`
    );
  };

  const handleDeleteProyecto = async (id: string) => {
    const deletedItem = data.proyectos.find((p) => p.id === id);
    await runCloudMutation(
      () => deleteCloudProyecto(id),
      (prev) => ({
        ...prev,
        proyectos: prev.proyectos.filter((p) => p.id !== id),
      }),
      `Proyecto ${deletedItem?.id || id} eliminado.`,
      deletedItem
        ? () => {
            void runCloudMutation(
              () => createCloudProyecto(deletedItem),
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
    await runCloudMutation(
      () => createCloudCliente(newCli),
      (prev) => ({ ...prev, clientes: [newCli, ...prev.clientes] }),
      `Cliente ${newCli.empresa} agregado.`
    );
  };

  const handleUpdateCliente = async (id: string, updates: Partial<Cliente>) => {
    const prevCliente = data.clientes.find((c) => c.id === id);
    await runCloudMutation(
      () => updateCloudCliente(id, updates),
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
    await runCloudMutation(
      () => deleteCloudCliente(id),
      (prev) => ({
        ...prev,
        clientes: prev.clientes.filter((c) => c.id !== id),
      }),
      `Cliente ${deletedItem?.empresa || id} eliminado.`,
      deletedItem
        ? () => {
            void runCloudMutation(
              () => createCloudCliente(deletedItem),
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
    await runCloudMutation(
      () => createCloudContacto(newContacto),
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
    await runCloudMutation(
      () => updateCloudContacto(id, merged),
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
    await runCloudMutation(
      () => deleteCloudContacto(id),
      (prev) => ({
        ...prev,
        contactos: prev.contactos.filter((ct) => ct.id !== id),
      }),
      `Contacto ${deletedItem?.nombre || id} eliminado.`,
      deletedItem
        ? () => {
            void runCloudMutation(
              () => createCloudContacto(deletedItem),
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
    await runCloudMutation(
      () => createCloudComunicacion(newCom),
      (prev) => ({ ...prev, comunicaciones: [newCom, ...prev.comunicaciones] }),
      payload.estadoRevision === 'por_revisar'
        ? 'Comunicación ingresada a bandeja "A revisar".'
        : 'Registro guardado en Bitácora.'
    );
  };

  const handleUpdateComunicacion = async (id: string, updates: Partial<Comunicacion>) => {
    const current = data.comunicaciones.find((c) => c.id === id);
    const merged = { ...current, ...updates, id };
    await runCloudMutation(
      () => updateCloudComunicacion(id, merged),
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
    await runCloudMutation(
      () => updateCloudComunicacion(id, merged),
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
    await runCloudMutation(
      () => updateCloudComunicacion(id, merged),
      (prev) => ({
        ...prev,
        comunicaciones: prev.comunicaciones.map((c) =>
          c.id === id ? { ...c, estadoRevision: 'descartado' } : c
        ),
      }),
      `Comunicación ${id} descartada (no volverá a reingresar).`,
      current
        ? () => {
            void runCloudMutation(
              () => updateCloudComunicacion(id, { ...current, id, estadoRevision: 'por_revisar' }),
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
    await runCloudMutation(
      () => updateCloudComunicacion(id, merged),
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
    if (!isAuthenticated) {
      pushToast(
        'Modo Demo: ingresa con Google para sincronizar correos reales desde Gmail a "A revisar".',
        'info'
      );
      return;
    }
    if (!hasWorkspaceToken) {
      try {
        await handleReconnectWorkspace();
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Conecta permisos de Gmail primero.', 'warning');
      }
      return;
    }
    setIsSyncing(true);
    try {
      const res = await syncWorkspaceGmail({ daysBack: 14, maxThreads: 25 });
      setData(res.data);
      persistCache(res.data);
      pushToast(res.message, res.addedCount > 0 ? 'success' : 'info');
    } catch (err) {
      if (err instanceof WorkspaceAuthRequiredError) {
        handleWorkspaceAuthExpired();
        pushToast('Conecta permisos de Google Workspace para sincronizar Gmail.', 'warning');
      } else {
        pushToast(err instanceof Error ? err.message : 'No se pudo sincronizar Gmail.', 'error');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteComunicacion = async (id: string) => {
    const deletedItem = data.comunicaciones.find((c) => c.id === id);
    await runCloudMutation(
      () => deleteCloudComunicacion(id),
      (prev) => ({
        ...prev,
        comunicaciones: prev.comunicaciones.filter((c) => c.id !== id),
      }),
      `Registro ${id} eliminado.`,
      deletedItem
        ? () => {
            void runCloudMutation(
              () => createCloudComunicacion(deletedItem),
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
    folderPath?: string;
    rootFolderKey?: string;
    targetFolderId?: string;
    fileBase64?: string;
    fileName?: string;
    fileMimeType?: string;
    targetDriveMimeType?: string;
    localPreviewUrl?: string;
  }) => {
    const nextId = generateNextId(data.entregables, 'DOC');
    const safeUrl = sanitizeHttpsUrl(payload.driveUrl);
    const matchedProy = data.proyectos.find(
      (p) =>
        p.id === payload.proyecto ||
        p.iniciativa.toLowerCase() === payload.proyecto.trim().toLowerCase()
    );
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
      folderPath: payload.folderPath,
    };
    const serverFields: Record<string, unknown> = {
      id: nextId,
      cliente: payload.cliente,
      proyecto: payload.proyecto,
      categoria: payload.categoria,
      titulo: payload.titulo,
      version: payload.version,
      estadoDoc: payload.estadoDoc,
      driveUrl: safeUrl,
      projectDriveUrl: matchedProy?.driveUrl || '',
      notas: payload.notas,
      folderPath: payload.folderPath || '',
      rootFolderKey: payload.rootFolderKey || '',
      targetFolderId: payload.targetFolderId || '',
      fileBase64: payload.fileBase64,
      fileName: payload.fileName,
      fileMimeType: payload.fileMimeType,
      targetDriveMimeType: payload.targetDriveMimeType,
      fecha: TODAY_ISO,
      responsable: newDoc.responsable,
    };
    const synced = await runCloudMutation(
      () => createCloudEntregable(serverFields),
      (prev) => ({ ...prev, entregables: [newDoc, ...prev.entregables] }),
      `Documento "${payload.titulo}" registrado.`
    );
    const savedDoc =
      synced.item ||
      synced.data?.entregables.find(
        (d) =>
          d.id === nextId ||
          (d.titulo.trim().toLowerCase() === payload.titulo.trim().toLowerCase() &&
            d.cliente.trim().toLowerCase() === payload.cliente.trim().toLowerCase())
      ) ||
      newDoc;
    return savedDoc;
  };

  const handleUpdateEntregable = async (id: string, updates: Partial<Entregable>) => {
    const current = data.entregables.find((d) => d.id === id);
    const merged = { ...current, ...updates, id };
    const serverMerged: Record<string, unknown> = { ...merged, estadoDoc: merged.estado };
    delete serverMerged.localPreviewUrl;
    delete serverMerged.previewUrl;
    await runCloudMutation(
      () => updateCloudEntregable(id, serverMerged),
      (prev) => ({
        ...prev,
        entregables: prev.entregables.map((d) => (d.id === id ? { ...d, ...updates } : d)),
      }),
      `Entregable ${id} actualizado.`
    );
  };

  const handleDeleteEntregable = async (id: string, trashDrive = false) => {
    const deletedItem = data.entregables.find((d) => d.id === id);
    await runCloudMutation(
      () => deleteCloudEntregable(id, trashDrive),
      (prev) => ({
        ...prev,
        entregables: prev.entregables.filter((d) => d.id !== id),
      }),
      `Entregable ${deletedItem?.titulo || id} eliminado.`,
      !trashDrive && deletedItem
        ? () => {
            void runCloudMutation(
              () =>
                createCloudEntregable({
                  cliente: deletedItem.cliente,
                  proyecto: deletedItem.proyecto,
                  categoria: deletedItem.categoria,
                  titulo: deletedItem.titulo,
                  version: deletedItem.version,
                  estadoDoc: deletedItem.estado,
                  driveUrl: deletedItem.driveUrl,
                  notas: deletedItem.notas,
                }),
              (prev) => ({ ...prev, entregables: [deletedItem, ...prev.entregables] }),
              `Entregable ${deletedItem.id} restaurado.`
            );
          }
        : undefined
    );
  };

  const handleSyncDriveEntregables = useCallback(
    async (clienteFilter?: string) => {
      if (!isAuthenticated) {
        pushToast(
          'Modo Demo: carpetas Clientes, Legal y Biblioteca activas. Ingresa con Google para conectar Drive real.',
          'info'
        );
        return;
      }
      if (!hasWorkspaceToken) {
        try {
          await handleReconnectWorkspace();
        } catch (err) {
          pushToast(err instanceof Error ? err.message : 'Conecta permisos de Google Drive primero.', 'warning');
        }
        return;
      }
      setIsSyncing(true);
      try {
        const res = await syncWorkspaceDrive(clienteFilter);
        setData(res.data);
        persistCache(res.data);
        pushToast(res.message, res.syncSummary.addedCount > 0 ? 'success' : 'info');
        if (res.syncSummary.warnings.length > 0) {
          pushToast(res.syncSummary.warnings[0], 'warning');
        }
      } catch (err) {
        if (err instanceof WorkspaceAuthRequiredError) {
          handleWorkspaceAuthExpired();
          pushToast('Tu permiso de Google Drive expiró. Conecta Google Workspace nuevamente.', 'warning');
        } else {
          pushToast(err instanceof Error ? err.message : 'Error al sincronizar Google Drive.', 'error');
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [isAuthenticated, hasWorkspaceToken, handleWorkspaceAuthExpired, persistCache, pushToast]
  );

  const handleCreateHito = async (payload: Omit<Hito, 'id'>) => {
    const nextId = generateNextId(data.calendario, 'HIT');
    const newHito: Hito = {
      id: nextId,
      ...payload,
      lane: payload.lane || inferLane(payload),
      channel: payload.channel || inferChannel(payload),
    };
    await runCloudMutation(
      () => createCloudHito(newHito),
      (prev) => ({ ...prev, calendario: [...prev.calendario, newHito] }),
      `Hito "${newHito.titulo}" agregado al roadmap.`
    );
  };

  const handleUpdateHito = async (id: string, updates: Partial<Hito>) => {
    const current = data.calendario.find((h) => h.id === id);
    const merged = { ...current, ...updates, id };
    await runCloudMutation(
      () => updateCloudHito(id, merged),
      (prev) => ({
        ...prev,
        calendario: prev.calendario.map((h) => (h.id === id ? { ...h, ...updates } : h)),
      }),
      `Hito ${id} actualizado.`
    );
  };

  const handleDeleteHito = async (id: string) => {
    const deletedHito = data.calendario.find((h) => h.id === id);
    await runCloudMutation(
      () => deleteCloudHito(id),
      (prev) => ({
        ...prev,
        calendario: prev.calendario.filter((h) => h.id !== id),
      }),
      `Hito ${id} eliminado.`,
      deletedHito
        ? () => {
            void runCloudMutation(
              () => createCloudHito(deletedHito),
              (prev) => ({ ...prev, calendario: [...prev.calendario, deletedHito] }),
              `Hito ${id} restaurado.`
            );
          }
        : undefined
    );
  };

  const handleSyncCalendar = useCallback(async () => {
    if (!isAuthenticated) {
      pushToast('Modo Demo: ingresa con Google para sincronizar tus hitos con Google Calendar.', 'info');
      return;
    }
    if (!hasWorkspaceToken) {
      try {
        await handleReconnectWorkspace();
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Conecta permisos de Google Calendar primero.', 'warning');
      }
      return;
    }
    setIsSyncing(true);
    try {
      const res = await syncWorkspaceCalendar();
      setData(res.data);
      persistCache(res.data);
      const total = res.pushedCount + res.pulledCount + res.updatedCount;
      pushToast(res.message, total > 0 ? 'success' : 'info');
    } catch (err) {
      if (err instanceof WorkspaceAuthRequiredError) {
        handleWorkspaceAuthExpired();
        pushToast('Tu permiso de Google Calendar expiró. Conecta Google Workspace nuevamente.', 'warning');
      } else {
        pushToast(err instanceof Error ? err.message : 'Error sincronizando Google Calendar.', 'error');
      }
    } finally {
      setIsSyncing(false);
    }
  }, [isAuthenticated, hasWorkspaceToken, handleWorkspaceAuthExpired, persistCache, pushToast]);

  const handleCreateMovimiento = async (payload: Omit<MovimientoTesoreria, 'id'>) => {
    const nextId = generateNextId(data.tesoreria, 'TES');
    const newMov: MovimientoTesoreria = { id: nextId, ...payload };
    const serverMov: MovimientoTesoreria = {
      ...newMov,
      attachment: newMov.attachment
        ? { ...newMov.attachment, url: sanitizeHttpsUrl(newMov.attachment.url) }
        : null,
    };
    await runCloudMutation(
      () => createCloudTesoreria(serverMov),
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
    await runCloudMutation(
      () => updateCloudTesoreria(id, serverMerged),
      (prev) => ({
        ...prev,
        tesoreria: prev.tesoreria.map((t) => (t.id === id ? { ...t, ...updates } : t)),
      }),
      `Movimiento ${id} actualizado.`
    );
  };

  const handleDeleteMovimiento = async (id: string) => {
    const deletedMov = data.tesoreria.find((t) => t.id === id);
    await runCloudMutation(
      () => deleteCloudTesoreria(id),
      (prev) => ({
        ...prev,
        tesoreria: prev.tesoreria.filter((t) => t.id !== id),
      }),
      `Movimiento ${id} eliminado.`,
      deletedMov
        ? () => {
            void runCloudMutation(
              () => createCloudTesoreria(deletedMov),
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
      canal: 'Email',
      sentido: 'generado',
      participantes: payload.to,
      resumen: `[Enviado] ${payload.subject} — ${payload.body.slice(0, 120)}`,
      acuerdos: 'Correo enviado desde CRM Outside Co.',
      proximaAccion: payload.proximaAccion,
      responsable: authUser?.nombre || demoProfile.nombre,
      fechaLimite: TODAY_ISO,
    };

    if (isAuthenticated) {
      if (!hasWorkspaceToken) {
        await handleReconnectWorkspace();
      }
      setIsSyncing(true);
      try {
        const res = await sendWorkspaceGmail(emailPayload);
        setData(res.data);
        persistCache(res.data);
        pushToast(res.message || `Correo enviado a ${payload.to} vía Gmail.`, 'success');
      } catch (err) {
        if (err instanceof WorkspaceAuthRequiredError) {
          handleWorkspaceAuthExpired();
          pushToast('Conecta permisos de Gmail para enviar correos reales.', 'warning');
        } else {
          pushToast(err instanceof Error ? err.message : 'Error enviando correo vía Gmail.', 'error');
        }
        throw err;
      } finally {
        setIsSyncing(false);
      }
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
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <LayoutShell
        currentView={currentView}
        onSelectView={setCurrentView}
        entregablesSubView={entregablesSubView}
        onSelectEntregablesSubView={(sub) => {
          setEntregablesSubView(sub);
          setCurrentView('entregables');
        }}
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
        isLiveConnected={isLiveConnected}
        onOpenVariables={() => openSettingsModal('catalog')}
        onOpenLogin={() => setLoginModalOpen(true)}
        onOpenEditProfile={() => setEditProfileOpen(true)}
        onLogout={() => void handleLogout()}
        weather={weatherInfo}
        weatherLoading={weatherLoading}
        weatherError={weatherError}
        hasConfiguredLocation={hasConfiguredLocation}
      >
        {currentView === 'dashboard' && (
          <DashboardView
            data={data}
            filters={filters}
            canViewFinanzas={canViewFinanzas}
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
            canViewFinanzas={canViewFinanzas}
            externalEditingId={externalEditingProyId}
            onClearExternalEditing={() => setExternalEditingProyId(null)}
            onCreateProyecto={handleCreateProyecto}
            onUpdateProyecto={handleUpdateProyecto}
            onDeleteProyecto={handleDeleteProyecto}
            onOpenEmail={handleOpenEmail}
            onOpenWhatsApp={handleOpenWhatsApp}
            onOpenVariables={() => openSettingsModal('catalog')}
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
            isLiveConnected={isLiveConnected}
            hasWorkspaceToken={hasWorkspaceToken}
            isSyncing={isSyncing}
            isAdmin={isAdminUser}
            canViewCompanyInbox={canViewCompanyInbox}
            externalEditCom={externalEditCom}
            onClearExternalEdit={() => setExternalEditCom(null)}
            onReconnectWorkspace={handleReconnectWorkspace}
            onCreateComunicacion={handleCreateComunicacion}
            onUpdateComunicacion={handleUpdateComunicacion}
            onApproveComunicacion={handleApproveComunicacion}
            onDiscardComunicacion={handleDiscardComunicacion}
            onRestoreComunicacion={handleRestoreComunicacion}
            onSyncGmailInbox={handleSyncGmailInbox}
            onDeleteComunicacion={handleDeleteComunicacion}
            onCreateHito={handleCreateHito}
            onSendToRoadmap={setRoadmapPreset}
            onOpenConfig={() => openSettingsModal('workspace')}
          />
        )}

        {currentView === 'entregables' && (
          <EntregablesView
            data={data}
            filters={filters}
            subModule={entregablesSubView}
            onSubModuleChange={setEntregablesSubView}
            isAuthenticated={isAuthenticated}
            hasWorkspaceToken={hasWorkspaceToken}
            isAdmin={isAdminUser}
            allowedFolders={isAuthenticated ? authUser?.allowedFolders : undefined}
            isSyncing={isSyncing}
            externalViewerDoc={externalViewerDoc}
            onClearExternalViewer={() => setExternalViewerDoc(null)}
            onReconnectWorkspace={handleReconnectWorkspace}
            onWorkspaceAuthExpired={handleWorkspaceAuthExpired}
            onCreateEntregable={handleCreateEntregable}
            onUpdateEntregable={handleUpdateEntregable}
            onDeleteEntregable={handleDeleteEntregable}
            onSyncDriveEntregables={handleSyncDriveEntregables}
            onCreateHito={handleCreateHito}
            onUpdateHito={handleUpdateHito}
            onUpdateProyecto={handleUpdateProyecto}
            onNotify={pushToast}
            currentUserNombre={authUser?.nombre || demoProfile.nombre}
            onSendToRoadmap={setRoadmapPreset}
          />
        )}

        {currentView === 'calendario' && (
          <CalendarioView
            data={data}
            filters={filters}
            isSyncing={isSyncing}
            externalCreateTrigger={calCreateTrigger}
            externalEditHito={externalEditHito}
            onClearExternalEdit={() => setExternalEditHito(null)}
            onCreateHito={handleCreateHito}
            onUpdateHito={handleUpdateHito}
            onDeleteHito={handleDeleteHito}
            onSyncCalendar={handleSyncCalendar}
            onViewEntregable={(doc) => {
              setExternalViewerDoc(doc);
              setEntregablesSubView('documentos');
              setCurrentView('entregables');
            }}
          />
        )}

        {currentView === 'finanzas' && canViewFinanzas && (
          <FinanzasView
            data={data}
            filters={filters}
            isSyncing={isSyncing}
            onSync={() => void syncAllData(false)}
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
        theme={theme}
        onGoogleSignIn={handleGoogleSignIn}
        externalError={loginError}
        onClearExternalError={() => setLoginError('')}
      />

      <VariablesModal
        open={variablesModalOpen}
        onClose={() => setVariablesModalOpen(false)}
        initialTab={settingsTab}
        sheetOptions={data.sheetOptions}
        catalogColumns={data.catalogColumns}
        isLiveConnected={isLiveConnected}
        isAuthenticated={isAuthenticated}
        authUser={authUser}
        hasWorkspaceToken={hasWorkspaceToken}
        onReconnectWorkspace={handleReconnectWorkspace}
        onOpenLogin={() => setLoginModalOpen(true)}
        onSaveCatalog={handleSaveCatalogVariables}
        onRefreshAccess={() => syncAllData(true)}
        onNotify={pushToast}
      />

      <EditProfileModal
        open={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        user={authUser || demoProfile}
        isLive={isLiveConnected}
        onSaveProfile={handleSaveProfile}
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

      <SiwaAgentWidget
        isAuthenticated={isAuthenticated}
        canUseAgent={!isAuthenticated ? true : Boolean(authUser?.isAdmin || authUser?.canUseAgent)}
        userName={activeProfile.nombre || 'Consultor'}
        userRole={activeProfile.rol || 'Consultor'}
        activeView={currentView}
        onOpenLogin={() => setLoginModalOpen(true)}
        onDataUpdated={(nextData, message) => {
          setData(nextData);
          persistCache(nextData);
          pushToast(message, 'success');
        }}
        onNotify={pushToast}
      />

      {/* Toast Notifications (Bottom-left so it doesn't overlap Dashboard's bottom-right navigator) */}
      {toasts.length > 0 && (
        <div className="no-print fixed bottom-4 left-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none">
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
