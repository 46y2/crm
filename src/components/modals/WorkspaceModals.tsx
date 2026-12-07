import React, { useEffect, useRef, useState } from 'react';
import {
  Envelope as Mail,
  Whatsapp as MessageCircle,
  Upload,
  Person as UserIcon,
  Trash as Trash2,
  ArrowRepeat as Loader2,
  Gear,
  Plus,
  GripVertical,
  XLg as X,
  CalendarPlus,
  CheckCircle as CheckCircle2,
  ExclamationCircle as AlertCircle,
  BoxArrowUpRight as ExternalLink,
  People,
  ShieldCheck,
  PersonPlus,
  ListUl,
  Folder2Open,
  GeoAlt,
  Crosshair,
  Database,
  Send,
  CheckLg as Check,
  ClockHistory,
} from 'react-bootstrap-icons';
import {
  AppData,
  AuthorizedUserEntry,
  AuthorizedUserRole,
  AuthUser,
  CatalogColumn,
  Cliente,
  Contacto,
  DriveRootFolderConfig,
  Hito,
  NavViewId,
  Proyecto,
  RoadmapChannelId,
  RoadmapLaneId,
  RoadmapPreset,
  RoleProfile,
  RoleScope,
  SheetOptions,
  ThemeMode,
} from '../../types';
import { ConfirmDeleteModal, ModalShell } from '../ui/CardPrimitives';
import { AuditSettingsPanel } from './AuditSettingsPanel';
import {
  buildClienteSelectOptions,
  buildProyectoSelectOptions,
  DEFAULT_CATALOG_COLUMNS,
  DEFAULT_CATALOG_FALLBACKS,
  DEFAULT_DRIVE_ROOT_FOLDERS,
  getUserInitials,
  mergeSelectOptions,
  normalizeProfilePhotoUrl,
  ROADMAP_CHANNEL_OPTIONS,
  ROADMAP_LANE_OPTIONS,
  sanitizeHttpsUrl,
} from '../../services/api';
import {
  addCloudAuthorizedUser,
  createCloudDriveRootFolder,
  createCloudRoleProfile,
  deleteCloudAuthorizedUser,
  deleteCloudDriveRootFolder,
  deleteCloudRoleProfile,
  fetchAuthorizedUsers,
  fetchDriveRootFolders,
  geocodeLocationInput,
  sendCloudUserWelcomeEmail,
  updateCloudAuthorizedUserRole,
  updateCloudDriveRootFolder,
  updateCloudRoleProfile,
} from '../../services/cloudApi';

/* ============================================================================
   1. LOGIN MODAL WITH BOKEH PARTICLE CANVAS
============================================================================ */
interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeMode;
  onGoogleSignIn: () => Promise<void>;
  externalError?: string;
  onClearExternalError?: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  open,
  onClose,
  theme,
  onGoogleSignIn,
  externalError = '',
  onClearExternalError,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (open) {
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const pointer = { x: width * 0.5, y: height * 0.5, tx: width * 0.5, ty: height * 0.5, active: false };
    const handlePointerMove = (e: PointerEvent) => {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
      pointer.active = true;
    };
    const handlePointerLeave = () => {
      pointer.active = false;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);

    const darkPalette = [
      [191, 178, 234], // Lavender Outside
      [129, 140, 248], // Indigo glow
      [96, 165, 250],  // Cool sky
      [167, 139, 250], // Violet highlight accent
    ];
    const lightPalette = [
      [99, 102, 241],
      [124, 58, 237],
      [79, 70, 229],
      [139, 92, 246],
    ];
    const palette = theme === 'dark' ? darkPalette : lightPalette;

    type BokehParticle = {
      x: number;
      y: number;
      r: number;
      vx: number;
      vy: number;
      baseAlpha: number;
      pulseSpeed: number;
      pulsePhase: number;
      driftPhase: number;
      driftAmp: number;
      depth: number;
      tier: 'orb' | 'mid' | 'dust';
      rgb: number[];
    };

    const particles: BokehParticle[] = [
      // 18 large soft blurred bokeh orbs
      ...Array.from({ length: 18 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 34 + 22,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -(Math.random() * 0.16 + 0.05),
        baseAlpha: theme === 'dark' ? Math.random() * 0.12 + 0.06 : Math.random() * 0.09 + 0.04,
        pulseSpeed: Math.random() * 0.6 + 0.35,
        pulsePhase: Math.random() * Math.PI * 2,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: Math.random() * 0.25 + 0.12,
        depth: 0.25 + Math.random() * 0.25,
        tier: 'orb' as const,
        rgb: palette[Math.floor(Math.random() * 3)],
      })),
      // 36 mid glowing particles with soft radial blur
      ...Array.from({ length: 36 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 7 + 3.5,
        vx: (Math.random() - 0.5) * 0.36,
        vy: -(Math.random() * 0.28 + 0.08),
        baseAlpha: theme === 'dark' ? Math.random() * 0.38 + 0.2 : Math.random() * 0.24 + 0.12,
        pulseSpeed: Math.random() * 1.1 + 0.5,
        pulsePhase: Math.random() * Math.PI * 2,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: Math.random() * 0.35 + 0.15,
        depth: 0.5 + Math.random() * 0.35,
        tier: 'mid' as const,
        rgb: palette[Math.floor(Math.random() * palette.length)],
      })),
      // 28 crisp luminous motes
      ...Array.from({ length: 28 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 2 + 1,
        vx: (Math.random() - 0.5) * 0.45,
        vy: -(Math.random() * 0.34 + 0.12),
        baseAlpha: theme === 'dark' ? Math.random() * 0.55 + 0.28 : Math.random() * 0.3 + 0.15,
        pulseSpeed: Math.random() * 1.8 + 0.8,
        pulsePhase: Math.random() * Math.PI * 2,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: Math.random() * 0.4 + 0.18,
        depth: 0.85 + Math.random() * 0.35,
        tier: 'dust' as const,
        rgb: palette[Math.floor(Math.random() * palette.length)],
      })),
    ];

    const startTime = performance.now();

    const tick = (now: number) => {
      const t = (now - startTime) * 0.001;
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;

      const parallaxX = ((pointer.x - width * 0.5) / Math.max(width, 1)) * 18;
      const parallaxY = ((pointer.y - height * 0.5) / Math.max(height, 1)) * 18;

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = theme === 'dark' ? 'lighter' : 'source-over';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const swayX = Math.sin(t * 0.7 + p.driftPhase) * p.driftAmp;
        const swayY = Math.cos(t * 0.55 + p.driftPhase * 1.3) * (p.driftAmp * 0.45);

        p.x += p.vx + swayX;
        p.y += p.vy + swayY;

        // Subtle cursor gentle repulsion/swirl when pointer is active
        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 1 && distSq < 26000) {
            const force = (1 - Math.sqrt(distSq) / 161) * 0.28 * p.depth;
            p.x += (dx / Math.sqrt(distSq)) * force;
            p.y += (dy / Math.sqrt(distSq)) * force;
          }
        }

        const margin = p.r * 2 + 12;
        if (p.x < -margin) p.x = width + margin;
        if (p.x > width + margin) p.x = -margin;
        if (p.y < -margin) p.y = height + margin;
        if (p.y > height + margin) p.y = -margin;

        const pulse = 0.72 + 0.28 * Math.sin(t * p.pulseSpeed + p.pulsePhase);
        const alpha = p.baseAlpha * pulse;
        const radius = p.r * (0.94 + 0.08 * pulse);
        const drawX = p.x - parallaxX * p.depth;
        const drawY = p.y - parallaxY * p.depth;

        const [r, g, b] = p.rgb;

        if (p.tier === 'orb') {
          const grad = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, radius);
          grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha})`);
          grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${alpha * 0.45})`);
          grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.tier === 'mid') {
          const haloRadius = radius * 2.2;
          const grad = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, haloRadius);
          grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${Math.min(1, alpha * 1.15)})`);
          grad.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, ${alpha * 0.52})`);
          grad.addColorStop(0.7, `rgba(${r}, ${g}, ${b}, ${alpha * 0.14})`);
          grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(drawX, drawY, haloRadius, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const haloRadius = radius * 3.1;
          const grad = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, haloRadius);
          grad.addColorStop(0, `rgba(255, 255, 255, ${theme === 'dark' ? alpha * 0.95 : alpha * 0.5})`);
          grad.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, ${alpha * 0.7})`);
          grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(drawX, drawY, haloRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [open, theme]);

  if (!open) return null;

  const logoSrc =
    theme === 'dark'
      ? `${import.meta.env.BASE_URL}assets/aistudio/outside-logo-white_c11b21a9.png`
      : `${import.meta.env.BASE_URL}assets/aistudio/outside-logo-black_d7ddb54f.png`;

  const handleGoogleClick = async () => {
    if (loading) return;
    setError('');
    onClearExternalError?.();
    setLoading(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.');
    } finally {
      setLoading(false);
    }
  };

  const displayError = error || externalError;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 overflow-hidden ${
        theme === 'dark' ? 'bg-[#070910]' : 'bg-[#f3efe6]'
      }`}
    >
      {/* Ambient radial glow backdrop */}
      <div
        className={`pointer-events-none fixed inset-0 ${
          theme === 'dark'
            ? 'bg-[radial-gradient(circle_at_50%_42%,rgba(99,102,241,0.16),rgba(191,178,234,0.06)_36%,transparent_72%)]'
            : 'bg-[radial-gradient(circle_at_50%_42%,rgba(99,102,241,0.12),rgba(191,178,234,0.08)_40%,transparent_72%)]'
        }`}
      />
      <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none blur-[0.8px]" />
      <div className="relative z-10 w-full max-w-[400px] rounded-2xl bg-[var(--bg-surface)]/92 backdrop-blur-xl border border-[var(--border-strong)] px-6 py-7 shadow-[0_24px_80px_-16px_rgba(79,70,229,0.28)] space-y-5">
        <div className="flex flex-col items-center gap-2 pb-5 border-b border-[var(--border-subtle)]">
          <img
            src={logoSrc}
            alt="Outside Co."
            className={`h-14 w-auto object-contain ${theme === 'dark' ? 'mix-blend-screen' : 'mix-blend-multiply'}`}
          />
          <p className="text-[11px] text-[var(--ink-secondary)] text-center">
            Control de Gestión &amp; Google Workspace
          </p>
        </div>

        {displayError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
            {displayError}
          </div>
        )}

        <div className="space-y-4 text-xs">
          <p className="text-[var(--ink-secondary)] text-center leading-relaxed">
            Inicia sesión con tu cuenta de Google para activar la sincronización automática con{' '}
            <strong className="text-[var(--ink-primary)]">Gmail</strong>,{' '}
            <strong className="text-[var(--ink-primary)]">Google Drive</strong> y{' '}
            <strong className="text-[var(--ink-primary)]">Google Calendar</strong>.
          </p>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleGoogleClick}
              disabled={loading}
              className="gsi-material-button w-full max-w-[300px]"
            >
              <div className="gsi-material-button-state" />
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {loading ? 'Conectando...' : 'Ingresar con Google'}
                </span>
                <span style={{ display: 'none' }}>Ingresar con Google</span>
              </div>
            </button>
          </div>

          <div className="pt-2 flex items-center justify-center border-t border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)]">
            <button
              type="button"
              onClick={onClose}
              className="hover:text-[var(--ink-primary)] transition cursor-pointer font-medium"
            >
              Seguir en Demo local
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. EDIT PROFILE MODAL (CLIENT-SIDE IMAGE COMPRESSION <= 38KB OR DRIVE URL)
============================================================================ */
function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('No se pudo procesar la imagen.'));
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        let quality = 0.85;
        let out = canvas.toDataURL('image/jpeg', quality);
        while (out.length > 38000 && quality > 0.35) {
          quality -= 0.1;
          out = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(out);
      };
      img.onerror = () => reject(new Error('Imagen no válida.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Error leyendo archivo.'));
    reader.readAsDataURL(file);
  });
}

