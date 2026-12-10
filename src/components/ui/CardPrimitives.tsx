import React, { useEffect, useId, useRef, useState } from 'react';
import { XLg as X, Icon as BsIcon, ArrowRepeat as Loader2, Trash as Trash2 } from 'react-bootstrap-icons';

export type AccentTone = 'emerald' | 'amber' | 'rose' | 'indigo' | 'sky' | 'neutral';

const OPEN_MODAL_STACK: string[] = [];

const ACCENT_BAR_COLORS: Record<AccentTone, string> = {
  emerald: 'bg-emerald-500 dark:bg-emerald-400',
  amber: 'bg-amber-500 dark:bg-amber-400',
  rose: 'bg-rose-500 dark:bg-rose-400',
  indigo: 'bg-indigo-600 dark:bg-[#BFB2EA]',
  sky: 'bg-sky-500 dark:bg-sky-400',
  neutral: 'bg-stone-400 dark:bg-slate-500',
};

export function getStatusAccentTone(status: string): AccentTone {
  const s = String(status || '').toLowerCase();
  if (
    s.includes('pagado') ||
    s.includes('aprob') ||
    s.includes('realiz') ||
    s.includes('confirm') ||
    s.includes('cerr') ||
    s.includes('activ') ||
    s.includes('al día') ||
    s.includes('al dia') ||
    s.includes('sincron')
  ) {
    return 'emerald';
  }
  if (
    s.includes('rechaz') ||
    s.includes('anul') ||
    s.includes('vencid') ||
    s.includes('crític') ||
    s.includes('critic') ||
    s.includes('inactiv')
  ) {
    return 'rose';
  }
  if (
    s.includes('por confirmar') ||
    s.includes('por pagar') ||
    s.includes('facturado x pagar') ||
    s.includes('negoci') ||
    s.includes('revis') ||
    s.includes('pendiente') ||
    s.includes('prospecc') ||
    s.includes('propuesta')
  ) {
    return 'amber';
  }
  if (s.includes('ejecu') || s.includes('program') || s.includes('enviado')) {
    return 'indigo';
  }
  return 'neutral';
}

interface SemanticCardProps extends React.HTMLAttributes<HTMLDivElement> {
  accent?: AccentTone;
  hoverable?: boolean;
  children: React.ReactNode;
}

export const SemanticCard: React.FC<SemanticCardProps> = ({
  accent = 'neutral',
  hoverable = false,
  className = '',
  children,
  ...rest
}) => {
  return (
    <div
      {...rest}
      className={`relative rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm transition-all ${
        hoverable
          ? 'hover:border-[var(--border-strong)] hover:-translate-y-0.5 hover:shadow-md'
          : ''
      } ${className}`}
    >
      <div
        aria-hidden="true"
        className={`h-[2.5px] w-9 rounded-full ${ACCENT_BAR_COLORS[accent]} mb-3 opacity-90`}
      />
      {children}
    </div>
  );
};

interface ModuleHeaderCardProps {
  accent?: AccentTone;
  title: React.ReactNode;
  subtitle: React.ReactNode;
  actions?: React.ReactNode;
  subToolbar?: React.ReactNode;
  className?: string;
}

export const ModuleHeaderCard: React.FC<ModuleHeaderCardProps> = ({
  accent = 'indigo',
  title,
  subtitle,
  actions,
  subToolbar,
  className = '',
}) => {
  return (
    <SemanticCard accent={accent} className={`p-4 sm:p-5 space-y-3.5 ${className}`}>
      <div className="flex flex-wrap items-start xl:items-center justify-between gap-x-6 gap-y-3">
        <div className="flex-1 min-w-[260px]">
          <h2 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight leading-snug">
            {title}
          </h2>
          <p className="text-[11px] sm:text-xs text-[var(--ink-secondary)] mt-0.5 leading-snug">
            {subtitle}
          </p>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
      {subToolbar && (
        <div className="pt-3 border-t border-[var(--border-subtle)]">
          {subToolbar}
        </div>
      )}
    </SemanticCard>
  );
};

interface StatusPillProps {
  label: string;
  tone?: AccentTone;
  className?: string;
}

const DOT_TONES: Record<AccentTone, string> = {
  emerald: 'bg-emerald-500 dark:bg-emerald-400',
  amber: 'bg-amber-500 dark:bg-amber-400',
  rose: 'bg-rose-500 dark:bg-rose-400',
  indigo: 'bg-indigo-500 dark:bg-[#BFB2EA]',
  sky: 'bg-sky-500 dark:bg-sky-400',
  neutral: 'bg-stone-400 dark:bg-slate-400',
};

