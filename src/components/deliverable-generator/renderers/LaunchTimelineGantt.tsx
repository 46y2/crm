import React, { useState } from 'react';
import { XLg as X } from 'react-bootstrap-icons';
import type { GanttTrack, LaunchTimelineData, LegacyMilestone } from '../../../types/outsideDeliverable';

interface LaunchTimelineGanttProps {
  data: LaunchTimelineData | LegacyMilestone[];
}

export const LaunchTimelineGantt: React.FC<LaunchTimelineGanttProps> = ({ data }) => {
  const [selectedTrack, setSelectedTrack] = useState<{
    track: GanttTrack;
    periodRange: string;
  } | null>(null);

  if (!data) return null;

  const isLegacyArray = Array.isArray(data);
  const periods =
    !isLegacyArray && Array.isArray(data.periods) && data.periods.length > 0
      ? data.periods
      : Array.from(
          { length: (!isLegacyArray && Number(data.totalPeriods)) || (isLegacyArray ? data.length : 8) },
          (_, i) => `S${i + 1}`
        );

  const tracks: GanttTrack[] = isLegacyArray
    ? data.map((m, idx) => ({
        stageName: m.phaseTag ? `${m.phaseTag} · ${m.title || ''}` : m.title || `Etapa ${idx + 1}`,
        owner: m.owner || '',
        startPeriod: idx + 1,
        endPeriod: idx + 1,
        barTone: idx % 3 === 0 ? 'lavender' : idx % 3 === 1 ? 'lime' : 'ink',
        milestones: [m.deliverable, m.timing ? `Hito: ${m.timing}` : ''].filter(
          (x): x is string => Boolean(x)
        ),
      }))
    : Array.isArray(data.tracks)
    ? data.tracks
    : [];

  if (tracks.length === 0) {
    return (
      <div className="rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-strong)] px-4 py-3 text-xs text-[var(--ink-muted)]">
        Pendiente de poblar hitos y períodos en la Carta Gantt del piloto.
      </div>
    );
  }

  const colCount = periods.length;
  const timeUnitLabel = (!isLegacyArray && data.timeUnitLabel) || 'Semanas';

  const barToneClasses: Record<string, string> = {
    lavender:
      'bg-indigo-500/20 text-indigo-700 dark:text-[#BFB2EA] border-indigo-500/35',
    lime: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
    ink: 'bg-indigo-600 text-white border-indigo-500',
  };

  return (
    <div className="print-break-inside-avoid rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden shadow-sm">
      <div className="px-5 py-3.5 bg-[var(--bg-well)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold text-[var(--ink-primary)]">
            Carta Gantt · <span className="font-mono tabular-nums">{colCount}</span> {timeUnitLabel}
          </span>
          <span className="text-[var(--ink-muted)] hidden sm:inline">
            · Haz clic en cada barra para inspeccionar hitos.
          </span>
        </div>
        <div className="flex items-center gap-4 text-[11px] text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500/30 border border-indigo-500/50" />
            <span>Setup</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/30 border border-emerald-500/50" />
            <span>Gate</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-indigo-600" />
            <span>En Vivo</span>
          </span>
        </div>
      </div>

      <div className="hidden lg:grid lg:grid-cols-12 bg-[var(--bg-well)]/60 border-b border-[var(--border-subtle)]">
        <div className="lg:col-span-4 px-4 py-2 text-[11px] font-bold text-[var(--ink-muted)]">
          Fase y Entregables
        </div>
        <div
          style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
          className="lg:col-span-8 grid px-2"
        >
          {periods.map((p) => (
            <div
              key={p}
              className="text-center text-[11px] font-mono tabular-nums font-semibold text-[var(--ink-muted)] py-2 border-l border-[var(--border-subtle)]"
            >
              {p}
            </div>
          ))}
        </div>
      </div>

      <div className="divide-y divide-[var(--border-subtle)]">
        {tracks.map((tr) => {
          const start = Math.max(1, Math.min(colCount, Number(tr.startPeriod) || 1));
          const end = Math.max(start, Math.min(colCount, Number(tr.endPeriod) || start));
          const span = end - start + 1;
          const toneClass = barToneClasses[tr.barTone || 'lavender'] || barToneClasses.lavender;
          const periodRangeLabel =
            start === end ? periods[start - 1] : `${periods[start - 1]} – ${periods[end - 1]}`;

          return (
            <div
              key={tr.stageName}
              className="grid grid-cols-1 lg:grid-cols-12 items-center hover:bg-[var(--bg-well)]/50 transition-colors"
            >
              <div className="lg:col-span-4 p-4 space-y-1">
                <div className="font-bold text-xs sm:text-sm text-[var(--ink-primary)] leading-snug">
                  {tr.stageName}
                </div>
                {tr.owner && (
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    Responsable: <span className="font-semibold text-[var(--ink-primary)]">{tr.owner}</span>
                  </div>
                )}
                {Array.isArray(tr.milestones) && tr.milestones.length > 0 && (
                  <ul className="pt-1 space-y-0.5 text-[11px] text-[var(--ink-secondary)] list-disc list-inside">
                    {tr.milestones.map((ms) => (
                      <li key={ms}>{ms}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="lg:col-span-8 relative px-3 py-3 lg:py-4">
                <div className="relative w-full h-10 rounded-lg bg-[var(--bg-well)] border border-[var(--border-subtle)] overflow-hidden">
                  <div
                    style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
                    className="grid w-full h-full pointer-events-none"
                  >
                    {periods.map((p) => (
                      <div key={p} className="border-l border-[var(--border-subtle)] h-full" />
                    ))}
                  </div>
                  <div
                    style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
                    className="absolute inset-0 grid items-center px-1"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTrack({
                          track: tr,
                          periodRange: periodRangeLabel,
                        })
                      }
                      style={{ gridColumn: `${start} / span ${span}` }}
                      className={`badge-print h-7 rounded-md border px-2.5 text-[11px] font-mono tabular-nums font-bold truncate hover:brightness-95 transition cursor-pointer text-left flex items-center justify-between gap-1 ${toneClass}`}
                      title={`Ver hitos de ${tr.stageName}`}
                    >
                      <span className="truncate">{periodRangeLabel}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {selectedTrack && (
        <div className="no-print border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] px-5 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono tabular-nums font-bold text-indigo-600 dark:text-[#BFB2EA]">
                {selectedTrack.periodRange}
              </span>
              <span aria-hidden="true" className="text-[var(--ink-muted)]">·</span>
              <span className="font-bold text-sm text-[var(--ink-primary)]">{selectedTrack.track.stageName}</span>
              {selectedTrack.track.owner && (
                <>
                  <span aria-hidden="true" className="text-[var(--ink-muted)]">·</span>
                  <span className="text-[var(--ink-secondary)]">{selectedTrack.track.owner}</span>
                </>
              )}
            </div>
            {Array.isArray(selectedTrack.track.milestones) &&
              selectedTrack.track.milestones.length > 0 && (
                <ul className="list-disc list-inside space-y-0.5 text-[var(--ink-secondary)]">
                  {selectedTrack.track.milestones.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              )}
          </div>
          <button
            type="button"
            onClick={() => setSelectedTrack(null)}
            className="self-end sm:self-start p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            aria-label="Cerrar detalle de hito"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
