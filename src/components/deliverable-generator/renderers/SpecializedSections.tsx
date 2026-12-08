import { formatKeyLabel } from '../../../data/deliverables/labels';
import type { CapabilityDomain } from '../../../types/outsideDeliverable';
import { SemanticCard } from '../../ui/CardPrimitives';

function EmptySectionNotice({ text }: { text?: string }) {
  return (
    <div className="rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-strong)] px-4 py-3 text-xs text-[var(--ink-muted)]">
      {text || 'Sin registros todavía para esta sección. Complétalo en Contexto CRM (Generar IA) o en el Editor JSON / Maestro.'}
    </div>
  );
}

function StatusBadge({ label }: { label: string }) {
  const lower = label.toLowerCase();
  let tone = 'bg-[var(--bg-well)] text-[var(--ink-secondary)] border-[var(--border-subtle)]';
  if (
    lower.includes('p1') ||
    (lower.includes('validada') && !lower.includes('parcial')) ||
    lower.includes('lista') ||
    lower.includes('alta') ||
    lower.includes('impulsa') ||
    lower.includes('recomendado')
  ) {
    tone = 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  } else if (lower.includes('crítica') || lower.includes('p3') || lower.includes('descartar') || lower.includes('limita')) {
    tone = 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
  } else if (lower.includes('media') || lower.includes('subutilizada') || lower.includes('parcial') || lower.includes('p2')) {
    tone = 'bg-indigo-500/15 text-indigo-700 dark:text-[#BFB2EA] border-indigo-500/30';
  }

  return (
    <span
      className={`badge-print inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${tone}`}
    >
      {label}
    </span>
  );
}