interface EditProfileModalProps {
  open: boolean;
  onClose: () => void;
  user: AuthUser;
  isLive: boolean;
  onSaveProfile: (
    nombre: string,
    fotoUrl: string,
    location?: {
      ubicacion: string;
      ubicacionLat?: number | null;
      ubicacionLng?: number | null;
    }
  ) => Promise<void>;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  open,
  onClose,
  user,
  isLive,
  onSaveProfile,
}) => {
  const [nombre, setNombre] = useState(user.nombre);
  const [fotoUrl, setFotoUrl] = useState(user.fotoUrl || '');
  const [ubicacion, setUbicacion] = useState(user.ubicacion || '');
  const [ubicacionLat, setUbicacionLat] = useState<number | null>(
    typeof user.ubicacionLat === 'number' ? user.ubicacionLat : null
  );
  const [ubicacionLng, setUbicacionLng] = useState<number | null>(
    typeof user.ubicacionLng === 'number' ? user.ubicacionLng : null
  );
  const [detectingGeo, setDetectingGeo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setNombre(user.nombre);
      setFotoUrl(user.fotoUrl || '');
      setUbicacion(user.ubicacion || '');
      setUbicacionLat(typeof user.ubicacionLat === 'number' ? user.ubicacionLat : null);
      setUbicacionLng(typeof user.ubicacionLng === 'number' ? user.ubicacionLng : null);
      setDetectingGeo(false);
      setError('');
    }
  }, [open, user]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setFotoUrl(dataUrl);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error procesando imagen');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDetectCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Tu navegador no soporta geolocalización. Escribe tu ciudad manualmente.');
      return;
    }
    setError('');
    setDetectingGeo(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        try {
          const resolved = await geocodeLocationInput({ lat, lng });
          setUbicacion(resolved.label);
          setUbicacionLat(resolved.lat);
          setUbicacionLng(resolved.lng);
        } catch {
          setUbicacion(`${lat.toFixed(2)}, ${lng.toFixed(2)}`);
          setUbicacionLat(lat);
          setUbicacionLng(lng);
        } finally {
          setDetectingGeo(false);
        }
      },
      (geoErr) => {
        setDetectingGeo(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setError('Permiso de ubicación denegado. Ingresa tu ciudad manualmente (ej. Santiago, Chile).');
        } else {
          setError('No se pudo obtener tu ubicación actual. Ingresa tu ciudad manualmente.');
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const norm = normalizeProfilePhotoUrl(fotoUrl);
    if (norm === null) {
      setError('Ingresa una URL https:// válida o sube una foto desde tu PC.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSaveProfile(nombre.trim(), norm, {
        ubicacion: ubicacion.trim(),
        ubicacionLat,
        ubicacionLng,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar perfil');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell open={open} onClose={onClose} title="Editar Perfil" subtitle={user.email}>
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="flex items-center gap-4">
          {fotoUrl ? (
            <img
              src={fotoUrl}
              alt={nombre}
              className="w-15 h-15 rounded-2xl object-cover border border-[var(--border-strong)] shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-[#BFB2EA] flex items-center justify-center text-lg font-extrabold shrink-0">
              {getUserInitials(nombre)}
            </div>
          )}
          <div className="space-y-2 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600/15 text-indigo-600 dark:text-[#BFB2EA] font-semibold cursor-pointer hover:bg-indigo-600/25">
                {uploadingPhoto ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{uploadingPhoto ? 'Subiendo...' : 'Subir foto PC'}</span>
                <input type="file" accept="image/*" disabled={uploadingPhoto} className="hidden" onChange={handleFile} />
              </label>
              {fotoUrl && (
                <button
                  type="button"
                  onClick={() => setConfirmRemovePhoto(true)}
                  title="Quitar foto"
                  aria-label="Quitar foto"
                  className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-[11px] text-[var(--ink-muted)]">
              También puedes pegar un enlace https:// de Google Drive.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Nombre completo</label>
          <div className="relative">
            <UserIcon className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
            Ubicación geográfica (para clima de hoy)
          </label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <GeoAlt className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={ubicacion}
                onChange={(e) => {
                  setUbicacion(e.target.value);
                  setUbicacionLat(null);
                  setUbicacionLng(null);
                }}
                placeholder="Ej. Santiago, Chile o Providencia, Chile"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="button"
              disabled={detectingGeo || saving}
              onClick={handleDetectCurrentLocation}
              title="Detectar mi ubicación actual del navegador"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-well)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] font-semibold cursor-pointer disabled:opacity-60 shrink-0"
            >
              {detectingGeo ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Crosshair className="w-3.5 h-3.5 shrink-0 text-indigo-500 dark:text-[#BFB2EA]" />
              )}
              <span className="hidden sm:inline">{detectingGeo ? 'Detectando...' : 'Usar actual'}</span>
            </button>
          </div>
          {ubicacionLat !== null && ubicacionLng !== null ? (
            <div className="flex items-center justify-between mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
              <span className="tabular-nums">
                Coordenadas listas ({ubicacionLat.toFixed(2)}, {ubicacionLng.toFixed(2)})
              </span>
              <button
                type="button"
                onClick={() => {
                  setUbicacion('');
                  setUbicacionLat(null);
                  setUbicacionLng(null);
                }}
                className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] underline cursor-pointer"
              >
                Limpiar
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-[var(--ink-muted)] mt-1">
              Ingresa ciudad y país para mostrar el ícono y temperatura máxima/mínima en la barra superior.
            </p>
          )}
        </div>

        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">URL de Foto (opcional)</label>
          <input
            type="text"
            value={fotoUrl}
            onChange={(e) => setFotoUrl(e.target.value)}
            placeholder="https://drive.google.com/file/d/.../view"
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
          <span className="text-[11px] text-[var(--ink-muted)]">
            {isLive ? 'Cuenta conectada con Google' : 'Perfil local Demo'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || uploadingPhoto || detectingGeo}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
              <span>{saving ? 'Guardando...' : 'Guardar Perfil'}</span>
            </button>
          </div>
        </div>
      </form>
      <ConfirmDeleteModal
        open={confirmRemovePhoto}
        onClose={() => setConfirmRemovePhoto(false)}
        itemLabel="Foto de perfil"
        onConfirm={() => {
          setFotoUrl('');
        }}
      />
    </ModalShell>
  );
};

/* ============================================================================
   5. SEND EMAIL MODAL
============================================================================ */
interface SendEmailModalProps {
  open: boolean;
  onClose: () => void;
  initialCliente?: string;
  initialProyectoId?: string;
  initialClienteId?: string;
  initialContactoId?: string;
  clientes: Cliente[];
  contactos?: Contacto[];
  proyectos: Proyecto[];
  onSendEmail: (payload: {
    cliente: string;
    proyecto: string;
    to: string;
    cc: string;
    subject: string;
    body: string;
    proximaAccion: string;
    sendToRoadmap?: boolean;
  }) => Promise<void>;
}

export const SendEmailModal: React.FC<SendEmailModalProps> = ({
  open,
  onClose,
  initialCliente = '',
  initialProyectoId = '',
  initialClienteId = '',
  initialContactoId = '',
  clientes,
  contactos = [],
  proyectos,
  onSendEmail,
}) => {
  const [selectedContactId, setSelectedContactId] = useState('');
  const [cliente, setCliente] = useState('');
  const [proyecto, setProyecto] = useState('');
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [proximaAccion, setProximaAccion] = useState('');
  const [sendToRoadmap, setSendToRoadmap] = useState(false);
  const [sending, setSending] = useState(false);

  const contactOptions = React.useMemo(() => {
    const list = contactos.map((ct) => ({
      id: ct.id,
      clienteId: ct.clienteId || '',
      empresa: ct.empresa,
      nombre: ct.nombre,
      cargo: ct.cargo,
      email: ct.email,
      esPrincipal: Boolean(ct.esPrincipal),
    }));
    clientes.forEach((c) => {
      const hasAny = list.some(
        (x) => x.clienteId === c.id || x.empresa.toLowerCase() === c.empresa.toLowerCase()
      );
      if (!hasAny && (c.contacto || c.email)) {
        list.push({
          id: c.id,
          clienteId: c.id,
          empresa: c.empresa,
          nombre: c.contacto || c.empresa,
          cargo: c.cargo || '',
          email: c.email,
          esPrincipal: true,
        });
      }
    });
    return list;
  }, [contactos, clientes]);

  useEffect(() => {
    if (!open) return;
    const matchCliObj =
      (initialClienteId ? clientes.find((c) => c.id === initialClienteId) : null) ||
      (initialCliente
        ? clientes.find((c) => c.empresa.toLowerCase() === initialCliente.toLowerCase())
        : null) ||
      null;
    const targetEmpresa = matchCliObj?.empresa || initialCliente || '';
    const matchContact =
      (initialContactoId ? contactOptions.find((x) => x.id === initialContactoId) : null) ||
      (initialClienteId
        ? contactOptions.find((x) => x.clienteId === initialClienteId && x.esPrincipal) ||
          contactOptions.find((x) => x.clienteId === initialClienteId)
        : null) ||
      (targetEmpresa
        ? contactOptions.find(
            (x) => x.empresa.toLowerCase() === targetEmpresa.toLowerCase() && x.esPrincipal
          ) ||
          contactOptions.find((x) => x.empresa.toLowerCase() === targetEmpresa.toLowerCase())
        : null) ||
      contactOptions[0] ||
      null;

    const matchProy = initialProyectoId ? proyectos.find((p) => p.id === initialProyectoId) : null;

    setSelectedContactId(matchContact?.id || '');
    setCliente(matchContact?.empresa || targetEmpresa || '');
    setTo(matchContact?.email || matchCliObj?.email || '');
    setProyecto(matchProy ? `${matchProy.id} · ${matchProy.iniciativa}` : initialProyectoId || '');
    setCc('');
    setSubject(
      matchProy
        ? `[Outside Co.] Seguimiento ${matchProy.iniciativa}`
        : `[Outside Co.] Seguimiento ${matchContact?.empresa || targetEmpresa || 'Proyecto'}`
    );
    setBody(
      `Hola ${matchContact?.nombre || matchCliObj?.contacto || ''},\n\nTe comparto actualización de próximos pasos.\n\nSaludos,\nEquipo Outside Co.`
    );
    setProximaAccion(matchProy?.proximoPaso || 'Confirmar recepción y próximos pasos');
    setSendToRoadmap(false);
  }, [open, initialCliente, initialProyectoId, initialClienteId, initialContactoId, clientes, contactOptions, proyectos]);

  const handleContactChange = (cid: string) => {
    setSelectedContactId(cid);
    const c = contactOptions.find((x) => x.id === cid);
    if (c) {
      setCliente(c.empresa);
      setTo(c.email);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await onSendEmail({ cliente, proyecto, to, cc, subject, body, proximaAccion, sendToRoadmap });
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Enviar Correo & Registrar en Bitácora"
      subtitle="Se enviará desde tu cuenta Gmail conectada · Bitácora Outside Co."
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Contacto CRM</label>
            <select
              value={selectedContactId}
              onChange={(e) => handleContactChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              <option value="">Seleccionar contacto...</option>
              {contactOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.empresa} — {c.nombre}
                  {c.cargo ? ` (${c.cargo})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Proyecto asociado</label>
            <select
              value={proyecto}
              onChange={(e) => setProyecto(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              <option value="">— Sin proyecto específico —</option>
              {(cliente
                ? proyectos.filter((p) => p.cliente.trim().toLowerCase() === cliente.trim().toLowerCase())
                : proyectos
              ).map((p) => {
                const label = `${p.id} · ${p.iniciativa}`;
                return (
                  <option key={p.id} value={label}>
                    {label}
                  </option>
                );
              })}
              {proyecto &&
                !(cliente
                  ? proyectos.filter((p) => p.cliente.trim().toLowerCase() === cliente.trim().toLowerCase())
                  : proyectos
                ).some((p) => `${p.id} · ${p.iniciativa}` === proyecto || p.id === proyecto) && (
                  <option value={proyecto}>{proyecto}</option>
                )}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Para (Email)</label>
            <input
              type="email"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">CC (opcional)</label>
            <input
              type="text"
              value={cc}
              onChange={(e) => setCc(e.target.value)}
              placeholder="equipo@outsidecompany.cl"
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Asunto</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
          />
        </div>

        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Mensaje</label>
          <textarea
            rows={4}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
          />
        </div>

        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Próxima acción</label>
          <input
            type="text"
            value={proximaAccion}
            onChange={(e) => setProximaAccion(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
          />
        </div>

        <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={sendToRoadmap}
            onChange={(e) => setSendToRoadmap(e.target.checked)}
            className="rounded border-[var(--border-strong)] accent-indigo-600"
          />
          <CalendarPlus className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA] shrink-0" />
          <span className="font-semibold text-[var(--ink-primary)]">
            Enviar también al Roadmap / Cronograma / Tabla
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] font-semibold cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
          >
            {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : <Mail className="w-3.5 h-3.5 shrink-0" />}
            <span>{sending ? 'Enviando...' : 'Enviar y Registrar'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ============================================================================
   6. SEND WHATSAPP MODAL
============================================================================ */
interface SendWhatsAppModalProps {
  open: boolean;
  onClose: () => void;
  initialCliente?: string;
  initialProyectoId?: string;
  initialClienteId?: string;
  initialContactoId?: string;
  clientes: Cliente[];
  contactos?: Contacto[];
  proyectos: Proyecto[];
  onLogWhatsApp: (payload: {
    cliente: string;
    proyecto: string;
    phone: string;
    message: string;
    proximaAccion: string;
    sendToRoadmap?: boolean;
  }) => Promise<void>;
}

export const SendWhatsAppModal: React.FC<SendWhatsAppModalProps> = ({
  open,
  onClose,
  initialCliente = '',
  initialProyectoId = '',
  initialClienteId = '',
  initialContactoId = '',
  clientes,
  contactos = [],
  proyectos,
  onLogWhatsApp,
}) => {
  const [selectedContactId, setSelectedContactId] = useState('');
  const [cliente, setCliente] = useState('');
  const [proyecto, setProyecto] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [proximaAccion, setProximaAccion] = useState('');
  const [sendToRoadmap, setSendToRoadmap] = useState(false);
  const [saving, setSaving] = useState(false);

  const contactOptions = React.useMemo(() => {
    const list = contactos.map((ct) => ({
      id: ct.id,
      clienteId: ct.clienteId || '',
      empresa: ct.empresa,
      nombre: ct.nombre,
      cargo: ct.cargo,
      telefono: ct.telefono,
      esPrincipal: Boolean(ct.esPrincipal),
    }));
    clientes.forEach((c) => {
      const hasAny = list.some(
        (x) => x.clienteId === c.id || x.empresa.toLowerCase() === c.empresa.toLowerCase()
      );
      if (!hasAny && (c.contacto || c.telefono)) {
        list.push({
          id: c.id,
          clienteId: c.id,
          empresa: c.empresa,
          nombre: c.contacto || c.empresa,
          cargo: c.cargo || '',
          telefono: c.telefono,
          esPrincipal: true,
        });
      }
    });
    return list;
  }, [contactos, clientes]);

  useEffect(() => {
    if (!open) return;
    const matchCliObj =
      (initialClienteId ? clientes.find((c) => c.id === initialClienteId) : null) ||
      (initialCliente
        ? clientes.find((c) => c.empresa.toLowerCase() === initialCliente.toLowerCase())
        : null) ||
      null;
    const targetEmpresa = matchCliObj?.empresa || initialCliente || '';
    const matchContact =
      (initialContactoId ? contactOptions.find((x) => x.id === initialContactoId) : null) ||
      (initialClienteId
        ? contactOptions.find((x) => x.clienteId === initialClienteId && x.esPrincipal) ||
          contactOptions.find((x) => x.clienteId === initialClienteId)
        : null) ||
      (targetEmpresa
        ? contactOptions.find(
            (x) => x.empresa.toLowerCase() === targetEmpresa.toLowerCase() && x.esPrincipal
          ) ||
          contactOptions.find((x) => x.empresa.toLowerCase() === targetEmpresa.toLowerCase())
        : null) ||
      contactOptions[0] ||
      null;

    const matchProy = initialProyectoId ? proyectos.find((p) => p.id === initialProyectoId) : null;

    setSelectedContactId(matchContact?.id || '');
    setCliente(matchContact?.empresa || targetEmpresa || '');
    setPhone(matchContact?.telefono || matchCliObj?.telefono || '');
    setProyecto(matchProy ? `${matchProy.id} · ${matchProy.iniciativa}` : initialProyectoId || '');
    setMessage(
      `Hola ${matchContact?.nombre || matchCliObj?.contacto || ''}, te escribo desde Outside Co. respecto a ${
        matchProy?.iniciativa || matchContact?.empresa || targetEmpresa || 'nuestro proyecto'
      }.`
    );
    setProximaAccion(matchProy?.proximoPaso || 'Esperar confirmación por WhatsApp');
    setSendToRoadmap(false);
  }, [open, initialCliente, initialProyectoId, initialClienteId, initialContactoId, clientes, contactOptions, proyectos]);

  const handleContactChange = (cid: string) => {
    setSelectedContactId(cid);
    const c = contactOptions.find((x) => x.id === cid);
    if (c) {
      setCliente(c.empresa);
      setPhone(c.telefono);
    }
  };

  const digits = phone.replace(/[^\d]/g, '');
  const waHref = digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : '#';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onLogWhatsApp({ cliente, proyecto, phone, message, proximaAccion, sendToRoadmap });
      if (digits) {
        const a = document.createElement('a');
        a.href = waHref;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Mensaje WhatsApp & Bitácora"
      subtitle="Mensajería directa Outside Co."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Contacto CRM</label>
            <select
              value={selectedContactId}
              onChange={(e) => handleContactChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              <option value="">Seleccionar...</option>
              {contactOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.empresa} — {c.nombre}
                  {c.cargo ? ` (${c.cargo})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Teléfono WhatsApp</label>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+56 9 ..."
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Mensaje</label>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
          />
        </div>

        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Próxima acción</label>
          <input
            type="text"
            value={proximaAccion}
            onChange={(e) => setProximaAccion(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
          />
        </div>

        <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={sendToRoadmap}
            onChange={(e) => setSendToRoadmap(e.target.checked)}
            className="rounded border-[var(--border-strong)] accent-indigo-600"
          />
          <CalendarPlus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="font-semibold text-[var(--ink-primary)]">
            Enviar también al Roadmap / Cronograma / Tabla
          </span>
        </label>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
          {digits ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir chat</span>
            </a>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{saving ? 'Guardando...' : 'Abrir WA y Registrar'}</span>
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};

/* ============================================================================
   7. CONFIGURACIÓN DE VARIABLES & CATÁLOGO (TODAS LAS COLUMNAS A–L+)
============================================================================ */
type CatalogKey = keyof Required<SheetOptions>;

const CATALOG_HINTS: Record<string, string> = {
  lineas: 'Opciones de Línea de Servicio para proyectos y filtros.',
  etapas: 'Etapas del Framework Outside para tablero y seguimiento.',
  estados: 'Estados comerciales/operativos del portafolio.',
  prioridades: 'Niveles de prioridad para iniciativas.',
  responsables: 'Nombres exactos permitidos en Proyectos, Clientes y Bitácora.',
  tiposEvento: 'Tipos de reunión y evento en Calendario & Hitos.',
  canales: 'Canales de comunicación registrados en Bitácora.',
  categoriasDoc: 'Categorías documentales en Entregables & Drive.',
  estadosDoc: 'Estados de revisión y aprobación de entregables.',
  estadosHito: 'Estados permitidos para hitos y reuniones del roadmap.',
  estadosCobranza: 'Estados de cobranza para Proyectos y Tesorería.',
  tiposDocumento: 'Tipos de documento tributario / presupuesto en Tesorería.',
  tiposPago: 'Medios o formas de pago en Tesorería.',
  bancos: 'Bancos de abono disponibles en Tesorería.',
  tiposRelacion: 'Tipos de relación comercial en Clientes.',
  estadosCuenta: 'Estados de cuenta disponibles en Clientes.',
  ubicaciones: 'Salas, modalidades o ubicaciones de reunión.',
};

const MODULE_META: Array<{ id: NavViewId; label: string; desc: string }> = [
  { id: 'dashboard', label: 'Dashboard', desc: 'KPIs, pipeline comercial y engagement' },
  { id: 'proyectos', label: 'Proyectos', desc: 'Tablero Kanban, cartera y entregables' },
  { id: 'clientes', label: 'Clientes & Contactos', desc: 'Cuentas, contactos y mensajes directos' },
  { id: 'comunicaciones', label: 'Comunicaciones', desc: 'Bitácora CRM y bandeja "A revisar"' },
  { id: 'entregables', label: 'Entregables & Drive', desc: 'Repositorio documental y Drive' },
  { id: 'calendario', label: 'Calendario & Hitos', desc: 'Cronograma operativo y roadmap' },
  { id: 'finanzas', label: 'Finanzas & Pagos', desc: 'Tesorería, honorarios y montos ($)' },
];

const FALLBACK_ROLE_PROFILES: RoleProfile[] = [
  {
    id: 'Admin',
    name: 'Admin',
    description: 'Control total del CRM, finanzas, carpetas, usuarios y perfiles.',
    isSystem: true,
    isAdmin: true,
    scope: 'all',
    canViewCompanyInbox: true,
    modules: ['dashboard', 'proyectos', 'clientes', 'comunicaciones', 'entregables', 'calendario', 'finanzas'],
    allowedFolders: ['clientes', 'legal', 'biblioteca'],
  },
  {
    id: 'Consultor',
    name: 'Consultor',
    description: 'Acceso operativo a proyectos, carpetas y clientes sin información financiera.',
    isSystem: true,
    isAdmin: false,
    scope: 'all',
    canViewCompanyInbox: false,
    modules: ['dashboard', 'proyectos', 'clientes', 'comunicaciones', 'entregables', 'calendario'],
    allowedFolders: ['clientes', 'legal', 'biblioteca'],
  },
  {
    id: 'Ejecutivo',
    name: 'Ejecutivo',
    description: 'Solo proyectos asignados o gestionados, sin información financiera.',
    isSystem: true,
    isAdmin: false,
    scope: 'assigned',
    canViewCompanyInbox: true,
    modules: ['dashboard', 'proyectos', 'clientes', 'comunicaciones', 'entregables', 'calendario'],
    allowedFolders: ['clientes', 'biblioteca'],
  },
];

export type SettingsMenuTab = 'catalog' | 'folders' | 'users' | 'profiles' | 'workspace' | 'audit';

interface VariablesModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: SettingsMenuTab;
  sheetOptions?: SheetOptions;
  catalogColumns?: CatalogColumn[];
  isLiveConnected: boolean;
  isAuthenticated?: boolean;
  authUser?: AuthUser | null;
  hasWorkspaceToken?: boolean;
  onReconnectWorkspace?: () => Promise<void>;
  onOpenLogin?: () => void;
  onSaveCatalog: (payload: { columns: CatalogColumn[]; sheetOptions: SheetOptions }) => Promise<void>;
  onRefreshAccess?: () => Promise<void>;
  onNotify?: (message: string, type?: 'success' | 'warning' | 'info' | 'error') => void;
}

interface CatalogDraftItem {
  id: string;
  value: string;
}

interface CatalogDraftColumn {
  uid: string;
  colIndex: number;
  colLetter: string;
  header: string;
  key?: string;
  items: CatalogDraftItem[];
}

function colIndexToLetterClient(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export const VariablesModal: React.FC<VariablesModalProps> = ({
  open,
  onClose,
  initialTab = 'catalog',
  sheetOptions,
  catalogColumns,
  isLiveConnected,
  isAuthenticated = false,
  authUser = null,
  hasWorkspaceToken = false,
  onReconnectWorkspace,
  onOpenLogin,
  onSaveCatalog,
  onRefreshAccess,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsMenuTab>(initialTab);
  const [reconnectingWorkspace, setReconnectingWorkspace] = useState(false);
  const [workspaceFeedback, setWorkspaceFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [columns, setColumns] = useState<CatalogDraftColumn[]>([]);
  const [activeUid, setActiveUid] = useState<string>('');
  const [newItemText, setNewItemText] = useState('');
  const [addingColOpen, setAddingColOpen] = useState(false);
  const [newColHeader, setNewColHeader] = useState('');
  const [saving, setSaving] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // Authorized users, Drive root folders & profiles management state
  const [authUsersList, setAuthUsersList] = useState<AuthorizedUserEntry[]>([]);
  const [roleProfiles, setRoleProfiles] = useState<RoleProfile[]>(FALLBACK_ROLE_PROFILES);
  const [profileDrafts, setProfileDrafts] = useState<Record<string, RoleProfile>>({});
  const [savingProfileId, setSavingProfileId] = useState<string | null>(null);
  const [newProfileOpen, setNewProfileOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileDesc, setNewProfileDesc] = useState('');
  const [newProfileScope, setNewProfileScope] = useState<RoleScope>('assigned');
  const [newProfileCompanyInbox, setNewProfileCompanyInbox] = useState(false);
  const [newProfileCanUseAgent, setNewProfileCanUseAgent] = useState(false);
  const [newProfileModules, setNewProfileModules] = useState<NavViewId[]>([
    'dashboard',
    'proyectos',
    'clientes',
    'comunicaciones',
    'entregables',
    'calendario',
  ]);
  const [newProfileFolders, setNewProfileFolders] = useState<string[]>(['clientes', 'biblioteca']);
  const [creatingProfile, setCreatingProfile] = useState(false);
  const [confirmDeleteProfileId, setConfirmDeleteProfileId] = useState<string | null>(null);

  // Drive root folders state
  const [driveFoldersList, setDriveFoldersList] = useState<DriveRootFolderConfig[]>(
    DEFAULT_DRIVE_ROOT_FOLDERS
  );
  const [folderDrafts, setFolderDrafts] = useState<
    Record<string, { name: string; description: string; driveUrlOrId: string; allowedProfileIds: string[] }>
  >({});
  const [savingFolderId, setSavingFolderId] = useState<string | null>(null);
  const [confirmDeleteFolderId, setConfirmDeleteFolderId] = useState<string | null>(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');
  const [newFolderDriveInput, setNewFolderDriveInput] = useState('');
  const [newFolderProfiles, setNewFolderProfiles] = useState<string[]>(['Admin', 'Consultor']);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [folderError, setFolderError] = useState('');

  const [isUserAdmin, setIsUserAdmin] = useState(false);
  const [currentAuthEmail, setCurrentAuthEmail] = useState('');
  const [loadingAuthUsers, setLoadingAuthUsers] = useState(false);
  const [authUsersError, setAuthUsersError] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserNombre, setNewUserNombre] = useState('');
  const [newUserRol, setNewUserRol] = useState<AuthorizedUserRole>('Consultor');
  const [savingAuthUser, setSavingAuthUser] = useState(false);
  const [confirmRemoveEmail, setConfirmRemoveEmail] = useState<string | null>(null);
  const [sendWelcomeOnAdd, setSendWelcomeOnAdd] = useState(true);
  const [welcomeTargetUser, setWelcomeTargetUser] = useState<AuthorizedUserEntry | null>(null);

  const itemSeqRef = useRef(1);
  const colSeqRef = useRef(1);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const columnsRef = useRef(columns);
  columnsRef.current = columns;
  const activeUidRef = useRef(activeUid);
  activeUidRef.current = activeUid;

  const makeDraftItems = (values: string[]): CatalogDraftItem[] =>
    values.map((value) => ({
      id: `var-${itemSeqRef.current++}`,
      value,
    }));

  const applyFoldersAndProfilesState = (
    nextFolders: DriveRootFolderConfig[],
    nextProfiles: RoleProfile[]
  ) => {
    const folderList = nextFolders.length > 0 ? nextFolders : DEFAULT_DRIVE_ROOT_FOLDERS;
    const profileList = nextProfiles.length > 0 ? nextProfiles : FALLBACK_ROLE_PROFILES;

    setDriveFoldersList(folderList);
    setRoleProfiles(profileList);

    const pDrafts: Record<string, RoleProfile> = {};
    profileList.forEach((p) => {
      pDrafts[p.id] = {
        ...p,
        modules: [...p.modules],
        allowedFolders: p.isAdmin
          ? folderList.map((f) => f.id)
          : [...(p.allowedFolders || [])],
      };
    });
    setProfileDrafts(pDrafts);

    const fDrafts: Record<
      string,
      { name: string; description: string; driveUrlOrId: string; allowedProfileIds: string[] }
    > = {};
    folderList.forEach((f) => {
      const allowedProfileIds = profileList
        .filter((p) => p.isAdmin || (p.allowedFolders || []).includes(f.id))
        .map((p) => p.id);
      fDrafts[f.id] = {
        name: f.name,
        description: f.description || '',
        driveUrlOrId: f.driveUrl || f.driveFolderId || '',
        allowedProfileIds,
      };
    });
    setFolderDrafts(fDrafts);
  };

  useEffect(() => {
    if (!open) return;

    let built: CatalogDraftColumn[] = [];
    if (catalogColumns && catalogColumns.length > 0) {
      built = catalogColumns.map((col, idx) => ({
        uid: `col-${colSeqRef.current++}`,
        colIndex: col.colIndex ?? idx,
        colLetter: col.colLetter || colIndexToLetterClient(col.colIndex ?? idx),
        header: col.header,
        key: col.key,
        items: makeDraftItems(col.values || []),
      }));
    } else {
      built = DEFAULT_CATALOG_COLUMNS.map((def, idx) => {
        const fromSheet = (sheetOptions?.[def.key] || []).map((v) => v.trim()).filter(Boolean);
        const list = fromSheet.length > 0 ? Array.from(new Set(fromSheet)) : [...DEFAULT_CATALOG_FALLBACKS[def.key]];
        return {
          uid: `col-${colSeqRef.current++}`,
          colIndex: idx,
          colLetter: def.colLetter,
          header: def.header,
          key: def.key,
          items: makeDraftItems(list),
        };
      });
    }

    setColumns(built);
    setActiveUid(built[0]?.uid || '');
    setNewItemText('');
    setAddingColOpen(false);
    setNewColHeader('');
    setDraggingId(null);
    setActiveTab(initialTab || 'catalog');
    setWorkspaceFeedback(null);
    setAuthUsersError('');
    setFolderError('');
    setNewUserEmail('');
    setNewUserNombre('');
    setNewUserRol('Consultor');
    setConfirmRemoveEmail(null);
    setSendWelcomeOnAdd(true);
    setWelcomeTargetUser(null);
    setNewProfileOpen(false);
    setNewProfileName('');
    setNewProfileDesc('');
    setNewProfileScope('assigned');
    setNewProfileCompanyInbox(false);
    setNewProfileCanUseAgent(false);
    setNewProfileModules(['dashboard', 'proyectos', 'clientes', 'comunicaciones', 'entregables', 'calendario']);
    setNewProfileFolders(['clientes', 'biblioteca']);
    setConfirmDeleteProfileId(null);
    setNewFolderOpen(false);
    setNewFolderName('');
    setNewFolderDesc('');
    setNewFolderDriveInput('');
    setNewFolderProfiles(['Admin', 'Consultor']);
    setConfirmDeleteFolderId(null);
  }, [open, initialTab, catalogColumns, sheetOptions]);

  useEffect(() => {
    if (!open || !isAuthenticated) {
      if (!isAuthenticated) {
        setAuthUsersList([]);
        applyFoldersAndProfilesState(DEFAULT_DRIVE_ROOT_FOLDERS, FALLBACK_ROLE_PROFILES);
        setIsUserAdmin(false);
        setCurrentAuthEmail('');
      }
      return;
    }
    let cancelled = false;
    setLoadingAuthUsers(true);
    setAuthUsersError('');
    setFolderError('');
    Promise.all([fetchAuthorizedUsers(), fetchDriveRootFolders()])
      .then(([usersRes, foldersRes]) => {
        if (cancelled) return;
        setAuthUsersList(usersRes.users);
        const nextProfiles =
          usersRes.profiles && usersRes.profiles.length > 0
            ? usersRes.profiles
            : foldersRes.profiles && foldersRes.profiles.length > 0
            ? foldersRes.profiles
            : FALLBACK_ROLE_PROFILES;
        const nextFolders =
          foldersRes.folders && foldersRes.folders.length > 0
            ? foldersRes.folders
            : DEFAULT_DRIVE_ROOT_FOLDERS;
        applyFoldersAndProfilesState(nextFolders, nextProfiles);
        setIsUserAdmin(usersRes.isAdmin);
        setCurrentAuthEmail(usersRes.currentEmail);
      })
      .catch((err) => {
        if (cancelled) return;
        setAuthUsersError(
          err instanceof Error ? err.message : 'No se pudo cargar la configuración de accesos.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingAuthUsers(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, isAuthenticated]);

  const activeColumn = columns.find((c) => c.uid === activeUid) || columns[0] || null;
  const currentList = activeColumn?.items || [];
  const activeHint =
    (activeColumn?.key && CATALOG_HINTS[activeColumn.key]) ||
    'Valores configurados para esta columna en Parámetros & Catálogo.';

  const handleAddColumn = () => {
    const header = newColHeader.trim();
    if (!header) return;
    const existing = columns.find((c) => c.header.toLowerCase() === header.toLowerCase());
    if (existing) {
      setActiveUid(existing.uid);
      setNewColHeader('');
      setAddingColOpen(false);
      return;
    }
    const nextIdx = columns.reduce((max, c) => Math.max(max, c.colIndex), -1) + 1;
    const newCol: CatalogDraftColumn = {
      uid: `col-${colSeqRef.current++}`,
      colIndex: nextIdx,
      colLetter: colIndexToLetterClient(nextIdx),
      header,
      items: [],
    };
    setColumns((prev) => [...prev, newCol]);
    setActiveUid(newCol.uid);
    setNewColHeader('');
    setAddingColOpen(false);
  };

  const handleAddItem = () => {
    if (!activeColumn) return;
    const val = newItemText.trim();
    if (!val) return;
    if (currentList.some((x) => x.value.toLowerCase() === val.toLowerCase())) {
      setNewItemText('');
      return;
    }
    setColumns((prev) =>
      prev.map((col) =>
        col.uid === activeColumn.uid
          ? { ...col, items: [...col.items, { id: `var-${itemSeqRef.current++}`, value: val }] }
          : col
      )
    );
    setNewItemText('');
  };

  const handleUpdateItem = (itemId: string, nextVal: string) => {
    if (!activeColumn) return;
    setColumns((prev) =>
      prev.map((col) =>
        col.uid === activeColumn.uid
          ? {
              ...col,
              items: col.items.map((item) => (item.id === itemId ? { ...item, value: nextVal } : item)),
            }
          : col
      )
    );
  };

  const handleMoveItem = (index: number, dir: -1 | 1) => {
    if (!activeColumn) return;
    const target = index + dir;
    if (target < 0 || target >= currentList.length) return;
    setColumns((prev) =>
      prev.map((col) => {
        if (col.uid !== activeColumn.uid) return col;
        const copy = [...col.items];
        const [moved] = copy.splice(index, 1);
        copy.splice(target, 0, moved);
        return { ...col, items: copy };
      })
    );
  };

  const handleDeleteItem = (itemId: string) => {
    if (!activeColumn) return;
    setColumns((prev) =>
      prev.map((col) =>
        col.uid === activeColumn.uid
          ? { ...col, items: col.items.filter((item) => item.id !== itemId) }
          : col
      )
    );
  };

  const handleStartDrag = (e: React.PointerEvent<HTMLButtonElement>, itemId: string) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    setDraggingId(itemId);

    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'grabbing';

    const onPointerMove = (moveEvent: PointerEvent) => {
      const container = listContainerRef.current;
      if (container) {
        const containerRect = container.getBoundingClientRect();
        if (moveEvent.clientY < containerRect.top + 24) {
          container.scrollTop -= 8;
        } else if (moveEvent.clientY > containerRect.bottom - 24) {
          container.scrollTop += 8;
        }
      }

      const targetUid = activeUidRef.current;
      const col = columnsRef.current.find((c) => c.uid === targetUid);
      if (!col) return;
      const list = col.items;
      const currentIndex = list.findIndex((x) => x.id === itemId);
      if (currentIndex < 0) return;

      let targetIndex = currentIndex;

      if (currentIndex > 0) {
        const prevItem = list[currentIndex - 1];
        const prevEl = rowRefs.current[prevItem.id];
        if (prevEl) {
          const rect = prevEl.getBoundingClientRect();
          if (moveEvent.clientY < rect.top + rect.height * 0.5) {
            targetIndex = currentIndex - 1;
          }
        }
      }

      if (targetIndex === currentIndex && currentIndex < list.length - 1) {
        const nextItem = list[currentIndex + 1];
        const nextEl = rowRefs.current[nextItem.id];
        if (nextEl) {
          const rect = nextEl.getBoundingClientRect();
          if (moveEvent.clientY > rect.top + rect.height * 0.5) {
            targetIndex = currentIndex + 1;
          }
        }
      }

      if (targetIndex !== currentIndex) {
        setColumns((prev) =>
          prev.map((c) => {
            if (c.uid !== targetUid) return c;
            const copy = [...c.items];
            const idx = copy.findIndex((x) => x.id === itemId);
            if (idx < 0 || idx === targetIndex) return c;
            const [moved] = copy.splice(idx, 1);
            copy.splice(targetIndex, 0, moved);
            return { ...c, items: copy };
          })
        );
      }
    };

    const stopDrag = () => {
      setDraggingId(null);
      document.body.style.userSelect = prevUserSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanList = (arr: CatalogDraftItem[]) => {
        const seen = new Set<string>();
        const out: string[] = [];
        arr.forEach((raw) => {
          const clean = raw.value.trim();
          if (!clean) return;
          const low = clean.toLowerCase();
          if (seen.has(low)) return;
          seen.add(low);
          out.push(clean);
        });
        return out;
      };

      const finalCols: CatalogColumn[] = columns.map((col) => ({
        colIndex: col.colIndex,
        colLetter: col.colLetter,
        header: col.header,
        key: col.key,
        values: cleanList(col.items),
      }));

      const nextSheetOptions: SheetOptions = { ...(sheetOptions || {}) };
      finalCols.forEach((col) => {
        if (col.key) {
          nextSheetOptions[col.key as CatalogKey] = col.values;
        }
      });

      await onSaveCatalog({
        columns: finalCols,
        sheetOptions: nextSheetOptions,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleAddAuthorizedUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = newUserEmail.trim().toLowerCase();
    if (!email) return;
    const pendingNombre = newUserNombre.trim();
    const pendingRol = newUserRol;
    setAuthUsersError('');
    setSavingAuthUser(true);
    try {
      const res = await addCloudAuthorizedUser({
        email,
        nombre: pendingNombre || undefined,
        rol: pendingRol,
      });
      setAuthUsersList(res.users);
      setNewUserEmail('');
      setNewUserNombre('');
      setNewUserRol('Consultor');
      onNotify?.(res.message, 'success');
      if (sendWelcomeOnAdd) {
        const addedEntry = res.users.find((u) => u.email === email) || {
          email,
          ...(pendingNombre ? { nombre: pendingNombre } : {}),
          rol: pendingRol,
          addedAt: new Date().toISOString().slice(0, 10),
        };
        setWelcomeTargetUser(addedEntry);
      }
    } catch (err) {
      setAuthUsersError(err instanceof Error ? err.message : 'No se pudo autorizar el correo.');
    } finally {
      setSavingAuthUser(false);
    }
  };

  const handleChangeUserRole = async (email: string, nextRol: AuthorizedUserRole) => {
    setAuthUsersError('');
    setSavingAuthUser(true);
    try {
      const res = await updateCloudAuthorizedUserRole(email, nextRol);
      setAuthUsersList(res.users);
      onNotify?.(res.message, 'success');
      if (email === currentAuthEmail && onRefreshAccess) {
        await onRefreshAccess();
      }
    } catch (err) {
      setAuthUsersError(err instanceof Error ? err.message : 'No se pudo actualizar el rol.');
    } finally {
      setSavingAuthUser(false);
    }
  };

  const handleRemoveAuthorizedUser = async (email: string) => {
    setAuthUsersError('');
    setSavingAuthUser(true);
    try {
      const res = await deleteCloudAuthorizedUser(email);
      setAuthUsersList(res.users);
      setConfirmRemoveEmail(null);
      onNotify?.(res.message, 'success');
    } catch (err) {
      setAuthUsersError(err instanceof Error ? err.message : 'No se pudo revocar el acceso.');
    } finally {
      setSavingAuthUser(false);
    }
  };

  const handleToggleProfileDraftModule = (profileId: string, modId: NavViewId) => {
    setProfileDrafts((prev) => {
      const current = prev[profileId];
      if (!current || current.isAdmin) return prev;
      const exists = current.modules.includes(modId);
      const nextModules = exists
        ? current.modules.filter((m) => m !== modId)
        : [...current.modules, modId];
      if (nextModules.length === 0) return prev;
      return {
        ...prev,
        [profileId]: { ...current, modules: nextModules },
      };
    });
  };

  const handleToggleProfileDraftFolder = (profileId: string, folderId: string) => {
    setProfileDrafts((prev) => {
      const current = prev[profileId];
      if (!current || current.isAdmin) return prev;
      const currFolders = current.allowedFolders || [];
      const exists = currFolders.includes(folderId);
      const nextFolders = exists
        ? currFolders.filter((f) => f !== folderId)
        : [...currFolders, folderId];
      return {
        ...prev,
        [profileId]: { ...current, allowedFolders: nextFolders },
      };
    });
  };

  const handleSaveRoleProfile = async (profileId: string) => {
    const draft = profileDrafts[profileId];
    if (!draft) return;
    setAuthUsersError('');
    setSavingProfileId(profileId);
    try {
      const res = await updateCloudRoleProfile(profileId, {
        name: draft.name,
        description: draft.description,
        scope: draft.scope,
        canViewCompanyInbox: draft.canViewCompanyInbox,
        canUseAgent: Boolean(draft.canUseAgent),
        modules: draft.modules,
        allowedFolders: draft.allowedFolders || [],
      });
      applyFoldersAndProfilesState(driveFoldersList, res.profiles);
      onNotify?.(res.message, 'success');
      if (onRefreshAccess) {
        await onRefreshAccess();
      }
    } catch (err) {
      setAuthUsersError(err instanceof Error ? err.message : 'No se pudo guardar el perfil.');
    } finally {
      setSavingProfileId(null);
    }
  };

  const handleCreateRoleProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newProfileName.trim();
    if (!cleanName || newProfileModules.length === 0) return;
    setAuthUsersError('');
    setCreatingProfile(true);
    try {
      const res = await createCloudRoleProfile({
        name: cleanName,
        description: newProfileDesc.trim(),
        scope: newProfileScope,
        canViewCompanyInbox: newProfileCompanyInbox,
        canUseAgent: newProfileCanUseAgent,
        modules: newProfileModules,
        allowedFolders: newProfileFolders,
      });
      applyFoldersAndProfilesState(driveFoldersList, res.profiles);
      setNewProfileOpen(false);
      setNewProfileName('');
      setNewProfileDesc('');
      setNewProfileScope('assigned');
      setNewProfileCompanyInbox(false);
      setNewProfileCanUseAgent(false);
      setNewProfileModules(['dashboard', 'proyectos', 'clientes', 'comunicaciones', 'entregables', 'calendario']);
      setNewProfileFolders(['clientes', 'biblioteca']);
      onNotify?.(res.message, 'success');
    } catch (err) {
      setAuthUsersError(err instanceof Error ? err.message : 'No se pudo crear el perfil.');
    } finally {
      setCreatingProfile(false);
    }
  };

  const handleDeleteRoleProfile = async (profileId: string) => {
    setAuthUsersError('');
    setSavingProfileId(profileId);
    try {
      const res = await deleteCloudRoleProfile(profileId);
      applyFoldersAndProfilesState(driveFoldersList, res.profiles);
      setConfirmDeleteProfileId(null);
      onNotify?.(res.message, 'success');
    } catch (err) {
      setAuthUsersError(err instanceof Error ? err.message : 'No se pudo eliminar el perfil.');
    } finally {
      setSavingProfileId(null);
    }
  };

  const handleCreateDriveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newFolderName.trim();
    if (!cleanName) return;
    setFolderError('');
    setCreatingFolder(true);
    try {
      const res = await createCloudDriveRootFolder({
        name: cleanName,
        description: newFolderDesc.trim(),
        kind: 'drive_folder',
        driveUrlOrId: newFolderDriveInput.trim() || undefined,
        grantToProfiles: newFolderProfiles,
      });
      applyFoldersAndProfilesState(res.folders, res.profiles);
      setNewFolderOpen(false);
      setNewFolderName('');
      setNewFolderDesc('');
      setNewFolderDriveInput('');
      setNewFolderProfiles(['Admin', 'Consultor']);
      onNotify?.(res.message, 'success');
      if (onRefreshAccess) {
        await onRefreshAccess();
      }
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : 'No se pudo crear la carpeta raíz.');
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleSaveDriveFolder = async (folderId: string) => {
    const draft = folderDrafts[folderId];
    if (!draft || !draft.name.trim()) return;
    setFolderError('');
    setSavingFolderId(folderId);
    try {
      const res = await updateCloudDriveRootFolder(folderId, {
        name: draft.name.trim(),
        description: draft.description.trim(),
        driveUrlOrId: draft.driveUrlOrId.trim(),
        grantToProfiles: draft.allowedProfileIds,
      });
      applyFoldersAndProfilesState(res.folders, res.profiles);
      onNotify?.(res.message, 'success');
      if (onRefreshAccess) {
        await onRefreshAccess();
      }
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : 'No se pudo guardar la carpeta.');
    } finally {
      setSavingFolderId(null);
    }
  };

  const handleDeleteDriveFolder = async (folderId: string) => {
    setFolderError('');
    setSavingFolderId(folderId);
    try {
      const res = await deleteCloudDriveRootFolder(folderId);
      applyFoldersAndProfilesState(res.folders, res.profiles);
      setConfirmDeleteFolderId(null);
      onNotify?.(res.message, 'success');
      if (onRefreshAccess) {
        await onRefreshAccess();
      }
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : 'No se pudo eliminar la carpeta.');
    } finally {
      setSavingFolderId(null);
    }
  };

  const adminCount = authUsersList.filter((u) => u.rol === 'Admin').length;
  const catalogLockedByRole = isAuthenticated && !loadingAuthUsers && !isUserAdmin;

  const handleWorkspaceConnect = async () => {
    if (!onReconnectWorkspace) return;
    setWorkspaceFeedback(null);
    setReconnectingWorkspace(true);
    try {
      await onReconnectWorkspace();
      setWorkspaceFeedback({
        type: 'success',
        text: 'Permisos de Gmail, Google Drive y Google Calendar activos en esta sesión.',
      });
    } catch (err) {
      setWorkspaceFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo conectar Google Workspace.',
      });
    } finally {
      setReconnectingWorkspace(false);
    }
  };

  const settingsMenuItems: Array<{
    id: SettingsMenuTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    statusDot?: 'connected' | 'pending';
  }> = [
    { id: 'catalog', label: 'Variables', icon: ListUl },
    { id: 'folders', label: 'Carpetas & Drive', icon: Folder2Open, badge: driveFoldersList.length },
    {
      id: 'users',
      label: 'Usuarios Autorizados',
      icon: People,
      badge: isAuthenticated && authUsersList.length > 0 ? authUsersList.length : undefined,
    },
    { id: 'profiles', label: 'Perfiles y Módulos', icon: ShieldCheck, badge: roleProfiles.length },
    {
      id: 'workspace',
      label: 'Google Workspace',
      icon: Database,
      statusDot: authUser && hasWorkspaceToken ? 'connected' : 'pending',
    },
    { id: 'audit', label: 'Auditoría', icon: ClockHistory },
  ];

  return (
    <>
    <ModalShell
      open={open}
      onClose={onClose}
      title="Configuración"
      subtitle={
        isLiveConnected
          ? `${columns.length} columnas · ${driveFoldersList.length} carpetas · ${authUsersList.length} usuarios · ${roleProfiles.length} perfiles`
          : 'Modo Demo local · Variables, carpetas, accesos y conexión Google Workspace'
      }
      maxWidthClass="max-w-5xl"
    >
      <div className="grid grid-cols-1 md:grid-cols-[205px_1fr] gap-4 text-xs items-start">
        {/* Settings Left Menu Rail */}
        <nav
          aria-label="Menú de configuración"
          className="flex md:flex-col gap-1 overflow-x-auto pb-2 md:pb-0 md:pr-3 border-b md:border-b-0 md:border-r border-[var(--border-subtle)]"
        >
          {settingsMenuItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 md:w-full text-left border ${
                  active
                    ? 'bg-[var(--bg-elevated)] text-[var(--ink-primary)] border-[var(--border-strong)] shadow-xs'
                    : 'bg-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-well)] border-transparent'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined ? (
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums bg-[var(--bg-well)] text-[var(--ink-muted)] shrink-0">
                    {item.badge}
                  </span>
                ) : item.statusDot ? (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      item.statusDot === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Settings Active Content Panel */}
        <div className="min-w-0 space-y-4">
          {activeTab === 'catalog' ? (
            <form onSubmit={handleSubmit} className="space-y-4">

        <div className="grid grid-cols-1 md:grid-cols-[245px_1fr] gap-4 items-start">
          {/* Column selector (A - L+) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1 pb-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Columnas ({columns.length})
              </span>
              <button
                type="button"
                onClick={() => setAddingColOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 dark:text-[#BFB2EA] hover:underline cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Nueva Columna</span>
              </button>
            </div>

            {addingColOpen && (
              <div className="p-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-1.5">
                <input
                  type="text"
                  value={newColHeader}
                  onChange={(e) => setNewColHeader(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddColumn();
                    }
                  }}
                  placeholder="Nombre columna (ej. Modalidad)"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)] text-[11px] focus:outline-none focus:border-indigo-500"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAddingColOpen(false);
                      setNewColHeader('');
                    }}
                    className="px-2 py-1 rounded-lg bg-[var(--bg-elevated)] text-[var(--ink-secondary)] text-[10px] font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleAddColumn}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold cursor-pointer"
                  >
                    Crear
                  </button>
                </div>
              </div>
            )}

            <div className="max-h-[340px] overflow-y-auto custom-scrollbar space-y-1 pr-1">
              {columns.map((col) => {
                const active = activeColumn?.uid === col.uid;
                return (
                  <button
                    key={col.uid}
                    type="button"
                    onClick={() => {
                      setActiveUid(col.uid);
                      setNewItemText('');
                      setDraggingId(null);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left font-semibold transition-colors cursor-pointer border ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                        : 'bg-[var(--bg-well)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border-[var(--border-subtle)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-md text-[10px] font-mono font-bold inline-flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {col.colLetter}
                      </span>
                      <span className="truncate">{col.header}</span>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums shrink-0 ${
                        active ? 'bg-white/20 text-white' : 'bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {col.items.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active column editor */}
          {activeColumn && (
            <div className="rounded-2xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-3.5 space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-sm text-[var(--ink-primary)] truncate">
                    {activeColumn.header}
                  </h4>
                  <span className="text-[10px] font-mono text-[var(--ink-muted)] shrink-0">
                    Columna {activeColumn.colLetter}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                  {activeHint} Arrastra para definir el orden o prioridad.
                </p>
              </div>

              {/* Add new value */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newItemText}
                  onChange={(e) => setNewItemText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddItem();
                    }
                  }}
                  placeholder={`Agregar valor a ${activeColumn.header}...`}
                  className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)] focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar</span>
                </button>
              </div>

              {/* Values list (drag & drop sortable) */}
              <div
                ref={listContainerRef}
                className="max-h-72 overflow-y-auto custom-scrollbar space-y-1.5 pr-1"
              >
                {currentList.length === 0 ? (
                  <div className="py-6 text-center text-[var(--ink-muted)]">
                    Sin valores configurados en esta columna.
                  </div>
                ) : (
                  currentList.map((item, idx) => {
                    const isDragging = draggingId === item.id;
                    return (
                      <div
                        key={item.id}
                        ref={(el) => {
                          rowRefs.current[item.id] = el;
                        }}
                        className={`flex items-center gap-1.5 rounded-xl px-2 py-1.5 border transition-all ${
                          isDragging
                            ? 'bg-indigo-600/15 border-indigo-500 shadow-lg scale-[1.01] z-10'
                            : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <button
                          type="button"
                          onPointerDown={(e) => handleStartDrag(e, item.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowUp') {
                              e.preventDefault();
                              handleMoveItem(idx, -1);
                            } else if (e.key === 'ArrowDown') {
                              e.preventDefault();
                              handleMoveItem(idx, 1);
                            }
                          }}
                          title="Arrastrar para reordenar (o usar ↑ / ↓)"
                          aria-label={`Reordenar ${item.value}`}
                          className={`p-1 rounded-lg touch-none shrink-0 transition-colors ${
                            isDragging
                              ? 'text-indigo-500 dark:text-[#BFB2EA] cursor-grabbing'
                              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] cursor-grab'
                          }`}
                        >
                          <GripVertical className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-5 text-[10px] font-mono text-[var(--ink-muted)] text-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={item.value}
                          onChange={(e) => handleUpdateItem(item.id, e.target.value)}
                          className="flex-1 bg-transparent text-[var(--ink-primary)] text-xs focus:outline-none min-w-0"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          title="Eliminar"
                          aria-label={`Eliminar ${item.value}`}
                          className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <p className="text-[11px] text-[var(--ink-muted)]">
            {catalogLockedByRole
              ? 'Solo el perfil Admin puede guardar cambios en el catálogo global.'
              : 'Los desplegables del SaaS leen exclusivamente de estas listas de Parámetros & Catálogo.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || catalogLockedByRole}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
              <span>{saving ? 'Guardando...' : 'Guardar Variables'}</span>
            </button>
          </div>
        </div>
      </form>
        ) : activeTab === 'folders' ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-3.5 flex flex-wrap items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5 flex-1 min-w-[240px]">
                <Folder2Open className="w-4 h-4 text-indigo-500 dark:text-[#BFB2EA] shrink-0 mt-0.5" />
                <div className="space-y-1 text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                  <p className="font-semibold text-[var(--ink-primary)]">
                    Carpetas raíz y permisos de acceso en Entregables &amp; Drive
                  </p>
                  <p>
                    Configura las carpetas principales visibles en el repositorio (como Clientes, Legal o Biblioteca de Conocimientos), agrega nuevas carpetas raíz con su enlace opcional de Google Drive y define qué perfiles pueden ver cada una.
                  </p>
                </div>
              </div>
              {isAuthenticated && isUserAdmin && (
                <button
                  type="button"
                  onClick={() => setNewFolderOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nueva carpeta raíz</span>
                </button>
              )}
            </div>

            {folderError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
                {folderError}
              </div>
            )}

            {!isAuthenticated ? (
              <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-6 text-center space-y-2">
                <p className="font-semibold text-[var(--ink-primary)]">
                  Sesión de Google requerida
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Inicia sesión con tu cuenta administradora para agregar o editar carpetas raíz y sus permisos por perfil.
                </p>
              </div>
            ) : loadingAuthUsers ? (
              <div className="py-8 flex items-center justify-center gap-2 text-[var(--ink-muted)]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Cargando configuración de carpetas...</span>
              </div>
            ) : (
              <div className="space-y-3 max-h-[380px] overflow-y-auto custom-scrollbar pr-1">
                {isUserAdmin && newFolderOpen && (
                  <form
                    onSubmit={handleCreateDriveFolder}
                    className="rounded-xl bg-[var(--bg-well)] border border-indigo-500/40 p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--ink-primary)]">Agregar carpeta raíz</span>
                      <button
                        type="button"
                        onClick={() => setNewFolderOpen(false)}
                        className="text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        required
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                        placeholder="Nombre (ej. Recursos Humanos o Finanzas)"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                      />
                      <input
                        type="text"
                        value={newFolderDesc}
                        onChange={(e) => setNewFolderDesc(e.target.value)}
                        placeholder="Descripción breve (opcional)"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1">
                        Enlace o ID de carpeta Google Drive (opcional)
                      </label>
                      <input
                        type="text"
                        value={newFolderDriveInput}
                        onChange={(e) => setNewFolderDriveInput(e.target.value)}
                        placeholder="https://drive.google.com/drive/folders/... (si se omite, se busca por nombre dentro de Drive Outside Co.)"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                        Perfiles autorizados para ver esta carpeta
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {roleProfiles.map((rp) => {
                          const checked = rp.isAdmin || newFolderProfiles.includes(rp.id);
                          return (
                            <label
                              key={rp.id}
                              className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] select-none ${
                                rp.isAdmin ? 'opacity-75' : 'cursor-pointer'
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={rp.isAdmin}
                                checked={checked}
                                onChange={() => {
                                  if (rp.isAdmin) return;
                                  setNewFolderProfiles((prev) =>
                                    prev.includes(rp.id)
                                      ? prev.filter((x) => x !== rp.id)
                                      : [...prev, rp.id]
                                  );
                                }}
                                className="rounded accent-indigo-600"
                              />
                              <span className="text-[11px] font-semibold text-[var(--ink-primary)]">
                                {rp.name}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={creatingFolder || !newFolderName.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
                      >
                        {creatingFolder && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Crear carpeta raíz</span>
                      </button>
                    </div>
                  </form>
                )}

                {driveFoldersList.map((folder) => {
                  const draft = folderDrafts[folder.id] || {
                    name: folder.name,
                    description: folder.description || '',
                    driveUrlOrId: folder.driveUrl || folder.driveFolderId || '',
                    allowedProfileIds: roleProfiles
                      .filter((p) => p.isAdmin || (p.allowedFolders || []).includes(folder.id))
                      .map((p) => p.id),
                  };
                  const originalAllowed = roleProfiles
                    .filter((p) => p.isAdmin || (p.allowedFolders || []).includes(folder.id))
                    .map((p) => p.id);
                  const origDrive = folder.driveUrl || folder.driveFolderId || '';
                  const dirty =
                    draft.name !== folder.name ||
                    draft.description !== (folder.description || '') ||
                    draft.driveUrlOrId !== origDrive ||
                    draft.allowedProfileIds.length !== originalAllowed.length ||
                    draft.allowedProfileIds.some((id) => !originalAllowed.includes(id));
                  const isBusy = savingFolderId === folder.id;

                  return (
                    <div
                      key={folder.id}
                      className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Folder2Open className="w-4 h-4 text-indigo-600 dark:text-[#BFB2EA] shrink-0" />
                            {isUserAdmin && !folder.isSystem ? (
                              <input
                                type="text"
                                disabled={isBusy}
                                value={draft.name}
                                onChange={(e) =>
                                  setFolderDrafts((prev) => ({
                                    ...prev,
                                    [folder.id]: { ...draft, name: e.target.value },
                                  }))
                                }
                                className="px-2 py-0.5 rounded-lg bg-[var(--bg-well)] border border-[var(--border-subtle)] text-sm font-extrabold text-[var(--ink-primary)]"
                              />
                            ) : (
                              <span className="text-sm font-extrabold text-[var(--ink-primary)]">
                                {folder.name}
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                                folder.kind === 'clients'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-[var(--bg-well)] text-[var(--ink-muted)]'
                              }`}
                            >
                              {folder.kind === 'clients' ? 'Portafolio por Clientes' : 'Carpeta Drive'}
                            </span>
                          </div>
                          {isUserAdmin ? (
                            <input
                              type="text"
                              disabled={isBusy}
                              value={draft.description}
                              onChange={(e) =>
                                setFolderDrafts((prev) => ({
                                  ...prev,
                                  [folder.id]: { ...draft, description: e.target.value },
                                }))
                              }
                              placeholder="Descripción de la carpeta..."
                              className="w-full px-2.5 py-1 rounded-lg bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)]"
                            />
                          ) : (
                            folder.description && (
                              <p className="text-[11px] text-[var(--ink-secondary)]">
                                {folder.description}
                              </p>
                            )
                          )}
                        </div>

                        {isUserAdmin && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {!folder.isSystem &&
                              folder.id !== 'clientes' &&
                              (confirmDeleteFolderId === folder.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleDeleteDriveFolder(folder.id)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmDeleteFolderId(null)}
                                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] text-[var(--ink-secondary)] text-[10px] font-semibold cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteFolderId(folder.id)}
                                  title="Eliminar carpeta raíz"
                                  className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ))}

                            <button
                              type="button"
                              disabled={!dirty || isBusy || !draft.name.trim()}
                              onClick={() => void handleSaveDriveFolder(folder.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-[11px] font-bold cursor-pointer"
                            >
                              {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                              <span>{isBusy ? 'Guardando...' : 'Guardar'}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1">
                            Enlace o ID Google Drive (opcional)
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              disabled={!isUserAdmin || isBusy}
                              value={draft.driveUrlOrId}
                              onChange={(e) =>
                                setFolderDrafts((prev) => ({
                                  ...prev,
                                  [folder.id]: { ...draft, driveUrlOrId: e.target.value },
                                }))
                              }
                              placeholder="Automático por nombre dentro de Drive Outside Co."
                              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[11px] text-[var(--ink-primary)] disabled:opacity-70"
                            />
                            {folder.driveUrl && (
                              <a
                                href={folder.driveUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Abrir carpeta en Drive"
                                className="p-1.5 rounded-lg bg-[var(--bg-well)] border border-[var(--border-subtle)] text-indigo-600 dark:text-[#BFB2EA] hover:border-[var(--border-strong)] shrink-0"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        </div>

                        <div>
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1">
                            Acceso por perfil
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {roleProfiles.map((rp) => {
                              const checked = rp.isAdmin || draft.allowedProfileIds.includes(rp.id);
                              const disabled = !isUserAdmin || rp.isAdmin || isBusy;
                              return (
                                <label
                                  key={rp.id}
                                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-semibold select-none ${
                                    checked
                                      ? 'bg-indigo-600/10 border-indigo-500/35 text-[var(--ink-primary)]'
                                      : 'bg-[var(--bg-well)] border-[var(--border-subtle)] text-[var(--ink-muted)]'
                                  } ${disabled ? 'opacity-75' : 'cursor-pointer hover:border-[var(--border-strong)]'}`}
                                >
                                  <input
                                    type="checkbox"
                                    disabled={disabled}
                                    checked={checked}
                                    onChange={() => {
                                      if (disabled) return;
                                      const nextIds = draft.allowedProfileIds.includes(rp.id)
                                        ? draft.allowedProfileIds.filter((x) => x !== rp.id)
                                        : [...draft.allowedProfileIds, rp.id];
                                      setFolderDrafts((prev) => ({
                                        ...prev,
                                        [folder.id]: { ...draft, allowedProfileIds: nextIds },
                                      }));
                                    }}
                                    className="rounded accent-indigo-600"
                                  />
                                  <span>{rp.name}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-primary)] font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        ) : activeTab === 'users' ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-3.5 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div className="space-y-1 text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                <p className="font-semibold text-[var(--ink-primary)]">
                  Control de acceso por correo de Google
                </p>
                <p>
                  Solo las cuentas de Google incluidas en esta lista pueden ingresar y consultar datos del CRM.
                  Si la pantalla OAuth de Google Cloud sigue en modo Prueba, recuerda agregar también los correos externos en{' '}
                  <span className="font-semibold text-[var(--ink-primary)]">Test users</span> (o cambiar la app a Interna / Producción).
                </p>
              </div>
            </div>

            {authUsersError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
                {authUsersError}
              </div>
            )}

            {!isAuthenticated ? (
              <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-6 text-center space-y-2">
                <p className="font-semibold text-[var(--ink-primary)]">
                  Sesión de Google requerida
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Inicia sesión con tu cuenta administradora de Google para ver y gestionar los usuarios autorizados.
                </p>
              </div>
            ) : loadingAuthUsers ? (
              <div className="py-8 flex items-center justify-center gap-2 text-[var(--ink-muted)]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Cargando usuarios autorizados...</span>
              </div>
            ) : (
              <>
                {isUserAdmin ? (
                  <form
                    onSubmit={handleAddAuthorizedUser}
                    className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                      <PersonPlus className="w-3.5 h-3.5 text-indigo-500 dark:text-[#BFB2EA]" />
                      <span>Autorizar nuevo usuario</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr_130px_auto] gap-2 items-center">
                      <input
                        type="email"
                        required
                        value={newUserEmail}
                        onChange={(e) => setNewUserEmail(e.target.value)}
                        placeholder="correo@outsidecompany.cl"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)] focus:outline-none focus:border-indigo-500"
                      />
                      <input
                        type="text"
                        value={newUserNombre}
                        onChange={(e) => setNewUserNombre(e.target.value)}
                        placeholder="Nombre (opcional)"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)] focus:outline-none focus:border-indigo-500"
                      />
                      <select
                        value={newUserRol}
                        onChange={(e) => setNewUserRol(e.target.value as AuthorizedUserRole)}
                        className="w-full px-2.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)] focus:outline-none focus:border-indigo-500"
                      >
                        {roleProfiles.map((rp) => (
                          <option key={rp.id} value={rp.id}>
                            {rp.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        disabled={savingAuthUser}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer whitespace-nowrap"
                      >
                        {savingAuthUser ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <PersonPlus className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>Autorizar</span>
                      </button>
                    </div>
                    <label className="inline-flex items-center gap-2 text-[11px] text-[var(--ink-secondary)] cursor-pointer select-none pt-0.5">
                      <input
                        type="checkbox"
                        checked={sendWelcomeOnAdd}
                        onChange={(e) => setSendWelcomeOnAdd(e.target.checked)}
                        className="rounded border-[var(--border-strong)] accent-indigo-600"
                      />
                      <span>Preparar y enviar correo de bienvenida con instrucciones al autorizar</span>
                    </label>
                  </form>
                ) : (
                  <div className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[11px] text-[var(--ink-muted)]">
                    Solo los usuarios con rol <strong className="text-[var(--ink-primary)]">Admin</strong> pueden agregar, modificar o revocar accesos.
                  </div>
                )}

                <div className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
                  <div className="max-h-72 overflow-y-auto custom-scrollbar divide-y divide-[var(--border-subtle)]">
                    {authUsersList.length === 0 ? (
                      <div className="p-6 text-center text-[var(--ink-muted)]">
                        No hay usuarios autorizados configurados.
                      </div>
                    ) : (
                      authUsersList.map((entry) => {
                        const isSelf = entry.email === currentAuthEmail;
                        const isLastAdmin = entry.rol === 'Admin' && adminCount <= 1;
                        const confirmingDelete = confirmRemoveEmail === entry.email;

                        return (
                          <div
                            key={entry.email}
                            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-well)]/60 transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-[var(--ink-primary)] truncate">
                                  {entry.email}
                                </span>
                                {isSelf && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-[#BFB2EA] text-[10px] font-bold">
                                    Tú
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[var(--ink-muted)] truncate">
                                {entry.nombre ? `${entry.nombre} · ` : ''}
                                Autorizado el {entry.addedAt}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {isUserAdmin && (
                                <button
                                  type="button"
                                  disabled={savingAuthUser}
                                  onClick={() => setWelcomeTargetUser(entry)}
                                  title={`Enviar mail de bienvenida e instrucciones a ${entry.email}`}
                                  aria-label={`Enviar mail de bienvenida a ${entry.email}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-well)] hover:bg-indigo-500/15 border border-[var(--border-subtle)] hover:border-indigo-500/40 text-[var(--ink-secondary)] hover:text-indigo-500 dark:hover:text-[#BFB2EA] text-[11px] font-semibold cursor-pointer transition-colors"
                                >
                                  <Mail className="w-3 h-3 shrink-0" />
                                  <span className="hidden sm:inline">Bienvenida</span>
                                </button>
                              )}
                              {isUserAdmin ? (
                                <select
                                  value={entry.rol}
                                  disabled={savingAuthUser || isLastAdmin}
                                  title={
                                    isLastAdmin
                                      ? 'Debe permanecer al menos un Admin activo'
                                      : 'Cambiar rol de acceso'
                                  }
                                  onChange={(e) =>
                                    void handleChangeUserRole(
                                      entry.email,
                                      e.target.value as AuthorizedUserRole
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-semibold text-[11px] disabled:opacity-60"
                                >
                                  {roleProfiles.map((rp) => (
                                    <option key={rp.id} value={rp.id}>
                                      {rp.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="px-2 py-0.5 rounded-lg bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--ink-secondary)]">
                                  {entry.rol}
                                </span>
                              )}

                              {isUserAdmin && !isSelf && !isLastAdmin && (
                                confirmingDelete ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={savingAuthUser}
                                      onClick={() => void handleRemoveAuthorizedUser(entry.email)}
                                      className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      Revocar
                                    </button>
                                    <button
                                      type="button"
                                      disabled={savingAuthUser}
                                      onClick={() => setConfirmRemoveEmail(null)}
                                      className="px-2 py-1 rounded-lg bg-[var(--bg-elevated)] text-[var(--ink-secondary)] text-[10px] font-semibold cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={savingAuthUser}
                                    onClick={() => setConfirmRemoveEmail(entry.email)}
                                    title={`Revocar acceso a ${entry.email}`}
                                    aria-label={`Revocar acceso a ${entry.email}`}
                                    className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-primary)] font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        ) : activeTab === 'profiles' ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-3.5 flex flex-wrap items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5 flex-1 min-w-[240px]">
                <ShieldCheck className="w-4 h-4 text-indigo-500 dark:text-[#BFB2EA] shrink-0 mt-0.5" />
                <div className="space-y-1 text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                  <p className="font-semibold text-[var(--ink-primary)]">
                    Segmentación de módulos y alcance por perfil
                  </p>
                  <p>
                    Define qué módulos puede ver cada perfil y si accede a toda la cartera o solo a los proyectos y clientes asignados. Los correos sincronizados en &quot;A revisar&quot; son siempre privados de cada usuario hasta su aprobación.
                  </p>
                </div>
              </div>
              {isAuthenticated && isUserAdmin && (
                <button
                  type="button"
                  onClick={() => setNewProfileOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nuevo perfil</span>
                </button>
              )}
            </div>

            {authUsersError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
                {authUsersError}
              </div>
            )}

            {!isAuthenticated ? (
              <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-6 text-center space-y-2">
                <p className="font-semibold text-[var(--ink-primary)]">
                  Sesión de Google requerida
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Inicia sesión con tu cuenta administradora para editar los permisos de cada perfil.
                </p>
              </div>
            ) : loadingAuthUsers ? (
              <div className="py-8 flex items-center justify-center gap-2 text-[var(--ink-muted)]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Cargando perfiles...</span>
              </div>
            ) : (
              <div className="space-y-3 max-h-[380px] overflow-y-auto custom-scrollbar pr-1">
                {isUserAdmin && newProfileOpen && (
                  <form
                    onSubmit={handleCreateRoleProfile}
                    className="rounded-xl bg-[var(--bg-well)] border border-indigo-500/40 p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--ink-primary)]">Crear nuevo perfil</span>
                      <button
                        type="button"
                        onClick={() => setNewProfileOpen(false)}
                        className="text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        required
                        value={newProfileName}
                        onChange={(e) => setNewProfileName(e.target.value)}
                        placeholder="Nombre del perfil (ej. Analista)"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                      />
                      <input
                        type="text"
                        value={newProfileDesc}
                        onChange={(e) => setNewProfileDesc(e.target.value)}
                        placeholder="Descripción breve (opcional)"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1">
                          Alcance de cartera
                        </label>
                        <select
                          value={newProfileScope}
                          onChange={(e) => setNewProfileScope(e.target.value as RoleScope)}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-semibold"
                        >
                          <option value="assigned">Solo asignados o gestionados</option>
                          <option value="all">Todos los proyectos y clientes</option>
                        </select>
                      </div>
                      <div className="space-y-2 pt-1 sm:pt-4">
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={newProfileCompanyInbox}
                            onChange={(e) => setNewProfileCompanyInbox(e.target.checked)}
                            className="rounded border-[var(--border-strong)] accent-indigo-600"
                          />
                          <span className="font-semibold text-[var(--ink-primary)]">
                            Recibe leads Web / empresa en &quot;A revisar&quot;
                          </span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={newProfileCanUseAgent}
                            onChange={(e) => setNewProfileCanUseAgent(e.target.checked)}
                            className="rounded border-[var(--border-strong)] accent-indigo-600"
                          />
                          <span className="font-semibold text-[var(--ink-primary)]">
                            Habilitar asistente IA (Siwa)
                          </span>
                        </label>
                      </div>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                        Módulos visibles
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {MODULE_META.map((mod) => {
                          const checked = newProfileModules.includes(mod.id);
                          return (
                            <label
                              key={mod.id}
                              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] cursor-pointer select-none"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  setNewProfileModules((prev) => {
                                    if (prev.includes(mod.id)) {
                                      return prev.length > 1 ? prev.filter((x) => x !== mod.id) : prev;
                                    }
                                    return [...prev, mod.id];
                                  });
                                }}
                                className="rounded accent-indigo-600"
                              />
                              <span className="text-[11px] font-semibold text-[var(--ink-primary)] truncate">
                                {mod.label}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                        Carpetas raíz en Entregables &amp; Drive
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {driveFoldersList.map((folder) => {
                          const checked = newProfileFolders.includes(folder.id);
                          return (
                            <label
                              key={folder.id}
                              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] cursor-pointer select-none"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  setNewProfileFolders((prev) =>
                                    prev.includes(folder.id)
                                      ? prev.filter((x) => x !== folder.id)
                                      : [...prev, folder.id]
                                  );
                                }}
                                className="rounded accent-indigo-600"
                              />
                              <span className="text-[11px] font-semibold text-[var(--ink-primary)]">
                                {folder.name}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={creatingProfile || !newProfileName.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
                      >
                        {creatingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Crear perfil</span>
                      </button>
                    </div>
                  </form>
                )}

                {roleProfiles.map((rp) => {
                  const draft = profileDrafts[rp.id] || rp;
                  const original = rp;
                  const draftFolders = draft.allowedFolders || [];
                  const origFolders = original.allowedFolders || [];
                  const dirty =
                    draft.scope !== original.scope ||
                    draft.canViewCompanyInbox !== original.canViewCompanyInbox ||
                    Boolean(draft.canUseAgent) !== Boolean(original.canUseAgent) ||
                    draft.name !== original.name ||
                    draft.modules.length !== original.modules.length ||
                    draft.modules.some((m) => !original.modules.includes(m)) ||
                    draftFolders.length !== origFolders.length ||
                    draftFolders.some((f) => !origFolders.includes(f));
                  const isBusy = savingProfileId === rp.id;
                  const usersInRole = authUsersList.filter(
                    (u) => u.rol.toLowerCase() === rp.id.toLowerCase()
                  ).length;

                  return (
                    <div
                      key={rp.id}
                      className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-[var(--ink-primary)]">
                              {rp.name}
                            </span>
                            {rp.isAdmin ? (
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                Acceso total bloqueado
                              </span>
                            ) : rp.isSystem ? (
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[var(--bg-well)] text-[var(--ink-muted)]">
                                Perfil base
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-[#BFB2EA]">
                                Personalizado
                              </span>
                            )}
                            <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                              · {usersInRole} usuario(s)
                            </span>
                          </div>
                          {rp.description && (
                            <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                              {rp.description}
                            </p>
                          )}
                        </div>

                        {isUserAdmin && !rp.isAdmin && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {!rp.isSystem &&
                              usersInRole === 0 &&
                              (confirmDeleteProfileId === rp.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleDeleteRoleProfile(rp.id)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmDeleteProfileId(null)}
                                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] text-[var(--ink-secondary)] text-[10px] font-semibold cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteProfileId(rp.id)}
                                  title="Eliminar perfil personalizado"
                                  className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ))}

                            <button
                              type="button"
                              disabled={!dirty || isBusy}
                              onClick={() => void handleSaveRoleProfile(rp.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-[11px] font-bold cursor-pointer"
                            >
                              {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                              <span>{isBusy ? 'Guardando...' : 'Guardar perfil'}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Scope & Company Inbox Controls */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1">
                            Alcance de datos
                          </label>
                          <select
                            disabled={!isUserAdmin || rp.isAdmin || isBusy}
                            value={draft.scope}
                            onChange={(e) =>
                              setProfileDrafts((prev) => ({
                                ...prev,
                                [rp.id]: { ...draft, scope: e.target.value as RoleScope },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-semibold text-[11px] disabled:opacity-65"
                          >
                            <option value="all">Todos los proyectos y clientes</option>
                            <option value="assigned">Solo proyectos y clientes asignados</option>
                          </select>
                        </div>

                        <div className="space-y-2 pt-2 sm:pt-3">
                          <label
                            className={`flex items-center gap-2 select-none ${
                              isUserAdmin && !rp.isAdmin ? 'cursor-pointer' : 'opacity-70'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={!isUserAdmin || rp.isAdmin || isBusy}
                              checked={draft.canViewCompanyInbox}
                              onChange={(e) =>
                                setProfileDrafts((prev) => ({
                                  ...prev,
                                  [rp.id]: { ...draft, canViewCompanyInbox: e.target.checked },
                                }))
                              }
                              className="rounded accent-indigo-600"
                            />
                            <span className="text-[11px] font-semibold text-[var(--ink-primary)]">
                              Ve leads de Formulario Web / empresa en &quot;A revisar&quot;
                            </span>
                          </label>

                          <label
                            className={`flex items-center gap-2 select-none ${
                              isUserAdmin && !rp.isAdmin ? 'cursor-pointer' : 'opacity-70'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={!isUserAdmin || rp.isAdmin || isBusy}
                              checked={rp.isAdmin ? true : Boolean(draft.canUseAgent)}
                              onChange={(e) =>
                                setProfileDrafts((prev) => ({
                                  ...prev,
                                  [rp.id]: { ...draft, canUseAgent: e.target.checked },
                                }))
                              }
                              className="rounded accent-indigo-600"
                            />
                            <span className="text-[11px] font-semibold text-[var(--ink-primary)]">
                              Habilitar asistente IA (Siwa)
                            </span>
                          </label>
                        </div>
                      </div>

                      {/* Modules Checkboxes */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {MODULE_META.map((mod) => {
                          const checked = draft.modules.includes(mod.id);
                          const disabled = !isUserAdmin || rp.isAdmin || isBusy;
                          return (
                            <label
                              key={mod.id}
                              title={mod.desc}
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold select-none transition-colors ${
                                checked
                                  ? 'bg-indigo-600/10 border-indigo-500/35 text-[var(--ink-primary)]'
                                  : 'bg-[var(--bg-well)] border-[var(--border-subtle)] text-[var(--ink-muted)]'
                              } ${disabled ? 'opacity-75' : 'cursor-pointer hover:border-[var(--border-strong)]'}`}
                            >
                              <input
                                type="checkbox"
                                disabled={disabled}
                                checked={checked}
                                onChange={() => handleToggleProfileDraftModule(rp.id, mod.id)}
                                className="rounded accent-indigo-600 shrink-0"
                              />
                              <span className="truncate">{mod.label}</span>
                            </label>
                          );
                        })}
                      </div>

                      {/* Folder Permissions Checkboxes */}
                      <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          Carpetas raíz visibles en Entregables &amp; Drive
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {driveFoldersList.map((folder) => {
                            const checked = rp.isAdmin || (draft.allowedFolders || []).includes(folder.id);
                            const disabled = !isUserAdmin || rp.isAdmin || isBusy;
                            return (
                              <label
                                key={folder.id}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold select-none transition-colors ${
                                  checked
                                    ? 'bg-emerald-500/10 border-emerald-500/35 text-[var(--ink-primary)]'
                                    : 'bg-[var(--bg-well)] border-[var(--border-subtle)] text-[var(--ink-muted)]'
                                } ${disabled ? 'opacity-75' : 'cursor-pointer hover:border-[var(--border-strong)]'}`}
                              >
                                <input
                                  type="checkbox"
                                  disabled={disabled}
                                  checked={checked}
                                  onChange={() => handleToggleProfileDraftFolder(rp.id, folder.id)}
                                  className="rounded accent-emerald-600 shrink-0"
                                />
                                <span>{folder.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-primary)] font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        ) : activeTab === 'workspace' ? (
          <div className="space-y-4">
            {workspaceFeedback && (
              <div
                className={`p-3 rounded-xl border text-xs ${
                  workspaceFeedback.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
                }`}
              >
                {workspaceFeedback.text}
              </div>
            )}

            <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {authUser && hasWorkspaceToken ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                  )}
                  <div>
                    <div className="font-bold text-[var(--ink-primary)]">
                      Sincronización Directa Google Workspace
                    </div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      {authUser
                        ? hasWorkspaceToken
                          ? `Conectado como ${authUser.email} · Gmail, Drive y Calendar activos`
                          : `Sesión iniciada (${authUser.email}) · Autoriza Gmail, Drive y Calendar en esta sesión`
                        : 'Trabajando en Modo Demo Local sin cuenta conectada'}
                    </div>
                  </div>
                </div>

                {authUser ? (
                  <button
                    type="button"
                    disabled={reconnectingWorkspace}
                    onClick={handleWorkspaceConnect}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-semibold cursor-pointer"
                  >
                    {reconnectingWorkspace && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                    <span>
                      {reconnectingWorkspace
                        ? 'Conectando...'
                        : hasWorkspaceToken
                        ? 'Renovar permisos'
                        : 'Conectar Google Workspace'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenLogin?.();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                  >
                    Ingresar con Google
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                Al estar conectado, el CRM sincroniza automáticamente los correos de clientes hacia &quot;A revisar&quot;, explora y sube archivos a Google Drive, y sincroniza hitos con tu Google Calendar.
              </p>
            </div>

            <div className="flex justify-end pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-primary)] font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        ) : activeTab === 'audit' ? (
          <AuditSettingsPanel
            open={open && activeTab === 'audit'}
            isAuthenticated={isAuthenticated}
            isLiveConnected={isLiveConnected}
            onClose={onClose}
            onOpenLogin={onOpenLogin}
          />
        ) : null}
        </div>
      </div>
    </ModalShell>

    <WelcomeInviteEmailModal
      open={Boolean(welcomeTargetUser)}
      targetUser={welcomeTargetUser}
      roleProfiles={roleProfiles}
      hasWorkspaceToken={hasWorkspaceToken}
      inviterName={authUser?.nombre || 'Equipo Outside Co.'}
      inviterEmail={authUser?.email || currentAuthEmail}
      onReconnectWorkspace={onReconnectWorkspace}
      onClose={() => setWelcomeTargetUser(null)}
      onSent={(msg) => {
        onNotify?.(msg, 'success');
        setWelcomeTargetUser(null);
      }}
    />
    </>
  );
};

interface WelcomeInviteEmailModalProps {
  open: boolean;
  targetUser: AuthorizedUserEntry | null;
  roleProfiles: RoleProfile[];
  hasWorkspaceToken: boolean;
  inviterName: string;
  inviterEmail: string;
  onReconnectWorkspace?: () => Promise<void>;
  onClose: () => void;
  onSent: (message: string) => void;
}

const WelcomeInviteEmailModal: React.FC<WelcomeInviteEmailModalProps> = ({
  open,
  targetUser,
  roleProfiles,
  hasWorkspaceToken,
  inviterName,
  inviterEmail,
  onReconnectWorkspace,
  onClose,
  onSent,
}) => {
  const [recipientName, setRecipientName] = useState('');
  const [subject, setSubject] = useState(
    'Bienvenido/a al CRM Outside Co. — Instrucciones de acceso y primeros pasos'
  );
  const [appUrl, setAppUrl] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [sending, setSending] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open || !targetUser) return;
    setRecipientName(targetUser.nombre || '');
    setSubject('Bienvenido/a al CRM Outside Co. — Instrucciones de acceso y primeros pasos');
    setAppUrl(typeof window !== 'undefined' ? window.location.origin : '');
    setCustomNote('');
    setSending(false);
    setReconnecting(false);
    setCopied(false);
    setErrorMsg('');
  }, [open, targetUser]);

  if (!targetUser) return null;

  const profile =
    roleProfiles.find((p) => p.id === targetUser.rol) ||
    roleProfiles.find((p) => p.name.toLowerCase() === targetUser.rol.toLowerCase()) ||
    roleProfiles[0];

  const displayName = recipientName.trim() || targetUser.email.split('@')[0];
  const enabledModules = (profile?.modules || []).map((modId) => {
    const meta = MODULE_META.find((m) => m.id === modId);
    return meta ? meta.label : modId;
  });
  const canUseSiwa = Boolean(profile?.canUseAgent || profile?.isAdmin);
  if (canUseSiwa) {
    enabledModules.push('Siwa · Asistente IA');
  }
  const scopeText =
    profile?.scope === 'all'
      ? 'Cartera completa (todos los clientes y proyectos)'
      : 'Cartera asignada (clientes y proyectos en los que participas)';

  const logoSrc = `${import.meta.env.BASE_URL}assets/aistudio/outside-logo-white_c11b21a9.png`;

  const handleCopyFallback = async () => {
    const cleanUrl = appUrl.trim();
    const lines = [
      `Hola ${displayName},`,
      '',
      `${inviterName} te ha invitado al CRM de Outside Co.`,
      ...(customNote.trim() ? [`Mensaje: ${customNote.trim()}`] : []),
      '',
      `Correo autorizado: ${targetUser.email}`,
      `Perfil asignado: ${profile?.name || targetUser.rol}`,
      `Módulos habilitados: ${enabledModules.join(', ')}`,
      '',
      'Instrucciones de acceso:',
      ...(cleanUrl ? [`1. Ingresa en: ${cleanUrl}`] : ['1. Abre el enlace del CRM Outside Co.']),
      `2. Haz clic en "Continuar con Google" usando tu cuenta ${targetUser.email}.`,
      '3. Acepta los permisos de Google Workspace (Gmail, Drive y Calendar).',
      '',
      'Paso a paso inicial:',
      '1. Valida tu nombre en tu perfil (arriba a la derecha).',
      '2. Revisa Dashboard y Proyectos (Tabla / Kanban).',
      '3. Explora Clientes & Contactos.',
      '4. Gestiona Comunicaciones ("A revisar" -> Bitácora), Drive y Calendario.',
      canUseSiwa
        ? '5. Consulta a Siwa (avatar circular arriba a la derecha) para resúmenes y acciones guiadas.'
        : '5. Usa los botones de sincronización de Gmail, Drive y Calendar cuando lo necesites.',
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMsg('No se pudo copiar al portapapeles.');
    }
  };

  const handleReconnect = async () => {
    if (!onReconnectWorkspace) return;
    setErrorMsg('');
    setReconnecting(true);
    try {
      await onReconnectWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo conectar Gmail / Workspace.');
    } finally {
      setReconnecting(false);
    }
  };

  const handleConfirmSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasWorkspaceToken) {
      setErrorMsg('Conecta Gmail / Google Workspace antes de enviar el correo.');
      return;
    }
    setErrorMsg('');
    setSending(true);
    try {
      const res = await sendCloudUserWelcomeEmail({
        email: targetUser.email,
        nombre: recipientName.trim() || undefined,
        subject: subject.trim() || undefined,
        customNote: customNote.trim() || undefined,
        appUrl: appUrl.trim() || undefined,
      });
      onSent(res.message);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo enviar el correo de bienvenida por Gmail.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={() => {
        if (!sending) onClose();
      }}
      title="Confirmar y Enviar Mail de Bienvenida"
      subtitle={`Invitación vía Gmail · ${targetUser.email}`}
      maxWidthClass="max-w-3xl"
      zIndexClass="z-[60]"
    >
      <form onSubmit={handleConfirmSend} className="space-y-4 text-xs">
        {!hasWorkspaceToken && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-start gap-2 text-amber-800 dark:text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
              <div className="text-[11px] leading-relaxed">
                <span className="font-bold">Permiso de Gmail requerido:</span> conecta Google Workspace en esta sesión para enviar la invitación directamente desde tu correo ({inviterEmail}).
              </div>
            </div>
            {onReconnectWorkspace && (
              <button
                type="button"
                disabled={reconnecting}
                onClick={() => void handleReconnect()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-[11px] cursor-pointer shrink-0 disabled:opacity-60"
              >
                {reconnecting && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
                <span>{reconnecting ? 'Conectando...' : 'Conectar Gmail'}</span>
              </button>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1">
              Destinatario autorizado
            </label>
            <input
              type="text"
              readOnly
              value={targetUser.email}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] font-semibold"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1">
              Nombre en saludo
            </label>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Ej. Camila"
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1">
              Asunto del correo
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1">
              Enlace de acceso al CRM
            </label>
            <input
              type="url"
              value={appUrl}
              onChange={(e) => setAppUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-1">
            Nota personal de bienvenida (opcional)
          </label>
          <textarea
            rows={2}
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="Ej. Ya dejamos cargados tus clientes asignados para la reunión del lunes..."
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Visual Email Preview */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Vista previa del correo que recibirá {targetUser.email}
            </span>
            <span className="text-[10px] text-[var(--ink-muted)]">
              Incluye logo Outside Co. adjunto en línea
            </span>
          </div>

          <div className="max-h-72 overflow-y-auto custom-scrollbar rounded-2xl border border-[var(--border-strong)] bg-zinc-100 p-3 text-zinc-900">
            <div className="mx-auto max-w-[540px] rounded-2xl overflow-hidden bg-white border border-zinc-200 shadow-sm">
              {/* Brand Header */}
              <div className="bg-black px-6 py-5 text-center">
                <img
                  src={logoSrc}
                  alt="Outside Co. — Non-linear thinkers"
                  className="h-12 w-auto mx-auto object-contain"
                />
                <span className="inline-block mt-3 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-indigo-200 text-[10px] font-semibold tracking-wider">
                  INVITACIÓN AL CRM OUTSIDE CO.
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <h4 className="text-base font-bold text-zinc-950">
                    ¡Bienvenido/a al equipo, {displayName}!
                  </h4>
                  <p className="text-xs text-zinc-700 mt-1 leading-relaxed">
                    <strong>{inviterName}</strong> te ha invitado y habilitado el acceso al espacio de trabajo del{' '}
                    <strong>CRM Outside Co.</strong>
                  </p>
                  {customNote.trim() && (
                    <div className="mt-2.5 p-2.5 rounded-lg bg-slate-50 border-l-4 border-indigo-600 text-[11px] text-slate-800 whitespace-pre-line">
                      <div className="text-[9px] font-bold uppercase tracking-wider text-indigo-600 mb-0.5">
                        Nota de bienvenida
                      </div>
                      {customNote.trim()}
                    </div>
                  )}
                </div>

                {/* Account Card */}
                <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3.5 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    Detalle de tu cuenta y permisos
                  </div>
                  <div className="text-[11px] space-y-1 text-zinc-700">
                    <div>
                      <span className="text-zinc-500">Correo autorizado: </span>
                      <strong className="text-zinc-950">{targetUser.email}</strong>
                    </div>
                    <div>
                      <span className="text-zinc-500">Perfil asignado: </span>
                      <strong className="text-zinc-950">{profile?.name || targetUser.rol}</strong>
                      {profile?.description ? ` — ${profile.description}` : ''}
                    </div>
                    <div>
                      <span className="text-zinc-500">Alcance: </span>
                      <span>{scopeText}</span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-zinc-200">
                    <div className="text-[10px] font-semibold text-zinc-500 mb-1.5">
                      Módulos habilitados:
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {enabledModules.map((label) => (
                        <span
                          key={label}
                          className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-semibold"
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {appUrl.trim() && (
                  <div className="text-center py-1">
                    <span className="inline-block px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">
                      Ingresar al CRM Outside Co. →
                    </span>
                    <div className="text-[10px] text-zinc-500 mt-1.5 break-all">
                      {appUrl.trim()}
                    </div>
                  </div>
                )}

                {/* Access Instructions */}
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-zinc-950 border-b border-indigo-100 pb-1">
                    Instrucciones de acceso
                  </div>
                  <ol className="text-[11px] text-zinc-700 space-y-1 pl-4 list-decimal">
                    <li>Abre el enlace del CRM desde tu navegador habitual.</li>
                    <li>
                      Haz clic en <strong>&ldquo;Continuar con Google&rdquo;</strong> e inicia sesión con{' '}
                      <strong>{targetUser.email}</strong>.
                    </li>
                    <li>
                      Acepta los permisos de <strong>Google Workspace (Gmail, Drive y Calendar)</strong> para habilitar la sincronización en tiempo real.
                    </li>
                  </ol>
                </div>

                {/* Step-by-step */}
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-zinc-950 border-b border-emerald-100 pb-1">
                    Paso a paso para comenzar a usar el CRM
                  </div>
                  <div className="text-[11px] text-zinc-700 space-y-1.5">
                    <div>
                      <strong className="text-zinc-950">Paso 1 · Valida tu perfil:</strong> Haz clic en tu avatar (arriba a la derecha) → <em>Editar nombre de usuario</em>.
                    </div>
                    <div>
                      <strong className="text-zinc-950">Paso 2 · Dashboard y Proyectos:</strong> Revisa tus KPIs y gestiona iniciativas en vista <em>Tabla</em> o <em>Kanban</em>.
                    </div>
                    <div>
                      <strong className="text-zinc-950">Paso 3 · Clientes y Contactos:</strong> Accede a empresas y ejecutivos con envío directo por Gmail o WhatsApp.
                    </div>
                    <div>
                      <strong className="text-zinc-950">Paso 4 · Comunicaciones, Drive y Calendario:</strong> Aprueba correos en <em>&ldquo;A revisar&rdquo;</em>, explora carpetas y coordina hitos.
                    </div>
                    <div>
                      <strong className="text-zinc-950">
                        {canUseSiwa ? 'Paso 5 · Apóyate en Siwa (Asistente IA):' : 'Paso 5 · Sincroniza Google Workspace:'}
                      </strong>{' '}
                      {canUseSiwa
                        ? 'Usa el avatar circular de Siwa arriba a la derecha para consultar resúmenes o ejecutar acciones con confirmación previa.'
                        : 'Sincroniza correos, archivos y reuniones directamente desde cada módulo.'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => void handleCopyFallback()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] font-semibold cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Texto copiado</span>
              </>
            ) : (
              <span>Copiar texto de respaldo</span>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={sending}
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] font-semibold cursor-pointer disabled:opacity-50"
            >
              Omitir
            </button>
            <button
              type="submit"
              disabled={sending || !hasWorkspaceToken}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
            >
              {sending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Send className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{sending ? 'Enviando...' : 'Confirmar y Enviar por Gmail'}</span>
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};

/* ============================================================================
   8. ENVIAR A ROADMAP / CRONOGRAMA / TABLA MODAL
============================================================================ */
interface SendToRoadmapModalProps {
  open: boolean;
  preset: RoadmapPreset | null;
  data: AppData;
  onClose: () => void;
  onConfirmSend: (payload: Omit<Hito, 'id'>, openRoadmapView: boolean) => Promise<void>;
}

export const SendToRoadmapModal: React.FC<SendToRoadmapModalProps> = ({
  open,
  preset,
  data,
  onClose,
  onConfirmSend,
}) => {
  const [titulo, setTitulo] = useState('');
  const [cliente, setCliente] = useState('');
  const [proyecto, setProyecto] = useState('');
  const [fecha, setFecha] = useState('');
  const [bloque, setBloque] = useState('Todo el día');
  const [tipoEvento, setTipoEvento] = useState('Reunión Comercial');
  const [lane, setLane] = useState<RoadmapLaneId>('tronco');
  const [channel, setChannel] = useState<RoadmapChannelId>('reunion');
  const [estado, setEstado] = useState('Programado');
  const [ubicacion, setUbicacion] = useState('Google Meet');
  const [participantes, setParticipantes] = useState('');
  const [notas, setNotas] = useState('');
  const [mapsUrl, setMapsUrl] = useState('');
  const [openRoadmapAfter, setOpenRoadmapAfter] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !preset) return;
    setTitulo(preset.titulo);
    setCliente(preset.cliente);
    setProyecto(preset.proyecto);
    setFecha(preset.fecha || new Date().toISOString().slice(0, 10));
    setBloque(preset.bloque || 'Todo el día');
    setTipoEvento(preset.tipoEvento || DEFAULT_CATALOG_FALLBACKS.tiposEvento[0]);
    setLane(preset.lane || 'tronco');
    setChannel(preset.channel || 'reunion');
    setEstado(preset.estado || DEFAULT_CATALOG_FALLBACKS.estadosHito[0]);
    setUbicacion(preset.ubicacion || 'Google Meet');
    setParticipantes(preset.participantes || '');
    setNotas(preset.notas || '');
    setMapsUrl(preset.mapsUrl || '');
    setOpenRoadmapAfter(false);
  }, [open, preset]);

  const clienteOptions = React.useMemo(
    () => buildClienteSelectOptions(data, cliente, true),
    [data, cliente]
  );

  const proyectoOptions = React.useMemo(
    () => buildProyectoSelectOptions(data, cliente, proyecto, true),
    [data, cliente, proyecto]
  );

  const tipoEventoOptions = React.useMemo(
    () => mergeSelectOptions(data.sheetOptions?.tiposEvento, DEFAULT_CATALOG_FALLBACKS.tiposEvento, tipoEvento, true),
    [data.sheetOptions?.tiposEvento, tipoEvento]
  );

  const estadoHitoOptions = React.useMemo(
    () => mergeSelectOptions(data.sheetOptions?.estadosHito, DEFAULT_CATALOG_FALLBACKS.estadosHito, estado, true),
    [data.sheetOptions?.estadosHito, estado]
  );

  const ubicacionOptions = React.useMemo(
    () => mergeSelectOptions(data.sheetOptions?.ubicaciones, DEFAULT_CATALOG_FALLBACKS.ubicaciones),
    [data.sheetOptions?.ubicaciones]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onConfirmSend(
        {
          fecha,
          bloque: bloque.trim(),
          cliente: cliente.trim(),
          proyecto: proyecto.trim(),
          tipoEvento,
          titulo: titulo.trim(),
          participantes: participantes.trim(),
          estado,
          notas: notas.trim(),
          ubicacion: ubicacion.trim(),
          mapsUrl: sanitizeHttpsUrl(mapsUrl),
          syncCalendar: 'Programado',
          lane,
          channel,
        },
        openRoadmapAfter
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Enviar a Cronograma / Roadmap"
      subtitle={preset ? `Origen: ${preset.sourceLabel} · Se reflejará en Roadmap, Cronograma y Tabla` : 'Calendario & Hitos'}
      maxWidthClass="max-w-xl"
      zIndexClass="z-[60]"
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
            Título del hito en Roadmap / Cronograma
          </label>
          <input
            type="text"
            required
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)] font-semibold"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Cliente</label>
            <select
              required
              value={cliente}
              onChange={(e) => {
                const nextCli = e.target.value;
                setCliente(nextCli);
                const belongs = data.proyectos.some(
                  (p) => p.id === proyecto && p.cliente.trim().toLowerCase() === nextCli.trim().toLowerCase()
                );
                if (!belongs) setProyecto('');
              }}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              <option value="" disabled>
                Selecciona un cliente...
              </option>
              {clienteOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Proyecto</label>
            <select
              value={proyecto}
              onChange={(e) => setProyecto(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              <option value="">— Sin proyecto específico —</option>
              {proyectoOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Fecha</label>
            <input
              type="date"
              required
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Tipo Evento</label>
            <select
              value={tipoEvento}
              onChange={(e) => setTipoEvento(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              {tipoEventoOptions.map((te) => (
                <option key={te} value={te}>
                  {te}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Estado</label>
            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              {estadoHitoOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Carril Roadmap</label>
            <select
              value={lane}
              onChange={(e) => setLane(e.target.value as RoadmapLaneId)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              {ROADMAP_LANE_OPTIONS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Ícono Roadmap</label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as RoadmapChannelId)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            >
              {ROADMAP_CHANNEL_OPTIONS.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Ubicación / Sala</label>
            <input
              type="text"
              list="roadmapUbicacionesList"
              value={ubicacion}
              onChange={(e) => setUbicacion(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
            />
            <datalist id="roadmapUbicacionesList">
              {ubicacionOptions.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
            Enlace a Documento / Drive (opcional)
          </label>
          <input
            type="url"
            value={mapsUrl}
            onChange={(e) => setMapsUrl(e.target.value)}
            placeholder="https://drive.google.com/..."
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
          />
        </div>

        <div>
          <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Detalle / Respaldo</label>
          <textarea
            rows={2}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-primary)]"
          />
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer select-none text-[var(--ink-secondary)]">
          <input
            type="checkbox"
            checked={openRoadmapAfter}
            onChange={(e) => setOpenRoadmapAfter(e.target.checked)}
            className="rounded border-[var(--border-strong)] accent-indigo-600"
          />
          <span>Abrir vista Calendario &amp; Roadmap al enviar</span>
        </label>

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] font-semibold cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{saving ? 'Enviando...' : 'Enviar a Cronograma'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
};



