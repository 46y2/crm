import React from 'react';
import type { CapabilityDomain } from '../../../types/outsideDeliverable';
import { SemanticCard } from '../../ui/CardPrimitives';

interface CapabilityRadarProps {
  domains: CapabilityDomain[];
}

export const CapabilityRadar: React.FC<CapabilityRadarProps> = ({ domains }) => {
  if (!Array.isArray(domains) || domains.length === 0) {
    return (
      <div className="rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-strong)] px-4 py-3 text-xs text-[var(--ink-muted)]">
        Pendiente de poblar dimensiones de madurez para graficar el radar de capacidades.
      </div>
    );
  }

  const count = domains.length;
  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = 104;
  const rings = [25, 50, 75, 100];

  const getPoint = (index: number, pct: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    const r = (pct / 100) * maxRadius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      angle,
    };
  };

  const dataPoints = domains.map((d, idx) => {
    const score = Math.max(0, Math.min(100, Number(d.readinessScore) || 0));
    return { ...getPoint(idx, score), score, name: d.domainName || '' };
  });

  const polygonPoints = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <SemanticCard accent="indigo" className="print-break-inside-avoid p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Índice de Preparación Organizacional
          </span>
          <h4 className="font-bold text-base sm:text-lg text-[var(--ink-primary)] mt-0.5">
            Radar de Madurez · {count} Dimensiones de Capacidad
          </h4>
        </div>
        <div className="flex items-center gap-3 text-xs text-[var(--ink-secondary)]">
          <span>Nivel Actual (%)</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-[var(--ink-primary)]">Meta Escala: 100%</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-6 flex items-center justify-center rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-4">
          <svg
            viewBox={`-55 -15 ${size + 110} ${size + 35}`}
            className="w-full max-w-[390px] h-auto overflow-visible"
            role="img"
            aria-label="Gráfico de radar de madurez por dimensión de capacidad"
          >
            {rings.map((ringPct) => {
              const pts = domains
                .map((_, idx) => {
                  const p = getPoint(idx, ringPct);
                  return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                })
                .join(' ');
              const labelPt = getPoint(0, ringPct);
              return (
                <g key={ringPct}>
                  <polygon
                    points={pts}
                    fill="none"
                    stroke="var(--border-strong)"
                    strokeWidth="1"
                    strokeDasharray={ringPct === 100 ? undefined : '3 3'}
                  />
                  <text
                    x={(labelPt.x + 5).toFixed(1)}
                    y={(labelPt.y - 3).toFixed(1)}
                    fill="var(--ink-muted)"
                    fontSize="9"
                    fontWeight="600"
                  >
                    {ringPct}%
                  </text>
                </g>
              );
            })}

            {domains.map((d, idx) => {
              const outer = getPoint(idx, 100);
              const labelPos = getPoint(idx, 124);
              const cos = Math.cos(outer.angle);
              const textAnchor = Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';
              const rawName = String(d.domainName || '');
              const shortLines = rawName.includes('&')
                ? rawName.split('&').map((part, pIdx) => (pIdx === 0 ? `${part.trim()} &` : part.trim()))
                : [rawName];

              return (
                <g key={rawName}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={outer.x.toFixed(1)}
                    y2={outer.y.toFixed(1)}
                    stroke="var(--border-strong)"
                    strokeWidth="1"
                  />
                  <text
                    x={labelPos.x.toFixed(1)}
                    y={labelPos.y.toFixed(1)}
                    textAnchor={textAnchor}
                    fill="var(--ink-primary)"
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    {shortLines.map((line, lineIdx) => (
                      <tspan
                        key={line}
                        x={labelPos.x.toFixed(1)}
                        dy={lineIdx === 0 ? '0' : '12'}
                      >
                        {line}
                      </tspan>
                    ))}
                  </text>
                </g>
              );
            })}

            <polygon
              points={polygonPoints}
              fill="rgba(126, 107, 196, 0.28)"
              stroke="#7e6bc4"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />

            {dataPoints.map((p) => (
              <circle
                key={p.name}
                cx={p.x.toFixed(1)}
                cy={p.y.toFixed(1)}
                r="5.5"
                fill="#bfb2ea"
                stroke="var(--bg-surface)"
                strokeWidth="2"
              />
            ))}
          </svg>
        </div>

        <div className="lg:col-span-6 divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl bg-[var(--bg-well)]">
          {domains.map((d) => {
            const score = Math.max(0, Math.min(100, Number(d.readinessScore) || 0));
            const barColor =
              score >= 80
                ? 'bg-emerald-500 dark:bg-emerald-400'
                : score >= 55
                ? 'bg-indigo-600 dark:bg-[#BFB2EA]'
                : 'bg-amber-500 dark:bg-amber-400';
            return (
              <div key={d.domainName} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-xs sm:text-sm text-[var(--ink-primary)] leading-snug">
                    {d.domainName}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-xs text-[var(--ink-primary)]">
                    {score}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden border border-[var(--border-subtle)]">
                  <div style={{ width: `${score}%` }} className={`h-full ${barColor} rounded-full`} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </SemanticCard>
  );
};