export function CapabilityMatrixCards({ domains }: { domains: CapabilityDomain[] }) {
  if (!Array.isArray(domains) || domains.length === 0) {
    return <EmptySectionNotice text="Pendiente de poblar dominios y capacidades." />;
  }

  return (
    <div className="space-y-5">
      {domains.map((domain, dIdx) => {
        const caps = Array.isArray(domain.capabilities) ? domain.capabilities : [];
        return (
          <div key={`${domain.domainName}-${dIdx}`} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
              <h4 className="font-bold text-sm sm:text-base text-[var(--ink-primary)]">
                {domain.domainName}
              </h4>
              <span className="font-mono tabular-nums text-xs font-semibold text-indigo-600 dark:text-[#BFB2EA]">
                Madurez: {Number(domain.readinessScore) || 0}%
              </span>
            </div>

            {caps.length === 0 ? (
              <EmptySectionNotice text={`Pendiente de poblar capacidades en ${domain.domainName}.`} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {caps.map((cap, cIdx) => (
                  <SemanticCard
                    key={`${cap.name}-${cIdx}`}
                    accent="neutral"
                    className="print-break-inside-avoid p-5 space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                      <div className="space-y-0.5 min-w-0">
                        <h5 className="font-bold text-sm sm:text-base text-[var(--ink-primary)] leading-snug">
                          {cap.name}
                        </h5>
                        {Boolean(cap.owner) && (
                          <div className="text-[11px] text-[var(--ink-muted)]">
                            Responsable: <strong className="text-[var(--ink-primary)]">{cap.owner}</strong>
                          </div>
                        )}
                      </div>
                      {Boolean(cap.status) && <StatusBadge label={cap.status} />}
                    </div>

                    <div className="space-y-2.5 text-xs leading-relaxed">
                      <div>
                        <span className="font-semibold text-[var(--ink-primary)]">Requerimiento Piloto: </span>
                        <span className="text-[var(--ink-secondary)]">{cap.pilotRequirement || '—'}</span>
                      </div>
                      <div className="pt-2 border-t border-[var(--border-subtle)]">
                        <span className="font-semibold text-[var(--ink-primary)]">Requerimiento Escala: </span>
                        <span className="text-[var(--ink-secondary)]">{cap.scaleRequirement || '—'}</span>
                      </div>
                    </div>
                  </SemanticCard>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function OpportunityCards({ items }: { items: Array<Record<string, unknown>> }) {
  if (!Array.isArray(items) || items.length === 0) {
    return <EmptySectionNotice text="Pendiente de poblar matriz de oportunidades." />;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {items.map((item, idx) => (
        <SemanticCard
          key={`${String(item.id || idx)}`}
          accent="indigo"
          className="print-break-inside-avoid p-5 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div className="space-y-0.5 min-w-0">
                <div className="text-[11px] font-mono tabular-nums font-bold text-[var(--ink-muted)]">
                  {String(item.id || `OPP-${idx + 1}`)}
                </div>
                <h4 className="font-bold text-sm sm:text-base text-[var(--ink-primary)] leading-snug">
                  {String(item.title || '')}
                </h4>
              </div>
              <StatusBadge label={String(item.priority || 'Pendiente')} />
            </div>

            {Boolean(item.rationale) && (
              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{String(item.rationale)}</p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--border-subtle)] text-xs">
            <div>
              <div className="text-[11px] text-[var(--ink-muted)]">Impacto</div>
              <div className="font-semibold text-[var(--ink-primary)]">{String(item.impact || '—')}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-muted)]">Factibilidad</div>
              <div className="font-semibold text-[var(--ink-primary)]">{String(item.feasibility || '—')}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-muted)]">Alineación</div>
              <div className="font-semibold text-[var(--ink-primary)]">{String(item.alignment || '—')}</div>
            </div>
          </div>
        </SemanticCard>
      ))}
    </div>
  );
}

export function KpiTreeCards({ items }: { items: Array<Record<string, unknown>> }) {
  if (!Array.isArray(items) || items.length === 0) {
    return <EmptySectionNotice text="Pendiente de definir indicadores en el Measurement Model." />;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {items.map((kpi, idx) => (
        <SemanticCard
          key={`${String(kpi.kpiName || idx)}`}
          accent="neutral"
          className="print-break-inside-avoid p-5 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div className="space-y-0.5 min-w-0">
                {Boolean(kpi.kpiCategory || kpi.level) && (
                  <div className="text-[11px] font-semibold text-indigo-600 dark:text-[#BFB2EA]">
                    {String(kpi.kpiCategory || kpi.level)}
                  </div>
                )}
                <h4 className="font-bold text-sm sm:text-base text-[var(--ink-primary)] leading-snug">
                  {String(kpi.kpiName || '')}
                </h4>
              </div>
              <StatusBadge label={String(kpi.causalRole || kpi.cadence || 'Indicador')} />
            </div>

            {Boolean(kpi.definition) && (
              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{String(kpi.definition)}</p>
            )}
            {Boolean(kpi.formula) && (
              <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
                <strong className="text-[var(--ink-primary)]">Fórmula:</strong> {String(kpi.formula)}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--border-subtle)] text-xs">
            <div>
              <div className="text-[11px] text-[var(--ink-muted)]">Baseline</div>
              <div className="font-mono tabular-nums font-medium text-[var(--ink-secondary)] mt-0.5">
                {String(kpi.baseline || '—')}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-muted)]">Meta</div>
              <div className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                {String(kpi.target || '—')}
              </div>
            </div>
          </div>
        </SemanticCard>
      ))}
    </div>
  );
}

const CASE_PROFILE_KNOWN_KEYS = new Set([
  'reference',
  'segment',
  'mechanismAndBenefits',
  'appAndDigital',
  'behaviorTarget',
  'transferableLesson',
]);

export function CaseProfilesCards({ items }: { items: Array<Record<string, unknown>> }) {
  if (!Array.isArray(items) || items.length === 0) {
    return <EmptySectionNotice text="Pendiente de cargar referentes en el Benchmark Report." />;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {items.map((row, idx) => {
        const extraEntries = Object.entries(row).filter(([k]) => !CASE_PROFILE_KNOWN_KEYS.has(k));

        return (
          <SemanticCard
            key={`${String(row.reference || idx)}`}
            accent="neutral"
            className="print-break-inside-avoid p-5 space-y-3"
          >
            <div className="border-b border-[var(--border-subtle)] pb-3 space-y-0.5">
              {Boolean(row.segment) && (
                <div className="text-[11px] font-semibold text-indigo-600 dark:text-[#BFB2EA]">
                  {String(row.segment)}
                </div>
              )}
              <h4 className="font-bold text-sm sm:text-base text-[var(--ink-primary)] leading-snug">
                {String(row.reference || `Referente ${idx + 1}`)}
              </h4>
            </div>

            <div className="space-y-2.5 text-xs leading-relaxed">
              {Boolean(row.mechanismAndBenefits) && (
                <div>
                  <span className="font-semibold text-[var(--ink-primary)]">Mecanismo y beneficios: </span>
                  <span className="text-[var(--ink-secondary)]">{String(row.mechanismAndBenefits)}</span>
                </div>
              )}
              {Boolean(row.appAndDigital) && (
                <div>
                  <span className="font-semibold text-[var(--ink-primary)]">Experiencia digital: </span>
                  <span className="text-[var(--ink-secondary)]">{String(row.appAndDigital)}</span>
                </div>
              )}
              {Boolean(row.behaviorTarget) && (
                <div>
                  <span className="font-semibold text-[var(--ink-primary)]">Comportamiento objetivo: </span>
                  <span className="text-[var(--ink-secondary)]">{String(row.behaviorTarget)}</span>
                </div>
              )}
              {Boolean(row.transferableLesson) && (
                <div className="pt-2 border-t border-[var(--border-subtle)]">
                  <span className="font-semibold text-[var(--ink-primary)]">Aprendizaje transferible: </span>
                  <span className="text-[var(--ink-secondary)]">{String(row.transferableLesson)}</span>
                </div>
              )}
              {extraEntries.map(([k, v]) => (
                <div key={k}>
                  <span className="font-semibold text-[var(--ink-primary)]">{formatKeyLabel(k)}: </span>
                  <span className="text-[var(--ink-secondary)]">
                    {Array.isArray(v) ? v.map(String).join(' · ') : String(v)}
                  </span>
                </div>
              ))}
            </div>
          </SemanticCard>
        );
      })}
    </div>
  );
}

export function ScenariosComparison({ items }: { items: Array<Record<string, unknown>> }) {
  if (!Array.isArray(items) || items.length === 0) {
    return <EmptySectionNotice text="Pendiente de definir escenarios comparables." />;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {items.map((sc, idx) => {
        const isRec = Boolean(sc.isRecommended);
        return (
          <SemanticCard
            key={`${String(sc.id || idx)}`}
            accent={isRec ? 'emerald' : 'neutral'}
            className={`print-break-inside-avoid p-5 sm:p-6 space-y-4 ${
              isRec ? 'ring-1 ring-emerald-500/35 bg-emerald-500/[0.04]' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono font-bold text-[var(--ink-muted)]">
                    {String(sc.id || `ESC-${idx + 1}`)}
                  </span>
                  {isRec && <StatusBadge label="Escenario Recomendado" />}
                </div>
                <h4 className="font-bold text-base sm:text-lg leading-snug text-[var(--ink-primary)]">
                  {String(sc.name || '')}
                </h4>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--border-subtle)] text-xs">
              <div>
                <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                  Impacto esperado
                </div>
                <div className="mt-0.5 font-medium text-[var(--ink-primary)]">{String(sc.impact || '—')}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                  Esfuerzo requerido
                </div>
                <div className="mt-0.5 font-medium text-[var(--ink-primary)]">{String(sc.effort || '—')}</div>
              </div>
            </div>

            {Boolean(sc.tradeOffs) && (
              <div className="pt-3 border-t border-[var(--border-subtle)] text-xs leading-relaxed text-[var(--ink-secondary)]">
                <span className="font-semibold text-[var(--ink-primary)]">Trade-offs: </span>
                {String(sc.tradeOffs)}
              </div>
            )}
          </SemanticCard>
        );
      })}
    </div>
  );
}

export function ActorsExchangeGrid({ items }: { items: Array<Record<string, unknown>> }) {
  if (!Array.isArray(items) || items.length === 0) {
    return <EmptySectionNotice text="Pendiente de poblar actores del ecosistema." />;
  }

  return (
    <div className="space-y-4">
      {items.map((actor, idx) => {
        const delivers = Array.isArray(actor.delivers) ? actor.delivers.map(String) : [];
        const receives = Array.isArray(actor.receives) ? actor.receives.map(String) : [];
        return (
          <SemanticCard
            key={`${String(actor.name || idx)}`}
            accent="indigo"
            className="print-break-inside-avoid p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h4 className="font-bold text-base sm:text-lg text-[var(--ink-primary)]">
                  {String(actor.name || `Actor ${idx + 1}`)}
                </h4>
                {Boolean(actor.role) && (
                  <p className="text-xs text-[var(--ink-secondary)]">{String(actor.role)}</p>
                )}
              </div>
              {Boolean(actor.keyBehaviorRequired) && (
                <div className="text-xs text-[var(--ink-primary)] bg-[var(--bg-well)] border border-[var(--border-subtle)] px-3 py-1.5 rounded-xl max-w-md">
                  <span className="font-semibold">Comportamiento clave: </span>
                  <span className="text-[var(--ink-secondary)]">{String(actor.keyBehaviorRequired)}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs sm:text-sm">
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-[#BFB2EA]">
                  Entrega al sistema →
                </div>
                {delivers.length > 0 ? (
                  <ul className="space-y-1.5 list-disc list-inside text-[var(--ink-secondary)]">
                    {delivers.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[var(--ink-muted)]">Pendiente de definir.</p>
                )}
              </div>
              <div className="space-y-2 md:border-l md:border-[var(--border-subtle)] md:pl-5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  ← Recibe del sistema
                </div>
                {receives.length > 0 ? (
                  <ul className="space-y-1.5 list-disc list-inside text-[var(--ink-secondary)]">
                    {receives.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[var(--ink-muted)]">Pendiente de definir.</p>
                )}
              </div>
            </div>
          </SemanticCard>
        );
      })}
    </div>
  );
}

export function JourneyStagesFlow({ items }: { items: Array<Record<string, unknown>> }) {
  if (!Array.isArray(items) || items.length === 0) {
    return <EmptySectionNotice text="Pendiente de mapear etapas del Experience Blueprint." />;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {items.map((st, idx) => (
        <SemanticCard
          key={`${String(st.stageId || idx)}`}
          accent="indigo"
          className="print-break-inside-avoid overflow-hidden flex flex-col p-0"
        >
          <div className="px-5 py-3.5 bg-[var(--bg-well)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono tabular-nums text-xs font-bold text-indigo-600 dark:text-[#BFB2EA]">
                {String(st.stageId || `0${idx + 1}`)}
              </span>
              <h4 className="font-bold text-sm sm:text-base text-[var(--ink-primary)]">
                {String(st.stageName || '')}
              </h4>
            </div>
            {Boolean(st.phase) && <StatusBadge label={String(st.phase)} />}
          </div>

          <div className="p-5 space-y-2.5 text-xs flex-1">
            <div>
              <span className="font-semibold text-[var(--ink-primary)]">Objetivo del usuario: </span>
              <span className="text-[var(--ink-secondary)]">{String(st.userGoal || '—')}</span>
            </div>
            <div>
              <span className="font-semibold text-[var(--ink-primary)]">Comportamiento esperado: </span>
              <span className="text-[var(--ink-secondary)]">{String(st.targetBehavior || '—')}</span>
            </div>
            <div>
              <span className="font-semibold text-[var(--ink-primary)]">Puntos de contacto: </span>
              <span className="text-[var(--ink-secondary)]">{String(st.touchpoints || '—')}</span>
            </div>
            <div>
              <span className="font-semibold text-[var(--ink-primary)]">Valor entregado: </span>
              <span className="text-[var(--ink-secondary)]">{String(st.valueDelivered || '—')}</span>
            </div>
          </div>

          <div className="px-5 py-3.5 bg-[var(--bg-well)] border-t border-[var(--border-subtle)] space-y-1.5 text-xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Backstage y Señal
            </div>
            <div>
              <span className="font-semibold text-[var(--ink-primary)]">Trigger: </span>
              <span className="text-[var(--ink-secondary)]">{String(st.backstageTrigger || '—')}</span>
            </div>
            <div>
              <span className="font-semibold text-[var(--ink-primary)]">Señal capturada: </span>
              <span className="text-[var(--ink-secondary)]">{String(st.signalCaptured || '—')}</span>
            </div>
          </div>
        </SemanticCard>
      ))}
    </div>
  );
}

export function BehavioralContrast({ data }: { data: Record<string, unknown> }) {
  const driving = Array.isArray(data.valueDrivingBehaviors)
    ? (data.valueDrivingBehaviors as Array<Record<string, unknown>>)
    : [];
  const limiting = Array.isArray(data.valueLimitingBehaviors)
    ? (data.valueLimitingBehaviors as Array<Record<string, unknown>>)
    : [];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <SemanticCard accent="emerald" className="print-break-inside-avoid p-5 space-y-3">
        <div className="border-b border-[var(--border-subtle)] pb-2.5 flex items-center justify-between gap-2">
          <h4 className="font-bold text-sm sm:text-base text-[var(--ink-primary)]">
            Comportamientos Impulsores de Valor
          </h4>
          <StatusBadge label="Impulsa" />
        </div>
        {driving.length === 0 ? (
          <EmptySectionNotice />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {driving.map((item, idx) => (
              <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1 text-xs">
                <div className="font-semibold text-[var(--ink-primary)]">{String(item.behavior || '')}</div>
                <div className="text-[var(--ink-muted)]">
                  <strong>Segmento:</strong> {String(item.segment || '—')}
                </div>
                <div className="text-[var(--ink-secondary)]">
                  <strong>Señal observable:</strong> {String(item.signal || '—')}
                </div>
              </div>
            ))}
          </div>
        )}
      </SemanticCard>

      <SemanticCard accent="amber" className="print-break-inside-avoid p-5 space-y-3">
        <div className="border-b border-[var(--border-subtle)] pb-2.5 flex items-center justify-between gap-2">
          <h4 className="font-bold text-sm sm:text-base text-[var(--ink-primary)]">
            Comportamientos Limitantes
          </h4>
          <StatusBadge label="Limita" />
        </div>
        {limiting.length === 0 ? (
          <EmptySectionNotice />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {limiting.map((item, idx) => (
              <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1 text-xs">
                <div className="font-semibold text-[var(--ink-primary)]">{String(item.behavior || '')}</div>
                <div className="text-[var(--ink-muted)]">
                  <strong>Segmento:</strong> {String(item.segment || '—')}
                </div>
                <div className="text-[var(--ink-secondary)]">
                  <strong>Señal observable:</strong> {String(item.signal || '—')}
                </div>
              </div>
            ))}
          </div>
        )}
      </SemanticCard>
    </div>
  );
}
