import type { DeliverableSpec } from '../../types/outsideDeliverable';

export const STAGE_1_TO_3_DELIVERABLES: DeliverableSpec[] = [
  {
    id: 'ficha-mandato',
    stageId: 'stage-1',
    code: '1.1',
    title: 'Ficha del Mandato',
    version: 'v1.0',
    purpose:
      'Capturar, depurar y formalizar la intención real detrás de la solicitud inicial del cliente, estableciendo una definición compartida del resultado esperado, éxito, patrocinio y supuestos antes de iniciar descubrimiento.',
    questionAnswered:
      '¿Qué quiere lograr realmente el cliente, por qué es importante ahora y cómo definirá si la iniciativa tuvo éxito?',
    guidingPrinciple:
      'Nunca comenzar por la solución; siempre comenzar por el propósito y el valor. El Mandato es un dato de entrada, no necesariamente la definición correcta del problema.',
    processSteps: [
      'Escuchar la solicitud sin corregirla',
      'Identificar el resultado esperado y la brecha real',
      'Definir éxito medible y horizonte temporal',
      'Identificar al mandante y mapa de patrocinio',
      'Registrar supuestos implícitos',
      'Detectar riesgos de alineación',
    ],
    redFlags: [
      'El cliente no puede explicar qué resultado espera más allá de pedir una herramienta.',
      'No existe una definición consensuada y medible de éxito.',
      'El patrocinador o mandante con poder de decisión no está claro.',
      'La conversación se limita a sistemas, CRM, apps o proveedores.',
      'Existen múltiples objetivos contradictorios sin priorización.',
    ],
    qualityCriteria: [
      'Distingue con nitidez lo que el cliente pide (Mandato) de lo que necesita lograr (Resultado Esperado).',
      'Cero sesgo tecnológico: mantiene el foco en propósito, valor y decisión.',
      'Responde afirmativamente a la pregunta de validación de Etapa 1.',
    ],
    outputNext: 'Cierra Etapa 1 y habilita el inicio de Etapa 2: Value Discovery Report.',
    defaultPayload: {
      deliverableType: 'ficha-mandato',
      metadata: {
        title: 'Ficha del Mandato: Programa de Lealtad MetroMUV',
        subtitle:
          'Formalización del propósito, resultado esperado, criterios de éxito, patrocinio y riesgos de alineación.',
        frameworkStage: 'ETAPA 1 · COMPRENSIÓN DEL MANDATO',
        deliverable: 'Ficha del Mandato v1.0',
        client: 'MetroMUV (Metro Emisora de Medios de Pago S.A.)',
        horizon: 'Q1–Q2 (Diseño y Piloto Ola 1)',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      initialRequest: {
        clientVerbatimRequest:
          'Queremos crear un programa de lealtad para la tarjeta prepago MetroMUV enfocado primero en la red de comercios presentes en las estaciones de Metro para generar tráfico y uso de la tarjeta, y luego expandir el programa a comercios fuera de la red de Metro.',
        triggerContext:
          'Alta base de usuarios que validan pasaje de transporte en Metro/Red, pero baja penetración de uso comercial en POS y necesidad de aumentar carga de saldo e ingresos por intercambio y alianzas.',
        preconceivedSolutionAlert:
          "Solicitud menciona 'programa de lealtad' como herramienta inicial; se debe asegurar que el mecanismo responda al hábito diario de trayecto antes que a un catálogo genérico de puntos.",
      },
      expectedOutcome: {
        currentSituation:
          'MetroMUV es utilizada mayoritariamente como medio funcional de validación de transporte (pasaje QR / tarjeta), con baja frecuencia de compra en comercios y saldo cargado acotado al viaje.',
        desiredSituation:
          'MetroMUV se convierte en el medio de pago preferido para las compras cotidianas del trayecto dentro de estaciones (Ola 1) y luego en comercios urbanos cercanos (Ola 2), elevando recargas y recurrencia.',
        problemGapSynthesis:
          'Brecha entre el alto flujo diario de validación de transporte y la baja conversión transaccional en comercios físicos.',
        decisionToEnable:
          'Definir el mecanismo de incentivos, la arquitectura de alianzas con locatarios de estaciones y el plan piloto antes de comprometer desarrollo tecnológico masivo.',
      },
      successDefinition: {
        successStatement:
          'Incrementar de forma medible la tasa de usuarios activos de transporte que realizan compras recurrentes con MetroMUV en comercios de estaciones, elevando el saldo promedio cargado.',
        keyIndicators: [
          '% de usuarios activos de transporte que realizan >= 2 compras POS/mes en estaciones',
          'Frecuencia mensual de transacciones comerciales por tarjeta activa',
          'Incremento en monto promedio de recarga mensual (float)',
          'Tasa de adhesión y co-financiamiento de locatarios de estaciones piloto',
        ],
        timeHorizon: '90 días para diseño y piloto controlado en estaciones ancla; 6 meses para expansión Ola 1.',
        knownConstraints:
          'Fricción cero en caja (tiempos de tránsito en Metro), presupuesto de subsidio acotado y necesidad de co-financiamiento comercial.',
      },
      sponsorMap: {
        executiveSponsor: 'Gerencia General / Gerencia Comercial MetroMUV',
        operationalOwner: 'Líder de Producto, Alianzas Comerciales y Growth MetroMUV',
        keyStakeholders:
          'Gerencia Comercial Metro de Santiago (locatarios), Riesgo/Cumplimiento Emisor Prepago, Tecnología y Marketing.',
      },
      assumptionsAndRisks: {
        assumptions: [
          {
            id: 'SUP-01',
            statement:
              'Los pasajeros que ya validan con MetroMUV están dispuestos a pagar en locales de estación si perciben un beneficio claro e inmediato.',
            validationPath: 'Etapa 2 & Piloto',
          },
          {
            id: 'SUP-02',
            statement:
              'Los locatarios de estaciones valoran el tráfico incremental de MetroMUV y co-financiarán ofertas.',
            validationPath: 'Entrevistas comerciales Etapa 2',
          },
        ],
        alignmentRisks: [
          {
            id: 'RSK-01',
            description: 'Confundir éxito con emitir puntos o sumar cientos de convenios externos sin tráfico real en estaciones.',
            severity: 'Alta',
            mitigation: 'Anclar la Ola 1 exclusivamente en estaciones de alto flujo y métricas de frecuencia real.',
          },
          {
            id: 'RSK-02',
            description: 'Subsidiar transacciones sin exigir recurrencia ni recarga de saldo.',
            severity: 'Media',
            mitigation: 'Diseñar mecánica vinculada a repetición de uso y co-aporte de comercios.',
          },
        ],
      },
    },
  },
  {
    id: 'value-discovery',
    stageId: 'stage-2',
    code: '2.1',
    title: 'Value Discovery Report',
    version: 'v1.0',
    purpose:
      'Identificar y mapear las fuentes de valor existentes, potenciales o subutilizadas, junto con activos, capacidades, relaciones, comportamientos y brechas de conocimiento, sintetizando oportunidades accionables.',
    questionAnswered:
      '¿Dónde se genera valor actualmente, qué valor permanece oculto o subutilizado y qué comportamientos impulsan o limitan los resultados?',
    guidingPrinciple:
      'El valor existe antes que la solución; el valor no siempre está completamente visible; los comportamientos explican los resultados.',
    processSteps: [
      'Identificar fuentes de valor existentes',
      'Mapear activos relevantes (explotados vs. subutilizados)',
      'Mapear capacidades diferenciales y subutilizadas',
      'Mapear relaciones, redes y ecosistemas',
      'Mapear comportamientos impulsores y limitantes',
      'Registrar brechas de conocimiento',
      'Sintetizar oportunidades de valor (no soluciones)',
    ],
    redFlags: [
      'Transformar inmediatamente cada oportunidad en una solución o app.',
      'Confundir tener un activo (base de datos o tráfico) con generar valor efectivo.',
      'Basar el diagnóstico en opiniones declaradas en lugar de comportamientos observables.',
      'Desconectar los hallazgos del resultado esperado de Etapa 1.',
      'Convertir el descubrimiento en exploración académica interminable.',
    ],
    qualityCriteria: [
      'Separación estricta entre Oportunidad (posibilidad de capturar valor) y Solución.',
      'Distinción clara entre hechos observables y brechas de conocimiento.',
      'Trazabilidad directa al resultado esperado del mandato.',
    ],
    outputNext: 'Cierra Etapa 2 y alimenta Etapa 3: Strategic Prioritization Report.',
    defaultPayload: {
      deliverableType: 'value-discovery',
      metadata: {
        title: 'Value Discovery Report: Ecosistema MetroMUV',
        subtitle:
          'Mapeo de fuentes de valor, activos subutilizados, comportamientos de trayecto y oportunidades de captura.',
        frameworkStage: 'ETAPA 2 · DESCUBRIMIENTO DE VALOR',
        deliverable: 'Value Discovery Report v1.0',
        client: 'MetroMUV',
        horizon: 'Diagnóstico Estratégico',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      discoveryAnchor: {
        linkedExpectedOutcome:
          'Aumentar la conversión de usuarios de transporte MetroMUV hacia pagos recurrentes en comercios de estaciones y mayor saldo cargado.',
        valueThesisSummary:
          'El mayor valor no visible reside en la intersección entre el hábito diario obligatorio del viaje en Metro y el consumo cotidiano al paso dentro de las estaciones, activo que ninguna fintech competidora posee.',
      },
      valueSources: [
        {
          id: 'FV-01',
          name: 'Flujo cautivo diario de validación de pasaje',
          category: 'Flujo / Audiencia',
          evidence: 'Millones de validaciones semanales en torniquetes con recurrencia lunes-viernes.',
          captureLevel: 'Alto en transporte / Bajo en comercio',
        },
        {
          id: 'FV-02',
          name: 'Red comercial instalada dentro de estaciones Metro',
          category: 'Relación / Espacio Físico',
          evidence:
            'Locatarios de café, alimentación al paso, conveniencia y farmacia ubicados en la ruta natural del pasajero.',
          captureLevel: 'Subutilizado por MetroMUV',
        },
        {
          id: 'FV-03',
          name: 'Licencia prepago Visa + rieles QR propios',
          category: 'Producto / Canal',
          evidence: 'Capacidad de operar tanto en validación de transporte como en cualquier POS Visa o QR.',
          captureLevel: 'Medio',
        },
      ],
      assetsAndCapabilities: {
        assets: [
          {
            name: 'Base de usuarios activos de Pasaje QR / Tarjeta',
            type: 'Audiencia',
            status: 'Subutilizado',
            potential: 'Alto potencial de cross-sell hacia compras de trayecto sin costo de adquisición.',
          },
          {
            name: 'Data transaccional de origen/destino y horarios de viaje',
            type: 'Datos',
            status: 'Ignorado',
            potential: 'Permite contextualizar ofertas según estación habitual y franja horaria.',
          },
          {
            name: 'Marca e institucionalidad Metro de Santiago',
            type: 'Marca',
            status: 'Explotado',
            potential: 'Genera confianza inmediata en locatarios y pasajeros.',
          },
        ],
        capabilities: [
          {
            name: 'Procesamiento de pagos prepago y abono directo a saldo',
            status: 'Consolidada',
            contribution: 'Permite entregar cashback instantáneo en pesos reales sin intermediarios.',
          },
          {
            name: 'Gestión comercial coordinada con locatarios de estaciones',
            status: 'Subutilizada',
            contribution: 'Clave para co-financiar beneficios y señalizar el punto de venta.',
          },
        ],
      },
      behavioralMap: {
        valueDrivingBehaviors: [
          {
            behavior: 'Compra rápida al paso en horarios punta (café mañana, snack/colación tarde)',
            segment: 'Conmutadores diarios',
            signal: 'Validación de entrada/salida seguida de compra < 15 min en entorno estación.',
          },
          {
            behavior: 'Recarga periódica de saldo para asegurar viajes de la semana',
            segment: 'Usuarios recurrentes Metro',
            signal: 'Recargas semanales o quincenales superiores al gasto mínimo de transporte.',
          },
        ],
        valueLimitingBehaviors: [
          {
            behavior: 'Abrir otra app o sacar tarjeta bancaria tradicional en caja por costumbre',
            segment: 'Usuarios multi-wallet',
            signal: 'Validan Metro con MetroMUV pero pagan el café con débito/fintech.',
          },
          {
            behavior: 'Cargar saldo exacto solo para el pasaje por temor a quedarse sin dinero para volver',
            segment: 'Usuarios sensibles a saldo',
            signal: 'Cargas unitarias de bajo monto.',
          },
        ],
      },
      knowledgeGaps: [
        {
          id: 'GAP-01',
          gap: 'Elasticidad de conversión según tipo de incentivo (cashback % vs. pasaje bonificado tras N compras).',
          validationPath: 'Piloto controlado en 3–5 estaciones',
        },
        {
          id: 'GAP-02',
          gap: 'Disposición real de co-aporte porcentual por rubro de locatario dentro de estaciones.',
          validationPath: 'Ronda de negociación comercial',
        },
      ],
      valueOpportunities: [
        {
          id: 'OPP-01',
          title: 'Capturar el gasto cotidiano del trayecto dentro de estaciones',
          valueType: 'Valor No Visible',
          targetBehavior: 'Sustituir otro medio de pago por MetroMUV en compras de café, colación y conveniencia en estación.',
          description:
            'Posibilidad de transformar la validación diaria del pasaje en el disparador de compras en locales de la misma estación mediante incentivos de alta frecuencia.',
        },
        {
          id: 'OPP-02',
          title: 'Ampliar el saldo promedio cargado mediante billetera unificada viaje + compras',
          valueType: 'Valor Visible',
          targetBehavior: 'Aumentar monto y frecuencia de recarga semanal.',
          description:
            'Posibilidad de elevar el float y la permanencia de fondos al vincular recargas con beneficios tangibles en ruta.',
        },
        {
          id: 'OPP-03',
          title: 'Extender la captura de gasto hacia comercios urbanos cercanos a estaciones',
          valueType: 'Valor No Visible',
          targetBehavior: 'Uso de tarjeta MetroMUV fuera de torniquetes en el radio de caminata del pasajero.',
          description:
            'Posibilidad de monetizar la inteligencia de ruta para atraer comercios externos de alta frecuencia en una segunda ola.',
        },
      ],
    },
  },
  {
    id: 'strategic-prioritization',
    stageId: 'stage-3',
    code: '3.1',
    title: 'Strategic Prioritization Report',
    version: 'v1.0',
    purpose:
      'Transformar los hallazgos y oportunidades de Etapa 2 en una base clara de decisión, separando oportunidades prioritarias (P1), secundarias (P2) y descartables (P3) con escenarios comparables y recomendación explícita.',
    questionAnswered:
      '¿Qué oportunidad tiene mayor impacto, factibilidad y alineación con el mandato, y qué debemos perseguir primero, posponer y descartar?',
    guidingPrinciple:
      'La complejidad es enemiga de la decisión; el conocimiento perfecto no existe. Decidir es elegir qué hacer y qué no hacer.',
    processSteps: [
      'Consolidar y depurar hallazgos de Etapa 2',
      'Clasificar hallazgos (Críticos, Relevantes, Accesorios)',
      'Evaluar potencial de impacto por oportunidad',
      'Evaluar factibilidad operativa, técnica y financiera',
      'Evaluar alineación con mandato y resultado esperado',
      'Construir ranking de priorización (P1 / P2 / P3)',
      'Comparar escenarios estratégicos alternativos',
      'Formular recomendación explícita y registro de riesgos',
    ],
    redFlags: [
      'Declarar que todo es prioritario y no descartar nada.',
      'Evaluar oportunidades sin relación con comportamientos y resultados.',
      'Pedir investigación infinita antes de tomar una decisión.',
      'Crear matrices complejas de decenas de criterios que paralizan.',
      'Sustentar recomendaciones solo en opiniones sin evidencia.',
    ],
    qualityCriteria: [
      'Corte explícito entre P1 (Perseguir Ahora), P2 (Posponer) y P3 (Descartar).',
      'Escenarios comparables con trade-offs transparentes.',
      'Recomendación accionable lista para entrar a Etapa 4.',
    ],
    outputNext: 'Cierra Etapa 3 y habilita Etapa 4: Diseño de Soluciones.',
    defaultPayload: {
      deliverableType: 'strategic-prioritization',
      metadata: {
        title: 'Strategic Prioritization Report: Hoja de Ruta Lealtad MetroMUV',
        subtitle:
          'Evaluación de impacto, factibilidad y escenarios para secuencia Ola 1 (Estaciones) → Ola 2 (Comercio Urbano).',
        frameworkStage: 'ETAPA 3 · PRIORIZACIÓN ESTRATÉGICA',
        deliverable: 'Strategic Prioritization Report v1.0',
        client: 'MetroMUV',
        horizon: 'Decisión Ejecutiva',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      prioritizationAnchor: {
        mandateObjective:
          'Convertir usuarios de transporte MetroMUV en compradores recurrentes en comercios de estaciones (Ola 1) y luego en comercios urbanos (Ola 2).',
        decisionToMake: 'Definir el foco inicial de diseño y despliegue para maximizar adopción con subsidio controlado.',
        executiveSummary:
          'Se recomienda priorizar la captura del gasto cotidiano dentro de estaciones ancla (OPP-01) combinada con incentivos de recarga (OPP-02) como Ola 1, posponiendo la expansión a comercios externos (OPP-03) hasta validar densidad transaccional y co-financiamiento.',
      },
      opportunityEvaluations: [
        {
          id: 'OPP-01',
          title: 'Capturar gasto cotidiano del trayecto en red de estaciones',
          impact: 'Alto',
          feasibility: 'Alta',
          alignment: 'Alta',
          speed: 'Alta',
          priority: 'P1 · Perseguir Ahora',
          rationale: 'Aprovecha el flujo cautivo existente y acuerdos directos con locatarios Metro.',
        },
        {
          id: 'OPP-02',
          title: 'Vincular recarga de saldo con recompensas de uso comercial',
          impact: 'Medio-Alto',
          feasibility: 'Alta',
          alignment: 'Alta',
          speed: 'Alta',
          priority: 'P1 · Perseguir Ahora',
          rationale: 'Eleva float y resuelve el temor a quedarse sin saldo de viaje.',
        },
        {
          id: 'OPP-03',
          title: 'Expansión selectiva a comercios urbanos cercanos a estaciones',
          impact: 'Alto',
          feasibility: 'Media',
          alignment: 'Alta',
          speed: 'Media',
          priority: 'P2 · Posponer (Ola 2)',
          rationale: 'Requiere masa crítica y datos de ruta de Ola 1 para negociar co-aporte con marcas externas.',
        },
        {
          id: 'OPP-04',
          title: 'Catálogo masivo de descuentos e-commerce y rubros esporádicos',
          impact: 'Bajo',
          feasibility: 'Media',
          alignment: 'Baja',
          speed: 'Media',
          priority: 'P3 · Descartar',
          rationale: 'Compite frontalmente con Mercado Pago/Tenpo sin ventaja diferencial y quema presupuesto.',
        },
      ],
      scenarios: [
        {
          id: 'ESC-A',
          name: 'Escenario A · Big Bang Urbano (Estaciones + Ciudad desde Día 1)',
          impact: 'Medio (disperso)',
          effort: 'Alto presupuesto y alta complejidad comercial',
          tradeOffs: 'Diluye foco, exige subsidio propio elevado y compite sin diferenciación fuera del Metro.',
          isRecommended: false,
        },
        {
          id: 'ESC-B',
          name: 'Escenario B · Despliegue Progresivo por Olas (Estaciones Primero → Ciudad)',
          impact: 'Alto y sostenible',
          effort: 'Moderado y co-financiado',
          tradeOffs:
            'Concentra esfuerzo inicial en 15–20 estaciones ancla para generar hábito y datos antes de salir al comercio externo.',
          isRecommended: true,
        },
      ],
      recommendationAndRisks: {
        recommendedPath:
          'Ejecutar el Escenario B: diseñar un sistema de lealtad contextual anclado en las categorías cotidianas dentro de estaciones de Metro (Ola 1), con reglas simples de recompensa en saldo/pasajes y criterios estrictos de graduación hacia comercios urbanos (Ola 2).',
        nextImmediateStep:
          'Iniciar Etapa 4 (Paso 0: Benchmark Estratégico y Design Principles) sobre modelos de pago transporte + retail cotidiano.',
        risks: [
          {
            description: 'Lentitud en cierre comercial con locatarios de estaciones.',
            mitigation: 'Partir con piloto en 3–5 estaciones de alto flujo con cadenas ancla de café y conveniencia.',
          },
          {
            description: 'Fricción en identificación del beneficio en caja.',
            mitigation: 'Aplicar cashback automático por BIN/comercio sin exigir cupones ni códigos en POS.',
          },
        ],
      },
    },
  },
];