export const StatusDotBadge: React.FC<StatusPillProps> = ({ label, tone, className = '' }) => {
  const resolved = tone || getStatusAccentTone(label);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-subtle)] whitespace-nowrap ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${DOT_TONES[resolved]}`} />
      <span>{label}</span>
    </span>
  );
};

export const ICON_TONE_TEXT = {
  mail: 'text-indigo-600 dark:text-[#BFB2EA]',
  whatsapp: 'text-emerald-600 dark:text-emerald-400',
  phone: 'text-sky-600 dark:text-sky-400',
  meeting: 'text-violet-600 dark:text-violet-400',
  document: 'text-amber-600 dark:text-amber-400',
  upload: 'text-indigo-600 dark:text-[#BFB2EA]',
  view: 'text-sky-600 dark:text-sky-400',
  location: 'text-rose-600 dark:text-rose-400',
  payment: 'text-emerald-600 dark:text-emerald-400',
  edit: 'text-[var(--ink-secondary)]',
  delete: 'text-rose-600 dark:text-rose-400',
} as const;

interface IconActionBtnProps {
  icon: BsIcon;
  title: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  tone?: 'default' | 'indigo' | 'violet' | 'emerald' | 'amber' | 'rose' | 'sky';
  size?: 'sm' | 'md';
  href?: string;
  disabled?: boolean;
  className?: string;
}

const ACTION_TONE_CLASSES: Record<NonNullable<IconActionBtnProps['tone']>, string> = {
  default:
    'bg-[var(--bg-well)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]',
  indigo:
    'bg-[var(--bg-well)] text-indigo-600 dark:text-[#BFB2EA] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]',
  violet:
    'bg-[var(--bg-well)] text-violet-600 dark:text-violet-400 border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]',
  emerald:
    'bg-[var(--bg-well)] text-emerald-600 dark:text-emerald-400 border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]',
  amber:
    'bg-[var(--bg-well)] text-amber-600 dark:text-amber-400 border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]',
  rose:
    'bg-[var(--bg-well)] text-rose-600 dark:text-rose-400 border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]',
  sky:
    'bg-[var(--bg-well)] text-sky-600 dark:text-sky-400 border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]',
};

export const IconActionBtn: React.FC<IconActionBtnProps> = ({
  icon: Icon,
  title,
  onClick,
  tone = 'default',
  size = 'sm',
  href,
  disabled = false,
  className = '',
}) => {
  const dims = size === 'sm' ? 'w-7 h-7 rounded-lg' : 'w-8 h-8 rounded-xl';
  const iconDims = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const cls = `inline-flex items-center justify-center border transition active:scale-95 shrink-0 cursor-pointer disabled:opacity-40 disabled:pointer-events-none ${dims} ${ACTION_TONE_CLASSES[tone]} ${className}`;

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title={title}
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={cls}
      >
        <Icon className={iconDims} />
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={cls}
    >
      <Icon className={iconDims} />
    </button>
  );
};

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  zIndexClass?: string;
  dockSide?: 'center' | 'left-half';
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  zIndexClass = 'z-50',
  dockSide = 'center',
  headerActions,
  children,
}) => {
  const modalId = useId();
  const mouseDownBackdropRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    OPEN_MODAL_STACK.push(modalId);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && OPEN_MODAL_STACK[OPEN_MODAL_STACK.length - 1] === modalId) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      const idx = OPEN_MODAL_STACK.lastIndexOf(modalId);
      if (idx >= 0) OPEN_MODAL_STACK.splice(idx, 1);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, modalId]);

  if (!open) return null;

  const containerPositionClass =
    dockSide === 'left-half'
      ? 'fixed inset-y-0 left-0 w-full md:w-[50vw] bg-black/60 backdrop-blur-xs md:bg-transparent md:backdrop-blur-none flex items-center justify-center p-3 sm:p-6 overflow-y-auto'
      : 'fixed inset-0 bg-black/70 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 pt-6 sm:pt-10 pb-8 overflow-y-auto';

  return (
    <div
      className={`${containerPositionClass} ${zIndexClass}`}
      onMouseDown={(e) => {
        mouseDownBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (mouseDownBackdropRef.current && e.target === e.currentTarget) onClose();
        mouseDownBackdropRef.current = false;
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${maxWidthClass} rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] p-5 sm:p-6 shadow-2xl space-y-4 text-[var(--ink-primary)]`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
          <div className="min-w-0">
            {subtitle && (
              <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-[#BFB2EA] truncate">
                {subtitle}
              </span>
            )}
            <h3 className="text-base sm:text-lg font-bold text-[var(--ink-primary)] tracking-tight mt-0.5 truncate">
              {title}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              title="Cerrar (Esc)"
              aria-label="Cerrar"
              className="w-8 h-8 rounded-xl bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
};

interface ConfirmDeleteModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  itemLabel?: string;
  warningText?: string;
  confirmLabel?: string;
  extraCheckbox?: {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  };
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  open,
  onClose,
  onConfirm,
  itemLabel,
  warningText,
  confirmLabel = 'Eliminar',
  extraCheckbox,
}) => {
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={() => {
        if (!deleting) onClose();
      }}
      title="Confirmar eliminación"
      subtitle="Acción de eliminación"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
          <div className="w-9 h-9 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
            <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              Seguro que quiere eliminar este elemento?
            </p>
            {itemLabel && (
              <p className="text-[11px] text-[var(--ink-secondary)] mt-1 truncate" title={itemLabel}>
                {itemLabel}
              </p>
            )}
          </div>
        </div>

        {warningText && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed">
            {warningText}
          </div>
        )}

        {extraCheckbox && (
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={extraCheckbox.checked}
              onChange={(e) => extraCheckbox.onChange(e.target.checked)}
              className="rounded border-[var(--border-strong)] accent-rose-600"
            />
            <span className="text-[11px] font-semibold text-[var(--ink-primary)]">
              {extraCheckbox.label}
            </span>
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] font-semibold cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer disabled:opacity-60"
          >
            {deleting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Eliminando...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>{confirmLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
