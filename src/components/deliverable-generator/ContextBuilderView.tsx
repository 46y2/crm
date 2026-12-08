import { useState, type ChangeEvent } from 'react';
import { ArrowClockwise, Check, Clipboard, FolderSymlink, Plus } from 'react-bootstrap-icons';
import { buildAiPrompt } from '../../data/deliverables/catalog';
import { CLIENT_CONTEXT_PRESETS, createBlankClientContext } from '../../data/deliverables/presets';
import type { ClientContext, DeliverableSpec, OutsideStage } from '../../types/outsideDeliverable';
import { isMasterProjectJson } from '../../utils/masterJson';
import { SemanticCard } from '../ui/CardPrimitives';

interface ContextBuilderViewProps {
  spec: DeliverableSpec;
  stage: OutsideStage;
  clientContext: ClientContext;
  onChangeContext: (next: ClientContext) => void;
  onSyncContextToDocument: () => void;
  onImportMasterJson: (masterObj: Record<string, unknown>) => void;
  onNotify: (message: string) => void;
}

export function ContextBuilderView({
  spec,
  stage,
  clientContext,
  onChangeContext,
  onSyncContextToDocument,
  onImportMasterJson,
  onNotify,
}: ContextBuilderViewProps) {
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const promptText = buildAiPrompt(spec, clientContext);

  const handleField = (field: keyof ClientContext, value: string) => {
    onChangeContext({
      ...clientContext,
      [field]: value,
    });
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedPrompt(true);
      onNotify('Prompt + Schema JSON copiado al portapapeles.');
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      onNotify('No se pudo copiar automáticamente; selecciona el texto manualmente.');
    }
  };

  const handleImportMasterFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!isMasterProjectJson(parsed)) {
          onNotify('El archivo no contiene etapas o entregables de JSON Maestro reconocibles.');
          return;
        }
        onImportMasterJson(parsed as Record<string, unknown>);
      } catch (err) {
        onNotify(err instanceof Error ? `JSON inválido: ${err.message}` : 'Archivo JSON inválido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <SemanticCard accent="indigo" className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-[#BFB2EA]">
              Contexto del Cliente · {stage.code}
            </span>
            <h3 className="text-base sm:text-lg font-bold text-[var(--ink-primary)] mt-0.5">
              Contexto CRM y Carga de JSON Maestro
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Sube un archivo JSON Maestro de proyecto para cargar múltiples etapas a la vez, o define el contexto manual para generar con IA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition cursor-pointer">
              <FolderSymlink className="w-3.5 h-3.5" />
              <span>Subir JSON Maestro</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportMasterFile}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                onChangeContext({ ...CLIENT_CONTEXT_PRESETS.metromuv });
                onNotify('Preset MetroMUV cargado.');
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] transition cursor-pointer"
            >
              Preset MetroMUV
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeContext({ ...CLIENT_CONTEXT_PRESETS.cduc });
                onNotify('Preset CDUC cargado.');
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-primary)] transition cursor-pointer"
            >
              Preset CDUC
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeContext(createBlankClientContext());
                onNotify('Formulario limpiado para nuevo cliente.');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Limpiar</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <label htmlFor="ctx-client" className="block font-semibold text-[var(--ink-secondary)]">
              Cliente / Organización
            </label>
            <input
              id="ctx-client"
              type="text"
              value={clientContext.client}
              onChange={(e) => handleField('client', e.target.value)}
              placeholder="Ej. MetroMUV (Metro Emisora de Medios de Pago S.A.)"
              className="w-full rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ctx-industry" className="block font-semibold text-[var(--ink-secondary)]">
              Industria / Entorno Competitivo
            </label>
            <input
              id="ctx-industry"
              type="text"
              value={clientContext.industry}
              onChange={(e) => handleField('industry', e.target.value)}
              placeholder="Ej. Medios de Pago Prepago & Movilidad Urbana"
              className="w-full rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ctx-horizon" className="block font-semibold text-[var(--ink-secondary)]">
              Horizonte / Alcance
            </label>
            <input
              id="ctx-horizon"
              type="text"
              value={clientContext.horizon}
              onChange={(e) => handleField('horizon', e.target.value)}
              placeholder="Ej. Q1–Q2 (Piloto 8 semanas)"
              className="w-full rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ctx-sponsor" className="block font-semibold text-[var(--ink-secondary)]">
              Mandante / Patrocinador
            </label>
            <input
              id="ctx-sponsor"
              type="text"
              value={clientContext.sponsor}
              onChange={(e) => handleField('sponsor', e.target.value)}
              placeholder="Ej. Gerencia Comercial & Producto"
              className="w-full rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>
        </div>

        <div className="space-y-1.5 text-xs">
          <label htmlFor="ctx-challenge" className="block font-semibold text-[var(--ink-secondary)]">
            Solicitud / Desafío y Contexto de Negocio
          </label>
          <textarea
            id="ctx-challenge"
            rows={3}
            value={clientContext.challenge}
            onChange={(e) => handleField('challenge', e.target.value)}
            placeholder="Describe el mandato inicial, la brecha actual y el objetivo estratégico..."
            className="w-full rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-2.5 text-xs sm:text-sm text-[var(--ink-primary)] leading-relaxed focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="space-y-1.5 text-xs">
          <label htmlFor="ctx-environment" className="block font-semibold text-[var(--ink-secondary)]">
            Activos, Datos, Competidores y Restricciones Conocidas
          </label>
          <textarea
            id="ctx-environment"
            rows={3}
            value={clientContext.environment}
            onChange={(e) => handleField('environment', e.target.value)}
            placeholder="Lista activos existentes, referentes directos/análogos y restricciones operativas..."
            className="w-full rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-2.5 text-xs sm:text-sm text-[var(--ink-primary)] leading-relaxed focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onSyncContextToDocument}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition cursor-pointer"
          >
            <ArrowClockwise className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
            <span>Aplicar metadata al documento</span>
          </button>

          <button
            type="button"
            onClick={handleCopyPrompt}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition cursor-pointer"
          >
            {copiedPrompt ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Clipboard className="w-3.5 h-3.5" />}
            <span>{copiedPrompt ? 'Prompt copiado' : 'Copiar Prompt + Schema JSON'}</span>
          </button>
        </div>
      </SemanticCard>

      {/* Prompt Preview */}
      <SemanticCard accent="neutral" className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-indigo-600 dark:text-[#BFB2EA]">
            Vista previa del Prompt Estructurado ({stage.code} · {spec.title})
          </span>
          <span className="font-mono text-[11px] text-[var(--ink-muted)]">
            Formato: JSON estricto Framework Outside V2.2
          </span>
        </div>
        <pre className="custom-scrollbar max-h-72 overflow-y-auto rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-4 text-[11px] font-mono text-[var(--ink-secondary)] whitespace-pre-wrap leading-relaxed">
          {promptText}
        </pre>
      </SemanticCard>
    </div>
  );
}
