import React from 'react';
import { Check, Plus } from 'react-bootstrap-icons';
import type { PreDesignedKpiCategory } from '../../../types/outsideDeliverable';
import { SemanticCard } from '../../ui/CardPrimitives';

interface KpiCatalogGridProps {
  catalog: PreDesignedKpiCategory[];
  existingKpiNames: Set<string>;
  onIncludeKpi: (category: string, name: string, formula: string) => void;
}

export const KpiCatalogGrid: React.FC<KpiCatalogGridProps> = ({
  catalog,
  existingKpiNames,
  onIncludeKpi,
}) => {
  if (!Array.isArray(catalog) || catalog.length === 0) {
    return (
      <div className="rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-strong)] px-4 py-3 text-xs text-[var(--ink-muted)]">
        Pendiente de poblar catálogo de KPIs candidatos para Etapa 5.
      </div>
    );
  }

  const totalKpis = catalog.reduce((acc, c) => acc + (c.kpis?.length || 0), 0);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-indigo-500/10 border border-indigo-500/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <p className="text-[var(--ink-primary)] leading-relaxed">
          <strong>Puente hacia Etapa 5 (Validación y Aprendizaje):</strong> Estos KPIs pre-diseñados en 5
          categorías permiten instrumentar hipótesis y alimentar la <strong>Learning Library</strong>.
        </p>
        <span className="font-mono tabular-nums font-bold text-indigo-600 dark:text-[#BFB2EA] shrink-0">
          {totalKpis} KPIs disponibles
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {catalog.map((cat) => (
          <SemanticCard
            key={cat.category}
            accent="indigo"
            className="print-break-inside-avoid p-5 space-y-4"
          >
            <div className="border-b border-[var(--border-subtle)] pb-3">
              <h4 className="font-bold text-base text-[var(--ink-primary)]">{cat.category}</h4>
              {cat.description && (
                <p className="text-xs text-[var(--ink-secondary)] mt-1">{cat.description}</p>
              )}
            </div>

            <div className="divide-y divide-[var(--border-subtle)]">
              {(cat.kpis || []).map((kpi) => {
                const isAdded = existingKpiNames.has(kpi.name);
                return (
                  <div
                    key={kpi.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-[11px] font-mono tabular-nums font-semibold text-indigo-600 dark:text-[#BFB2EA]">
                          {kpi.id}
                        </span>
                        <span className="font-bold text-xs sm:text-sm text-[var(--ink-primary)]">
                          {kpi.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--ink-secondary)] leading-snug">
                        <span className="font-semibold text-[var(--ink-primary)]">Fórmula:</span> {kpi.formula}
                      </p>
                      {kpi.stage5Candidate && (
                        <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          Candidato Biblioteca Etapa 5
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onIncludeKpi(cat.category, kpi.name, kpi.formula)}
                      disabled={isAdded}
                      className={`no-print shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer ${
                        isAdded
                          ? 'bg-[var(--bg-well)] text-[var(--ink-muted)] border border-[var(--border-subtle)] cursor-default'
                          : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs'
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Incluido</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3 h-3" />
                          <span>Incluir</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </SemanticCard>
        ))}
      </div>
    </div>
  );
};
