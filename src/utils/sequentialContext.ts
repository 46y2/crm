import { ALL_DELIVERABLE_SPECS, getStageById } from '../data/deliverables/catalog';
import { formatKeyLabel } from '../data/deliverables/labels';
import type { AppData } from '../types';
import type { ClientContext, DeliverablePayload, StageId } from '../types/outsideDeliverable';

export interface SequentialStageItem {
  id: string;
  code: string;
  stageId: StageId;
  stageCode: string;
  title: string;
  summary: string;
  isPrior: boolean;
}

export interface CrmProjectHistoryDigest {
  projectSummary?: string;
  milestonesSummary?: string;
  communicationsSummary?: string;
  savedEntregablesSummary?: string;
}

export interface CrmHistoryBuildResult {
  history: CrmProjectHistoryDigest;
  stats: {
    hasProject: boolean;
    hitosCount: number;
    commsCount: number;
    docsCount: number;
  };
}

function summarizeValue(val: unknown, depth = 0): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);

  if (Array.isArray(val)) {
    if (val.length === 0) return '';
    const items = val
      .slice(0, 8)
      .map((item) => summarizeValue(item, depth + 1))
      .filter(Boolean);
    if (items.length === 0) return '';
    if (depth >= 2) return items.join(' | ');
    return items.map((it) => `• ${it}`).join('\n');
  }

  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>).filter(
      ([k]) => k !== 'deliverableType' && k !== 'id'
    );
    const parts: string[] = [];
    for (const [k, v] of entries) {
      const text = summarizeValue(v, depth + 1);
      if (!text) continue;
      const label = formatKeyLabel(k);
      if (depth === 0) {
        parts.push(`[${label}]\n${text}`);
      } else if (depth === 1) {
        parts.push(`${label}: ${text.replace(/\n+/g, '; ')}`);
      } else {
        parts.push(`${label}: ${text.replace(/\n+/g, ', ')}`);
      }
    }
    return depth >= 1 ? parts.join(' · ') : parts.join('\n');
  }

  return '';
}

export function summarizeDeliverablePayload(payload: DeliverablePayload, maxChars = 2000): string {
  const clone: Record<string, unknown> = { ...payload };
  delete clone.deliverableType;
  delete clone.metadata;
  const text = summarizeValue(clone, 0).trim();
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 3).trim()}...`;
}

export function buildPriorDeliverablesContext(
  activeSpecId: string,
  draftsByDeliverable: Record<string, DeliverablePayload>
): SequentialStageItem[] {
  const activeIndex = ALL_DELIVERABLE_SPECS.findIndex((s) => s.id === activeSpecId);
  const items: SequentialStageItem[] = [];

  ALL_DELIVERABLE_SPECS.forEach((spec, index) => {
    if (spec.id === activeSpecId) return;
    const draft = draftsByDeliverable[spec.id];
    if (!draft) return;

    const summary = summarizeDeliverablePayload(draft, 2000);
    if (!summary) return;

    const stage = getStageById(spec.stageId);
    items.push({
      id: spec.id,
      code: spec.code,
      stageId: spec.stageId,
      stageCode: stage.code,
      title: spec.title,
      summary,
      isPrior: activeIndex >= 0 ? index < activeIndex : true,
    });
  });

  return items;
}

export function buildCrmHistoryContext(
  clientContext: ClientContext,
  data: AppData
): CrmHistoryBuildResult {
  const clientName = (clientContext.crmCliente || clientContext.client || '').trim();
  const clientLower = clientName.toLowerCase();

  const proy =
    (clientContext.crmProyectoId
      ? data.proyectos.find((p) => p.id === clientContext.crmProyectoId)
      : undefined) ||
    (clientLower
      ? data.proyectos.find((p) => p.cliente.trim().toLowerCase() === clientLower)
      : undefined);

  const matchesRecord = (recCliente?: string, recProyecto?: string): boolean => {
    if (proy) {
      const pLower = (recProyecto || '').trim().toLowerCase();
      if (
        pLower &&
        (pLower === proy.id.toLowerCase() || pLower === proy.iniciativa.trim().toLowerCase())
      ) {
        return true;
      }
    }
    if (clientLower && (recCliente || '').trim().toLowerCase() === clientLower) {
      return true;
    }
    return false;
  };

  const projectSummary = proy
    ? [
        `${proy.id} · ${proy.iniciativa}`,
        proy.linea ? `Línea: ${proy.linea}` : '',
        proy.etapa ? `Etapa CRM: ${proy.etapa}` : '',
        proy.estado ? `Estado: ${proy.estado} (${proy.avance ?? 0}% avance)` : '',
        proy.responsable ? `Responsable: ${proy.responsable}` : '',
        proy.ultimoResumen ? `Último resumen: ${proy.ultimoResumen}` : '',
        proy.proximoPaso ? `Próximo paso: ${proy.proximoPaso}` : '',
      ]
        .filter(Boolean)
        .join(' | ')
    : undefined;

  const hitos = [...data.calendario]
    .filter((h) => matchesRecord(h.cliente, h.proyecto))
    .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
    .slice(0, 12);

  const milestonesSummary =
    hitos.length > 0
      ? hitos
          .map(
            (h) =>
              `- [${h.fecha || 'Sin fecha'}] (${h.estado || 'Pendiente'} · ${
                h.tipoEvento || 'Hito'
              }) ${h.titulo}${h.notas ? ` — ${h.notas.slice(0, 180)}` : ''}`
          )
          .join('\n')
      : undefined;

  const comms = [...data.comunicaciones]
    .filter(
      (c) => c.estadoRevision !== 'descartado' && matchesRecord(c.cliente, c.proyecto)
    )
    .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
    .slice(0, 10);

  const communicationsSummary =
    comms.length > 0
      ? comms
          .map((c) => {
            const pieces = [
              `[${c.fecha || 'Sin fecha'}]`,
              c.canal ? `(${c.canal})` : '',
              c.resumen || '',
              c.acuerdos ? `Acuerdos: ${c.acuerdos}` : '',
              c.proximaAccion ? `Próxima acción: ${c.proximaAccion}` : '',
            ].filter(Boolean);
            return `- ${pieces.join(' ').slice(0, 280)}`;
          })
          .join('\n')
      : undefined;

  const docs = [...data.entregables]
    .filter((d) => matchesRecord(d.cliente, d.proyecto))
    .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
    .slice(0, 12);

  const savedEntregablesSummary =
    docs.length > 0
      ? docs
          .map(
            (d) =>
              `- [${d.fecha || 'Sin fecha'}] ${d.categoria ? `[${d.categoria}] ` : ''}${
                d.titulo
              } (${d.version || 'v1'} · ${d.estado || 'Borrador'})${
                d.notas ? ` — ${d.notas.slice(0, 160)}` : ''
              }`
          )
          .join('\n')
      : undefined;

  return {
    history: {
      projectSummary,
      milestonesSummary,
      communicationsSummary,
      savedEntregablesSummary,
    },
    stats: {
      hasProject: Boolean(proy),
      hitosCount: hitos.length,
      commsCount: comms.length,
      docsCount: docs.length,
    },
  };
}
