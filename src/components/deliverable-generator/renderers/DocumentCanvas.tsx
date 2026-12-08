import type {
  CapabilityDomain,
  DeliverablePayload,
  DeliverableSpec,
  LaunchTimelineData,
  LegacyMilestone,
  OutsideStage,
  PositioningMapData,
  PreDesignedKpiCategory,
} from '../../../types/outsideDeliverable';
import { DocumentHero } from './DocumentHero';
import { PositioningMap } from './PositioningMap';
import { CapabilityRadar } from './CapabilityRadar';
import { LaunchTimelineGantt } from './LaunchTimelineGantt';
import { KpiCatalogGrid } from './KpiCatalogGrid';
import { GenericSectionRenderer, SectionHeader } from './GenericSectionRenderer';
import {
  ActorsExchangeGrid,
  BehavioralContrast,
  CapabilityMatrixCards,
  CaseProfilesCards,
  JourneyStagesFlow,
  KpiTreeCards,
  OpportunityCards,
  ScenariosComparison,
} from './SpecializedSections';
import { QualityGateAudit } from './QualityGateAudit';

interface DocumentCanvasProps {
  spec: DeliverableSpec;
  stage: OutsideStage;
  data: DeliverablePayload;
  onIncludeKpi: (category: string, name: string, formula: string) => void;
}

export function DocumentCanvas({ spec, stage, data, onIncludeKpi }: DocumentCanvasProps) {
  const meta = data.metadata || {};
  const contentEntries = Object.entries(data).filter(
    ([key]) => key !== 'metadata' && key !== 'deliverableType'
  );

  const existingKpiNames = new Set(
    Array.isArray(data.kpiTree)
      ? data.kpiTree
          .map((item) =>
            item && typeof item === 'object' && 'kpiName' in item && typeof item.kpiName === 'string'
              ? item.kpiName
              : ''
          )
          .filter(Boolean)
      : []
  );

  return (
    <div className="space-y-8">
      <DocumentHero spec={spec} stage={stage} metadata={meta} />

      {contentEntries.map(([key, value]) => {
        if (key === 'positioningMap' && value && typeof value === 'object') {
          return <PositioningMap key={key} data={value as PositioningMapData} />;
        }

        if (key === 'preDesignedKpiLibrary' && Array.isArray(value)) {
          return (
            <section key={key} className="space-y-4">
              <SectionHeader
                sectionKey={key}
                stageCode={stage.code}
                deliverableTitle={spec.title}
              />
              <KpiCatalogGrid
                catalog={value as PreDesignedKpiCategory[]}
                existingKpiNames={existingKpiNames}
                onIncludeKpi={onIncludeKpi}
              />
            </section>
          );
        }

        if (key === 'launchTimeline' && value) {
          return (
            <section key={key} className="space-y-4">
              <SectionHeader
                sectionKey={key}
                stageCode={stage.code}
                deliverableTitle={spec.title}
              />
              <LaunchTimelineGantt data={value as LaunchTimelineData | LegacyMilestone[]} />
            </section>
          );
        }

        if (key === 'capabilityDomains' && Array.isArray(value)) {
          const domains = value as CapabilityDomain[];
          return (
            <section key={key} className="space-y-6">
              <SectionHeader
                sectionKey={key}
                stageCode={stage.code}
                deliverableTitle={spec.title}
              />
              <CapabilityRadar domains={domains} />
              <CapabilityMatrixCards domains={domains} />
            </section>
          );
        }

        if (key === 'opportunityEvaluations' && Array.isArray(value)) {
          return (
            <section key={key} className="space-y-4">
              <SectionHeader
                sectionKey={key}
                stageCode={stage.code}
                deliverableTitle={spec.title}
              />
              <OpportunityCards items={value as Array<Record<string, unknown>>} />
            </section>
          );
        }

        if (key === 'kpiTree' && Array.isArray(value)) {
          return (
            <section key={key} className="space-y-4">
              <SectionHeader
                sectionKey={key}
                stageCode={stage.code}
                deliverableTitle={spec.title}
              />
              <KpiTreeCards items={value as Array<Record<string, unknown>>} />
            </section>
          );
        }

        if (key === 'caseProfiles' && Array.isArray(value)) {
          return (
            <section key={key} className="space-y-4">
              <SectionHeader
                sectionKey={key}
                stageCode={stage.code}
                deliverableTitle={spec.title}
              />
              <CaseProfilesCards items={value as Array<Record<string, unknown>>} />
            </section>
          );
        }

        if (key === 'scenarios' && Array.isArray(value)) {
          return (
            <section key={key} className="space-y-4">
              <SectionHeader
                sectionKey={key}
                stageCode={stage.code}
                deliverableTitle={spec.title}
              />
              <ScenariosComparison items={value as Array<Record<string, unknown>>} />
            </section>
          );
        }

        if (key === 'actors' && Array.isArray(value)) {
          return (
            <section key={key} className="space-y-4">
              <SectionHeader
                sectionKey={key}
                stageCode={stage.code}
                deliverableTitle={spec.title}
              />
              <ActorsExchangeGrid items={value as Array<Record<string, unknown>>} />
            </section>
          );
        }

        if (key === 'journeyStages' && Array.isArray(value)) {
          return (
            <section key={key} className="space-y-4">
              <SectionHeader
                sectionKey={key}
                stageCode={stage.code}
                deliverableTitle={spec.title}
              />
              <JourneyStagesFlow items={value as Array<Record<string, unknown>>} />
            </section>
          );
        }

        if (key === 'behavioralMap' && value && typeof value === 'object') {
          return (
            <section key={key} className="space-y-4">
              <SectionHeader
                sectionKey={key}
                stageCode={stage.code}
                deliverableTitle={spec.title}
              />
              <BehavioralContrast data={value as Record<string, unknown>} />
            </section>
          );
        }

        return (
          <GenericSectionRenderer
            key={key}
            sectionKey={key}
            stageCode={stage.code}
            deliverableTitle={spec.title}
            value={value}
          />
        );
      })}

      <QualityGateAudit spec={spec} />
    </div>
  );
}
