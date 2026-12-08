import React, { useState } from 'react';
import { CheckSquare, Square } from 'react-bootstrap-icons';
import type { DeliverableSpec } from '../../../types/outsideDeliverable';
import { SemanticCard } from '../../ui/CardPrimitives';

interface QualityGateAuditProps {
  spec: DeliverableSpec;
}

export const QualityGateAudit: React.FC<QualityGateAuditProps> = ({ spec }) => {
  const [checkedCriteria, setCheckedCriteria] = useState<Record<string, boolean>>({});
  const [checkedRedFlags, setCheckedRedFlags] = useState<Record<string, boolean>>({});

  const toggleCriterion = (item: string) => {
    setCheckedCriteria((prev) => ({ ...prev, [item]: !prev[item] }));
  };

  const toggleRedFlag = (item: string) => {
    setCheckedRedFlags((prev) => ({ ...prev, [item]: !prev[item] }));
  };

  return (
    <SemanticCard accent="emerald" className="p-5 sm:p-6 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Control de Calidad Framework Outside V2.2
          </span>
          <h3 className="font-bold text-base sm:text-lg text-[var(--ink-primary)] mt-0.5">
            Criterios de Calidad, Red Flags y Validación de Salida
          </h3>
        </div>
        <div className="text-xs font-semibold text-indigo-600 dark:text-[#BFB2EA]">{spec.outputNext}</div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
        <div className="print-break-inside-avoid rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-4 space-y-3">
          <div className="font-bold text-[var(--ink-primary)]">Criterios de Calidad del Entregable</div>
          <ul className="space-y-2">
            {spec.qualityCriteria.map((criterion) => {
              const checked = Boolean(checkedCriteria[`${spec.id}-${criterion}`]);
              return (
                <li key={criterion}>
                  <button
                    type="button"
                    onClick={() => toggleCriterion(`${spec.id}-${criterion}`)}
                    className="w-full text-left flex items-start gap-2.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-[var(--ink-muted)] shrink-0 mt-0.5" />
                    )}
                    <span className={checked ? 'line-through text-[var(--ink-muted)]' : ''}>
                      {criterion}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="print-break-inside-avoid rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-4 space-y-3">
          <div className="font-bold text-[var(--ink-primary)]">Red Flags a Auditar Antes de Cerrar</div>
          <ul className="space-y-2">
            {spec.redFlags.map((flag) => {
              const checked = Boolean(checkedRedFlags[`${spec.id}-${flag}`]);
              return (
                <li key={flag}>
                  <button
                    type="button"
                    onClick={() => toggleRedFlag(`${spec.id}-${flag}`)}
                    className="w-full text-left flex items-start gap-2.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-[var(--ink-muted)] shrink-0 mt-0.5" />
                    )}
                    <span className={checked ? 'line-through text-[var(--ink-muted)]' : ''}>
                      {flag}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </SemanticCard>
  );
};
