import React from 'react';
import { formatKeyLabel, SECTION_DESCRIPTIONS } from '../../../data/deliverables/labels';
import { SemanticCard } from '../../ui/CardPrimitives';

const TITLE_KEYS = [
  'name',
  'title',
  'stageName',
  'hypothesisId',
  'principleId',
  'patternId',
  'artifactId',
  'reference',
  'kpiName',
  'decision',
  'wave',
  'momentName',
  'domainName',
  'category',
  'categoryName',
  'learningId',
];

const SECONDARY_META_KEYS = [
  'kpiCategory',
  'causalRole',
  'status',
  'priority',
  'phase',
  'evidenceLevel',
  'segment',
  'artifactType',
  'originType',
  'severity',
  'valueType',
];

const RenderValue: React.FC<{ value: unknown }> = ({ value }) => {
  if (value === null || value === undefined) return null;

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return (
      <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">{String(value)}</p>
    );
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return (
        <div className="rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-strong)] px-4 py-3 text-xs text-[var(--ink-muted)]">
          Sin registros todavía para esta sección. Complétalo en Contexto CRM (Generar IA) o en el Editor JSON / Maestro.
        </div>
      );
    }

    if (typeof value[0] === 'string' || typeof value[0] === 'number') {
      return (
        <ul className="space-y-1.5 list-disc list-inside text-xs sm:text-sm text-[var(--ink-secondary)]">
          {value.map((item, idx) => (
            <li key={`${String(item)}-${idx}`}>{String(item)}</li>
          ))}
        </ul>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {value.map((rawItem, idx) => {
          const obj = (rawItem && typeof rawItem === 'object' ? rawItem : {}) as Record<
            string,
            unknown
          >;
          const entries = Object.entries(obj);
          const idEntry = entries.find(([k]) => k === 'id');
          const titleEntry = entries.find(([k]) => TITLE_KEYS.includes(k)) || entries[0];
          const metaEntry = entries.find(([k]) => SECONDARY_META_KEYS.includes(k));

          return (
            <SemanticCard
              key={`${String(titleEntry?.[1] || idx)}-${idx}`}
              accent="neutral"
              className="print-break-inside-avoid p-4 sm:p-5 space-y-3"
            >
              <div className="space-y-1 pb-2.5 border-b border-[var(--border-subtle)]">
                {(idEntry || metaEntry) && (
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-indigo-600 dark:text-[#BFB2EA]">
                      {metaEntry ? String(metaEntry[1]) : ''}
                    </span>
                    {idEntry && (
                      <span className="font-mono tabular-nums font-bold text-[var(--ink-muted)]">
                        {String(idEntry[1])}
                      </span>
                    )}
                  </div>
                )}
                <h4 className="font-bold text-sm sm:text-base text-[var(--ink-primary)] leading-snug">
                  {String(titleEntry ? titleEntry[1] : `Elemento ${idx + 1}`)}
                </h4>
              </div>

              <div className="space-y-2.5">
                {entries
                  .filter(
                    ([k]) =>
                      k !== titleEntry?.[0] &&
                      k !== metaEntry?.[0] &&
                      k !== idEntry?.[0]
                  )
                  .map(([k, v]) => {
                    if (Array.isArray(v)) {
                      if (v.length > 0 && typeof v[0] === 'object') {
                        return (
                          <div key={k} className="space-y-1.5 pt-1">
                            <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                              {formatKeyLabel(k)}
                            </div>
                            <RenderValue value={v} />
                          </div>
                        );
                      }
                      return (
                        <div key={k} className="text-xs leading-relaxed">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            {formatKeyLabel(k)}:{' '}
                          </span>
                          <span className="text-[var(--ink-secondary)]">
                            {v.length > 0 ? v.map(String).join(' · ') : 'Pendiente'}
                          </span>
                        </div>
                      );
                    }

                    if (typeof v === 'object' && v !== null) {
                      return (
                        <div key={k} className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
                          <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                            {formatKeyLabel(k)}
                          </div>
                          <RenderValue value={v} />
                        </div>
                      );
                    }

                    return (
                      <div key={k} className="text-xs leading-relaxed">
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {formatKeyLabel(k)}:{' '}
                        </span>
                        <span className="text-[var(--ink-secondary)]">{String(v)}</span>
                      </div>
                    );
                  })}
              </div>
            </SemanticCard>
          );
        })}
      </div>
    );
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return null;

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {entries.map(([k, v]) => {
          const isComplex = Array.isArray(v) || (typeof v === 'object' && v !== null);
          return (
            <SemanticCard
              key={k}
              accent="neutral"
              className={`print-break-inside-avoid p-4 sm:p-5 space-y-2 ${
                isComplex ? 'md:col-span-2' : ''
              }`}
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                {formatKeyLabel(k)}
              </div>
              <RenderValue value={v} />
            </SemanticCard>
          );
        })}
      </div>
    );
  }

  return null;
};

interface SectionHeaderProps {
  sectionKey: string;
  stageCode: string;
  deliverableTitle: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  sectionKey,
  stageCode,
  deliverableTitle,
}) => {
  const description = SECTION_DESCRIPTIONS[sectionKey];
  return (
    <div className="space-y-1">
      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
        {stageCode} · {deliverableTitle}
      </span>
      <h3 className="text-base sm:text-lg font-bold text-[var(--ink-primary)] tracking-tight">
        {formatKeyLabel(sectionKey)}
      </h3>
      {description && (
        <p className="text-xs text-[var(--ink-secondary)] max-w-3xl leading-relaxed">
          {description}
        </p>
      )}
    </div>
  );
};

interface GenericSectionRendererProps {
  sectionKey: string;
  stageCode: string;
  deliverableTitle: string;
  value: unknown;
}

export const GenericSectionRenderer: React.FC<GenericSectionRendererProps> = ({
  sectionKey,
  stageCode,
  deliverableTitle,
  value,
}) => {
  return (
    <section className="space-y-3.5">
      <SectionHeader
        sectionKey={sectionKey}
        stageCode={stageCode}
        deliverableTitle={deliverableTitle}
      />
      <RenderValue value={value} />
    </section>
  );
};
