import { useEffect, useState, type ChangeEvent } from 'react';
import {
  ArrowCounterclockwise,
  BoxArrowUpRight,
  Check,
  Clipboard,
  Cloud,
  CloudCheck,
  Download,
  FolderSymlink,
  Magic,
} from 'react-bootstrap-icons';
import type { DeliverablePayload, DeliverableSpec, OutsideStage } from '../../types/outsideDeliverable';
import { isMasterProjectJson } from '../../utils/masterJson';
import { SemanticCard } from '../ui/CardPrimitives';

interface JsonEditorViewProps {
  spec: DeliverableSpec;
  stage: OutsideStage;
  currentData: DeliverablePayload;
  isCustomized?: boolean;
  cloudProjectActive?: boolean;
  cloudSyncState?: 'idle' | 'saving' | 'saved' | 'error';
  onApplyJson: (next: DeliverablePayload) => void;
  onImportMasterJson: (masterObj: Record<string, unknown>) => void;
  onExportMasterJson: () => void;
  onResetDeliverable?: () => void;
  onOpenCloudDriveManager?: (tab: 'cloud' | 'drive') => void;
  onNotify: (message: string) => void;
}

export function JsonEditorView({
  spec,
  stage,
  currentData,
  isCustomized = false,
  cloudProjectActive = false,
  cloudSyncState = 'idle',
  onApplyJson,
  onImportMasterJson,
  onExportMasterJson,
  onResetDeliverable,
  onOpenCloudDriveManager,
  onNotify,
}: JsonEditorViewProps) {
  const [draft, setDraft] = useState(() => JSON.stringify(currentData, null, 2));
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDraft(JSON.stringify(currentData, null, 2));
    setError(null);
  }, [currentData]);

  const handleFormat = () => {
    try {
      const parsed = JSON.parse(draft);
      setDraft(JSON.stringify(parsed, null, 2));
      setError(null);
      onNotify('JSON formateado correctamente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sintaxis JSON inválida.');
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      onNotify('JSON copiado al portapapeles.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('No se pudo copiar; copia manualmente desde el editor.');
    }
  };

  const handleDownload = () => {
    try {
      const parsed = JSON.parse(draft);
      const blob = new Blob([JSON.stringify(parsed, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${spec.id}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setError(null);
      onNotify(`Descargado ${spec.id}.json`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Corrige el JSON antes de descargar.');
    }
  };

  const processParsedJson = (parsed: unknown) => {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('El JSON raíz debe ser un objeto válido.');
    }
    if (isMasterProjectJson(parsed)) {
      onImportMasterJson(parsed as Record<string, unknown>);
      return;
    }
    onApplyJson(parsed as DeliverablePayload);
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      try {
        const parsed = JSON.parse(text);
        setError(null);
        processParsedJson(parsed);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Archivo JSON inválido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleApply = () => {
    try {
      const parsed = JSON.parse(draft);
      setError(null);
      processParsedJson(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de sintaxis JSON.');
    }
  };

  return (
    <SemanticCard accent="indigo" className="p-5 sm:p-6 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-[#BFB2EA]">
            Payload Estructurado · {stage.code}
          </span>
          <h3 className="text-base sm:text-lg font-bold text-[var(--ink-primary)] mt-0.5">
            Editor JSON en Vivo ({spec.code})
          </h3>
          <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
            Pega o importa un entregable individual o un <strong>JSON Maestro</strong> completo: el sistema detecta automáticamente las etapas incluidas y las carga en el proyecto.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs cursor-pointer transition">
            <FolderSymlink className="w-3.5 h-3.5" />
            <span>Importar JSON / Maestro</span>
            <input type="file" accept=".json,application/json" onChange={handleImportFile} className="sr-only" />
          </label>

          <button
            type="button"
            onClick={async () => {
              const { IPLACEX_MASTER_PROJECT } = await import('../../data/deliverables/iplacexMaster');
              onImportMasterJson(IPLACEX_MASTER_PROJECT);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 cursor-pointer transition"
            title="Cargar directamente los 16 entregables (Etapas 1 a 5) de IPLACEX"
          >
            <FolderSymlink className="w-3.5 h-3.5" />
            <span>Cargar Maestro IPLACEX</span>
          </button>

          <button
            type="button"
            onClick={onExportMasterJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] cursor-pointer transition"
            title="Descargar paquete JSON Maestro con las 5 etapas"
          >
            <BoxArrowUpRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Exportar Maestro</span>
          </button>

          {onOpenCloudDriveManager && (
            <button
              type="button"
              onClick={() => onOpenCloudDriveManager('cloud')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition whitespace-nowrap ${
                cloudProjectActive && cloudSyncState === 'saved'
                  ? 'bg-emerald-500/12 hover:bg-emerald-500/20 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                  : 'bg-indigo-500/12 hover:bg-indigo-500/22 border-indigo-500/35 text-indigo-700 dark:text-[#BFB2EA]'
              }`}
              title="Guardar o abrir JSON Maestro directamente en Firestore o carpeta del cliente en Drive"
            >
              {cloudProjectActive && cloudSyncState === 'saved' ? (
                <CloudCheck className="w-3.5 h-3.5" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              <span>Nube & Drive</span>
            </button>
          )}

          {isCustomized && onResetDeliverable && (
            <button
              type="button"
              onClick={onResetDeliverable}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer transition whitespace-nowrap"
              title="Restablecer este entregable al ejemplo base o plantilla limpia"
            >
              <ArrowCounterclockwise className="w-3.5 h-3.5" />
              <span>Restablecer</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleFormat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] cursor-pointer transition whitespace-nowrap"
          >
            <Magic className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
            <span>Formatear</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] cursor-pointer transition whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Clipboard className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] cursor-pointer transition whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
            <span>Descargar .json</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <strong>Error de sintaxis JSON:</strong> {error}
        </div>
      )}

      <div className="rounded-2xl border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-well)]">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
          aria-label="Editor JSON del entregable"
          className="custom-scrollbar w-full h-[460px] bg-[var(--bg-well)] text-[var(--ink-primary)] font-mono text-xs leading-relaxed p-5 focus:outline-none resize-y"
        />

        <div className="px-4 py-3 bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] flex items-center justify-end">
          <button
            type="button"
            onClick={handleApply}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition cursor-pointer"
          >
            Renderizar Documento / Cargar Maestro
          </button>
        </div>
      </div>
    </SemanticCard>
  );
}
