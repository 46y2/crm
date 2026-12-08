import { GoogleGenAI } from '@google/genai';
import type { DriveContextDocument } from './workspaceServer.ts';

export class DeliverableGeneratorError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = 'DeliverableGeneratorError';
    this.status = status;
    this.code = code;
  }
}

export interface PriorDeliverableContextItem {
  id: string;
  code: string;
  stageCode: string;
  title: string;
  summary: string;
}

export interface CrmProjectHistoryContext {
  projectSummary?: string;
  milestonesSummary?: string;
  communicationsSummary?: string;
  savedEntregablesSummary?: string;
}

export interface GenerateDeliverableRequestBody {
  spec?: {
    id: string;
    title: string;
    version: string;
    purpose: string;
    questionAnswered: string;
    guidingPrinciple: string;
    redFlags: string[];
    defaultPayload: Record<string, unknown>;
  };
  stage?: {
    code: string;
    name: string;
  };
  clientContext?: {
    client: string;
    industry: string;
    horizon: string;
    sponsor: string;
    challenge: string;
    environment: string;
  };
  priorDeliverables?: PriorDeliverableContextItem[];
  crmHistory?: CrmProjectHistoryContext;
  driveFileIds?: string[];
}

export interface GenerateDeliverableResult {
  payload: Record<string, unknown>;
  contextUsed: {
    priorDeliverablesCount: number;
    driveFilesRead: string[];
    driveFilesSkipped: Array<{ name: string; reason: string }>;
  };
}

export async function generateOutsideDeliverableWithGemini(
  body: GenerateDeliverableRequestBody,
  driveDocuments: DriveContextDocument[] = []
): Promise<GenerateDeliverableResult> {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new DeliverableGeneratorError(
      'El servicio de generación con IA no está configurado en el servidor (GEMINI_API_KEY).',
      503,
      'MISSING_GEMINI_KEY'
    );
  }

  const { spec, stage, clientContext, priorDeliverables = [], crmHistory } = body || {};
  if (!spec || !spec.defaultPayload || !clientContext?.client?.trim()) {
    throw new DeliverableGeneratorError(
      'Faltan datos requeridos (entregable o contexto del cliente).',
      400,
      'INVALID_INPUT'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const cleanPriors = Array.isArray(priorDeliverables)
    ? priorDeliverables.filter((p) => p && p.summary && p.title).slice(0, 15)
    : [];

  const systemInstruction = `Eres un Consultor Principal de Outside Co. (Non-linear thinkers · Framework V2.2).
Tu tarea es generar contenido estratégico de nivel ejecutivo en español, riguroso, accionable y adaptado al cliente especificado.
Debes responder EXCLUSIVAMENTE con un objeto JSON válido que respete exactamente la estructura de claves, tipos de datos y anidación del esquema de referencia provisto.

Reglas clave:
- No inventes claves nuevas en el nivel raíz ni elimines secciones obligatorias del esquema.
- Mantén "deliverableType" exactamente igual al del esquema base.
- Para campos numéricos (como "x", "y", "readinessScore", "startPeriod", "endPeriod", "totalPeriods", "totalPrinciplesCount", "promotedToPatternLibraryCount") devuelve números válidos.
- Para booleanos (como "isClient", "isRecommended", "stage5Candidate") devuelve booleanos válidos.
- Evita caer en cualquiera de los Red Flags metodológicos indicados.
- CONTINUIDAD SECUENCIAL Y TRAZABILIDAD: Cuando recibas entregables previos de etapas anteriores (Etapa 1 a 4), historia del CRM (hitos, comunicaciones, documentos guardados) y/o documentos adjuntos de Google Drive, DEBES basar tus decisiones, oportunidades, principios, actores, hipótesis, KPIs y roadmap en esa historia real del cliente, manteniendo total consistencia conceptual y terminológica sin contradecir ni olvidar acuerdos ya validados.`;

  const priorSection =
    cleanPriors.length > 0
      ? `\nMEMORIA SECUENCIAL DE ETAPAS PREVIAS DEL PROYECTO (${cleanPriors.length} entregables):\n${cleanPriors
          .map(
            (p) =>
              `### [${p.stageCode}] ${p.code} · ${p.title}\n${p.summary.slice(0, 2200)}`
          )
          .join('\n\n')}\n`
      : '';

  const crmHistoryParts: string[] = [];
  if (crmHistory?.projectSummary) {
    crmHistoryParts.push(`- Ficha de Proyecto CRM: ${crmHistory.projectSummary}`);
  }
  if (crmHistory?.milestonesSummary) {
    crmHistoryParts.push(`- Hitos y Cronograma del Proyecto:\n${crmHistory.milestonesSummary}`);
  }
  if (crmHistory?.communicationsSummary) {
    crmHistoryParts.push(`- Bitácora de Comunicaciones Recientes:\n${crmHistory.communicationsSummary}`);
  }
  if (crmHistory?.savedEntregablesSummary) {
    crmHistoryParts.push(
      `- Registro de Entregables previos en CRM:\n${crmHistory.savedEntregablesSummary}`
    );
  }
  const crmHistorySection =
    crmHistoryParts.length > 0
      ? `\nHISTORIA OPERATIVA EN EL CRM:\n${crmHistoryParts.join('\n')}\n`
      : '';

  const textDriveDocs = driveDocuments.filter((d) => d.textContent);
  const inlineDriveDocs = driveDocuments.filter((d) => d.inlineBase64 && d.inlineMimeType);
  const skippedDriveDocs = driveDocuments
    .filter((d) => !d.textContent && !d.inlineBase64)
    .map((d) => ({ name: d.name, reason: d.note || 'No disponible' }));

  const driveTextSection =
    textDriveDocs.length > 0
      ? `\nDOCUMENTOS DE REFERENCIA LEÍDOS DESDE GOOGLE DRIVE (${textDriveDocs.length}):\n${textDriveDocs
          .map((d) => `### Archivo Drive: "${d.name}" (${d.mimeType})\n${d.textContent}`)
          .join('\n\n')}\n`
      : '';

  const inlineNotice =
    inlineDriveDocs.length > 0
      ? `\nDOCUMENTOS PDF ADJUNTOS DE GOOGLE DRIVE (${inlineDriveDocs.length}): ${inlineDriveDocs
          .map((d) => d.name)
          .join(', ')} (incluidos como adjuntos para análisis directo).\n`
      : '';

  const prompt = `Genera el entregable "${spec.title} (${spec.version})" correspondiente a "${stage?.code || ''}: ${stage?.name || ''}".

