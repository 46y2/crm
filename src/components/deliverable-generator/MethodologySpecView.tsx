import type { DeliverableSpec, OutsideStage } from '../../types/outsideDeliverable';
import { SemanticCard } from '../ui/CardPrimitives';

interface MethodologySpecViewProps {
  spec: DeliverableSpec;
  stage: OutsideStage;
}

export function MethodologySpecView({ spec, stage }: MethodologySpecViewProps) {
  return (
    <div className="space-y-4 sm:space-y-5">
      <SemanticCard accent="indigo" className="p-5 sm:p-6 space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-[#BFB2EA]">
          {stage.code} · {stage.name} · Código {spec.code} · {spec.version}
        </div>
        <h3 className="text-lg sm:text-xl font-extrabold text-[var(--ink-primary)] tracking-tight">
          Ficha Metodológica: {spec.title}
        </h3>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">{spec.purpose}</p>
      </SemanticCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SemanticCard accent="sky" className="p-5 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Pregunta que responde
          </div>
          <p className="text-xs sm:text-sm font-medium text-[var(--ink-primary)] leading-relaxed">
            {spec.questionAnswered}
          </p>
        </SemanticCard>

        <SemanticCard accent="emerald" className="p-5 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Principio rector
          </div>
          <p className="text-xs sm:text-sm font-medium text-[var(--ink-primary)] leading-relaxed">
            {spec.guidingPrinciple}
          </p>
        </SemanticCard>
      </div>

      <SemanticCard accent="neutral" className="p-5 sm:p-6 space-y-3">
        <h4 className="font-bold text-sm sm:text-base text-[var(--ink-primary)]">
          Proceso de Construcción Estándar
        </h4>
        <ol className="space-y-2 list-decimal list-inside text-xs sm:text-sm text-[var(--ink-secondary)]">
          {spec.processSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </SemanticCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SemanticCard accent="emerald" className="p-5 space-y-3">
          <h4 className="font-bold text-sm sm:text-base text-[var(--ink-primary)]">
            Criterios de Calidad
          </h4>
          <ul className="space-y-2 list-disc list-inside text-xs sm:text-sm text-[var(--ink-secondary)]">
            {spec.qualityCriteria.map((criterion) => (
              <li key={criterion}>{criterion}</li>
            ))}
          </ul>
        </SemanticCard>

        <SemanticCard accent="rose" className="p-5 space-y-3">
          <h4 className="font-bold text-sm sm:text-base text-[var(--ink-primary)]">
            Red Flags a Evitar
          </h4>
          <ul className="space-y-2 list-disc list-inside text-xs sm:text-sm text-[var(--ink-secondary)]">
            {spec.redFlags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </SemanticCard>
      </div>

      <div className="rounded-2xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-5 space-y-2 text-xs sm:text-sm">
        <div className="font-semibold text-[var(--ink-primary)]">
          Pregunta de Validación de {stage.code}:{' '}
          <span className="font-normal text-[var(--ink-secondary)]">{stage.validationQuestion}</span>
        </div>
        <div className="font-semibold text-[var(--ink-primary)]">
          Salida / Siguiente Paso:{' '}
          <span className="font-normal text-[var(--ink-secondary)]">{spec.outputNext}</span>
        </div>
        <div className="font-semibold text-[var(--ink-primary)]">
          Principios de la Etapa:{' '}
          <span className="font-normal text-[var(--ink-secondary)]">{stage.principles.join(' · ')}</span>
        </div>
      </div>
    </div>
  );
}
