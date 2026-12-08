import { DELIVERABLE_CATALOG } from '../data/deliverables/catalog';
import type { ClientContext, DeliverablePayload, DeliverableSpec } from '../types/outsideDeliverable';

export interface MasterImportResult {
  clientContext: Partial<ClientContext>;
  deliverables: Record<string, DeliverablePayload>;
  loadedCount: number;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function normalizeClientToken(name?: string): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z0-9áéíóúñ]+/gi, ' ')
    .trim();
}

export function isSameClientName(a?: string, b?: string): boolean {
  const na = normalizeClientToken(a);
  const nb = normalizeClientToken(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  return na.startsWith(nb) || nb.startsWith(na);
}

function emptyStructureFromSample(sample: unknown): unknown {
  if (Array.isArray(sample)) return [];
  if (isPlainObject(sample)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(sample)) {
      out[k] = emptyStructureFromSample(v);
    }
    return out;
  }
  if (typeof sample === 'number') return 0;
  if (typeof sample === 'boolean') return false;
  return 'Pendiente de definir.';
}

export function createClientSkeletonPayload(
  spec: DeliverableSpec,
  clientContext: ClientContext,
  existingDrafts?: Record<string, DeliverablePayload>
): DeliverablePayload {
  const clientName = clientContext.client.trim() || 'Cliente';
  const base = emptyStructureFromSample(spec.defaultPayload) as DeliverablePayload;

  base.deliverableType = spec.id;
  base.metadata = {
    title: `${spec.title}: ${clientName}`,
    subtitle: spec.purpose,
    frameworkStage: spec.defaultPayload.metadata?.frameworkStage || spec.code,
    deliverable: `${spec.title} ${spec.version}`,
    client: clientName,
    horizon: clientContext.horizon || 'Por definir',
    date: new Date().toLocaleDateString('es-CL', { month: 'long', year: 'numeric' }),
    owner: 'OUTSIDE CO. · Non-linear thinkers',
  };

  // For the 4.MASTER Solution Design Blueprint, synthesize available Stage 4 drafts
  if (spec.id === 'solution-design-blueprint' && existingDrafts) {
    const thesis = existingDrafts['solution-thesis'] as Record<string, unknown> | undefined;
    const principlesDoc = existingDrafts['design-principles'] as Record<string, unknown> | undefined;
    const arq = existingDrafts['arquitectura-valor'] as Record<string, unknown> | undefined;
    const pilot = existingDrafts['pilot-plan'] as Record<string, unknown> | undefined;

    const principlesList = Array.isArray(principlesDoc?.principles)
      ? (principlesDoc.principles as Array<Record<string, unknown>>)
          .map((p) => String(p.principleName || p.name || p.rule || ''))
          .filter(Boolean)
      : [];

    const actorsList = Array.isArray(arq?.actors)
      ? (arq.actors as Array<Record<string, unknown>>)
          .map((a) => String(a.name || ''))
          .filter(Boolean)
      : [];

    const pilotOverview = isPlainObject(pilot?.pilotOverview) ? pilot.pilotOverview : null;
    const coreMech = isPlainObject(thesis?.coreMechanism) ? thesis.coreMechanism : null;

    base.blueprintSummary = {
      solutionThesis:
        (typeof thesis?.whatWeDesign === 'string' && thesis.whatWeDesign) ||
        `Arquitectura integral de solución para ${clientName}, construida a partir de los entregables de Etapa 4.`,
      coreMechanism:
        (coreMech && typeof coreMech.mechanismName === 'string' && coreMech.mechanismName) ||
        (typeof thesis?.targetBehavior === 'string' && thesis.targetBehavior) ||
        'Pendiente de consolidar desde Solution Thesis.',
      appliedPrinciples:
        principlesList.length > 0
          ? principlesList
          : ['Pendiente de poblar Design Principles de Etapa 4.'],
      valueExchangeSnapshot:
        actorsList.length > 0
          ? `Actores mapeados en Arquitectura de Valor: ${actorsList.join(' ↔ ')}.`
          : (typeof thesis?.expectedOutcome === 'string' && thesis.expectedOutcome) ||
            'Pendiente de poblar Arquitectura de Valor.',
      pilotLaunchScope:
        (pilotOverview && typeof pilotOverview.pilotObjective === 'string' && pilotOverview.pilotObjective) ||
        (pilotOverview && typeof pilotOverview.controlledScope === 'string' && pilotOverview.controlledScope) ||
        `Horizonte objetivo: ${clientContext.horizon || 'Por definir en Pilot Plan'}.`,
    };
  }

  return base;
}

export function isMasterProjectJson(obj: unknown): boolean {
  if (!isPlainObject(obj)) return false;

  if (
    typeof obj.deliverableType === 'string' &&
    obj.deliverableType.startsWith('master-project')
  ) {
    return true;
  }

  if (
    isPlainObject(obj.deliverables) ||
    isPlainObject(obj.stage_1_mandate) ||
    isPlainObject(obj.stage_2_value_discovery) ||
    isPlainObject(obj.stage_3_prioritization) ||
    isPlainObject(obj.stage_4_solution_design) ||
    isPlainObject(obj.stage_5_validation)
  ) {
    return true;
  }

  // Fallback: check if any direct child has a known deliverableType
  return Object.values(obj).some(
    (child) =>
      isPlainObject(child) &&
      typeof child.deliverableType === 'string' &&
      Boolean(DELIVERABLE_CATALOG[child.deliverableType])
  );
}