REGLAS METODOLÓGICAS OBLIGATORIAS:
- Propósito: ${spec.purpose}
- Pregunta que responde: ${spec.questionAnswered}
- Principio rector: ${spec.guidingPrinciple}
- Red Flags a evitar: ${(spec.redFlags || []).join(' | ')}

CONTEXTO DEL CLIENTE Y ENTORNO (CRM):
- Cliente: ${clientContext.client}
- Industria / Entorno: ${clientContext.industry || 'No especificada'}
- Horizonte / Alcance: ${clientContext.horizon || 'No especificado'}
- Mandante / Patrocinador: ${clientContext.sponsor || 'No especificado'}
- Solicitud / Desafío: ${clientContext.challenge || 'No especificada'}
- Activos, Competidores y Restricciones: ${clientContext.environment || 'No especificados'}
${priorSection}${crmHistorySection}${driveTextSection}${inlineNotice}
ESQUEMA JSON DE REFERENCIA (respeta exactamente estas claves y tipos):
${JSON.stringify(spec.defaultPayload, null, 2)}`;

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [];

  for (const doc of inlineDriveDocs) {
    parts.push({
      inlineData: {
        mimeType: doc.inlineMimeType!,
        data: doc.inlineBase64!,
      },
    });
  }
  parts.push({ text: prompt });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
      },
    });

    const rawText = (response.text || '').trim();
    if (!rawText) {
      throw new DeliverableGeneratorError(
        'El modelo devolvió una respuesta vacía.',
        502,
        'EMPTY_RESPONSE'
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      parsed = JSON.parse(cleaned);
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new DeliverableGeneratorError(
        'La respuesta generada no es un objeto JSON válido.',
        502,
        'INVALID_JSON'
      );
    }

    const record = parsed as Record<string, unknown>;
    if (!record.deliverableType && spec.defaultPayload.deliverableType) {
      record.deliverableType = spec.defaultPayload.deliverableType;
    }

    return {
      payload: record,
      contextUsed: {
        priorDeliverablesCount: cleanPriors.length,
        driveFilesRead: [
          ...textDriveDocs.map((d) => d.name),
          ...inlineDriveDocs.map((d) => d.name),
        ],
        driveFilesSkipped: skippedDriveDocs,
      },
    };
  } catch (err: unknown) {
    if (err instanceof DeliverableGeneratorError) throw err;
    const msg = err instanceof Error ? err.message : String(err || '');
    const status = (err as { status?: number })?.status;
    console.error('Error generating deliverable with Gemini:', err);
    if (status === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      throw new DeliverableGeneratorError(
        'Se alcanzó temporalmente el límite de consultas de IA. Intenta nuevamente en unos segundos.',
        429,
        'RATE_LIMIT'
      );
    }
    if (
      status === 401 ||
      status === 403 ||
      msg.includes('API_KEY_INVALID') ||
      msg.includes('PERMISSION_DENIED')
    ) {
      throw new DeliverableGeneratorError(
        'La credencial del modelo de IA no es válida o no tiene permisos activos.',
        502,
        'GEMINI_AUTH_ERROR'
      );
    }
    throw new DeliverableGeneratorError(
      msg || 'Error inesperado al generar el entregable con Gemini.',
      502,
      'GEMINI_ERROR'
    );
  }
}
