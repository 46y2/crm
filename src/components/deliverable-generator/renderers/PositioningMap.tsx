import React, { useEffect, useState } from 'react';
import type { PositioningMapData, PositioningNode } from '../../../types/outsideDeliverable';
import { SemanticCard } from '../../ui/CardPrimitives';

interface PositioningMapProps {
  data: PositioningMapData;
}

export const PositioningMap: React.FC<PositioningMapProps> = ({ data }) => {
  const [selectedNode, setSelectedNode] = useState<PositioningNode | null>(
    () => data.nodes?.find((n) => n.isClient) || data.nodes?.[0] || null
  );

  useEffect(() => {
    setSelectedNode(data.nodes?.find((n) => n.isClient) || data.nodes?.[0] || null);
  }, [data]);

  if (!data || !Array.isArray(data.nodes) || data.nodes.length === 0) {
    return (
      <section className="space-y-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Matriz Perceptual
          </span>
          <h3 className="text-base sm:text-lg font-bold text-[var(--ink-primary)]">
            {data?.title || 'Mapa de Posicionamiento Competitivo'}
          </h3>
        </div>
        <div className="rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-strong)] px-4 py-3 text-xs text-[var(--ink-muted)]">
          Pendiente de poblar nodos competitivos en este mapa.
        </div>
      </section>
    );
  }

  const xLeft = data.xAxis?.left || 'Izquierda';
  const xRight = data.xAxis?.right || 'Derecha';
  const yTop = data.yAxis?.top || 'Superior';
  const yBottom = data.yAxis?.bottom || 'Inferior';

  return (
    <section className="print-break-inside-avoid space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Matriz Perceptual
          </span>
          <h3 className="text-base sm:text-lg font-bold text-[var(--ink-primary)]">
            {data.title || 'Mapa de Posicionamiento Competitivo'}
          </h3>
          {data.subtitle && <p className="text-xs text-[var(--ink-secondary)] mt-0.5">{data.subtitle}</p>}
        </div>
        <div className="flex items-center gap-4 text-xs text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 dark:bg-[#BFB2EA] ring-2 ring-indigo-500/30" />
            <span className="font-semibold text-[var(--ink-primary)]">Cliente</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-strong)]" />
            <span>Referentes</span>
          </span>
        </div>
      </div>

      <SemanticCard accent="indigo" className="p-4 sm:p-6 space-y-4">
        <div className="flex justify-center">
          <span className="text-[11px] font-semibold text-[var(--ink-primary)] tracking-wide">
            ↑ {yTop}
          </span>
        </div>

        <div className="flex flex-col lg:flex-row items-center gap-3">
          <div className="lg:w-36 text-center lg:text-right order-2 lg:order-1">
            <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">← {xLeft}</span>
          </div>

          <div className="relative flex-1 w-full h-[340px] sm:h-[380px] rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] overflow-hidden order-1 lg:order-2">
            <div className="grid grid-cols-2 grid-rows-2 w-full h-full pointer-events-none">
              <div className="border-r border-b border-[var(--border-subtle)] border-dashed p-3">
                <span className="text-[10px] font-mono font-semibold text-[var(--ink-muted)]">Q2</span>
              </div>
              <div className="bg-indigo-500/5 border-b border-[var(--border-subtle)] border-dashed p-3 text-right">
                <span className="text-[10px] font-mono font-semibold text-[var(--ink-muted)]">Q1</span>
              </div>
              <div className="border-r border-[var(--border-subtle)] border-dashed p-3 flex items-end">
                <span className="text-[10px] font-mono font-semibold text-[var(--ink-muted)]">Q3</span>
              </div>
              <div className="p-3 flex items-end justify-end">
                <span className="text-[10px] font-mono font-semibold text-[var(--ink-muted)]">Q4</span>
              </div>
            </div>

            <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-[var(--border-strong)]" />
            <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-[var(--border-strong)]" />

            {data.nodes.map((node) => {
              const leftPct = Math.max(10, Math.min(90, Number(node.x) || 50));
              const topPct = Math.max(12, Math.min(88, Number(node.y) || 50));
              const isClient = Boolean(node.isClient);
              const isSelected = selectedNode?.name === node.name;

              return (
                <button
                  key={node.name}
                  type="button"
                  onClick={() => setSelectedNode(node)}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  className={`badge-print absolute -translate-x-1/2 -translate-y-1/2 rounded-full whitespace-nowrap transition-transform cursor-pointer ${
                    isClient
                      ? 'bg-indigo-600 dark:bg-[#BFB2EA] text-white dark:text-[#12151d] border-2 border-indigo-400 dark:border-[#BFB2EA] ring-4 ring-indigo-500/25 z-20 px-3.5 py-1.5 text-xs sm:text-sm font-extrabold shadow-md'
                      : isSelected
                      ? 'bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-indigo-500 z-20 px-3 py-1 text-xs font-bold shadow-sm'
                      : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)] z-10 px-3 py-1 text-[11px] sm:text-xs font-semibold hover:border-indigo-500'
                  }`}
                >
                  <span>{node.name}</span>
                  {isClient && node.clientBadge && (
                    <span className="ml-1.5 text-[10px] font-bold opacity-85">
                      · {node.clientBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="lg:w-36 text-center lg:text-left order-3">
            <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">{xRight} →</span>
          </div>
        </div>

        <div className="flex justify-center">
          <span className="text-[11px] font-semibold text-[var(--ink-primary)] tracking-wide">
            ↓ {yBottom}
          </span>
        </div>

        {selectedNode && (
          <div className="no-print pt-3 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5">
              <span className="font-bold text-[var(--ink-primary)]">{selectedNode.name}</span>
              {selectedNode.statusNote && (
                <p className="text-[var(--ink-secondary)]">{selectedNode.statusNote}</p>
              )}
            </div>
            <div className="font-mono tabular-nums text-[11px] text-[var(--ink-muted)] shrink-0">
              Eje X: {selectedNode.x}% · Eje Y: {selectedNode.y}%
            </div>
          </div>
        )}

        {data.footerNote && (
          <div className="pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--ink-secondary)] leading-relaxed">
            <span className="font-semibold text-[var(--ink-primary)]">Nota contextual: </span>
            {data.footerNote}
          </div>
        )}
      </SemanticCard>
    </section>
  );
};