export function extractFromMasterJson(obj: Record<string, unknown>): MasterImportResult {
  const deliverables: Record<string, DeliverablePayload> = {};

  const walk = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach((item) => walk(item));
      return;
    }
    if (!isPlainObject(node)) return;
    const dt = node.deliverableType;
    if (typeof dt === 'string' && DELIVERABLE_CATALOG[dt]) {
      deliverables[dt] = node as DeliverablePayload;
      return;
    }
    Object.values(node).forEach((child) => {
      if (isPlainObject(child) || Array.isArray(child)) {
        walk(child);
      }
    });
  };

  walk(obj);

  const extractedContext: Partial<ClientContext> = {};

  if (isPlainObject(obj.clientContext)) {
    const cc = obj.clientContext;
    if (typeof cc.client === 'string') extractedContext.client = cc.client;
    if (typeof cc.industry === 'string') extractedContext.industry = cc.industry;
    if (typeof cc.horizon === 'string') extractedContext.horizon = cc.horizon;
    if (typeof cc.sponsor === 'string') extractedContext.sponsor = cc.sponsor;
    if (typeof cc.challenge === 'string') extractedContext.challenge = cc.challenge;
    if (typeof cc.environment === 'string') extractedContext.environment = cc.environment;
  }

  const rootMeta = isPlainObject(obj.metadata) ? obj.metadata : null;
  const stage1 = deliverables['ficha-mandato'];
  const stage1Meta = stage1 && isPlainObject(stage1.metadata) ? stage1.metadata : null;

  if (!extractedContext.client) {
    const clientVal = rootMeta?.client || stage1Meta?.client;
    if (typeof clientVal === 'string') extractedContext.client = clientVal;
  }
  if (!extractedContext.horizon) {
    const horizonVal = rootMeta?.horizon || stage1Meta?.horizon;
    if (typeof horizonVal === 'string') extractedContext.horizon = horizonVal;
  }
  if (!extractedContext.sponsor && stage1 && isPlainObject(stage1.sponsorMap)) {
    const sponsorVal = stage1.sponsorMap.executiveSponsor;
    if (typeof sponsorVal === 'string') extractedContext.sponsor = sponsorVal;
  }
  if (!extractedContext.challenge && stage1 && isPlainObject(stage1.initialRequest)) {
    const req = stage1.initialRequest;
    const parts = [req.clientVerbatimRequest, req.triggerContext].filter(
      (x): x is string => typeof x === 'string' && x.trim().length > 0
    );
    if (parts.length > 0) extractedContext.challenge = parts.join(' ');
  }
  if (!extractedContext.environment && stage1 && isPlainObject(stage1.successDefinition)) {
    const constraints = stage1.successDefinition.knownConstraints;
    if (typeof constraints === 'string') extractedContext.environment = constraints;
  }

  return {
    clientContext: extractedContext,
    deliverables,
    loadedCount: Object.keys(deliverables).length,
  };
}

export function buildMasterProjectJson(
  clientContext: ClientContext,
  draftsByDeliverable: Record<string, DeliverablePayload>
): Record<string, unknown> {
  const isMetroDemo =
    (clientContext.id === 'metromuv' || isSameClientName(clientContext.client, 'MetroMUV')) &&
    Object.keys(draftsByDeliverable).length === 0;

  const getPayload = (id: string): DeliverablePayload => {
    const draft = draftsByDeliverable[id];
    if (draft) return draft;
    const spec = DELIVERABLE_CATALOG[id];
    if (isMetroDemo) {
      return JSON.parse(JSON.stringify(spec.defaultPayload)) as DeliverablePayload;
    }
    return createClientSkeletonPayload(spec, clientContext, draftsByDeliverable);
  };

  return {
    deliverableType: 'master-project',
    metadata: {
      title: `JSON Maestro: ${clientContext.client || 'Proyecto Outside Co.'}`,
      subtitle: 'Base estructurada por etapas y entregables del Framework Outside V2.2.',
      frameworkStage: 'ETAPAS 1 A 5 · FRAMEWORK OUTSIDE V2.2',
      deliverable: 'Master Project JSON v1.0',
      client: clientContext.client,
      horizon: clientContext.horizon,
      date: new Date().toLocaleDateString('es-CL', { month: 'long', year: 'numeric' }),
      owner: 'OUTSIDE CO. · Non-linear thinkers',
    },
    clientContext,
    stage_1_mandate: getPayload('ficha-mandato'),
    stage_2_value_discovery: getPayload('value-discovery'),
    stage_3_prioritization: getPayload('strategic-prioritization'),
    stage_4_solution_design: {
      benchmarkReport: getPayload('benchmark-report'),
      patternLibrary: getPayload('pattern-library'),
      designPrinciples: getPayload('design-principles'),
      solutionThesis: getPayload('solution-thesis'),
      arquitecturaValor: getPayload('arquitectura-valor'),
      experienceBlueprint: getPayload('experience-blueprint'),
      capabilityMap: getPayload('capability-map'),
      measurementModel: getPayload('measurement-model'),
      artefactosTangibles: getPayload('artefactos-tangibles'),
      pilotPlan: getPayload('pilot-plan'),
      solutionDesignBlueprint: getPayload('solution-design-blueprint'),
    },
    stage_5_validation: {
      validationLearningReport: getPayload('validation-learning-report'),
      learningLibrary: getPayload('learning-library'),
    },
  };
}
