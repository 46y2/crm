import type { DeliverableSpec } from '../../types/outsideDeliverable';

export const STAGE_5_DELIVERABLES: DeliverableSpec[] = [
  {
    id: 'validation-learning-report',
    stageId: 'stage-5',
    code: '5.1',
    title: 'Validation & Learning Report',
    version: 'v1.0',
    purpose:
      'Reducir la incertidumbre mediante la validación rigurosa de hipótesis, la observación de comportamientos reales, la medición de resultados y la formulación de una decisión explícita (Escalar, Ajustar, Pausar o Abandonar).',
    questionAnswered:
      '¿Se validaron nuestras hipótesis, qué aprendimos con evidencia observable y qué decisión debemos tomar ahora?',
    guidingPrinciple:
      'La evidencia es más valiosa que la convicción; los aprendizajes deben modificar o reforzar una decisión.',
    processSteps: [
      'Consolidar hipótesis evaluadas del piloto',
      'Contrastar comportamientos observados vs. esperados',
      'Contrastar resultados de negocio y métricas guardrail',
      'Analizar desviaciones, hallazgos inesperados y patrones reutilizables',
      'Formular veredicto explícito y hoja de ruta siguiente',
    ],
    redFlags: [
      'Medir actividad superficial en lugar de comportamientos y valor.',
      'Insistir en continuar cuando la evidencia refuta la hipótesis.',
      'Documentar aprendizajes sin tomar una decisión explícita.',
    ],
    qualityCriteria: [
      'Honestidad intelectual basada en evidencia.',
      'Decisión inequívoca: Escalar, Ajustar, Pausar o Abandonar.',
    ],
    outputNext: 'Cierra el ciclo Outside V2.2 y actualiza la Pattern Library y Knowledge Base de la firma.',
    defaultPayload: {
      deliverableType: 'validation-learning-report',
      metadata: {
        title: 'Validation & Learning Report: Piloto Ola 1 MetroMUV',
        subtitle: 'Evaluación de evidencia empírica, comportamiento observado y decisión de escalamiento.',
        frameworkStage: 'ETAPA 5 · VALIDACIÓN Y APRENDIZAJE',
        deliverable: 'Validation & Learning Report v1.0',
        client: 'MetroMUV',
        horizon: 'Cierre Piloto 6 Semanas En Vivo',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      validationOverview: {
        pilotContext:
          'Ejecución controlada en 5 estaciones ancla con 18 locales cotidianos adheridos durante 6 semanas en vivo (cohorte: 42.000 validadores activos).',
        overallVerdict: 'ESCALAR OLA 1 + AJUSTAR REGLA DE SEGUNDA COMPRA',
        executiveSynthesis:
          'La hipótesis de activación en estación superó la meta (21.4% vs. 18%), confirmando que el pasajero adopta el pago comercial cuando la recompensa es automática y en pesos. Se recomienda escalar a 25 estaciones ancla ajustando el gatillo de recurrencia semanal.',
      },
      hypothesesResults: [
        {
          hypothesisId: 'H1',
          statement: '>= 18% de pasajeros habituales de estaciones ancla realiza compra POS con cashback directo.',
          expectedThreshold: '>= 18.0%',
          observedEvidence: '21.4% de activación comercial en 30 días (vs. 4.3% en estaciones de control).',
          status: 'Validada',
          interpretation:
            'La proximidad física + señalética POP en caja + cashback directo elimina la barrera de cambio de tarjeta.',
        },
        {
          hypothesisId: 'H2',
          statement: 'Bono por 3 compras eleva frecuencia a >= 3.5 compras/mes y recarga en +25%.',
          expectedThreshold: '>= 3.5 compras/mes y +25% recarga',
          observedEvidence: 'Frecuencia alcanzó 3.1 compras/mes y recarga promedio subió +29% ($23.860).',
          status: 'Parcialmente Validada',
          interpretation:
            'La recarga superó la meta, pero completar 3 compras en el mes exige un recordatorio intermedio en la semana 2.',
        },
        {
          hypothesisId: 'H3',
          statement: 'Locatarios co-financian >= 70% del cashback.',
          expectedThreshold: '>= 70%',
          observedEvidence: '74% de co-financiamiento promedio alcanzado en los 18 locales.',
          status: 'Validada',
          interpretation: 'Los comercios de café y conveniencia valoraron el tráfico incremental trazable.',
        },
      ],
      learnings: {
        whatWorked: [
          'Cashback automático sin cupones en caja',
          'Habladores POP visibles junto al POS',
          'Mensajes contextuales post-validación en hora punta mañana',
        ],
        whatDidNotWork: ['Notificaciones genéricas enviadas fuera de horario de viaje (baja apertura)'],
        reusablePatternsForLibrary: [
          "Confirmado patrón 'Territorio Cautivo Estación Primero' como acelerador de adopción en medios de pago asociados a movilidad.",
        ],
      },
      recommendationAndNextSteps: {
        decision:
          'Escalar Ola 1 a las top 25 estaciones comerciales de Metro e incorporar un recordatorio automático tras la primera compra para acelerar la segunda y tercera transacción.',
        nextStepsRoadmap: [
          'Semana 1–3: Incorporar 20 nuevas estaciones ancla manteniendo regla de co-aporte >= 70%.',
          'Semana 4: Activar automatización de nudge tras 1ra compra en estación.',
          'Semana 8: Abrir diseño comercial de Ola 2 (comercios urbanos a < 200m de estaciones de alto flujo).',
        ],
      },
    },
  },
  {
    id: 'learning-library',
    stageId: 'stage-5',
    code: '5.2',
    title: 'Learning Library (Biblioteca de Aprendizajes)',
    version: 'v1.0',
    purpose:
      'Sistematizar y acumular los aprendizajes validados empíricamente durante los pilotos y despliegues —categorizados por la experiencia práctica de Outside Co.— para evitar repetir errores, nutrir la Pattern Library y acelerar decisiones futuras.',
    questionAnswered:
      '¿Qué sabemos ahora con evidencia verificable que modifica o refuerza nuestras decisiones y puede reutilizarse en futuros proyectos?',
    guidingPrinciple:
      'El conocimiento acumulado es más valioso que el aprendizaje aislado. Un aprendizaje solo existe cuando una conclusión obtenida por evidencia modifica o refuerza una decisión.',
    processSteps: [
      'Recolectar evidencias de KPIs candidatos provenientes del Measurement Model (Etapa 4)',
      'Clasificar cada aprendizaje según las 6 categorías de experiencia Outside Co.',
      'Contrastar hipótesis inicial vs. comportamiento real observado',
      'Registrar la decisión que el aprendizaje modifica o refuerza',
      'Promover aprendizajes recurrentes hacia la Pattern Library o Anti-Pattern Library',
    ],
    redFlags: [
      'Documentar anécdotas u opiniones sin respaldo en KPIs o evidencia observable.',
      'Registrar conclusiones descriptivas que no cambian ninguna decisión.',
      'Dejar los aprendizajes encerrados en un proyecto sin abstraer su regla reutilizable.',
      'Ignorar resultados negativos o hipótesis refutadas.',
    ],
    qualityCriteria: [
      'Cada aprendizaje está respaldado por KPIs observables de Etapa 4/5.',
      'Explicita claramente qué decisión modifica o refuerza.',
      'Clasificado en categorías accionables nacidas de la experiencia Outside.',
    ],
    outputNext: 'Retroalimenta directamente la Pattern Library (Etapa 4) y la Knowledge Base acumulativa de Outside Co.',
    defaultPayload: {
      deliverableType: 'learning-library',
      metadata: {
        title: 'Learning Library: Biblioteca de Aprendizajes Validados Outside Co.',
        subtitle:
          'Categorías de aprendizaje basadas en la experiencia de Outside en lealtad, suscripciones, ecosistemas y pagos.',
        frameworkStage: 'ETAPA 5 · VALIDACIÓN Y APRENDIZAJE · KNOWLEDGE ASSET',
        deliverable: 'Learning Library v1.0',
        client: 'Outside Co. · Knowledge Base (Caso Piloto: MetroMUV)',
        horizon: 'Acumulativo Multi-Proyecto',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      libraryThesis: {
        coreRule:
          'Los KPIs pre-diseñados del Measurement Model (Financieros, Comerciales, Gestión, Atención al Cliente y Retención) actúan como sensores de validación en Etapa 5; cuando revelan un patrón causal consistente, se consolidan en esta biblioteca.',
        promotedToPatternLibraryCount: 4,
      },
      learningCategories: [
        {
          categoryId: 'CAT-APR-01',
          categoryName: '01 · Adopción y Fricción de Acceso',
          experienceOrigin: 'Experiencia Outside en Club La Tercera, MACH/MetroMUV y apps de socios',
          guidingInsight:
            'Cada paso adicional en caja o registro reduce drásticamente la conversión; la invisibilidad operativa (abono automático sin cupones) multiplica la adopción.',
          candidateKpisUsed: ['KPI-ATC-01 (Tasa de Fricción en Caja)', 'KPI-COM-01 (Tasa de Activación Comercial)', 'KPI-ATC-02 (CES)'],
          validatedLearnings: [
            {
              learningId: 'LRN-01',
              title: 'El cashback automático sin cupones triplica la activación frente a códigos promocionales',
              evidence: '21.4% de activación con abono directo por Merchant ID vs. ~6% histórico en campañas con cupón manual.',
              decisionModified:
                'Prohibir mecánicas que exijan mostrar códigos o pedir descuentos al cajero en puntos de alto tránsito.',
              status: 'Promovido a Pattern Library (PAT-02)',
            },
          ],
        },
        {
          categoryId: 'CAT-APR-02',
          categoryName: '02 · Mecánica de Incentivos y Recurrencia',
          experienceOrigin: 'Experiencia Outside en suscripciones Copesa, Youtopia y fidelización transaccional',
          guidingInsight:
            'La retención y el hábito se construyen entre la 1ra y la 3ra interacción; premiar golpes únicos atrae cazadores de ofertas sin permanencia.',
          candidateKpisUsed: ['KPI-RET-01 (Tasa de Segunda Compra)', 'KPI-RET-02 (Frecuencia Mensual)', 'KPI-RET-03 (Retención Cohorte)'],
          validatedLearnings: [
            {
              learningId: 'LRN-02',
              title: 'El nudge contextual dentro de las 48h posteriores a la 1ra compra acelera la 2da transacción',
              evidence:
                'Usuarios que reciben recordatorio de progreso en su horario habitual de viaje alcanzan 3.5 compras/mes vs. 2.6 sin nudge.',
              decisionModified: 'Incorporar automatización de seguimiento tras primera compra como regla estándar en Etapa 4.',
              status: 'Validado en Piloto',
            },
          ],
        },
        {
          categoryId: 'CAT-APR-03',
          categoryName: '03 · Economía Unitaria y Co-Financiamiento',
          experienceOrigin: 'Experiencia Outside en alianzas comerciales, medios y medios de pago',
          guidingInsight:
            'Un programa subsidiado 100% por el emisor es frágil; cuando se demuestra tráfico incremental trazable, los comercios co-financian >70% del beneficio.',
          candidateKpisUsed: ['KPI-FIN-01 (Margen Neto por Usuario)', 'KPI-FIN-02 (Ratio Co-Financiamiento)', 'KPI-FIN-04 (Incremento Float)'],
          validatedLearnings: [
            {
              learningId: 'LRN-03',
              title: 'Locatarios de alta rotación (café/conveniencia) aceptan co-financiar >=70% si no hay integración POS',
              evidence: '74% de co-aporte promedio logrado en piloto operando por Merchant ID y reporte quincenal.',
              decisionModified: 'Exigir piso mínimo de 70% co-funding comercial para habilitar expansión de Ola 1 y Ola 2.',
              status: 'Promovido a Design Principles',
            },
          ],
        },
        {
          categoryId: 'CAT-APR-04',
          categoryName: '04 · Operación, Aliados y Punto de Venta',
          experienceOrigin: 'Experiencia Outside en despliegue territorial y retail',
          guidingInsight:
            'La mejor propuesta digital fracasa si el punto de venta físico no tiene señalética clara o si la liquidación con el aliado es lenta.',
          candidateKpisUsed: ['KPI-GES-01 (Time-to-Live Aliado)', 'KPI-GES-02 (Precisión Acreditación)', 'KPI-COM-03 (Adhesión Comercios)'],
          validatedLearnings: [
            {
              learningId: 'LRN-04',
              title: 'La señalética POP en caja junto al POS explica más del 40% de las primeras pruebas espontáneas',
              evidence: 'Locales con hablador POP visible registraron 1.8x más transacciones que locales solo listados en la app.',
              decisionModified: 'Condicionar el alta en vivo de cualquier local aliado a la instalación verificada del kit POP.',
              status: 'Validado en Piloto',
            },
          ],
        },
        {
          categoryId: 'CAT-APR-05',
          categoryName: '05 · Comportamiento Real vs. Declarado',
          experienceOrigin: 'Principio Outside: Los comportamientos explican los resultados',
          guidingInsight:
            'Lo que los usuarios dicen en encuestas suele diferir de lo que hacen bajo restricción de tiempo o saldo; la señal transaccional manda.',
          candidateKpisUsed: ['KPI-ATC-04 (Comprensión Propuesta)', 'KPI-FIN-04 (Saldo Cargado)', 'KPI-RET-04 (Reactivación)'],
          validatedLearnings: [
            {
              learningId: 'LRN-05',
              title: 'El temor a quedarse sin saldo de pasaje frena el gasto comercial más que el monto del descuento',
              evidence:
                "Al visualizar el 'saldo protegido de viaje' y recarga rápida, el ticket de carga subió +29% sin aumentar el % de cashback.",
              decisionModified: 'Priorizar transparencia de saldo de viaje antes de subir agresividad de descuentos.',
              status: 'Promovido a Pattern Library',
            },
          ],
        },
      ],
    },
  },
];
