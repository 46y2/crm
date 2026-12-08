import React, { useState, useRef, useEffect } from 'react';
import {
  Grid1x2 as LayoutDashboard,
  Briefcase,
  People as Users,
  ChatLeftText as MessageSquareText,
  FolderCheck,
  Files,
  FileEarmarkPlus,
  Diagram3 as GitBranch,
  Bank as Landmark,
  ChevronLeft,
  CircleHalf,
  Sliders as SlidersHorizontal,
  Gear,
  ChevronUp,
  ChevronDown,
  Search,
  ArrowCounterclockwise as RotateCcw,
  List as Menu,
  XLg as X,
  BoxArrowRight as LogOut,
  PersonGear as UserCog,
  Key as KeyRound,
  Camera,
  ThreeDotsVertical as MoreVertical,
  GeoAlt,
  Sun,
  MoonStars,
  CloudSun,
  CloudMoon,
  Clouds,
  CloudRain,
  CloudRainHeavy,
  CloudLightningRain,
  CloudSnow,
  CloudFog2,
  Wind,
} from 'react-bootstrap-icons';
import {
  AuthUser,
  GlobalFilters,
  NavViewId,
  Proyecto,
  ThemeMode,
  WeatherTodayInfo,
} from '../types';
import {
  formatProjectOptionLabel,
  getProjectFilterKey,
  getUserInitials,
  normalizeRespName,
} from '../services/api';

interface LayoutShellProps {
  currentView: NavViewId;
  onSelectView: (view: NavViewId) => void;
  entregablesSubView?: 'documentos' | 'generador';
  onSelectEntregablesSubView?: (sub: 'documentos' | 'generador') => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  filters: GlobalFilters;
  onFilterChange: (key: keyof GlobalFilters, value: string) => void;
  onResetFilters: () => void;
  filtersExpanded: boolean;
  onToggleFiltersExpanded: () => void;
  proyectos: Proyecto[];
  extraClientes: string[];
  authUser: AuthUser | null;
  demoProfile: AuthUser;
  isLiveConnected: boolean;
  onOpenVariables: () => void;
  onOpenLogin: () => void;
  onOpenEditProfile: () => void;
  onLogout: () => void;
  weather?: WeatherTodayInfo | null;
  weatherLoading?: boolean;
  weatherError?: string;
  hasConfiguredLocation?: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavViewId;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
  iconTone: string;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortDesc: 'Pipeline comercial, Follow Up, Activity, Engagement & Framework',
    icon: LayoutDashboard,
    iconTone: 'text-indigo-600 dark:text-[#BFB2EA]',
  },
  {
    id: 'proyectos',
    label: 'Proyectos',
    shortDesc: 'Portafolio de iniciativas, Kanban por etapa y avance operativo',
    icon: Briefcase,
    iconTone: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'clientes',
    label: 'Clientes & Contactos',
    shortDesc: 'Directorio CRM, contactos clave y mensajería directa',
    icon: Users,
    iconTone: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'comunicaciones',
    label: 'Comunicaciones',
    shortDesc: 'Bitácora multicanal, acuerdos, radar y próximas acciones',
    icon: MessageSquareText,
    iconTone: 'text-violet-600 dark:text-violet-400',
  },
  {
    id: 'entregables',
    label: 'Entregables & Drive',
    shortDesc: 'Repositorio documental vinculado a Google Drive y visor integrado',
    icon: FolderCheck,
    iconTone: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'calendario',
    label: 'Calendario & Hitos',
    shortDesc: 'Cronograma operativo, tabla y Roadmap / Journey con bifurcaciones',
    icon: GitBranch,
    iconTone: 'text-indigo-600 dark:text-[#BFB2EA]',
  },
  {
    id: 'finanzas',
    label: 'Finanzas & Pagos',
    shortDesc: 'Tesorería, flujo 13M (-6M/+6M), documentos, bancos y respaldos',
    icon: Landmark,
    iconTone: 'text-emerald-600 dark:text-emerald-400',
  },
];

