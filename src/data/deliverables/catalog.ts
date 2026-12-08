import type { ClientContext, DeliverableSpec, StageId } from '../../types/outsideDeliverable';
import { OUTSIDE_STAGES } from './stages';
import { STAGE_1_TO_3_DELIVERABLES } from './stage1to3';
import { STAGE_4_PART_A_DELIVERABLES } from './stage4PartA';
import { STAGE_4_PART_B_DELIVERABLES } from './stage4PartB';
import { STAGE_5_DELIVERABLES } from './stage5';

const ALL_DELIVERABLES: DeliverableSpec[] = [
  ...STAGE_1_TO_3_DELIVERABLES,
  ...STAGE_4_PART_A_DELIVERABLES,
  ...STAGE_4_PART_B_DELIVERABLES,
  ...STAGE_5_DELIVERABLES,
];

export const DELIVERABLE_CATALOG: Record<string, DeliverableSpec> = Object.fromEntries(
  ALL_DELIVERABLES.map((item) => [item.id, item])
);

export const ALL_DELIVERABLE_SPECS: DeliverableSpec[] = ALL_DELIVERABLES;

export function getDeliverablesForStage(stageId: StageId): DeliverableSpec[] {
  return ALL_DELIVERABLES.filter((d) => d.stageId === stageId);
}

export function getDeliverableById(id: string): DeliverableSpec {
  return DELIVERABLE_CATALOG[id] || ALL_DELIVERABLES[0];
}

export function getStageById(stageId: StageId) {
  return OUTSIDE_STAGES.find((s) => s.id === stageId) || OUTSIDE_STAGES[0];
}

export function buildAiPrompt(spec: DeliverableSpec, clientContext: ClientContext): string {
  const stage = OUTSIDE_STAGES.find((s) => s.id === spec.stageId);
  return `ACTÚA COMO CONSULTOR PRINCIPAL DE OUTSIDE CO. (Non-linear thinkers · Framework V2.2).
Genera exclusivamente un objeto JSON válido para el entregable "${spec.title} (${spec.version})" correspondiente a "${stage?.code || ''}: ${stage?.name || ''}".

REGLAS METODOLÓGICAS OBLIGATORIAS:
- Propósito: ${spec.purpose}
- Pregunta que responde: ${spec.questionAnswered}
- Principio rector: ${spec.guidingPrinciple}
- Evitar Red Flags: ${spec.redFlags.join(' | ')}

CONTEXTO DEL CLIENTE Y ENTORNO (CRM):
- Cliente: ${clientContext.client}
- Industria / Entorno: ${clientContext.industry}
- Horizonte / Alcance: ${clientContext.horizon}
- Mandante / Patrocinador: ${clientContext.sponsor}
- Solicitud / Desafío: ${clientContext.challenge}
- Activos, Competidores y Restricciones: ${clientContext.environment}

ESQUEMA JSON REQUERIDO (mantener exactamente estas claves):
${JSON.stringify(spec.defaultPayload, null, 2)}`;
}
