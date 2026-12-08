import type { DeliverableMetadata, DeliverableSpec, OutsideStage } from '../../../types/outsideDeliverable';
import { SemanticCard } from '../../ui/CardPrimitives';

interface DocumentHeroProps {
  spec: DeliverableSpec;
  stage: OutsideStage;
  metadata: DeliverableMetadata;
}

export function DocumentHero({ spec, stage, metadata }: DocumentHeroProps) {
  return (
    <SemanticCard
      accent="indigo"
      className="hero-card p-6 sm:p-8 print-break-inside-avoid space-y-4"
    >
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-indigo-600 dark:text-[#BFB2EA]">
        <span>{metadata.frameworkStage || `${stage.code} · ${stage.name}`}</span>
        <span aria-hidden="true" className="text-[var(--ink-muted)]">
          ·
        </span>
        <span className="text-[var(--ink-secondary)]">
          {metadata.deliverable || `${spec.title} ${spec.version}`}
        </span>
        {metadata.horizon && (
          <>
            <span aria-hidden="true" className="text-[var(--ink-muted)]">
              ·
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">{metadata.horizon}</span>
          </>
        )}
      </div>

      <h2 className="font-extrabold text-xl sm:text-3xl leading-tight text-[var(--ink-primary)] max-w-4xl tracking-tight">
        {metadata.title || spec.title}
      </h2>

      {metadata.subtitle && (
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed max-w-3xl">
          {metadata.subtitle}
        </p>
      )}

      <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--ink-secondary)]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          {metadata.client && (
            <div>
              <span className="font-semibold text-[var(--ink-muted)]">Cliente:</span>{' '}
              <span className="font-semibold text-[var(--ink-primary)]">{metadata.client}</span>
            </div>
          )}
          {metadata.date && (
            <div>
              <span className="font-semibold text-[var(--ink-muted)]">Fecha:</span>{' '}
              <span className="font-mono text-[var(--ink-primary)]">{metadata.date}</span>
            </div>
          )}
          <div>
            <span className="font-semibold text-[var(--ink-muted)]">Responsable:</span>{' '}
            <span className="font-semibold text-[var(--ink-primary)]">
              {metadata.owner || 'OUTSIDE CO.'}
            </span>
          </div>
        </div>
        <div className="text-indigo-600 dark:text-[#BFB2EA] font-semibold max-w-md">
          {spec.guidingPrinciple}
        </div>
      </div>
    </SemanticCard>
  );
}