function renderWeatherIcon(conditionType?: string, isDaytime = true) {
  const type = String(conditionType || '').toUpperCase();
  if (type === 'CLEAR' || type === 'MOSTLY_CLEAR') {
    return isDaytime ? (
      <Sun className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
    ) : (
      <MoonStars className="w-4 h-4 text-indigo-500 dark:text-indigo-300 shrink-0" />
    );
  }
  if (type === 'PARTLY_CLOUDY') {
    return isDaytime ? (
      <CloudSun className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0" />
    ) : (
      <CloudMoon className="w-4 h-4 text-indigo-500 dark:text-indigo-300 shrink-0" />
    );
  }
  if (type === 'MOSTLY_CLOUDY' || type === 'CLOUDY') {
    return <Clouds className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" />;
  }
  if (type.includes('THUNDER')) {
    return <CloudLightningRain className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0" />;
  }
  if (type.includes('HEAVY_RAIN')) {
    return <CloudRainHeavy className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />;
  }
  if (type.includes('RAIN') || type.includes('SHOWERS')) {
    return <CloudRain className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />;
  }
  if (type.includes('SNOW') || type.includes('SLEET') || type.includes('HAIL')) {
    return <CloudSnow className="w-4 h-4 text-cyan-500 dark:text-cyan-300 shrink-0" />;
  }
  if (type === 'WINDY' || type === 'WIND_AND_RAIN') {
    return <Wind className="w-4 h-4 text-teal-600 dark:text-teal-300 shrink-0" />;
  }
  if (type === 'FOG' || type === 'HAZE' || type === 'MIST' || type === 'SMOKE' || type === 'DUST') {
    return <CloudFog2 className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" />;
  }
  return isDaytime ? (
    <CloudSun className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0" />
  ) : (
    <CloudMoon className="w-4 h-4 text-indigo-500 dark:text-indigo-300 shrink-0" />
  );
}

