import { GoogleGenAI } from '@google/genai';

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
}

export async function generateOutsideDeliverableWithGemini(
  body: GenerateDeliverableRequestBody
): Promise<Record<string, unknown>> {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new DeliverableGeneratorError(
      'El servicio de generación con IA no está configurado en el servidor (GEMINI_API_KEY).',
      503,
      'MISSING_GEMINI_KEY'
    );
  }

  const { spec, stage, clientContext } = body || {};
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

  const systemInstruction = `Eres un Consultor Principal de Outside Co. (Non-linear thinkers · Framework V2.2).
Tu tarea es generar contenido estratégico de nivel ejecutivo en español, riguroso, accionable y adaptado al cliente especificado.
Debes responder EXCLUSIVAMENTE con un objeto JSON válido que respete exactamente la estructura de claves, tipos de datos y anidación del esquema de referencia provisto.
Reglas clave:
- No inventes claves nuevas en el nivel raíz ni elimines secciones obligatorias del esquema.
- Mantén "deliverableType" exactamente igual al del esquema base.
- Para campos numéricos (como "x", "y", "readinessScore", "startPeriod", "endPeriod", "totalPeriods", "totalPrinciplesCount", "promotedToPatternLibraryCount") devuelve números válidos.
- Para booleanos (como "isClient", "isRecommended", "stage5Candidate") devuelve booleanos válidos.
- Evita caer en cualquiera de los Red Flags metodológicos indicados.`;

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

ESQUEMA JSON DE REFERENCIA (respeta exactamente estas claves y tipos):
${JSON.stringify(spec.defaultPayload, null, 2)}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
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

    return record;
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
    if (status === 401 || status === 403 || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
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
