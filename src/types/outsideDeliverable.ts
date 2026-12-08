export type StageId = 'stage-1' | 'stage-2' | 'stage-3' | 'stage-4' | 'stage-5';

export interface OutsideStage {
  id: StageId;
  code: string;
  name: string;
  crmStageMatch: string;
  principles: string[];
  validationQuestion: string;
}

export interface DeliverableMetadata {
  title?: string;
  subtitle?: string;
  frameworkStage?: string;
  deliverable?: string;
  client?: string;
  horizon?: string;
  date?: string;
  owner?: string;
  [key: string]: unknown;
}

export interface PositioningNode {
  name: string;
  x: number;
  y: number;
  isClient?: boolean;
  clientBadge?: string;
  statusNote?: string;
}

export interface PositioningMapData {
  title?: string;
  subtitle?: string;
  xAxis?: { left: string; right: string };
  yAxis?: { top: string; bottom: string };
  nodes: PositioningNode[];
  footerNote?: string;
}

export interface GanttTrack {
  stageName: string;
  owner?: string;
  startPeriod: number;
  endPeriod: number;
  barTone?: 'lavender' | 'lime' | 'ink';
  milestones?: string[];
}

export interface LegacyMilestone {
  phaseTag?: string;
  title?: string;
  owner?: string;
  deliverable?: string;
  timing?: string;
}

export interface LaunchTimelineData {
  timeUnitLabel?: string;
  totalPeriods?: number;
  periods?: string[];
  tracks?: GanttTrack[];
}

export interface CapabilityItem {
  name: string;
  status: string;
  pilotRequirement: string;
  scaleRequirement: string;
  owner: string;
}

export interface CapabilityDomain {
  domainName: string;
  readinessScore: number;
  capabilities: CapabilityItem[];
}

export interface PreDesignedKpi {
  id: string;
  name: string;
  formula: string;
  stage5Candidate?: boolean;
}

export interface PreDesignedKpiCategory {
  category: string;
  description?: string;
  kpis: PreDesignedKpi[];
}

export interface DeliverablePayload {
  deliverableType: string;
  metadata: DeliverableMetadata;
  positioningMap?: PositioningMapData;
  launchTimeline?: LaunchTimelineData | LegacyMilestone[];
  capabilityDomains?: CapabilityDomain[];
  preDesignedKpiLibrary?: PreDesignedKpiCategory[];
  kpiTree?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface DeliverableSpec {
  id: string;
  stageId: StageId;
  code: string;
  title: string;
  version: string;
  purpose: string;
  questionAnswered: string;
  guidingPrinciple: string;
  processSteps: string[];
  redFlags: string[];
  qualityCriteria: string[];
  outputNext: string;
  defaultPayload: DeliverablePayload;
}

export interface ClientContext {
  id: string;
  crmCliente?: string;
  crmProyectoId?: string;
  client: string;
  industry: string;
  horizon: string;
  sponsor: string;
  challenge: string;
  environment: string;
}

export type GeneratorSubView = 'document' | 'context' | 'json' | 'methodology';