export const LayoutShell: React.FC<LayoutShellProps> = ({
  currentView,
  onSelectView,
  entregablesSubView = 'documentos',
  onSelectEntregablesSubView,
  theme,
  onToggleTheme,
  sidebarCollapsed,
  onToggleSidebar,
  filters,
  onFilterChange,
  onResetFilters,
  filtersExpanded,
  onToggleFiltersExpanded,
  proyectos,
  extraClientes,
  authUser,
  demoProfile,
  isLiveConnected,
  onOpenVariables,
  onOpenLogin,
  onOpenEditProfile,
  onLogout,
  weather,
  weatherLoading = false,
  weatherError = '',
  hasConfiguredLocation = false,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [entregablesMenuOpen, setEntregablesMenuOpen] = useState(currentView === 'entregables');
  const [collapsedSubmenuOpen, setCollapsedSubmenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const collapsedSubmenuTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (currentView === 'entregables') {
      setEntregablesMenuOpen(true);
    }
  }, [currentView]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
        setCollapsedSubmenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const visibleNavItems =
    isLiveConnected && authUser?.allowedModules && authUser.allowedModules.length > 0
      ? NAV_ITEMS.filter((item) => authUser.allowedModules!.includes(item.id))
      : NAV_ITEMS;

  const currentNav = visibleNavItems.find((n) => n.id === currentView) || visibleNavItems[0] || NAV_ITEMS[0];
  const displayUser = authUser || demoProfile;

  // Cascading filter options computation
  const matchOther = (p: Proyecto, skipKey: keyof GlobalFilters) => {
    if (skipKey !== 'cliente' && filters.cliente && p.cliente.toLowerCase() !== filters.cliente.toLowerCase())
      return false;
    if (
      skipKey !== 'proyecto' &&
      filters.proyecto &&
      getProjectFilterKey(p).toLowerCase() !== filters.proyecto.toLowerCase()
    )
      return false;
    if (skipKey !== 'servicio' && filters.servicio && p.linea.toLowerCase() !== filters.servicio.toLowerCase())
      return false;
    if (skipKey !== 'estado' && filters.estado && p.estado.toLowerCase() !== filters.estado.toLowerCase())
      return false;
    if (
      skipKey !== 'responsable' &&
      filters.responsable &&
      !normalizeRespName(p.responsable).toLowerCase().includes(normalizeRespName(filters.responsable).toLowerCase())
    )
      return false;
    return true;
  };

  const clientSet = new Set<string>();
  proyectos.filter((p) => matchOther(p, 'cliente')).forEach((p) => p.cliente && clientSet.add(p.cliente));
  if (!filters.proyecto && !filters.servicio && !filters.estado && !filters.responsable) {
    extraClientes.forEach((c) => c && clientSet.add(c));
  }
  const clienteOptions = Array.from(clientSet).sort((a, b) => a.localeCompare(b, 'es'));

  const proyectoOptions = proyectos
    .filter((p) => matchOther(p, 'proyecto'))
    .sort((a, b) => a.id.localeCompare(b.id, 'es'));

  const servicioOptions = Array.from(
    new Set(proyectos.filter((p) => matchOther(p, 'servicio')).map((p) => p.linea).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'es'));

  const estadoOptions = Array.from(
    new Set(proyectos.filter((p) => matchOther(p, 'estado')).map((p) => p.estado).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'es'));

  const responsableOptions = Array.from(
    new Set(
      proyectos
        .filter((p) => matchOther(p, 'responsable'))
        .map((p) => normalizeRespName(p.responsable))
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b, 'es'));

  const activeFiltersList: Array<{ key: keyof GlobalFilters; label: string; value: string }> = [];
  if (filters.cliente) activeFiltersList.push({ key: 'cliente', label: 'Cliente', value: filters.cliente });
  if (filters.proyecto) {
    const matched = proyectos.find((p) => getProjectFilterKey(p) === filters.proyecto);
    activeFiltersList.push({
      key: 'proyecto',
      label: 'Proyecto',
      value: matched ? formatProjectOptionLabel(matched) : filters.proyecto,
    });
  }
  if (filters.servicio) activeFiltersList.push({ key: 'servicio', label: 'Servicio', value: filters.servicio });
  if (filters.estado) activeFiltersList.push({ key: 'estado', label: 'Estado', value: filters.estado });
  if (filters.responsable)
    activeFiltersList.push({ key: 'responsable', label: 'Responsable', value: filters.responsable });
  if (filters.search) activeFiltersList.push({ key: 'search', label: 'Búsqueda', value: filters.search });

  const activeCount = activeFiltersList.length;

  const fullLogoSrc =
    theme === 'dark'
      ? `${import.meta.env.BASE_URL}assets/aistudio/outside-logo-white_c11b21a9.png`
      : `${import.meta.env.BASE_URL}assets/aistudio/outside-logo-black_d7ddb54f.png`;

  const compactLogoSrc =
    theme === 'dark'
      ? `${import.meta.env.BASE_URL}assets/aistudio/outside-logo-white-corto_a4301ffc.png`
      : `${import.meta.env.BASE_URL}assets/aistudio/outside-logo-black-corto_9a17a04c.png`;

  const logoBlendClass = theme === 'dark' ? 'mix-blend-screen' : 'mix-blend-multiply';

  const sidebarContent = (isMobile = false) => {
    const collapsed = !isMobile && sidebarCollapsed;
    return (
      <div className="h-full flex flex-col justify-between bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] select-none">
        <div>
          {/* Top Brand + Subtle Collapse Chevron */}
          <div className="relative h-20 flex items-center justify-between pl-[11px] pr-3 border-b border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => {
                onSelectView(visibleNavItems[0]?.id || 'dashboard');
                if (isMobile) setMobileMenuOpen(false);
              }}
              className="flex items-center min-w-0 cursor-pointer"
              title="Ir al inicio"
            >
              <div
                className={`relative h-[58px] shrink-0 overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  collapsed ? 'w-[58px]' : 'w-[144px]'
                }`}
              >
                <img
                  src={compactLogoSrc}
                  alt="Outside Co."
                  className={`absolute left-0 top-0 h-[58px] w-[58px] max-w-none object-contain object-left transition-opacity duration-200 ${logoBlendClass} ${
                    collapsed ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                />
                <img
                  src={fullLogoSrc}
                  alt="Outside Co."
                  className={`absolute left-0 top-0 h-[58px] w-[144px] max-w-none object-contain object-left transition-opacity duration-300 ${logoBlendClass} ${
                    collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  }`}
                />
              </div>
            </button>

            {isMobile ? (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer shrink-0"
                aria-label="Cerrar menú"
              >
                <X className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleSidebar}
                className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:border-[var(--border-strong)] shadow-xs flex items-center justify-center transition-colors cursor-pointer z-20"
                title={collapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
                aria-label={collapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
              >
                <ChevronLeft
                  className={`w-3.5 h-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    collapsed ? 'rotate-180' : ''
                  }`}
                />
              </button>
            )}
          </div>

          {/* Navigation */}
          <nav className="p-2.5 space-y-1 relative">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = currentView === item.id;
              const isEntregablesItem = item.id === 'entregables';

              if (!isEntregablesItem) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectView(item.id);
                      if (isMobile) setMobileMenuOpen(false);
                    }}
                    title={collapsed ? item.label : undefined}
                    className={`w-full flex items-center px-[21px] py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-strong)] shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]/65 border border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 text-[var(--ink-primary)] dark:text-[#fcf8f8] ${active ? '' : 'opacity-80'}`} />
                    <span
                      className={`truncate whitespace-nowrap overflow-hidden transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        collapsed ? 'max-w-0 opacity-0 ml-0' : 'max-w-[175px] opacity-100 ml-3'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              }

              const subItems: Array<{
                id: 'documentos' | 'generador';
                label: string;
                icon: React.ComponentType<{ className?: string }>;
              }> = [
                { id: 'documentos', label: 'Documentos', icon: Files },
                { id: 'generador', label: 'Generación de Documentos', icon: FileEarmarkPlus },
              ];

              return (
                <div
                  key={item.id}
                  className="relative"
                  onMouseEnter={() => {
                    if (!collapsed) return;
                    if (collapsedSubmenuTimerRef.current) {
                      window.clearTimeout(collapsedSubmenuTimerRef.current);
                    }
                    setCollapsedSubmenuOpen(true);
                  }}
                  onMouseLeave={() => {
                    if (!collapsed) return;
                    collapsedSubmenuTimerRef.current = window.setTimeout(() => {
                      setCollapsedSubmenuOpen(false);
                    }, 150);
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (collapsed) {
                        setCollapsedSubmenuOpen((prev) => !prev);
                        onSelectView('entregables');
                      } else {
                        if (currentView !== 'entregables') {
                          setEntregablesMenuOpen(true);
                          onSelectView('entregables');
                        } else {
                          setEntregablesMenuOpen((prev) => !prev);
                        }
                      }
                    }}
                    title={collapsed ? item.label : undefined}
                    className={`w-full flex items-center justify-between px-[21px] py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-strong)] shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]/65 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 text-[var(--ink-primary)] dark:text-[#fcf8f8] ${active ? '' : 'opacity-80'}`} />
                      <span
                        className={`truncate whitespace-nowrap overflow-hidden transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          collapsed ? 'max-w-0 opacity-0 ml-0' : 'max-w-[140px] opacity-100 ml-3'
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>
                    {!collapsed && (
                      entregablesMenuOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 shrink-0 text-[var(--ink-muted)]" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[var(--ink-muted)]" />
                      )
                    )}
                  </button>

                  {/* Expanded Sidebar Nested Submenu */}
                  {!collapsed && entregablesMenuOpen && (
                    <div className="ml-[28px] pl-3 mt-1 border-l border-[var(--border-subtle)] space-y-0.5">
                      {subItems.map((sub) => {
                        const subActive = active && entregablesSubView === sub.id;
                        const SubIcon = sub.icon;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              onSelectEntregablesSubView?.(sub.id);
                              if (isMobile) setMobileMenuOpen(false);
                            }}
                            className={`w-full flex items-center gap-2 text-left px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                              subActive
                                ? 'bg-[var(--bg-elevated)] text-[var(--ink-primary)] font-semibold border border-[var(--border-subtle)] shadow-xs'
                                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]/60 font-medium border border-transparent'
                            }`}
                          >
                            <SubIcon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                subActive
                                  ? 'text-indigo-600 dark:text-[#BFB2EA]'
                                  : 'text-[var(--ink-muted)]'
                              }`}
                            />
                            <span className="truncate">{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Collapsed Sidebar Floating Submenu Popover */}
                  {collapsed && collapsedSubmenuOpen && (
                    <div
                      className="absolute left-full top-0 ml-2 w-56 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl p-2 z-50 space-y-1"
                    >
                      <div className="px-2.5 py-1.5 text-[11px] font-bold text-[var(--ink-muted)] border-b border-[var(--border-subtle)] mb-1">
                        {item.label}
                      </div>
                      {subItems.map((sub) => {
                        const subActive = active && entregablesSubView === sub.id;
                        const SubIcon = sub.icon;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              onSelectEntregablesSubView?.(sub.id);
                              setCollapsedSubmenuOpen(false);
                            }}
                            className={`w-full flex items-center gap-2 text-left px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                              subActive
                                ? 'bg-[var(--bg-elevated)] text-[var(--ink-primary)] font-semibold border border-[var(--border-subtle)]'
                                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]/70 font-medium'
                            }`}
                          >
                            <SubIcon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                subActive
                                  ? 'text-indigo-600 dark:text-[#BFB2EA]'
                                  : 'text-[var(--ink-muted)]'
                              }`}
                            />
                            <span className="truncate">{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Bottom Controls: Theme, Settings & User Profile */}
        <div className="p-2.5 border-t border-[var(--border-subtle)] space-y-2">
          {/* Theme Switcher */}
          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Cambiar a Papel Claro' : 'Cambiar a Modo Oscuro'}
            className="group w-full flex items-center px-[21px] py-2 rounded-xl bg-[var(--bg-elevated)]/70 hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer overflow-hidden"
          >
            <CircleHalf className="w-4 h-4 shrink-0 text-[var(--ink-primary)] dark:text-[#fcf8f8] opacity-80 group-hover:opacity-100 transition-opacity" />
            <span
              className={`whitespace-nowrap overflow-hidden transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                collapsed ? 'max-w-0 opacity-0 ml-0' : 'max-w-[175px] opacity-100 ml-2.5'
              }`}
            >
              {theme === 'dark' ? 'Modo Papel Claro' : 'Modo Oscuro'}
            </span>
          </button>

          {/* Settings Menu */}
          <button
            type="button"
            onClick={() => {
              onOpenVariables();
              if (isMobile) setMobileMenuOpen(false);
            }}
            title="Configuración"
            className="group w-full flex items-center px-[21px] py-2 rounded-xl bg-[var(--bg-elevated)]/70 hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer overflow-hidden"
          >
            <Gear className="w-4 h-4 shrink-0 text-[var(--ink-primary)] dark:text-[#fcf8f8] opacity-80 group-hover:opacity-100 transition-opacity" />
            <span
              className={`whitespace-nowrap overflow-hidden transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                collapsed ? 'max-w-0 opacity-0 ml-0' : 'max-w-[175px] opacity-100 ml-2.5'
              }`}
            >
              Configuración
            </span>
          </button>

          {/* User Profile Menu */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              className={`w-full flex items-center py-1.5 rounded-xl hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer text-left overflow-hidden ${
                collapsed ? 'px-1' : 'px-2'
              }`}
            >
              {displayUser.fotoUrl ? (
                <img
                  src={displayUser.fotoUrl}
                  alt={displayUser.nombre}
                  className="w-[52px] h-[52px] rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-[52px] h-[52px] rounded-full bg-indigo-500/15 dark:bg-[#BFB2EA]/20 text-indigo-700 dark:text-[#BFB2EA] flex items-center justify-center text-sm font-bold shrink-0">
                  {getUserInitials(displayUser.nombre || displayUser.email)}
                </div>
              )}
              <div
                className={`flex items-center justify-between gap-2 flex-1 min-w-0 overflow-hidden transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  collapsed ? 'max-w-0 opacity-0 ml-0' : 'max-w-[180px] opacity-100 ml-2.5'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[var(--ink-primary)] truncate">
                    {displayUser.nombre}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)] truncate">{displayUser.rol}</div>
                </div>
                <MoreVertical className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
              </div>
            </button>

            {profileMenuOpen && (
              <div
                className={`absolute bottom-full mb-2 ${
                  collapsed ? 'left-0 w-56' : 'left-0 right-0'
                } rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl p-1.5 z-50 text-xs space-y-0.5`}
              >
                <div className="px-2.5 py-2 border-b border-[var(--border-subtle)] mb-1">
                  <div className="font-bold text-[var(--ink-primary)] truncate">{displayUser.nombre}</div>
                  <div className="text-[10px] text-[var(--ink-muted)] truncate">{displayUser.email}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenEditProfile();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--ink-primary)] cursor-pointer"
                >
                  <UserCog className="w-3.5 h-3.5 text-indigo-500 dark:text-[#BFB2EA]" />
                  <span>Editar nombre de usuario</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenEditProfile();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--ink-primary)] cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                  <span>Foto de perfil (PC o Drive)</span>
                </button>
                {!authUser && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onOpenLogin();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-indigo-500/10 text-indigo-600 dark:text-[#BFB2EA] font-semibold cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Ingresar con Google</span>
                  </button>
                )}
                <div className="border-t border-[var(--border-subtle)] my-1" />
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Salir</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--ink-primary)] print:block print:min-h-0">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden md:block shrink-0 sticky top-0 h-screen transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-40 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent(true)}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col print:block">
        {/* Sticky Header + Collapsible Cascading Filters */}
        <header className="no-print sticky top-0 z-30 bg-[var(--bg-canvas)]/92 backdrop-blur-md border-b border-[var(--border-subtle)]">
          <div className="max-w-[1520px] mx-auto px-3 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center justify-between gap-3">
              {/* Left: Mobile Menu + View Title */}
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="md:hidden w-9 h-9 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--ink-primary)] shrink-0 cursor-pointer"
                  aria-label="Abrir navegación"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <currentNav.icon className="w-4 h-4 shrink-0 text-[var(--ink-primary)] dark:text-[#fcf8f8]" />
                    <h1 className="text-sm sm:text-lg font-extrabold tracking-tight text-[var(--ink-primary)] truncate">
                      {currentView === 'entregables'
                        ? `Entregables & Drive · ${
                            entregablesSubView === 'generador'
                              ? 'Generación de Documentos'
                              : 'Documentos'
                          }`
                        : currentNav.label}
                    </h1>
                  </div>
                  <p className="text-[11px] sm:text-xs text-[var(--ink-secondary)] truncate hidden sm:block">
                    {currentView === 'entregables' && entregablesSubView === 'generador'
                      ? 'Generación asistida de entregables Framework Outside Co. e integración directa con Google Drive'
                      : currentNav.shortDesc}
                  </p>
                </div>
              </div>

              {/* Right: Theme Quick Toggle (Mobile), Toggle Filters & Today's Weather */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="md:hidden w-8 h-8 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] flex items-center justify-center transition-colors cursor-pointer"
                  title={theme === 'dark' ? 'Papel Claro' : 'Modo Oscuro'}
                  aria-label="Cambiar tema"
                >
                  <CircleHalf className="w-4 h-4 text-[var(--ink-primary)] dark:text-[#fcf8f8] opacity-85" />
                </button>

                <button
                  type="button"
                  onClick={onToggleFiltersExpanded}
                  aria-expanded={filtersExpanded}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[11px] sm:text-xs font-semibold text-[var(--ink-primary)] transition cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
                  <span>{filtersExpanded ? 'Ocultar filtros' : 'Filtros'}</span>
                  {activeCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold tabular-nums">
                      {activeCount}
                    </span>
                  )}
                  {filtersExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5 text-[var(--ink-secondary)]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-[var(--ink-secondary)]" />
                  )}
                </button>

                {/* Today's Weather Widget (to the right of Filters toggle) */}
                <button
                  type="button"
                  onClick={onOpenEditProfile}
                  title={
                    weather
                      ? `${weather.locationLabel} · ${weather.description} · Máx ${Math.round(
                          weather.maxTempC
                        )}° / Mín ${Math.round(weather.minTempC)}° (Clic para cambiar ubicación)`
                      : weatherLoading
                      ? 'Consultando clima de hoy...'
                      : !hasConfiguredLocation
                      ? 'Configura tu ubicación geográfica en Editar perfil para ver el clima de hoy'
                      : weatherError || 'No se pudo cargar el clima. Clic para revisar tu ubicación'
                  }
                  aria-label="Clima de hoy y ubicación geográfica"
                  className="inline-flex items-center gap-1.5 px-1 py-1 text-[11px] sm:text-xs font-semibold text-[var(--ink-primary)] hover:opacity-75 transition-opacity cursor-pointer"
                >
                  {weather ? (
                    <>
                      {renderWeatherIcon(weather.conditionType, weather.isDaytime)}
                      <span className="tabular-nums whitespace-nowrap">
                        <span className="font-bold">{Math.round(weather.maxTempC)}°</span>
                        <span className="text-[var(--ink-muted)] font-normal mx-0.5">/</span>
                        <span className="text-[var(--ink-secondary)]">{Math.round(weather.minTempC)}°</span>
                      </span>
                      {weather.locationLabel && (
                        <span className="hidden lg:inline text-[11px] font-medium text-[var(--ink-secondary)] max-w-[115px] truncate">
                          {weather.locationLabel.split(',')[0]}
                        </span>
                      )}
                    </>
                  ) : weatherLoading ? (
                    <>
                      <CloudSun className="w-4 h-4 text-[var(--ink-muted)] animate-pulse shrink-0" />
                      <span className="hidden sm:inline text-[var(--ink-muted)]">Clima...</span>
                    </>
                  ) : !hasConfiguredLocation ? (
                    <>
                      <GeoAlt className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA] shrink-0" />
                      <span className="hidden sm:inline text-[var(--ink-secondary)]">Ubicación</span>
                    </>
                  ) : (
                    <>
                      <CloudSun className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="hidden sm:inline text-[var(--ink-secondary)]">Clima</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Summary Strip when Collapsed */}
            {!filtersExpanded && (
              <div
                onClick={onToggleFiltersExpanded}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onToggleFiltersExpanded();
                }}
                className="mt-2.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] flex items-center justify-between gap-2 cursor-pointer transition"
              >
                <div className="flex items-center gap-2 min-w-0 text-[11px] sm:text-xs text-[var(--ink-secondary)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-[#BFB2EA] shrink-0" />
                  <span className="truncate">
                    {activeCount === 0
                      ? 'Todos los clientes · Todos los proyectos · Todos los servicios · Todos los responsables'
                      : activeFiltersList.map((f) => `${f.label}: ${f.value}`).join(' · ')}
                  </span>
                </div>
                <span className="text-[10px] sm:text-[11px] font-bold text-[var(--ink-primary)] shrink-0 flex items-center gap-0.5">
                  <span>Editar</span>
                  <ChevronDown className="w-3 h-3" />
                </span>
              </div>
            )}

            {/* Expanded Global Cascading Filters Panel */}
            {filtersExpanded && (
              <div className="mt-2.5 pt-2.5 border-t border-[var(--border-subtle)] space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap items-center gap-2">
                  {/* Cliente */}
                  <select
                    value={filters.cliente}
                    onChange={(e) => onFilterChange('cliente', e.target.value)}
                    aria-label="Filtrar por Cliente"
                    className="w-full lg:w-auto lg:min-w-[150px] px-2.5 py-1.5 sm:py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[11px] sm:text-xs font-semibold text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer"
                  >
                    <option value="">Cliente: Todos</option>
                    {clienteOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  {/* Proyecto */}
                  <select
                    value={filters.proyecto}
                    onChange={(e) => onFilterChange('proyecto', e.target.value)}
                    aria-label="Filtrar por Proyecto"
                    className="w-full lg:w-auto lg:min-w-[175px] px-2.5 py-1.5 sm:py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[11px] sm:text-xs font-semibold text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer"
                  >
                    <option value="">Proyecto: Todos</option>
                    {proyectoOptions.map((p) => {
                      const key = getProjectFilterKey(p);
                      return (
                        <option key={key} value={key}>
                          {formatProjectOptionLabel(p)}
                        </option>
                      );
                    })}
                  </select>

                  {/* Servicio */}
                  <select
                    value={filters.servicio}
                    onChange={(e) => onFilterChange('servicio', e.target.value)}
                    aria-label="Filtrar por Servicio"
                    className="w-full lg:w-auto lg:min-w-[165px] px-2.5 py-1.5 sm:py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[11px] sm:text-xs font-semibold text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer"
                  >
                    <option value="">Servicio: Todos</option>
                    {servicioOptions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  {/* Estado */}
                  <select
                    value={filters.estado}
                    onChange={(e) => onFilterChange('estado', e.target.value)}
                    aria-label="Filtrar por Estado"
                    className="w-full lg:w-auto lg:min-w-[155px] px-2.5 py-1.5 sm:py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[11px] sm:text-xs font-semibold text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer"
                  >
                    <option value="">Estado: Todos</option>
                    {estadoOptions.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  {/* Responsable */}
                  <select
                    value={filters.responsable}
                    onChange={(e) => onFilterChange('responsable', e.target.value)}
                    aria-label="Filtrar por Responsable"
                    className="w-full lg:w-auto lg:min-w-[155px] px-2.5 py-1.5 sm:py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[11px] sm:text-xs font-semibold text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer"
                  >
                    <option value="">Responsable: Todos</option>
                    {responsableOptions.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>

                  {/* Search */}
                  <div className="col-span-2 sm:col-span-2 lg:flex-1 lg:min-w-[180px] relative">
                    <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={filters.search}
                      onChange={(e) => onFilterChange('search', e.target.value)}
                      placeholder="Buscar cliente, glosa, iniciativa..."
                      className="w-full pl-8 pr-3 py-1.5 sm:py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] sm:text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>

                  {/* Reset */}
                  <button
                    type="button"
                    onClick={onResetFilters}
                    title="Restablecer filtros globales"
                    className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] sm:text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Limpiar</span>
                  </button>
                </div>

                {/* Active filter summary tags */}
                {activeCount > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                    {activeFiltersList.map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => onFilterChange(f.key, '')}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] font-medium cursor-pointer"
                        title={`Quitar filtro ${f.label}`}
                      >
                        <span className="text-[var(--ink-muted)]">{f.label}:</span>
                        <span className="font-semibold max-w-[180px] truncate">{f.value}</span>
                        <X className="w-3 h-3 text-[var(--ink-muted)]" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 max-w-[1520px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 print:p-0 print:max-w-none print:mx-0">
          {children}
        </main>
      </div>
    </div>
  );
};
